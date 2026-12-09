import { FROG_NUMBERS, FrogGame, FrogLine, Landed, askNext, frogDone, frogLines, frogValue, frogWritten, land, newFrogGame, nextTarget } from './frog-hop';
import { rightPoints } from './game-sums';
import { TOPICS } from '../teaching/school/groep';
import { lineValue, markValue, numberLine } from '../teaching/school/written-form';
import { NumberLineForm } from '../question/sum-form';

/** The same draws every run (mulberry32: a whole sweep without falling into a short cycle). */
function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A line as the round keeps it, without the arrow it asks about: what a frog line must equal. */
function asFrogLine(form: string, from: number): FrogLine {
  const { arrow, ...line } = numberLine(form as NumberLineForm, from, 0);
  return line;
}

const key = (line: FrogLine) => JSON.stringify([line.from, line.step, line.steps, line.labelled, line.places]);

/**
 * Each game grade's getallenlijn topics in the round (groep.ts), as the brief's table gives them: the
 * frog plays the lines the round draws for that groep, and the year before on the warm-up.
 */
const ROUND_TOPICS: { [grade: number]: string[] } = {
  1: ['getallenlijn-tot-20'],
  2: ['getallenlijn-tot-100', 'getallenlijn-tiental'],
  3: ['getallenlijn-tot-1000', 'getallenlijn-honderdtal'],
  4: ['getallenlijn-tot-10000'],
  5: ['getallenlijn-tienden', 'getallenlijn-tot-10000'],
  6: ['getallenlijn-tienden'],
  7: ['getallenlijn-negatief'],
  8: ['getallenlijn-negatief', 'getallenlijn-tienden'],
  9: ['getallenlijn-negatief', 'getallenlijn-tienden'],
  10: ['getallenlijn-negatief', 'getallenlijn-tienden']
};

/** Every line the round draws for these topics, as frog lines. */
function roundLines(topics: string[]): Set<string> {
  const random = seeded(11);
  const lines = new Set<string>();
  topics.forEach(topic => {
    for (let i = 0; i < 600; i++) {
      const sum = TOPICS[topic](random);
      lines.add(key(asFrogLine(sum.form as string, sum.num1)));
    }
  });
  return lines;
}

/** The lines a game of this grade may be played on: last year's on the warm-up, and 0 to 10 for groep 3's. */
function expectedLines(grade: number, warmUp: boolean): Set<string> {
  if (warmUp && grade === 1) {
    return new Set([key(asFrogLine('getallenlijn-1', 0))]);
  }
  return roundLines(ROUND_TOPICS[warmUp ? grade - 1 : grade]);
}

const LINE_0_20 = asFrogLine('getallenlijn-20', 0);
const TENTHS_3_4 = asFrogLine('getallenlijn-tiende', 30);
const BELOW_NOUGHT = asFrogLine('getallenlijn-negatief', -10);
const TO_10000 = asFrogLine('getallenlijn-1000', 0);

function gameOn(line: FrogLine, target: number, at: Partial<FrogGame> = {}): FrogGame {
  return { line, frog: 0, target, missed: 0, points: 0, streak: 0, found: 0, settled: 0, ...at };
}

