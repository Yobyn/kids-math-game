import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { LanguageService, TranslationKeys } from '../services/language.service';
import { FieldPulseService } from '../services/field-pulse.service';
import { ProgressService } from '../services/progress.service';
import { ProgressSyncService } from '../services/progress-sync.service';
import { AvatarService } from '../services/avatar.service';
import { SoundService } from '../services/sound.service';
import { bonusXp } from '../levels/level-curve';
import { BONUS_WORDS } from './bonus-words';
import { BOARD_MARGIN, END_PULSE, HIT_PULSE, MIN_BOARD } from './bonus.component';
import { prefersReducedMotion } from './drawing';
import { END_BUZZ, POINT_BUZZ, RECORD_PULSE, RECORD_SHOW_MS, passesBest } from './game-feel';
import { SUMS_BEST_KEY, bonusBest, recordBonusBest } from './bonus-best';
import { showWholeBoard } from './board-view';
import { GameLevel, REVEAL_MISSED, REVEAL_RIGHT, bandOf, rightPoints } from './game-sums';
import { levelFor } from './game-level';
import { FROG_NUMBERS, FrogGame, FrogLine, Landed, askNext, frogDone, frogWritten, land, newFrogGame } from './frog-hop';

/** The board is at most this many times as tall as it is wide: room above the line to hop, below it to aim. */
export const FROG_SHAPE = 1.3;
/** Where the line runs, down the board: above the middle, so a finger aiming below it hides nothing. */
export const LINE_AT = 0.4;
/** The line's end marks, in from the board's edges: room for an end's number, and an arrowhead beyond. */
export const LINE_END = 24;
/** How long a hop takes, and how much longer the longest one, in milliseconds. */
export const HOP_MS = 380;
export const HOP_LONG_MS = 120;
/** How high a hop leaps, in pixels: the shortest, and the longest. */
export const ARC_LOW = 24;
export const ARC_HIGH = 56;
/** After a second miss, how long the right mark is shown before the frog hops there by itself. */
export const GIVE_MS = 600;
/**
 * The landing (step 2a, 2026-12-10): a ripple ring's life, and how much
 * later the second ring starts; a found number's fly's life, and the catch
 * half way through it, when the tongue reaches the fly and the chime sounds.
 */
export const RIPPLE_MS = 500;
export const RIPPLE_GAP_MS = 120;
export const FLY_MS = 420;
export const CATCH_MS = 210;
/**
 * Before Start the frog shows how (step 2b, 2026-12-11: the card's words
 * were all a child who cannot read yet had): the first finger, after a
 * moment to see the card; the ring pressing on its mark; the finger lifting
 * as the frog hops there; the time from one finger to the next; and the
 * hops shown before everything rests, all inside 5 s.
 */
export const DEMO_FIRST_MS = 800;
export const DEMO_PRESS_MS = 400;
export const DEMO_LIFT_MS = 800;
export const DEMO_GAP_MS = 2200;
export const DEMO_HOPS = 2;
/** The least width the board is drawn at, however narrow the screen: fit() and the resize check both use it. */
export const FROG_LEAST_WIDTH = 240;

/**
 * Where the frog shows how: a third of the way along and two thirds, each
 * one mark nearer the middle when it is the first number asked, so the
 * showing never gives that away. Never home, an end or a written mark.
 */
export function demoMarks(game: FrogGame): [number, number] {
  const first = Math.round(0.3 * game.line.steps);
  const second = Math.round(0.7 * game.line.steps);
  return [first === game.target ? first + 1 : first, second === game.target ? second - 1 : second];
}

/**
 * Springen, Kikkersprong's second game (step 3a, design brief 40,
 * 2026-12-12: a groep 4 line of 0 to 100 has nine unwritten marks for ten
 * questions, so it was used up within two games, and the jumps were always
 * the frog's, never the child's). "Spring van 38 naar 65": the child hops
 * the frog with four keys, −10 −1 +1 +10, as groep 4 works 38 + 27 out on
 * the line, a ten at a time and then ones, or past and back. Any way gets
 * there; the fewest hops earn a star.
 *
 * Its rules, free of the DOM, are here rather than in a file of their own:
 * a new file in the bonus chunk renames the chunk, and the first load's
 * main.js with it (webpack names a joined module by every file in it).
 * frog-jump.spec.ts tests them.
 */

/** A task: from the number the frog is on to the number asked, both as they are written. */
export interface Jump {
  from: number;
  to: number;
}

type Random = () => number;

/** The keys, in line order: back on the left, forward on the right. */
export const JUMP_KEYS = [-10, -1, 1, 10];
/** The game band that plays it, and the share of its games. */
const JUMP_BAND = 2;
const JUMP_SHARE = 0.5;
/** Where a fewest way may go: the 0 to 100 of groep 4. */
const LOWEST = 0;
const HIGHEST = 100;
/** After a longer way, the next task once the fewest way has stood a moment. */
export const WAY_NEXT_MS = 2400;
/**
 * A double tap on Start: its second tap lands where +1 now is, so the keys take
 * no press this soon; past the phones' double-tap time, well before a child aims (review round 1, 2026-12-12).
 */
