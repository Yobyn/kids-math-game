import {
  JUMP_KEYS, Jump, WAY_NEXT_MS, fairJump, fewest, fewestWay, firstJump, jumpArc, jumpGame, jumpLine, jumpMs, nextJump, onJump,
  playsJumps, reach, trailLift
} from './frog.component';
import { FROG_NUMBERS, frogValue } from './frog-hop';
import { bandOf, rightPoints } from './game-sums';

/** The same draws every run (mulberry32, as frog-hop.spec.ts draws its games). */
function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The fewest hops of ±1 and ±10 from one number to another, never leaving lo..hi: counted, not worked out. */
function searched(from: number, to: number, lo: number, hi: number): number {
  const seen = new Map<number, number>([[from, 0]]);
  const queue = [from];
  while (queue.length) {
    const at = queue.shift()!;
    if (at === to) {
      return seen.get(at)!;
    }
    [-10, -1, 1, 10].forEach(size => {
      const next = at + size;
      if (next >= lo && next <= hi && !seen.has(next)) {
        seen.set(next, seen.get(at)! + 1);
        queue.push(next);
      }
    });
  }
  return Infinity;
}

/** A game's ten tasks, each from where the last one ended, as the component asks them. */
function tenTasks(random: () => number): Jump[] {
  const jumps = [firstJump(random)];
  while (jumps.length < FROG_NUMBERS) {
    jumps.push(nextJump(jumps[jumps.length - 1].to, random));
  }
  return jumps;
}

/**
 * Springen, Kikkersprong's second game (step 3a, design brief 40,
 * 2026-12-12): from one number to another with hops of ±1 and ±10, a star
 * for the fewest. For groep 4 only, in half its games.
 */
