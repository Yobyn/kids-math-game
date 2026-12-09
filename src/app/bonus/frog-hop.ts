import { GameLevel, bandOf, rightPoints } from './game-sums';

/**
 * Kikkersprong's rules (Yobyn, 2026-12-07: the number line as a bonus game
 * of its own). A frog sits on a number line; a number is asked, and the
 * child hops the frog to where it lives. Ten numbers a game, all on one
 * line, each hop starting where the frog already sits.
 *
 * The lines are the round's own (groep.ts and written-form.ts draw them;
 * frog-hop.spec.ts holds every one equal to the round's), kept here rather
 * than imported, so the bonus chunk does not share a chunk with the round.
 * Free of the DOM and of Angular, so it can be tested straight.
 */

/** A line in its own units, as the round keeps one: tenths counted as whole numbers, 3,7 is 37. */
export interface FrogLine {
  /** The left end, the step from one mark to the next, and how many steps the line has. */
  from: number;
  step: number;
  steps: number;
  /** The marks that carry their number, counted from the left end. */
  labelled: number[];
  /** Figures after the comma: 1 on a line of tenths. */
  places: number;
}

export interface FrogGame {
  line: FrogLine;
  /** The mark the frog sits on, counted from the left end. */
  frog: number;
  /** The mark asked for. */
  target: number;
  /** Misses on the number asked: a second one shows it. */
  missed: number;
  points: number;
  /** First-try landings in a row. */
  streak: number;
  found: number;
  /** Numbers done with: found, or shown after a second miss. */
  settled: number;
}

/** What a landing was: the number, a first miss, a second (the number is shown), or the frog's own mark. */
export type Landed = 'right' | 'miss' | 'given' | 'none';

/** Numbers a game. */
export const FROG_NUMBERS = 10;

type Random = () => number;

const ten = (from: number, step: number, places = 0): FrogLine => ({ from, step, steps: 10, labelled: [0, 10], places });
const twenty = (from: number): FrogLine => ({ from, step: 1, steps: 20, labelled: [0, 10, 20], places: 0 });
/** Lines of ten steps from each of these left ends. */
const tens = (froms: number[], step: number, places = 0) => froms.map(from => ten(from, step, places));
const ONE_TO_NINE = [1, 2, 3, 4, 5, 6, 7, 8, 9];

const TENTHS = tens([0, ...ONE_TO_NINE].map(whole => whole * 10), 1, 1);
const THOUSANDS = [[ten(0, 1000)], tens(ONE_TO_NINE.map(n => n * 1000), 100)];
const BELOW_NOUGHT = [twenty(-10)];

/**
 * The lines of each game grade, in kinds: one kind is picked, then one line of it. 0 is groep 3's
 * warm-up, 0 to 10, which no round asks: a gentler line for the start of the year.
 */
const LINES: { [band: number]: FrogLine[][] } = {
  0: [[ten(0, 1)]],
  1: [[twenty(0)]],
  2: [[ten(0, 10)], tens(ONE_TO_NINE.map(n => n * 10), 1)],
  3: [[ten(0, 100)], tens(ONE_TO_NINE.map(n => n * 100), 10)],
  4: THOUSANDS,
  5: [TENTHS, ...THOUSANDS],
  6: [TENTHS],
  7: [BELOW_NOUGHT],
  8: [BELOW_NOUGHT, TENTHS],
  9: [BELOW_NOUGHT, TENTHS],
  10: [BELOW_NOUGHT, TENTHS]
};

function pick<T>(random: Random, items: T[]): T {
  return items[Math.min(items.length - 1, Math.floor(random() * items.length))];
}

/** The lines a game at this level may be played on; the warm-up plays last year's, as bandOf does for the sums. */
export function frogLines(level: GameLevel): FrogLine[][] {
  // groep 3 has no last year: its warm-up is the gentler 0 to 10
  return LINES[level.warmUp && bandOf({ grade: level.grade }) === 1 ? 0 : bandOf(level)];
}

/** A game on one line, with the frog on its left end and the first number asked. */
export function newFrogGame(level: GameLevel, random: Random = Math.random): FrogGame {
  const line = pick(random, pick(random, frogLines(level)));
  const game: FrogGame = { line, frog: 0, target: -1, missed: 0, points: 0, streak: 0, found: 0, settled: 0 };
  return { ...game, target: nextTarget(game, random) };
}

/** The next mark to ask: not a written one, not where the frog sits, not the one just asked. */
export function nextTarget(game: FrogGame, random: Random = Math.random): number {
  const { line, frog, target } = game;
  const marks: number[] = [];
  for (let mark = 0; mark <= line.steps; mark++) {
    if (mark !== frog && mark !== target && line.labelled.indexOf(mark) < 0) {
      marks.push(mark);
    }
  }
  return pick(random, marks);
}

/** The game with the next number asked, once the last is settled. */
export function askNext(game: FrogGame, random: Random = Math.random): FrogGame {
  return { ...game, target: nextTarget(game, random), missed: 0 };
}

export function frogDone(game: FrogGame): boolean {
  return game.settled >= FROG_NUMBERS;
}

/**
 * The frog landing on a mark. The number first time scores as the other
 * games' right answers do; on the second try, 1. A first miss leaves the
 * frog where it landed, to try again from there; a second shows the number,
 * and the frog goes there. The frog's own mark is no hop and spends no try.
 */
export function land(game: FrogGame, mark: number): { game: FrogGame; landed: Landed; points: number } {
  if (frogDone(game) || mark === game.frog || !Number.isInteger(mark) || mark < 0 || mark > game.line.steps) {
    return { game, landed: 'none', points: 0 };
  }
  if (mark === game.target) {
    const points = game.missed ? 1 : rightPoints(game.streak);
    return {
      game: { ...game, frog: mark, points: game.points + points, streak: game.missed ? 0 : game.streak + 1, found: game.found + 1, settled: game.settled + 1 },
      landed: 'right',
      points
    };
  }
  if (!game.missed) {
    return { game: { ...game, frog: mark, missed: 1, streak: 0 }, landed: 'miss', points: 0 };
  }
  return { game: { ...game, frog: game.target, streak: 0, settled: game.settled + 1 }, landed: 'given', points: 0 };
}

/** The number a mark carries, in the line's own units. */
export function frogValue(line: FrogLine, mark: number): number {
  return line.from + mark * line.step;
}

/** A mark's number as the round writes it: 3,7 (or 3.7 in English), a true minus (−4), 10 000 spaced. */
export function frogWritten(line: FrogLine, mark: number, point: string): string {
  const value = frogValue(line, mark);
  if (line.places) {
    const unit = 10 ** line.places;
    const figures = String(value % unit).padStart(line.places, '0').replace(/0+$/, '');
    return figures ? `${Math.floor(value / unit)}${point}${figures}` : String(Math.floor(value / unit));
  }
  const size = Math.abs(value);
  return `${value < 0 ? '−' : ''}${size >= 10000 ? String(size).replace(/\B(?=(\d{3})+$)/g, ' ') : size}`;
}