export const KEYS_AFTER_MS = 400;

/** Groep 4, and groep 5's warm-up, which plays it: Springen in half the games, picked as the game opens. */
export function playsJumps(level: GameLevel, random: Random = Math.random): boolean {
  return bandOf(level) === JUMP_BAND && random() < JUMP_SHARE;
}

/** A ±1 hop's time, height and trail, and a ±10's: a ten goes further, so it takes longer and leaps higher. */
export function jumpMs(size: number): number {
  return Math.abs(size) === 10 ? 420 : 300;
}

export function jumpArc(size: number): number {
  return Math.abs(size) === 10 ? 36 : 16;
}

export function trailLift(size: number): number {
  return Math.abs(size) === 10 ? 18 : 6;
}

/** The fewest hops: the tens, then the ones, or a ten past and the ones back (38 → 65: 30 on, 3 back, 6 hops). */
export function fewest(jump: Jump): number {
  const gap = Math.abs(jump.to - jump.from);
  const ones = gap % 10;
  return Math.floor(gap / 10) + Math.min(ones, 11 - ones);
}

/** The fewest way, hop by hop, the tens first: 38 → 65 is +10 +10 +10 −1 −1 −1, 38 → 53 is +10 +1 +1 +1 +1 +1. */
export function fewestWay(jump: Jump): number[] {
  const way = Math.sign(jump.to - jump.from);
  const gap = Math.abs(jump.to - jump.from);
  const tens = Math.floor(gap / 10);
  const ones = gap % 10;
  const hops = (count: number, size: number) => Array.from({ length: count }, () => size);
  return ones <= 5 ? [...hops(tens, 10 * way), ...hops(ones, way)] : [...hops(tens + 1, 10 * way), ...hops(10 - ones, -way)];
}

/** The line a task is played on: whole tens round both numbers and a ten more, inside 0 to 100; at most 60. */
export function jumpLine(jump: Jump): FrogLine {
  const from = Math.max(LOWEST, Math.floor(Math.min(jump.from, jump.to) / 10) * 10 - 10);
  const to = Math.min(HIGHEST, Math.ceil(Math.max(jump.from, jump.to) / 10) * 10 + 10);
  const labelled = Array.from({ length: (to - from) / 10 + 1 }, (_, ten) => ten * 10);
  return { from, step: 1, steps: to - from, labelled, places: 0 };
}

/** A number groep 4 may be asked: 11 to 99, never a ten. */
const askable = (n: number) => n >= 11 && n <= 99 && n % 10 !== 0;

/**
 * A task worth asking: both numbers askable, 11 to 29 apart and never 20,
 * so it needs both tens and ones, and a fewest way that stays inside 0 to
 * 100 (71 → 97 would touch 101 past and back).
 */
export function fairJump(jump: Jump): boolean {
  const gap = Math.abs(jump.to - jump.from);
  let at = jump.from;
  const stays = fewestWay(jump).every(size => (at += size) >= LOWEST && at <= HIGHEST);
  return askable(jump.from) && askable(jump.to) && gap >= 11 && gap <= 29 && gap !== 20 && stays;
}

function between(random: Random, low: number, high: number): number {
  return low + Math.min(high - low, Math.floor(random() * (high - low + 1)));
}

function pick<T>(random: Random, items: T[]): T {
  return items[Math.min(items.length - 1, Math.floor(random() * items.length))];
}

/**
 * The next task, from where the frog stands: one or two tens and 1 to 9
 * ones, forward or back, the other way when that side has no room. When
 * neither side has (a ten either way, or past 100), any fair task from
 * here, so a game never stalls on a draw.
 */
export function nextJump(from: number, random: Random = Math.random): Jump {
  const gap = 10 * between(random, 1, 2) + between(random, 1, 9);
  const way = random() < 0.5 ? 1 : -1;
  const to = [from + way * gap, from - way * gap].find(end => fairJump({ from, to: end }));
  if (to !== undefined) {
    return { from, to };
  }
  const fair: number[] = [];
  for (let end = 11; end <= 99; end++) {
    if (fairJump({ from, to: end })) {
      fair.push(end);
    }
  }
  return { from, to: pick(random, fair) };
}

/** A game's first task, from any askable number. */
export function firstJump(random: Random = Math.random): Jump {
  return nextJump(10 * between(random, 1, 9) + between(random, 1, 9), random);
}

/**
 * Springen's own showing before Start (step 3b, design brief 41, 2026-12-13:
 * nothing moved before Start, so a groep 4 child met +10 only after it, and
 * tapped +1 up to 27 times for the first number): a ten and then a one,
 * toward the number asked. Never onto it: 11 apart, the other way. From 91
 * to 99 with the number 11 back, the other way leaves the line (95 → 84 by
 * 105 and 106), so the ten toward it and the one back.
 */