describe('Kikkersprong\'s rules (frog-hop.ts, 2026-12-09)', () => {
  it('plays the lines the round draws for each groep, 1000 games a grade, with and without the warm-up', () => {
    for (let grade = 1; grade <= 10; grade++) {
      [false, true].forEach(warmUp => {
        const random = seeded(grade * 7 + (warmUp ? 3 : 0));
        const expected = expectedLines(grade, warmUp);
        const played = new Set<string>();
        for (let game = 0; game < 1000; game++) {
          const line = newFrogGame({ grade, warmUp }, random).line;
          played.add(key(line));
        }
        const where = `grade ${grade}${warmUp ? ' warm-up' : ''}`;
        played.forEach(line => expect(expected.has(line)).withContext(`${where}: ${line}`).toBeTrue());
        // and every one of them comes up
        expect(played.size).withContext(where).toBe(expected.size);
        // the table itself says the same
        frogLines({ grade, warmUp }).forEach(kind => kind.forEach(line =>
          expect(expected.has(key(line))).withContext(`${where} table: ${key(line)}`).toBeTrue()));
      });
    }
  });

  it('asks ten numbers a game, each on a mark, never a written one, never where the frog sits, never twice in a row', () => {
    // 200 000 numbers: each broken rule is written down, and all are checked at once (an expect each was too slow)
    const problems: string[] = [];
    let asked = 0;
    for (let grade = 1; grade <= 10; grade++) {
      [false, true].forEach(warmUp => {
        const random = seeded(grade * 13 + (warmUp ? 5 : 0));
        for (let n = 0; n < 1000; n++) {
          let game = newFrogGame({ grade, warmUp }, random);
          const { line } = game;
          const where = `grade ${grade}${warmUp ? ' warm-up' : ''} game ${n}`;
          if (game.frog !== 0) {
            problems.push(`${where}: the frog starts on ${game.frog}`);
          }
          let last = -1;
          let numbers = 0;
          while (!frogDone(game) && numbers <= FROG_NUMBERS) {
            const { target, frog } = game;
            numbers++;
            asked++;
            if (!Number.isInteger(target) || target < 0 || target > line.steps) {
              problems.push(`${where}: ${target} is not a mark`);
            }
            if (line.labelled.indexOf(target) >= 0) {
              problems.push(`${where}: ${target} is written on the line`);
            }
            if (target === frog) {
              problems.push(`${where}: ${target} is where the frog sits`);
            }
            if (target === last) {
              problems.push(`${where}: ${target} twice in a row`);
            }
            last = target;
            // A child who finds it, or finds it on the second try, or misses twice
            const play = random();
            const wrong = [target + 1, target - 1, target + 2].find(mark => mark <= line.steps && mark !== frog) as number;
            if (play < 0.5) {
              game = land(game, target).game;
            } else if (play < 0.8) {
              game = land(land(game, wrong).game, target).game;
            } else {
              const missed = land(game, wrong);
              const twice = land(missed.game, wrong === 0 ? line.steps : 0);
              if (missed.landed !== 'miss' || twice.landed !== 'given') {
                problems.push(`${where}: missed twice was ${missed.landed}, ${twice.landed}`);
              }
              game = twice.game;
            }
            // the frog is on the number asked, found or shown
            if (game.frog !== target) {
              problems.push(`${where}: the frog is on ${game.frog}, not ${target}`);
            }
            if (!frogDone(game)) {
              game = askNext(game, random);
            }
          }
          if (numbers !== FROG_NUMBERS || game.settled !== FROG_NUMBERS) {
            problems.push(`${where}: ${numbers} numbers, ${game.settled} settled`);
          }
        }
      });
    }
    expect(problems.slice(0, 20)).toEqual([]);
    expect(asked).toBe(10 * 2 * 1000 * FROG_NUMBERS);
  });

  it('counts a landing right only when its mark\'s value is the number asked', () => {
    for (let grade = 1; grade <= 10; grade++) {
      const random = seeded(grade);
      for (let n = 0; n < 100; n++) {
        const game = newFrogGame({ grade }, random);
        const asked = frogValue(game.line, game.target);
        for (let mark = 0; mark <= game.line.steps; mark++) {
          const landed = land(game, mark).landed;
          if (mark === game.frog) {
            expect(landed).toBe('none');
          } else {
            expect(landed === 'right').withContext(`grade ${grade} mark ${mark}`).toBe(frogValue(game.line, mark) === asked);
          }
        }
      }
    }
  });

  it('writes every mark\'s number as the round does: a true minus, the language\'s decimal sign, 10 000 spaced', () => {
    const lines = new Set<string>();
    const all: FrogLine[] = [];
    for (let grade = 1; grade <= 10; grade++) {
      [false, true].forEach(warmUp => frogLines({ grade, warmUp }).forEach(kind => kind.forEach(line => {
        if (!lines.has(key(line))) {
          lines.add(key(line));
          all.push(line);
        }
      })));
    }
    all.forEach(line => {
      const round = { ...line, arrow: 0 };
      for (let mark = 0; mark <= line.steps; mark++) {
        const value = frogValue(line, mark);
        expect(value).toBe(markValue(round, mark));
        [',', '.'].forEach(point => {
          const text = frogWritten(line, mark, point);
          expect(text).toBe(lineValue(round, value, point));
          expect(text).not.toContain('-');
          if (value < 0) {
            expect(text.charAt(0)).toBe('−');
          }
        });
      }
    });
    expect(frogWritten(TENTHS_3_4, 7, ',')).toBe('3,7');
    expect(frogWritten(TENTHS_3_4, 7, '.')).toBe('3.7');
    expect(frogWritten(TENTHS_3_4, 10, ',')).toBe('4');
    expect(frogWritten(BELOW_NOUGHT, 6, ',')).toBe('−4');
    expect(frogWritten(BELOW_NOUGHT, 10, ',')).toBe('0');
    expect(frogWritten(TO_10000, 10, ',')).toBe('10 000');
    expect(frogWritten(TO_10000, 4, ',')).toBe('4000');
  });

  it('scores a first-try landing as the other games do, more for each in a row, and a second-try one 1', () => {
    let game = gameOn(LINE_0_20, 13);
    let result = land(game, 13);
    expect(result.landed).toBe('right');
    expect(result.points).toBe(rightPoints(0));
    expect([result.game.points, result.game.streak, result.game.found, result.game.settled, result.game.frog]).toEqual([2, 1, 1, 1, 13]);
    game = { ...result.game, target: 17 };
    result = land(game, 17);
    expect(result.points).toBe(rightPoints(1));
    expect([result.game.points, result.game.streak]).toEqual([5, 2]);

    // A miss: the frog sits where it landed, the try is spent, nothing scored
    game = { ...result.game, target: 4 };
    result = land(game, 9);
    expect(result.landed).toBe('miss');
    expect([result.points, result.game.points, result.game.streak, result.game.missed, result.game.frog, result.game.settled])
      .toEqual([0, 5, 0, 1, 9, 2]);
    // then found from there: 1
    const second = land(result.game, 4);
    expect(second.landed).toBe('right');
    expect([second.points, second.game.points, second.game.streak, second.game.found, second.game.settled]).toEqual([1, 6, 0, 3, 3]);
  });

  it('shows the number after a second miss: no points, the streak gone, the frog on it', () => {
    const missed = land(gameOn(LINE_0_20, 13, { streak: 3, points: 9 }), 8).game;
    const given = land(missed, 11);
    expect(given.landed).toBe('given' as Landed);
    expect([given.points, given.game.points, given.game.streak, given.game.found, given.game.settled, given.game.frog])
      .toEqual([0, 9, 0, 0, 1, 13]);
  });

  it('spends no try on a landing where the frog already sits, nor off the line', () => {
    const game = gameOn(LINE_0_20, 13, { frog: 5 });
    [5, -1, 21, 2.5].forEach(mark => {
      const result = land(game, mark);
      expect(result.landed).toBe('none');
      expect(result.game).toBe(game);
    });
  });

  it('ends after exactly ten numbers, and lands nothing after', () => {
    const random = seeded(3);
    let game = newFrogGame({ grade: 1 }, random);
    for (let n = 1; n <= FROG_NUMBERS; n++) {
      expect(frogDone(game)).toBeFalse();
      game = land(game, game.target).game;
      if (n < FROG_NUMBERS) {
        game = askNext(game, random);
      }
    }
    expect(frogDone(game)).toBeTrue();
    expect(game.found).toBe(FROG_NUMBERS);
    expect(land(game, game.frog === 1 ? 2 : 1).landed).toBe('none');
  });

  it('never asks the number just asked, even on a line with few marks to choose from', () => {
    const random = seeded(5);
    const game = gameOn(TENTHS_3_4, 4, { frog: 4 });
    for (let i = 0; i < 200; i++) {
      const next = nextTarget(game, random);
      expect([0, 4, 10]).not.toContain(next);
    }
  });
});