describe('Springen, the frog\'s jumps for groep 4 (step 3a, 2026-12-12)', () => {
  describe('who plays it', () => {
    const levels: { grade: number; warmUp: boolean }[] = [];
    for (let grade = 1; grade <= 10; grade++) {
      levels.push({ grade, warmUp: false }, { grade, warmUp: true });
    }

    levels.forEach(level => {
      const band2 = (level.grade === 2 && !level.warmUp) || (level.grade === 3 && level.warmUp);
      it(`${band2 ? 'gives' : 'never gives'} Springen to grade ${level.grade}${level.warmUp ? ' on the warm-up' : ''}, over 1000 openings`, () => {
        expect(bandOf(level) === 2).toBe(band2);
        const random = seeded(level.grade * 97 + (level.warmUp ? 13 : 0));
        let jumps = 0;
        for (let opening = 0; opening < 1000; opening++) {
          jumps += playsJumps(level, random) ? 1 : 0;
        }
        if (band2) {
          // half, as random() < 0.5 gives it
          expect(jumps).toBeGreaterThan(440);
          expect(jumps).toBeLessThan(560);
        } else {
          expect(jumps).toBe(0);
        }
        expect(playsJumps(level, () => 0.49)).withContext('at 0.49').toBe(band2);
        expect(playsJumps(level, () => 0.5)).withContext('at 0.5').toBeFalse();
        expect(playsJumps(level, () => 0)).withContext('at 0').toBe(band2);
      });
    });

    it('is the groep 4 climbs, normal and hard, and groep 5\'s warm-up; never groep 3', () => {
      expect(playsJumps({ grade: 2 }, () => 0.1)).toBeTrue();
      expect(playsJumps({ grade: 3, warmUp: true }, () => 0.1)).toBeTrue();
      expect(playsJumps({ grade: 2, warmUp: true }, () => 0.1)).toBeFalse();
      expect(playsJumps({ grade: 1 }, () => 0.1)).toBeFalse();
      expect(playsJumps({ grade: 1, warmUp: true }, () => 0.1)).toBeFalse();
    });
  });

  describe('the tasks, over 1000 games of ten', () => {
    const random = seeded(4040);
    const games = Array.from({ length: 1000 }, () => tenTasks(random));
    const tasks = games.reduce((all, game) => all.concat(game), [] as Jump[]);

    it('asks numbers from 11 to 99, never a ten, 11 to 29 apart but never 20, forward and back', () => {
      tasks.forEach(({ from, to }) => {
        const where = `${from} to ${to}`;
        [from, to].forEach(n => {
          expect(n).withContext(where).toBeGreaterThanOrEqual(11);
          expect(n).withContext(where).toBeLessThanOrEqual(99);
          expect(n % 10).withContext(where).not.toBe(0);
        });
        const gap = Math.abs(to - from);
        expect(gap).withContext(where).toBeGreaterThanOrEqual(11);
        expect(gap).withContext(where).toBeLessThanOrEqual(29);
        expect(gap).withContext(where).not.toBe(20);
        expect(fairJump({ from, to })).withContext(where).toBeTrue();
      });
      const forward = tasks.filter(({ from, to }) => to > from).length;
      expect(forward / tasks.length).toBeGreaterThan(0.4);
      expect(forward / tasks.length).toBeLessThan(0.6);
      // every ones from 1 to 9, with one ten and with two
      for (let gap = 11; gap <= 29; gap++) {
        if (gap !== 20) {
          expect(tasks.some(({ from, to }) => Math.abs(to - from) === gap)).withContext(`a gap of ${gap}`).toBeTrue();
        }
      }
    });

    it('starts each task where the frog stands: on the last one\'s number', () => {
      games.forEach(game => game.slice(1).forEach((jump, i) => expect(jump.from).toBe(game[i].to)));
    });

    it('lays the line over whole tens round both numbers and a ten more, inside 0 to 100, at most 60 wide', () => {
      tasks.forEach(jump => {
        const line = jumpLine(jump);
        const low = Math.min(jump.from, jump.to);
        const high = Math.max(jump.from, jump.to);
        const where = `${jump.from} to ${jump.to}`;
        expect(line.from).withContext(where).toBe(Math.max(0, Math.floor(low / 10) * 10 - 10));
        expect(line.from + line.steps).withContext(where).toBe(Math.min(100, Math.ceil(high / 10) * 10 + 10));
        expect(line.steps).withContext(where).toBeLessThanOrEqual(60);
        expect(line.step).toBe(1);
        expect(line.places).toBe(0);
        // the tens written, and only the tens
        expect(line.labelled).withContext(where).toEqual(Array.from({ length: line.steps / 10 + 1 }, (_, i) => i * 10));
      });
    });

    it('counts the fewest hops as a search of every way does, inside the line', () => {
      tasks.forEach(jump => {
        const line = jumpLine(jump);
        const where = `${jump.from} to ${jump.to}`;
        expect(fewest(jump)).withContext(where).toBe(searched(jump.from, jump.to, line.from, line.from + line.steps));
        const gap = Math.abs(jump.to - jump.from);
        const ones = gap % 10;
        expect(fewest(jump)).withContext(where).toBe(Math.floor(gap / 10) + Math.min(ones, 11 - ones));
      });
    });

    it('shows a fewest way that is that many hops, the tens first, ends on the number and never leaves the line', () => {
      tasks.forEach(jump => {
        const line = jumpLine(jump);
        const way = fewestWay(jump);
        const where = `${jump.from} to ${jump.to}`;
        expect(way.length).withContext(where).toBe(fewest(jump));
        let at = jump.from;
        way.forEach(size => {
          expect(JUMP_KEYS).withContext(where).toContain(size);
          at += size;
          expect(at).withContext(where).toBeGreaterThanOrEqual(Math.max(0, line.from));
          expect(at).withContext(where).toBeLessThanOrEqual(Math.min(100, line.from + line.steps));
        });
        expect(at).withContext(where).toBe(jump.to);
        const tens = way.filter(size => Math.abs(size) === 10).length;
        expect(way.slice(0, tens).every(size => Math.abs(size) === 10)).withContext(`${where}: tens first`).toBeTrue();
      });
    });
  });

  it('takes 38 to 65 in 6 hops and 38 to 54 in 6, both a ten past and ones back', () => {
    expect(fewest({ from: 38, to: 65 })).toBe(6);
    expect(fewestWay({ from: 38, to: 65 })).toEqual([10, 10, 10, -1, -1, -1]);
    expect(fewest({ from: 38, to: 54 })).toBe(6);
    expect(fewestWay({ from: 38, to: 54 })).toEqual([10, 10, -1, -1, -1, -1]);
    // with 5 ones or fewer the straight way is the fewest
    expect(fewestWay({ from: 38, to: 53 })).toEqual([10, 1, 1, 1, 1, 1]);
    // and back: 65 to 38 is 30 back and 3 on
    expect(fewestWay({ from: 65, to: 38 })).toEqual([-10, -10, -10, 1, 1, 1]);
    expect(jumpLine({ from: 38, to: 65 })).toEqual({ from: 20, step: 1, steps: 60, labelled: [0, 10, 20, 30, 40, 50, 60], places: 0 });
  });

  it('refuses a task whose fewest way would leave 0 to 100: 71 to 97 would touch 101', () => {
    expect(fairJump({ from: 71, to: 97 })).toBeFalse();
    expect(fairJump({ from: 71, to: 95 })).toBeTrue();
    expect(fairJump({ from: 38, to: 58 })).withContext('20 apart').toBeFalse();
    expect(fairJump({ from: 38, to: 50 })).withContext('a ten').toBeFalse();
    expect(fairJump({ from: 38, to: 48 })).withContext('10 apart').toBeFalse();
    // nothing from 71 to 97 in any game
    const random = seeded(71);
    for (let i = 0; i < 2000; i++) {
      expect(fairJump(nextJump(71, random))).toBeTrue();
    }
  });

  it('never loops on the same draw: a fixed random still gives a fair task from every number', () => {
    [0, 0.49, 0.5, 0.999].forEach(value => {
      for (let from = 11; from <= 99; from++) {
        if (from % 10) {
          expect(fairJump(nextJump(from, () => value))).withContext(`from ${from} at ${value}`).toBeTrue();
        }
      }
      expect(fairJump(firstJump(() => value))).toBeTrue();
    });
  });

  it('lays a game on the task\'s line, the frog on its first number and the second asked', () => {
    const game = jumpGame({ from: 38, to: 65 });
    expect(frogValue(game.line, game.frog)).toBe(38);
    expect(frogValue(game.line, game.target)).toBe(65);
    expect([game.points, game.streak, game.found, game.settled, game.missed]).toEqual([0, 0, 0, 0, 0]);
    const next = onJump({ ...game, frog: game.target, points: 7, streak: 2, found: 1, settled: 1 }, { from: 65, to: 49 });
    expect(next.line.from).toBe(30);
    expect(frogValue(next.line, next.frog)).toBe(65);
    expect(frogValue(next.line, next.target)).toBe(49);
    expect([next.points, next.streak, next.found, next.settled]).toEqual([7, 2, 1, 1]);
  });

  it('scores the fewest hops as a right answer, with a star; more hops 1 point and the streak afresh, never a miss', () => {
    const game = { ...jumpGame({ from: 38, to: 65 }), streak: 2, points: 9 };
    const best = reach(game, 6, 6);
    expect(best.star).toBeTrue();
    expect(best.points).toBe(rightPoints(2));
    expect(best.game.points).toBe(9 + rightPoints(2));
    expect(best.game.streak).toBe(3);
    expect([best.game.found, best.game.settled]).toEqual([1, 1]);
    const longer = reach(game, 9, 6);
    expect(longer.star).toBeFalse();
    expect(longer.points).toBe(1);
    expect(longer.game.points).toBe(10);
    expect(longer.game.streak).toBe(0);
    expect([longer.game.found, longer.game.settled]).toEqual([1, 1]);
  });

  it('hops ±1 in 300 ms with a 16px arc and a 6px trail, ±10 in 420 ms with 36px and 18px; the way stands until 2.4 s', () => {
    expect(JUMP_KEYS).toEqual([-10, -1, 1, 10]);
    [-1, 1].forEach(size => expect([jumpMs(size), jumpArc(size), trailLift(size)]).toEqual([300, 16, 6]));
    [-10, 10].forEach(size => expect([jumpMs(size), jumpArc(size), trailLift(size)]).toEqual([420, 36, 18]));
    expect(WAY_NEXT_MS).toBe(2400);
  });
});