export function showingHops(jump: Jump): number[] {
  const toward = Math.sign(jump.to - jump.from);
  if (Math.abs(jump.to - jump.from) !== 11) {
    return [10 * toward, toward];
  }
  const line = jumpLine(jump);
  const away = jump.from - 11 * toward;
  return away >= line.from && away <= line.from + line.steps ? [-10 * toward, -toward] : [10 * toward, -toward];
}

/** A task laid on its line: the frog on its first number and the second asked, the score carried over. */
export function onJump(game: FrogGame, jump: Jump): FrogGame {
  const line = jumpLine(jump);
  return { ...game, line, frog: jump.from - line.from, target: jump.to - line.from, missed: 0 };
}

/** A fresh game on its first task. */
export function jumpGame(jump: Jump): FrogGame {
  const line = jumpLine(jump);
  return onJump({ line, frog: 0, target: 0, missed: 0, points: 0, streak: 0, found: 0, settled: 0 }, jump);
}

/**
 * The number reached: in the fewest hops it scores as a right answer, with
 * a star; in more, 1 point and the streak afresh. Never a miss: the child
 * did get there.
 */
export function reach(game: FrogGame, hops: number, least: number): { game: FrogGame; points: number; star: boolean } {
  const star = hops <= least;
  const points = star ? rightPoints(game.streak) : 1;
  return {
    game: { ...game, points: game.points + points, streak: star ? game.streak + 1 : 0, found: game.found + 1, settled: game.settled + 1 },
    points,
    star
  };
}

interface Mark {
  x: number;
  /** How tall it stands: a written number's 16px, every fifth 12px, the rest 8px. */
  size: number;
}

/** A number on the board, at its mark. */
interface Said {
  mark: number;
  text: string;
}

/** A found number's fly, by the frog on its mark, on the side facing the line's middle: +1 the right, −1 the left. */
interface Fly {
  mark: number;
  way: number;
}

/** A hop drawn above the line in Springen, from mark to mark: the child's trail, or the fewest way. */
interface Arc {
  from: number;
  to: number;
}

/**
 * Kikkersprong, the fourth bonus game (Yobyn, 2026-12-07: the number line
 * as a game of its own, built a step a run; this is step 1, 2026-12-09).
 * A frog sits on a number line, a number is asked, and the child presses
 * below the line, slides to aim and lets go: the frog hops to the mark.
 * Every landing says where the frog is, so a miss is "a bit further", never
 * "wrong": no hearts, no buzz. Its rules are in frog-hop.ts.
 *
 * The shell is the other three games' (bonus.component.css, game-sum.css),
 * the board an SVG drawn in the theme's tokens. The number aimed at is never
 * shown before the frog lands, or a child would slide until it said 13; a
 * screen reader hears it, as on the round's number-line card.
 */
