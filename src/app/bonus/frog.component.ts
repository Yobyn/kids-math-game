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
import { GameLevel, REVEAL_MISSED, REVEAL_RIGHT } from './game-sums';
import { levelFor } from './game-level';
import { FROG_NUMBERS, FrogGame, Landed, askNext, frogDone, frogWritten, land, newFrogGame } from './frog-hop';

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
  styleUrls: ['./bonus.component.css', './game-sum.css', './frog.component.css']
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
   * slider reads, so a screen reader hears nothing move.
   */
  drawnMark: number | null = null;
  finger: number | null = null;
  demoAim: number | null = null;

  /** The asked number's chip: the words before the number, the number, the words after; one, fresh each time. */
  chips: string[][] = [];
  chipState: '' | 'right' | 'missed' = '';
  /** After a miss, the number landed on, above the frog, and which way the asked one is: +1 to the right, −1 to the left. */
  bubble: (Said & { toward: number }) | null = null;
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

  readonly calm = prefersReducedMotion();
  /** Each number's outcome so far: found or not. */
  private outcomes: boolean[] = [];
  private pressing = false;
  private timers: number[] = [];
  /** The showing's own, cleared at Start; in timers too, so leaving clears them. */
  private demoTimers: number[] = [];
  private bestBefore = 0;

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
    this.game = newFrogGame(this.level);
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
    this.comeHome();
    this.bestBefore = bonusBest(this.progressService.ownerKey(SUMS_BEST_KEY), 'frog');
    this.showAsked();
    showWholeBoard(this.boardRef.nativeElement, BOARD_MARGIN);
  }

  /** The number asked, in the chip, and the track and the line it is on. */
  showAsked() {
    this.layLine();
    this.chipShows('frog-ask', this.game.target, '');
    this.showTrack();
  }

  pressed(event: PointerEvent) {
    const chip = this.chipRef?.nativeElement;
    if (!this.started || this.ended || this.busy || (chip && event.clientY < chip.getBoundingClientRect().bottom)) {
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
    if (!this.started || this.ended || this.busy) {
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

  private stopShowing() {
    this.demoTimers.forEach(timer => clearTimeout(timer));
    this.demoTimers = [];
    this.finger = this.demoAim = null;
    this.ripples = [];
  }

  /**
   * At Start the showing goes at once, and a frog drawn away from home hops
   * back from where it is, silent and with no rings: Start's answer the
   * child can feel. It takes no press until it is down.
   */
  private comeHome() {
    this.stopShowing();
    if (this.drawnMark !== null && this.drawnMark !== this.frogMark) {
      this.spring(this.frogMark);
      this.busy = true;
      this.onTouchdown(() => this.busy = false);
    }
    this.drawnMark = null;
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
    this.outcomes.push(landed === 'right');
    this.tag = { mark: target, text: this.written(target) };
    this.showTrack();
    if (landed === 'given') {
      this.goal = true;
      this.chipShows('frog-goes-here', target, 'missed');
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
    this.chipShows('', target, 'right');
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
    this.after(REVEAL_RIGHT * 1000, () => this.next());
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
    this.game = askNext(this.game);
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

  /** The chip's words round the number: "Spring naar 13", "13 hoort hier", or "✓ 13" with no key. */
  private chipShows(key: TranslationKeys | '', mark: number, state: '' | 'right' | 'missed') {
    const [before, after] = key ? this.languageService.translate(key).split('{n}') : ['✓ ', ''];
    this.chips = [[before, this.written(mark), after || '']];
    this.chipState = state;
  }

  private showTrack() {
    const now = this.started && !this.ended ? this.outcomes.length : -1;
    this.track = Array.from({ length: FROG_NUMBERS }, (_, i) =>
      i < this.outcomes.length ? (this.outcomes[i] ? 'found' : 'lost') : i === now ? 'now' : '');
  }

  private layLine() {
    const { steps, labelled } = this.game.line;
    this.marks = Array.from({ length: steps + 1 }, (_, mark) =>
      ({ x: this.markX(mark), size: labelled.indexOf(mark) >= 0 ? 16 : mark % 5 === 0 ? 12 : 8 }));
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