@Component({
  selector: 'app-frog',
  templateUrl: './frog.component.html',
  // Springen's rules in a file of their own (step 3a, 2026-12-12): the budget is checked per file, and
  // frog.component.css has 114 bytes to spare
  styleUrls: ['./bonus.component.css', './game-sum.css', './frog.component.css', './frog-jump.css']
})
export class FrogComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('board', { static: true }) boardRef!: ElementRef<HTMLElement>;
  @ViewChild('line', { static: true }) lineRef!: ElementRef<SVGSVGElement>;
  @ViewChild('chip') chipRef?: ElementRef<HTMLElement>;

  /** Whose line: the year and climb of the round that earned the game. */
  level: GameLevel = { grade: 1 };
  game: FrogGame = newFrogGame(this.level);
  started = false;
  ended = false;
  points = 0;
  /** The XP the game paid, once it has ended, and this game's best for this child. */
  xpWon = 0;
  best = 0;
  newBest = false;

  width = 288;
  height = MIN_BOARD;
  marks: Mark[] = [];
  /** The marks with their number written under them: the ends, and a line of twenty's middle. */
  labels: Said[] = [];

  /** Where the frog is drawn; it leaves for a mark as the hop starts. */
  frogMark = 0;
  /** Hops so far, so each one's leap starts afresh, and the one in the air's time and height. */
  hops = 0;
  hopMs = HOP_MS;
  arcPx = ARC_LOW;
  /** The mark the ring is on while the child aims, or null. */
  aim: number | null = null;
  /** In the air, or the number standing answered: no landing until the next is asked. */
  busy = false;
  /**
   * Showing how before Start: where the frog is drawn, the finger under a
   * mark and the ring on it, or null. Apart from frogMark and aim, which the
   * slider reads, so a screen reader hears nothing move. In Springen the
   * finger is under a key's face and demoAim presses it: both a key's size.
   */
  drawnMark: number | null = null;
  finger: number | null = null;
  demoAim: number | null = null;
  /** Springen's faces of the keys its showing presses, in line order (step 3b). */
  pills: number[] = [];

  /** The asked number's chip: the words before the number, the number, the words after; one, fresh each time. */
  chips: string[][] = [];
  chipState: '' | 'right' | 'missed' = '';
  /**
   * After a miss, the number landed on, above the frog, and which way the asked one is: +1 to the right, −1 to the left.
   * Drawn: Springen's showing's, for the eyes only.
   */
  bubble: (Said & { toward: number; drawn?: boolean }) | null = null;
  /** Found, or shown after a second miss: the number under the line, and a ring on it when shown. */
  tag: Said | null = null;
  goal = false;
  /** "+3" over the frog for a number found. */
  float: string | null = null;
  /** One dot a number: found, not found, the one now, or still to come (the hop track). */
  track: string[] = [];
  /** The last landing's ripples, and a found number's fly: fresh each time, so each plays from its start. */
  ripples: { mark: number }[] = [];
  flies: Fly[] = [];
  readonly rippleGapMs = RIPPLE_GAP_MS;
  /** "New best!" on the board, the moment the game passes the best kept from earlier games. */
  recordShown = false;

  /**
   * Springen (step 3a, 2026-12-12): the task, or null in mode A. Its keys;
   * the hops on this task; the trail they leave; and after a longer way,
   * the fewest way, dashed.
   */
  jump: Jump | null = null;
  readonly keys = JUMP_KEYS;
  jumpHops = 0;
  trail: Arc[] = [];
  way: Arc[] = [];

  readonly calm = prefersReducedMotion();
  /** Each number's dot so far: found, found in the fewest hops (Springen), or not found. */
  private outcomes: ('found' | 'star' | 'lost')[] = [];
  /** Springen's keys take presses, a moment after Start; apart from busy, so they are not dimmed. */
  private keysReady = false;
  private pressing = false;
  private timers: number[] = [];
  /** The showing's own, cleared at Start; in timers too, so leaving clears them. */
  private demoTimers: number[] = [];
  private bestBefore = 0;
  /** In Springen, the frog in the air, and the one press made then, played at the touchdown. */
  private airborne = false;
  private waiting: number | null = null;

  constructor(
    public languageService: LanguageService,
    private pulseService: FieldPulseService,
    private router: Router,
    private changes: ChangeDetectorRef,
    private progressService: ProgressService,
    private progressSync: ProgressSyncService,
    private avatarService: AvatarService,
    private soundService: SoundService
  ) {
    languageService.extend(BONUS_WORDS);
  }

  /** Only a finished round opens the game: without one there is nothing to play for. */
  ngOnInit() {
    this.level = levelFor(this.progressService.getHistory(), this.languageService.getLanguage());
    this.jump = playsJumps(this.level) ? firstJump() : null;
    this.game = this.jump ? jumpGame(this.jump) : newFrogGame(this.level);
    this.frogMark = this.game.frog;
    this.showAsked();
    if (!this.progressService.hasBonus()) {
      this.router.navigate(['/grade']);
    }
  }

  ngAfterViewInit() {
    this.fit();
    this.showHow();
    this.changes.detectChanges();
    // On a phone held sideways the board runs past the screen, and Start with it
    showWholeBoard(this.boardRef.nativeElement, BOARD_MARGIN);
  }

  ngOnDestroy() {
    this.timers.forEach(timer => clearTimeout(timer));
  }

  /** The board takes the screen's width and the height left below the points, as the other games' do. */
  fit() {
    const board = this.boardRef.nativeElement;
    this.width = this.boardWidth();
    const room = window.innerHeight - board.getBoundingClientRect().top - BOARD_MARGIN;
    this.height = Math.round(Math.min(Math.max(room, MIN_BOARD), this.width * FROG_SHAPE));
    this.layLine();
  }

  /**
   * Before Start the board follows every resize. Mid-game only a new width
   * refits it (2026-12-09: a phone turned mid-game letterboxed the line, so a
   * tap landed a mark or two off and the bubble left the frog). The game is
   * kept in marks, so the line is laid again where the finger is, and the
   * whole board brought on screen; a URL bar folding away changes only the
   * height and never moves the line. The width is compared as fit() draws
   * it, so a board under 240px is not refitted at every fold (2026-12-11).
   * Before Start the board, and Start, come on screen too (2026-12-11: a
   * phone turned before Start left Start below the screen).
   */
  @HostListener('window:resize')
  onResize() {
    if (this.started && this.boardWidth() === this.width) {
      return;
    }
    this.fit();
    this.changes.detectChanges();
    showWholeBoard(this.boardRef.nativeElement, BOARD_MARGIN);
  }

  get lineY(): number {
    return Math.round(this.height * LINE_AT);
  }

  /** Springen's key faces before Start (step 3b): their top, high in the sky above the bubble. */
  get pillTop(): number {
    return Math.max(8, this.lineY - 112);
  }

  /** The middle of a key after Start, as frog-jump.css lays the row: a quarter of the board less the gaps, at most 96, centred. */
  pillX(size: number): number {
    const key = Math.min(96, (this.width - 48) / 4);
    return (this.width - 4 * key - 24) / 2 + key / 2 + JUMP_KEYS.indexOf(size) * (key + 8);
  }

  /** Where a mark is across the board. */
  markX(mark: number): number {
    return LINE_END + (this.width - 2 * LINE_END) * mark / this.game.line.steps;
  }

  /** The mark nearest a finger, along the line. */
  markAt(x: number): number {
    const steps = this.game.line.steps;
    return Math.min(steps, Math.max(0, Math.round((x - LINE_END) / (this.width - 2 * LINE_END) * steps)));
  }

  /** Over a mark, kept in from the board's edges so a bubble at an end of the line is never cut off. */
  bubbleX(mark: number): number {
    return Math.min(this.width - 32, Math.max(32, this.markX(mark)));
  }

  /** A mark's number as the child's school writes it: 3,7 in Dutch and Spanish, 3.7 in English. */
  written(mark: number): string {
    return frogWritten(this.game.line, mark, this.languageService.getLanguage() === 'en' ? '.' : ',');
  }

  /** The bubble over the frog on a mark, its number written as the school does, pointing at no fly (2026-12-13). */
  private said(mark: number): Said & { toward: number } {
    return { mark, text: this.written(mark), toward: 0 };
  }

  /** A hop's time and height grow with how far it goes along the line. */
  hopTime(from: number, to: number): number {
    return Math.round(HOP_MS + HOP_LONG_MS * Math.abs(to - from) / this.game.line.steps);
  }

  arc(from: number, to: number): number {
    return Math.round(ARC_LOW + (ARC_HIGH - ARC_LOW) * Math.abs(to - from) / this.game.line.steps);
  }

  start() {
    if (this.started) {
      return;
    }
    // Spent as it starts: leaving half way does not buy another go
    if (!this.progressService.useBonus()) {
      this.router.navigate(['/grade']);
      return;
    }
    this.started = true;
    // The task first, so Springen's hop home takes its bubble away at the lift (step 3b, 2026-12-13)
    this.showAsked();
    const home = this.comeHome();
    if (this.jump) {
      this.after(Math.max(KEYS_AFTER_MS, home), () => this.keysReady = true);
    }
    this.bestBefore = bonusBest(this.progressService.ownerKey(SUMS_BEST_KEY), 'frog');
    showWholeBoard(this.boardRef.nativeElement, BOARD_MARGIN);
  }

  /**
   * The number asked, in the chip, and the track and the line it is on. In
   * Springen the frog's number over it, and the number to reach under the
   * line with a ring on its mark, from before Start; no trail yet.
   */
  showAsked() {
    this.layLine();
    if (this.jump) {
      const { frog, target } = this.game;
      this.chipShows('frog-jump-ask', this.written(target), '');
      this.bubble = this.said(frog);
      this.tag = { mark: target, text: this.written(target) };
      this.goal = true;
      this.jumpHops = 0;
      this.trail = [];
      this.way = [];
    } else {
      this.chipShows('frog-ask', this.written(this.game.target), '');
    }
    this.showTrack();
  }

  pressed(event: PointerEvent) {
    const chip = this.chipRef?.nativeElement;
    if (!this.started || this.ended || this.busy || this.jump || (chip && event.clientY < chip.getBoundingClientRect().bottom)) {
      return;
    }
    event.preventDefault();
    try {
      this.lineRef.nativeElement.setPointerCapture(event.pointerId);
    } catch {
      // A pointer already gone: the slide is followed on the board alone
    }
    this.pressing = true;
    this.aimAt(event);
  }

  moved(event: PointerEvent) {
    if (this.pressing) {
      this.aimAt(event);
    }
  }

  released(event: PointerEvent) {
    if (this.pressing) {
      this.pressing = false;
      this.aimAt(event);
      this.hop(this.aim as number);
    }
  }

  cancelled() {
    this.pressing = false;
    this.aim = null;
  }

  /** ← and → move the aim a mark, from the frog; Enter or Space hops there. */
  key(event: KeyboardEvent) {
    if (!this.started || this.ended || this.busy || this.jump) {
      return;
    }
    const way = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (way) {
      event.preventDefault();
      this.aim = Math.min(this.game.line.steps, Math.max(0, (this.aim ?? this.frogMark) + way));
    } else if ((event.key === 'Enter' || event.key === ' ') && this.aim !== null) {
      event.preventDefault();
      this.hop(this.aim);
    }
  }

  /** The frog hops to a mark, and lands when the hop is over; at once under reduced motion. */
  hop(mark: number) {
    this.aim = null;
    if (!this.started || this.ended || this.busy) {
      return;
    }
    const streak = this.game.streak;
    const { game, landed, points } = land(this.game, mark);
    if (landed === 'none') {
      return;
    }
    this.game = game;
    this.busy = true;
    this.bubble = null;
    this.float = null;
    this.leap(mark);
    this.onTouchdown(() => this.landed(mark, landed, points, streak));
  }

  /**
   * A key in Springen: a hop of its size. Pressed in the air, it waits for
   * the touchdown, one press only, so a quick child is never ignored and a
   * mashing one never overshoots by a queue.
   */
  press(size: number) {
    if (!this.started || this.ended || !this.jump || !this.keysReady) {
      return;
    }
    if (this.airborne) {
      this.waiting = this.waiting ?? size;
    } else if (!this.keyOff(size)) {
      this.jumpBy(size);
    }
  }

  /** A key that would take the frog off the line is off, and every key once the number is reached. */
  keyOff(size: number): boolean {
    const to = this.game.frog + size;
    return (this.busy && !this.airborne) || to < 0 || to > this.game.line.steps;
  }

  /** A key's face, with the true minus. */
  keyFace(size: number): string {
    return size < 0 ? `−${-size}` : `+${size}`;
  }

  /** A hop drawn above the line, as school draws one: higher for a ten. */
  arcPath(arc: Arc): string {
    const x1 = this.markX(arc.from);
    const x2 = this.markX(arc.to);
    return `M${x1} ${this.lineY} Q${(x1 + x2) / 2} ${this.lineY - trailLift(arc.to - arc.from)} ${x2} ${this.lineY}`;
  }

  /** Back to choosing what to play next. */
  done() {
    this.router.navigate(['/grade']);
  }

  private aimAt(event: PointerEvent) {
    const box = this.lineRef.nativeElement.getBoundingClientRect();
    this.aim = this.markAt((event.clientX - box.left) * this.width / box.width);
  }

  /** The board's width as drawn: the screen's, never under FROG_LEAST_WIDTH. */
  private boardWidth(): number {
    return Math.max(FROG_LEAST_WIDTH, Math.round(this.boardRef.nativeElement.clientWidth));
  }

  /**
   * The frog shows how on the child's own line, before Start: a finger
   * under a mark, the ring pressing on it, and the frog's own hop there,
   * landing with its rings and no sound; twice, then the finger and ring
   * rest on the first mark until Start. Under reduced motion only that
   * resting picture, with the frog at home. Started afresh each time, never
   * twice over.
   */
  private showHow() {
    this.stopShowing();
    this.drawnMark = null;
    if (this.jump) {
      this.showJumps(this.jump);
      return;
    }
    const marks = demoMarks(this.game);
    if (this.calm) {
      this.finger = this.demoAim = marks[0];
      return;
    }
    for (let hop = 0; hop < DEMO_HOPS; hop++) {
      const mark = marks[hop];
      const shown = DEMO_FIRST_MS + hop * DEMO_GAP_MS;
      this.demoAfter(shown, () => this.finger = mark);
      this.demoAfter(shown + DEMO_PRESS_MS, () => this.demoAim = mark);
      this.demoAfter(shown + DEMO_LIFT_MS, () => {
        this.finger = this.demoAim = null;
        this.spring(mark);
        this.drawnMark = mark;
        this.demoAfter(this.hopMs, () => this.ripple(mark));
      });
    }
    this.demoAfter(DEMO_FIRST_MS + DEMO_HOPS * DEMO_GAP_MS, () => this.finger = this.demoAim = marks[0]);
  }

  /**
   * Springen's own showing (step 3b, 2026-12-13), on 2b's timeline: the faces
   * of the two keys it presses above where the keys will come, the finger
   * pressing the ten and the frog's hop of ten, then the one; each touchdown
   * with its rings, its arc in the trail and the number in the bubble, for the
   * eyes only, and no sound. Then the finger rests under the ten. Under
   * reduced motion only that resting picture, with the frog at home.
   */
  private showJumps(jump: Jump) {
    const sizes = showingHops(jump);
    this.pills = [...sizes].sort((a, b) => a - b);
    this.trail = [];
    this.bubble = this.said(this.frogMark);
    if (this.calm) {
      this.finger = sizes[0];
      return;
    }
    // Home, and where each hop lands
    const marks = [this.frogMark, this.frogMark + sizes[0], this.frogMark + sizes[0] + sizes[1]];
    sizes.forEach((size, hop) => {
      const to = marks[hop + 1];
      const shown = DEMO_FIRST_MS + hop * DEMO_GAP_MS;
      this.demoAfter(shown, () => this.finger = size);
      this.demoAfter(shown + DEMO_PRESS_MS, () => this.demoAim = size);
      this.demoAfter(shown + DEMO_LIFT_MS, () => {
        this.finger = this.demoAim = null;
        this.bubble = null;
        this.leapBy(size);
        this.drawnMark = to;
        this.demoAfter(this.hopMs, () => {
          this.ripple(to);
          this.trail = [...this.trail, { from: marks[hop], to }];
          this.bubble = { ...this.said(to), drawn: true };
        });
      });
    });
    this.demoAfter(DEMO_FIRST_MS + DEMO_HOPS * DEMO_GAP_MS, () => this.finger = sizes[0]);
  }

  private stopShowing() {
    this.demoTimers.forEach(timer => clearTimeout(timer));
    this.demoTimers = [];
    this.finger = this.demoAim = null;
    this.ripples = [];
  }

  /**
   * At Start the showing goes at once, and a frog drawn away from home hops
   * back from where it is, silent and with no rings: Start's answer the
   * child can feel. It takes no press until it is down. In Springen a hop of
   * ten's time and height, the bubble back at the touchdown, and the keys
   * are not dimmed meanwhile: they wait for the time this returns (step 3b).
   */
  private comeHome(): number {
    this.stopShowing();
    let home = 0;
    if (this.drawnMark !== null && this.drawnMark !== this.frogMark) {
      if (this.jump) {
        this.bubble = null;
        this.leapBy(10);
        this.onTouchdown(() => this.bubble = this.said(this.frogMark));
        home = this.hopMs;
      } else {
        this.spring(this.frogMark);
        this.busy = true;
        this.onTouchdown(() => this.busy = false);
      }
    }
    this.drawnMark = null;
    return home;
  }

  /** Springen's hop: its time and height by its size, and counted. */
  private jumpBy(size: number) {
    const from = this.game.frog;
    const to = from + size;
    this.leapBy(size);
    this.jumpHops++;
    this.game = { ...this.game, frog: to };
    this.frogMark = to;
    this.bubble = null;
    this.busy = this.airborne = true;
    this.onTouchdown(() => this.jumpLanded(from, to));
  }

  /**
   * Down from a Springen hop: the plop and the rings, its arc in the trail,
   * and the frog's number over it; the number asked ends the task, and a
   * press still waiting goes with it. Otherwise the waiting press hops on.
   */
  private jumpLanded(from: number, to: number) {
    this.airborne = false;
    this.trail = [...this.trail, { from, to }];
    this.touchdown(to);
    const waiting = this.waiting;
    this.waiting = null;
    if (to === this.game.target) {
      this.reachJump(to);
      return;
    }
    this.bubble = this.said(to);
    this.busy = false;
    if (waiting !== null) {
      this.press(waiting);
    }
  }

  /**
   * The number reached in Springen: the fly, the chime and the points as a
   * found number's. The fewest hops: a star, and on. More: a point, then
   * "it can be done in 6" and the fewest way dashed in place of the child's
   * trail, a little longer, so the child wants to try it. Never a miss.
   */
  private reachJump(mark: number) {
    const jump = this.jump as Jump;
    const streak = this.game.streak;
    const least = fewest(jump);
    const { game, points, star } = reach(this.game, this.jumpHops, least);
    this.game = game;
    this.outcomes.push(star ? 'star' : 'found');
    this.showTrack();
    this.goal = false;
    this.points = game.points;
    this.float = star ? `⭐ +${points}` : `+${points}`;
    this.chipShows('', this.written(mark), 'right');
    this.catchFly(mark, points, streak);
    if (star) {
      this.after(REVEAL_RIGHT * 1000, () => this.next());
      return;
    }
    this.after(REVEAL_RIGHT * 1000, () => {
      this.chipShows('frog-jump-fewer', String(least), 'right');
      this.trail = [];
      let at = jump.from - this.game.line.from;
      this.way = fewestWay(jump).map(size => ({ from: at, to: at += size }));
    });
    this.after(WAY_NEXT_MS, () => this.next());
  }

  /** A fresh leap with a key's time and height, the showing's and the hop home's too. */
  private leapBy(size: number) {
    this.hopMs = jumpMs(size);
    this.arcPx = jumpArc(size);
    this.hops++;
  }

  private leap(to: number) {
    this.spring(to);
    this.frogMark = to;
  }

  /** A hop's time and height, from where the frog is drawn, and a fresh leap. */
  private spring(to: number) {
    const from = this.drawnMark ?? this.frogMark;
    this.hopMs = this.hopTime(from, to);
    this.arcPx = this.arc(from, to);
    this.hops++;
  }

  /** When the hop just leapt is over; at once under reduced motion, where the frog does not fly. */
  private onTouchdown(then: () => void) {
    if (this.calm) {
      then();
    } else {
      this.after(this.hopMs, then);
    }
  }

  /**
   * Every landing, the frog's own hop too, has a body and a sound, and never
   * says "wrong" (step 2a, 2026-12-10): a soft plop, the one Ballonnen gives
   * a balloon that was not the answer, and two rings spreading from the
   * mark.
   */
  private touchdown(mark: number) {
    this.soundService.playPop();
    this.ripple(mark);
  }

  /** The two rings, none under reduced motion, where the frog on its pad says it. */
  private ripple(mark: number) {
    if (!this.calm) {
      const ripple = { mark };
      this.ripples = [ripple];
      this.after(RIPPLE_MS + RIPPLE_GAP_MS, () => this.ripples = this.ripples.filter(shown => shown !== ripple));
    }
  }

  /**
   * Where the frog came down. The number: points, and a fly the frog snaps
   * out of the air on the side facing the line's middle, the chime at the
   * catch (2026-12-10: the reward was only a green chip and a "+2"), with
   * its number under the line. A first miss: the number landed on, above
   * the frog, and a chevron towards the one asked. A second: the right
   * mark and its number, and the frog hops there by itself.
   */
  private landed(mark: number, landed: Landed, points: number, streak: number) {
    const target = this.game.target;
    this.touchdown(mark);
    if (landed !== 'right') {
      this.bubble = { mark, text: this.written(mark), toward: target > mark ? 1 : -1 };
    }
    if (landed === 'miss') {
      this.busy = false;
      return;
    }
    this.outcomes.push(landed === 'right' ? 'found' : 'lost');
    this.tag = { mark: target, text: this.written(target) };
    this.showTrack();
    if (landed === 'given') {
      this.goal = true;
      this.chipShows('frog-goes-here', this.written(target), 'missed');
      this.after(GIVE_MS, () => {
        this.bubble = null;
        this.leap(target);
        this.onTouchdown(() => this.touchdown(target));
      });
      this.after(REVEAL_MISSED * 1000, () => this.next());
      return;
    }
    this.points = this.game.points;
    this.float = `+${points}`;
    this.chipShows('', this.written(target), 'right');
    this.catchFly(mark, points, streak);
    this.after(REVEAL_RIGHT * 1000, () => this.next());
  }

  /** A found number's buzz, pulse and fly, the chime at the catch, and passing the best (step 2a). */
  private catchFly(mark: number, points: number, streak: number) {
    this.soundService.vibrate(POINT_BUZZ);
    this.pulseService.pulse(HIT_PULSE);
    const box = this.boardRef.nativeElement.getBoundingClientRect();
    this.pulseService.tap(box.left + this.markX(mark), box.top + this.lineY);
    this.flies = [{ mark, way: mark <= this.game.line.steps / 2 ? 1 : -1 }];
    // Not on the tenth number: the end card says it
    const record = passesBest(this.bestBefore, this.game.points - points, this.game.points) && !frogDone(this.game);
    this.after(CATCH_MS, () => {
      this.soundService.playStar(Math.min(4, streak));
      if (record) {
        this.celebrateBest();
      }
    });
    this.after(FLY_MS, () => this.flies = []);
  }

  /**
   * The moment the game passes this child's best, as in the other three
   * games: "New best!" on the board for a moment, a chime, a swell of the
   * field and a right answer's double buzz. It praises the game, never the
   * child. Below the line here, where nothing else of the frog's is.
   */
  private celebrateBest() {
    this.recordShown = true;
    this.pulseService.pulse(RECORD_PULSE);
    this.soundService.playStar(3);
    this.soundService.vibrate(END_BUZZ);
    this.after(RECORD_SHOW_MS, () => this.recordShown = false);
  }

  /** The next number, or the end after the tenth. */
  private next() {
    this.tag = null;
    this.goal = false;
    this.bubble = null;
    this.float = null;
    this.flies = [];
    if (frogDone(this.game)) {
      this.end();
      return;
    }
    if (this.jump) {
      // From where the frog stands: its number kept, the line laid again, and the frog slides to it
      this.jump = nextJump(this.jump.to);
      this.game = onJump(this.game, this.jump);
      this.frogMark = this.game.frog;
    } else {
      this.game = askNext(this.game);
    }
    this.busy = false;
    this.showAsked();
  }

  /** The game's XP, paid once as it ends, and kept like a round's; its best kept with the other games' bests. */
  private end() {
    this.ended = true;
    this.xpWon = bonusXp(this.points);
    this.progressService.addXp(this.xpWon);
    const record = recordBonusBest(this.progressService.ownerKey(SUMS_BEST_KEY), 'frog', this.points);
    this.best = record.best;
    this.newBest = record.beaten;
    this.avatarService.refresh();
    this.progressSync.push().subscribe();
    this.pulseService.pulse(END_PULSE);
    if (this.points > 0) {
      this.soundService.playSuccess();
      this.soundService.vibrate(END_BUZZ);
    }
  }

  /**
   * The chip's words round the number: "Spring naar 13", "13 hoort hier", or "✓ 13" with no key; in
   * Springen "Spring van 38 naar 65", the frog's number written in the words, and "Het kan ook in 6 sprongen".
   */
  private chipShows(key: TranslationKeys | '', shown: string, state: '' | 'right' | 'missed') {
    const words = key ? this.languageService.translate(key).replace('{a}', this.written(this.game.frog)) : '';
    const [before, after] = key ? words.split('{n}') : ['✓ ', ''];
    this.chips = [[before, shown, after || '']];
    this.chipState = state;
  }

  private showTrack() {
    const now = this.started && !this.ended ? this.outcomes.length : -1;
    this.track = Array.from({ length: FROG_NUMBERS }, (_, i) =>
      i < this.outcomes.length ? this.outcomes[i] : i === now ? 'now' : '');
  }

  /** The marks; in Springen only the tens and fives, as ones at 4px would be a comb. */
  private layLine() {
    const { steps, labelled } = this.game.line;
    this.marks = Array.from({ length: steps + 1 }, (_, mark) =>
      ({ x: this.markX(mark), size: labelled.indexOf(mark) >= 0 ? 16 : mark % 5 === 0 ? 12 : 8 }))
      .filter(mark => !this.jump || mark.size > 8);
    this.labels = labelled.map(mark => ({ mark, text: this.written(mark) }));
  }

  private after(ms: number, then: () => void): number {
    const timer = window.setTimeout(then, ms);
    this.timers.push(timer);
    return timer;
  }

  private demoAfter(ms: number, then: () => void) {
    this.demoTimers.push(this.after(ms, then));
  }
}
