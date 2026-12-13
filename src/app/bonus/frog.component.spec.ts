import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FROG_SHAPE, FrogComponent, GIVE_MS, HOP_LONG_MS, HOP_MS, KEYS_AFTER_MS, LINE_AT, demoMarks, fewestWay, firstJump, onJump } from './frog.component';
import { FROG_NUMBERS, FrogGame, FrogLine, newFrogGame } from './frog-hop';
import { BOARD_MARGIN, END_PULSE, HIT_PULSE, MIN_BOARD } from './bonus.component';
import { scrollToShow } from './board-view';
import { END_BUZZ, POINT_BUZZ, RECORD_PULSE, RECORD_SHOW_MS } from './game-feel';
import { REVEAL_MISSED, REVEAL_RIGHT, rightPoints } from './game-sums';
import { FieldPulseService } from '../services/field-pulse.service';
import { ProgressService } from '../services/progress.service';
import { SoundService } from '../services/sound.service';
import { Language } from '../services/language.service';
import { AvatarService } from '../services/avatar.service';
import { bonusXp } from '../levels/level-curve';
import { SUMS_BEST_KEY, bonusBest, recordBonusBest } from './bonus-best';

const LINE_0_20: FrogLine = { from: 0, step: 1, steps: 20, labelled: [0, 10, 20], places: 0 };
const TENTHS_3_4: FrogLine = { from: 30, step: 1, steps: 10, labelled: [0, 10], places: 1 };
const LONGEST_HOP = HOP_MS + HOP_LONG_MS;
/**
 * The landing's timings as design brief 38 gives them (2026-12-10), written
 * here rather than imported, so a changed constant is seen: the chime at the
 * catch, the fly's life, a ripple ring's life and the second ring's lag.
 */
const CATCH = 210;
const FLY = 420;
const RIPPLE = 500;
const RIPPLE_GAP = 120;
/** One frame, after which what has gone must be gone. */
const FRAME = 16;
/**
 * The frog showing how before Start as design brief 39 gives it (2026-12-11),
 * written here for the same reason: the first finger, the ring on its mark,
 * the finger lifting as the frog hops, the next finger, and the rest.
 */
const SHOW_FINGER = 800;
const SHOW_PRESS = 400;
const SHOW_LIFT = 800;
const SHOW_GAP = 2200;
const SHOW_REST = SHOW_FINGER + 2 * SHOW_GAP;
const BELOW_NOUGHT: FrogLine = { from: -10, step: 1, steps: 20, labelled: [0, 10, 20], places: 0 };
const TO_10000: FrogLine = { from: 0, step: 1000, steps: 10, labelled: [0, 10], places: 0 };

/** The same draws every run (mulberry32, as frog-hop.spec.ts draws its games). */
function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Whether two boxes on screen share no point. */
function apart(a: DOMRect, b: DOMRect): boolean {
  return a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
}

/** A theme token as the browser draws it, to compare with a drawn colour. */
function token(name: string): string {
  const probe = document.createElement('div');
  probe.style.color = `var(${name})`;
  document.body.appendChild(probe);
  const colour = getComputedStyle(probe).color;
  probe.remove();
  return colour;
}

/** Every text the page shows, one per text node: what a child can read. */
function textsShown(root: HTMLElement): string[] {
  const texts: string[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = (walker.currentNode.textContent || '').trim();
    if (text) {
      texts.push(text);
    }
  }
  return texts;
}

/** Every text a screen reader reads, one per text node: what is shown, less what is aria-hidden. */
function textsRead(root: Element): string[] {
  const texts: string[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = (walker.currentNode.textContent || '').trim();
    if (text && !walker.currentNode.parentElement!.closest('[aria-hidden="true"]')) {
      texts.push(text);
    }
  }
  return texts;
}

describe('FrogComponent, Kikkersprong (Yobyn, 2026-12-07)', () => {
  let fixture: ComponentFixture<FrogComponent>;
  let component: FrogComponent;
  let pulses: FieldPulseService;
  let sounds: SoundService;
  let router: Router;
  let calm = false;

  async function open(language = 'nl', grade = 1) {
    localStorage.clear();
    localStorage.setItem('language', language);
    localStorage.setItem('roundHistory:guest', JSON.stringify([{ correctAnswers: 8, total: 10, percentage: 80, score: 80, grade, difficulty: 'medium', date: new Date().toISOString() }]));
    // A finished round's bonus game, as the result screen leaves it
    new ProgressService().grantBonus('frog');
    if (calm) {
      spyOn(window, 'matchMedia').and.callFake(query => ({ matches: query === '(prefers-reduced-motion: reduce)' } as MediaQueryList));
    }
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule, HttpClientTestingModule],
      declarations: [FrogComponent]
    }).compileComponents();
    jasmine.clock().install();
    fixture = TestBed.createComponent(FrogComponent);
    component = fixture.componentInstance;
    pulses = TestBed.inject(FieldPulseService);
    spyOn(pulses, 'pulse').and.callThrough();
    spyOn(pulses, 'tap').and.callThrough();
    sounds = TestBed.inject(SoundService);
    spyOn(sounds, 'playStar');
    spyOn(sounds, 'playTap');
    spyOn(sounds, 'playPop');
    spyOn(sounds, 'playSuccess');
    spyOn(sounds, 'vibrate');
    router = TestBed.inject(Router);
    spyOn(router, 'navigate');
    fixture.detectChanges();
  }

  afterEach(() => {
    component?.ngOnDestroy();
    jasmine.clock().uninstall();
    localStorage.clear();
    window.scrollTo(0, 0);
    calm = false;
  });

  const el = () => fixture.nativeElement as HTMLElement;
  const q = (selector: string) => el().querySelector(selector) as HTMLElement;
  const svg = () => q('svg.frog-board') as unknown as SVGSVGElement;

  /** Started, on a line and a number the test chooses. */
  function playOn(line: FrogLine, target: number, at: Partial<FrogGame> = {}) {
    component.start();
    component.game = { ...component.game, line, frog: 0, target, missed: 0, ...at };
    component.frogMark = component.game.frog;
    component.showAsked();
    fixture.detectChanges();
  }

  /** Across the screen, the middle of what is drawn. */
  function centreX(drawn: Element): number {
    const box = drawn.getBoundingClientRect();
    return box.left + box.width / 2;
  }

  /**
   * A finger on a mark where it is drawn, at a height on the board (from its top).
   * Aimed at the drawn mark, not through the component's own sums, so a drawing
   * that has moved under the finger is seen (2026-12-09).
   */
  function finger(type: string, mark: number, y: number) {
    const x = centreX(el().querySelectorAll('.frog-mark')[mark]);
    const box = svg().getBoundingClientRect();
    svg().dispatchEvent(new PointerEvent(type, { clientX: x, clientY: box.top + y, pointerId: 1, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  }

  function settle(ms = LONGEST_HOP) {
    jasmine.clock().tick(ms);
    fixture.detectChanges();
  }

  /** Hops, and stops the clock at the moment the frog comes down. */
  function hopTo(mark: number) {
    component.hop(mark);
    fixture.detectChanges();
    settle(component.hopMs);
  }

  const all = (selector: string) => Array.from(el().querySelectorAll(selector)) as HTMLElement[];
  /** How many screen px a unit of the board's drawing is. */
  const scale = () => svg().getBoundingClientRect().width / component.width;
  /**
   * Where the frog sits across the screen, from its mark: its slide is a CSS
   * transition the test's clock does not move, so its drawn box lags behind.
   */
  const frogX = () => svg().getBoundingClientRect().left + component.markX(component.frogMark) * scale();

  /**
   * Showing how before Start (step 2b, 2026-12-11), read from what is drawn.
   * Where the frog is drawn across the board, in its units: its transform,
   * which the slide eases towards.
   */
  const drawnFrogX = () => parseFloat(/translate\((-?[\d.]+)px/.exec(q('.frog').style.transform)![1]);
  const hopping = () => q('.frog-arc').classList.contains('hopping');
  const markOnScreen = (mark: number) => svg().getBoundingClientRect().left + component.markX(mark) * scale();
  const lineOnScreen = () => svg().getBoundingClientRect().top + component.lineY * scale();
  const nothingShowing = () => q('.frog-finger') === null && q('.frog-aim') === null;
  const startButton = () => q('.bonus-card .bonus-button') as HTMLButtonElement;

  /** One 👆, for the eyes only, just under the line and across within 8px of the mark. */
  function fingerUnder(mark: number, when: string) {
    const fingers = all('.frog-finger');
    expect(fingers.length).withContext(`one finger ${when}`).toBe(1);
    fingers.forEach(shown => {
      expect(shown.textContent!.trim()).toBe('👆');
      expect(shown.getAttribute('aria-hidden')).toBe('true');
      expect(Math.abs(centreX(shown) - markOnScreen(mark))).withContext(`finger off mark ${mark} ${when}`).toBeLessThanOrEqual(8);
      expect(shown.getBoundingClientRect().top).withContext(`finger under the line ${when}`).toBeGreaterThan(lineOnScreen());
    });
  }

  /** The aim's ring and arrow, on the mark. */
  function ringOn(mark: number, when: string) {
    const rings = all('.frog-aim');
    expect(rings.length).withContext(`one ring ${when}`).toBe(1);
    rings.forEach(ring => expect(Math.abs(centreX(ring) - markOnScreen(mark))).withContext(`ring off mark ${mark} ${when}`).toBeLessThan(2));
  }

  describe('as it opens', () => {
    beforeEach(() => open());

    it('says how to play and waits for Start, with the line and the frog on the board and no 3-2-1', () => {
      expect(q('h1').textContent).toContain('Kikkersprong');
      expect(q('.bonus-card').textContent).toContain('Tik op de lijn waar het getal hoort. De kikker springt erheen!');
      expect(q('.frog')).not.toBeNull();
      expect(el().querySelectorAll('.frog-mark').length).toBe(component.game.line.steps + 1);
      expect(component.frogMark).toBe(0);
      component.start();
      fixture.detectChanges();
      expect(q('.bonus-countdown')).toBeNull();
      expect(q('.bonus-card')).toBeNull();
      expect(q('.bonus-sum').textContent).toContain('Spring naar');
    });

    it('draws the line for the child\'s groep, with the frog on its left end', () => {
      // groep 3: 0 to 20, with 0, 10 and 20 written
      expect(component.game.line).toEqual(LINE_0_20);
      expect(textsShown(q('svg.frog-board'))).toEqual(['0', '10', '20']);
      const frog = q('.frog').getBoundingClientRect();
      const box = svg().getBoundingClientRect();
      expect(Math.abs(frog.left + frog.width / 2 - (box.left + component.markX(0)))).toBeLessThan(2);
    });

    it('spends the game at Start: leaving half way does not buy another go', () => {
      component.start();
      expect(component.started).toBeTrue();
      expect(TestBed.inject(ProgressService).hasBonus()).toBeFalse();
    });

    it('sends a child without a finished round to the grades, as it opens and at Start', () => {
      localStorage.removeItem('bonus:guest');
      component.ngOnInit();
      expect(router.navigate).toHaveBeenCalledWith(['/grade']);
      (router.navigate as jasmine.Spy).calls.reset();
      component.start();
      expect(component.started).toBeFalse();
      expect(router.navigate).toHaveBeenCalledWith(['/grade']);
    });

    it('shows a hop track of ten dots, counted for a screen reader', () => {
      component.start();
      fixture.detectChanges();
      const track = q('.frog-track');
      expect(track.getAttribute('role')).toBe('img');
      expect(track.querySelectorAll('.frog-dot').length).toBe(FROG_NUMBERS);
      expect(track.getAttribute('aria-label')).toBe('0 van 10 getallen');
      expect(track.querySelectorAll('.frog-dot.now').length).toBe(1);
      expect(q('.bonus-heart')).toBeNull();
    });

    it('is a slider a keyboard and a screen reader can use, with its own name', () => {
      const board = svg();
      expect(board.getAttribute('role')).toBe('slider');
      expect(board.getAttribute('tabindex')).toBe('0');
      expect(board.getAttribute('aria-label')).toBe('De getallenlijn met de kikker');
    });

    it('brings the whole board, and Start, on screen as the game opens and at Start', () => {
      const board = q('.bonus-board');
      spyOn(board, 'getBoundingClientRect').and.returnValue({ top: 162, bottom: window.innerHeight + 82 } as DOMRect);
      const scroll = spyOn(window, 'scrollBy');
      component.ngAfterViewInit();
      expect(scroll).toHaveBeenCalledOnceWith(0, 82 + BOARD_MARGIN);
      scroll.calls.reset();
      component.start();
      expect(scroll).toHaveBeenCalledOnceWith(0, 82 + BOARD_MARGIN);
    });
  });

  describe('aiming', () => {
    beforeEach(async () => {
      await open();
      playOn(LINE_0_20, 13);
    });

    it('lands the frog on the mark under a tap, anywhere on the board below the asked number', () => {
      const chip = q('.bonus-sum').getBoundingClientRect();
      const box = svg().getBoundingClientRect();
      const below = chip.bottom - box.top + 4;
      [[7, below], [4, component.height * LINE_AT], [16, component.height - 4]].forEach(([mark, y], i) => {
        // each try a fresh number, so every landing counts
        component.game = { ...component.game, target: 13, missed: 0, settled: i };
        finger('pointerdown', mark, y);
        finger('pointerup', mark, y);
        settle();
        expect(component.frogMark).withContext(`mark ${mark}`).toBe(mark);
        expect(component.game.frog).toBe(mark);
      });
    });

    it('aims with a ring that slides from mark to mark, and hops where the finger lets go', () => {
      const y = component.height - 30;
      finger('pointerdown', 5, y);
      expect(component.aim).toBe(5);
      const ring = () => q('.frog-aim').getBoundingClientRect();
      const box = svg().getBoundingClientRect();
      expect(Math.abs(ring().left + ring().width / 2 - (box.left + component.markX(5)))).toBeLessThan(2);
      finger('pointermove', 6, y);
      finger('pointermove', 7, y);
      finger('pointermove', 8, y);
      expect(component.aim).toBe(8);
      expect(Math.abs(ring().left + ring().width / 2 - (box.left + component.markX(8)))).toBeLessThan(2);
      // the frog has not moved while aiming
      expect(component.frogMark).toBe(0);
      finger('pointerup', 8, y);
      settle();
      expect(component.frogMark).toBe(8);
      expect(component.aim).toBeNull();
    });

    it('never shows the number aimed at before the frog lands, though a screen reader hears it', () => {
      finger('pointerdown', 7, component.height - 30);
      finger('pointermove', 8, component.height - 30);
      expect(textsShown(el())).not.toContain('8');
      expect(svg().getAttribute('aria-valuetext')).toBe('8');
      finger('pointermove', 6, component.height - 30);
      expect(textsShown(el())).not.toContain('6');
      expect(svg().getAttribute('aria-valuetext')).toBe('6');
    });

    it('moves the aim with the arrow keys and hops with Enter or Space', () => {
      const key = (name: string) => {
        svg().dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
        fixture.detectChanges();
      };
      key('ArrowRight');
      key('ArrowRight');
      key('ArrowRight');
      key('ArrowLeft');
      key('ArrowRight');
      expect(component.aim).toBe(3);
      expect(textsShown(el())).not.toContain('3');
      key('Enter');
      settle();
      expect(component.frogMark).toBe(3);
      // From where the frog sits now
      key('ArrowRight');
      expect(component.aim).toBe(4);
      key(' ');
      settle();
      settle(GIVE_MS);
      expect(component.game.settled).toBe(1);
      expect(component.frogMark).toBe(13);
    });

    it('does nothing for a release on the frog\'s own mark, and spends no try', () => {
      finger('pointerdown', 0, component.height - 30);
      finger('pointerup', 0, component.height - 30);
      settle();
      expect(component.game.missed).toBe(0);
      expect(component.aim).toBeNull();
      expect(sounds.playTap).not.toHaveBeenCalled();
    });

    it('ignores taps while the frog is in the air', () => {
      component.hop(4);
      fixture.detectChanges();
      component.hop(9);
      finger('pointerdown', 11, component.height - 30);
      finger('pointerup', 11, component.height - 30);
      settle();
      expect(component.frogMark).toBe(4);
      expect(component.game.missed).toBe(1);
    });

    it('takes a little longer, and leaps higher, for a long hop', () => {
      expect(component.hopTime(0, 1)).toBeGreaterThanOrEqual(HOP_MS);
      expect(component.hopTime(0, 20)).toBe(HOP_MS + HOP_LONG_MS);
      expect(component.arc(0, 1)).toBeGreaterThanOrEqual(24);
      expect(component.arc(0, 20)).toBe(56);
      expect(component.arc(0, 20)).toBeGreaterThan(component.arc(0, 3));
    });
  });

  describe('when the frog lands', () => {
    beforeEach(async () => {
      await open();
      playOn(LINE_0_20, 13);
    });

    it('scores a first-try landing on the number as the other games do, with a chime, a tick and the field', () => {
      component.hop(13);
      settle();
      expect(component.points).toBe(rightPoints(0));
      settle(CATCH);
      expect(sounds.playStar).toHaveBeenCalledWith(0);
      expect(sounds.vibrate).toHaveBeenCalledWith(POINT_BUZZ);
      expect(pulses.pulse).toHaveBeenCalledWith(HIT_PULSE);
      expect(pulses.tap).toHaveBeenCalled();
      expect(q('.frog-float').textContent).toContain('+2');
      const chip = q('.bonus-sum');
      expect(chip.classList).toContain('right');
      expect(chip.textContent!.replace(/\s+/g, ' ').trim()).toBe('✓ 13');
      expect(q('.frog-tag').textContent!.trim()).toBe('13');
      expect(q('.frog-dot.found')).not.toBeNull();
      // the next number after REVEAL_RIGHT, with more for the next in a row
      settle(REVEAL_RIGHT * 1000);
      expect(component.game.target).not.toBe(13);
      expect(q('.bonus-sum').classList).not.toContain('right');
      const next = component.game.target;
      component.hop(next);
      settle();
      expect(component.points).toBe(rightPoints(0) + rightPoints(1));
      settle(CATCH);
      expect(sounds.playStar).toHaveBeenCalledWith(1);
    });

    it('says where the frog landed after a first miss, above it, with a chevron towards the number and no buzz', () => {
      component.hop(9);
      settle();
      const bubble = q('.frog-bubble');
      expect(bubble.getAttribute('role')).toBe('status');
      expect(bubble.getAttribute('aria-label')).toBe('Hier is 9');
      expect(bubble.textContent!.trim()).toBe('9');
      expect(centreX(q('.frog-chevron'))).toBeGreaterThan(frogX());
      // seen, not read out: the slider's content was heard as "0 10 20 ‹"
      expect(q('.frog-chevron').getAttribute('aria-hidden')).toBe('true');
      // above the frog; the line's numbers are below it
      expect(bubble.getBoundingClientRect().bottom).toBeLessThanOrEqual(q('.frog').getBoundingClientRect().top + 1);
      expect(sounds.playPop).toHaveBeenCalled();
      expect(sounds.vibrate).not.toHaveBeenCalled();
      expect(sounds.playStar).not.toHaveBeenCalled();
      expect(q('.bonus-heart')).toBeNull();
      expect(component.points).toBe(0);
      expect(q('.bonus-sum').textContent).toContain('Spring naar');
      expect(q('.bonus-sum').textContent).toContain('13');
      // from there, found: 1 point
      component.hop(13);
      settle();
      expect(component.points).toBe(1);
      expect(q('.frog-bubble')).toBeNull();
    });

    it('points the chevron back when the number is the other way', () => {
      component.game = { ...component.game, target: 3 };
      component.hop(9);
      settle();
      expect(centreX(q('.frog-chevron'))).toBeLessThan(frogX());
    });

    it('shows the right mark after a second miss, and the frog hops there by itself, scoring nothing', () => {
      component.hop(9);
      settle();
      component.hop(15);
      settle();
      const chip = q('.bonus-sum');
      expect(chip.classList).toContain('missed');
      expect(chip.textContent!.replace(/\s+/g, ' ').trim()).toBe('13 hoort hier');
      expect(q('.frog-goal')).not.toBeNull();
      expect(q('.frog-tag').textContent!.trim()).toBe('13');
      // the mark is shown: no chevron to point at it
      expect(q('.frog-bubble').textContent!.trim()).toBe('15');
      expect(q('.frog-chevron')).toBeNull();
      expect(component.frogMark).toBe(15);
      settle(GIVE_MS);
      expect(component.frogMark).toBe(13);
      expect(component.points).toBe(0);
      expect(component.game.streak).toBe(0);
      settle(REVEAL_MISSED * 1000);
      expect(component.game.settled).toBe(1);
      expect(component.game.target).not.toBe(13);
      expect(q('.frog-dot.lost')).not.toBeNull();
      expect(q('.frog-dot.found')).toBeNull();
    });

    it('puts the landed number above the frog and the right number below the line, so they never meet', () => {
      component.hop(12);
      settle();
      component.hop(14);
      settle();
      const bubble = q('.frog-bubble').getBoundingClientRect();
      const tag = q('.frog-tag').getBoundingClientRect();
      const box = svg().getBoundingClientRect();
      expect(bubble.bottom).toBeLessThan(box.top + component.height * LINE_AT);
      expect(tag.top).toBeGreaterThan(box.top + component.height * LINE_AT);
    });

    it('makes the number asked bold and at least 1.6 times the words round it, and the line\'s numbers at least 15px', () => {
      const chip = q('.bonus-sum');
      const number = chip.querySelector('.frog-number') as HTMLElement;
      expect(number.textContent!.trim()).toBe('13');
      const words = parseFloat(getComputedStyle(chip).fontSize);
      expect(parseFloat(getComputedStyle(number).fontSize) / words).toBeGreaterThanOrEqual(1.6);
      expect(Number(getComputedStyle(number).fontWeight)).toBeGreaterThanOrEqual(700);
      el().querySelectorAll('.frog-written').forEach(text => expect(parseFloat(getComputedStyle(text).fontSize)).toBeGreaterThanOrEqual(15));
    });
  });

  describe('the landing (step 2a, 2026-12-10)', () => {
    beforeEach(() => open());

    /** The two rings, each centred on the mark where the frog came down, on the line. */
    function ringsOn(mark: number) {
      const rings = all('.frog-ripple');
      expect(rings.length).withContext(`rings at mark ${mark}`).toBe(2);
      const box = svg().getBoundingClientRect();
      rings.forEach(ring => {
        const drawn = ring.getBoundingClientRect();
        expect(Math.abs(drawn.left + drawn.width / 2 - (box.left + component.markX(mark) * scale()))).withContext('across').toBeLessThan(1);
        expect(Math.abs(drawn.top + drawn.height / 2 - (box.top + component.lineY * scale()))).withContext('down').toBeLessThan(1);
      });
    }

    const noFly = () => q('.frog-fly') === null && q('.frog-tongue') === null;

    it('plops once as the frog comes down on every landing, with rings at the mark, and never ticks', () => {
      playOn(LINE_0_20, 13);
      // a first miss
      component.hop(9);
      fixture.detectChanges();
      settle(component.hopMs - 1);
      expect(sounds.playPop).not.toHaveBeenCalled();
      expect(q('.frog-ripple')).toBeNull();
      settle(1);
      expect(sounds.playPop).toHaveBeenCalledTimes(1);
      ringsOn(9);
      expect(noFly()).withContext('no fly on a first miss').toBeTrue();
      // a second miss
      hopTo(15);
      expect(sounds.playPop).toHaveBeenCalledTimes(2);
      ringsOn(15);
      expect(noFly()).withContext('no fly on a second miss').toBeTrue();
      // the frog's own hop to the right mark: down at GIVE_MS and its hop's time
      settle(GIVE_MS);
      expect(component.frogMark).toBe(13);
      settle(component.hopMs - 1);
      expect(sounds.playPop).toHaveBeenCalledTimes(2);
      settle(1);
      expect(sounds.playPop).toHaveBeenCalledTimes(3);
      ringsOn(13);
      settle(FLY);
      expect(noFly()).withContext('no fly on the frog\'s own hop').toBeTrue();
      settle(REVEAL_MISSED * 1000);
      // a right landing
      hopTo(component.game.target);
      expect(sounds.playPop).toHaveBeenCalledTimes(4);
      ringsOn(component.game.frog);
      expect(sounds.playTap).not.toHaveBeenCalled();
    });

    it('starts the second ring 120 ms after the first, each for 500 ms, and has both gone by 620 ms', () => {
      playOn(LINE_0_20, 13);
      hopTo(9);
      const [first, second] = all('.frog-ripple');
      const ms = (time: string) => parseFloat(time) * 1000;
      expect(ms(getComputedStyle(first).animationDelay)).toBeCloseTo(0, 5);
      expect(ms(getComputedStyle(second).animationDelay)).toBeCloseTo(RIPPLE_GAP, 5);
      expect(ms(getComputedStyle(first).animationDuration)).toBeCloseTo(RIPPLE, 5);
      expect(ms(getComputedStyle(second).animationDuration)).toBeCloseTo(RIPPLE, 5);
      expect(getComputedStyle(first).animationName).not.toBe('none');
      settle(RIPPLE);
      expect(all('.frog-ripple').length).withContext('the second ring still spreading').toBe(2);
      settle(RIPPLE_GAP + FRAME);
      expect(q('.frog-ripple')).toBeNull();
    });

    it('lays the rings across the line under the frog, not in it, so a quick next hop leaves them where they were', () => {
      playOn(LINE_0_20, 13);
      hopTo(9);
      expect(q('.frog .frog-ripple')).toBeNull();
      const parts = Array.from(svg().children);
      const rings = parts.findIndex(part => part.querySelector('.frog-ripple'));
      expect(rings).toBeGreaterThan(parts.findIndex(part => part.classList.contains('frog-axis')));
      expect(rings).toBeLessThan(parts.findIndex(part => part.classList.contains('frog')));
      // the next hop straight away: in the air the rings stay on 9, and the landing replaces them
      component.hop(4);
      fixture.detectChanges();
      settle(100);
      ringsOn(9);
      settle(component.hopMs - 100);
      ringsOn(4);
    });

    it('makes no sound and no ripple for a release on the frog\'s own mark', () => {
      playOn(LINE_0_20, 13);
      finger('pointerdown', 0, component.height - 30);
      finger('pointerup', 0, component.height - 30);
      settle();
      expect(sounds.playPop).not.toHaveBeenCalled();
      expect(q('.frog-ripple')).toBeNull();
    });

    it('lets the frog catch a fly on a found number, the chime at the catch 210 ms later, the rest at once', () => {
      playOn(LINE_0_20, 13);
      component.hop(13);
      fixture.detectChanges();
      settle(component.hopMs - 1);
      // nothing before the landing that could say where the number is
      expect(noFly()).toBeTrue();
      settle(1);
      expect(all('.frog-fly').length).toBe(1);
      expect(all('.frog-tongue').length).toBe(1);
      // the rest of a found number, at touchdown as in step 1
      expect(component.points).toBe(rightPoints(0));
      expect(q('.frog-float').textContent).toContain('+2');
      expect(q('.bonus-sum').classList).toContain('right');
      expect(q('.frog-tag').textContent!.trim()).toBe('13');
      expect(sounds.vibrate).toHaveBeenCalledWith(POINT_BUZZ);
      expect(pulses.pulse).toHaveBeenCalledWith(HIT_PULSE);
      expect(pulses.tap).toHaveBeenCalled();
      expect(sounds.playStar).not.toHaveBeenCalled();
      settle(CATCH - 1);
      expect(sounds.playStar).not.toHaveBeenCalled();
      settle(1);
      expect(sounds.playStar).toHaveBeenCalledOnceWith(0);
      settle(FLY - CATCH - 1);
      expect(noFly()).withContext('still catching').toBeFalse();
      settle(1);
      expect(noFly()).withContext('swallowed').toBeTrue();
      expect(sounds.playStar).toHaveBeenCalledTimes(1);
      // the next number still comes at REVEAL_RIGHT
      settle(REVEAL_RIGHT * 1000 - FLY - 1);
      expect(component.game.settled).toBe(1);
      expect(q('.bonus-sum').classList).toContain('right');
      settle(1);
      expect(q('.bonus-sum').classList).not.toContain('right');
    });

    it('keeps the fly fully seen from its pop-in to the catch, and lets it fade only as it is pulled in', () => {
      playOn(LINE_0_20, 13);
      hopTo(13);
      const fly = q('.frog-fly');
      // the drawn opacity at a chosen moment of its animation, not at the moment the test happens to run
      const [motion] = fly.getAnimations();
      motion.pause();
      const seen = (ms: number) => {
        motion.currentTime = ms;
        return parseFloat(getComputedStyle(fly).opacity);
      };
      expect(seen(FLY * 0.2)).withContext('popped in').toBe(1);
      expect(seen(CATCH)).withContext('at the catch').toBe(1);
      expect(seen(FLY - 1)).withContext('swallowed').toBeLessThan(0.1);
    });

    it('chimes higher for a longer run of numbers found, up to 4, and catches a fly found on the second try too', () => {
      playOn(LINE_0_20, 13, { streak: 6 });
      hopTo(13);
      expect(component.points).toBe(rightPoints(6));
      settle(CATCH);
      expect(sounds.playStar).toHaveBeenCalledOnceWith(4);
      settle(REVEAL_RIGHT * 1000);
      (sounds.playStar as jasmine.Spy).calls.reset();
      const target = component.game.target;
      hopTo(target === 1 ? 2 : 1);
      hopTo(target);
      expect(component.points).toBe(rightPoints(6) + 1);
      expect(all('.frog-fly').length).toBe(1);
      expect(sounds.playStar).not.toHaveBeenCalled();
      settle(CATCH);
      expect(sounds.playStar).toHaveBeenCalledOnceWith(0);
    });

    it('turns the fly to the middle of the line, so it is never cut off at an end', () => {
      // 13 of 20: the frog is right of the middle, so the fly is on its left
      playOn(LINE_0_20, 13);
      hopTo(13);
      expect(centreX(q('.frog-fly'))).toBeLessThan(frogX());
      settle(REVEAL_RIGHT * 1000);
      component.game = { ...component.game, target: 3 };
      component.showAsked();
      hopTo(3);
      expect(centreX(q('.frog-fly'))).toBeGreaterThan(frogX());
    });

    it('catches the tenth number\'s fly before the end card', () => {
      playOn(LINE_0_20, 13, { settled: FROG_NUMBERS - 1 });
      hopTo(13);
      settle(CATCH);
      expect(sounds.playStar).toHaveBeenCalledTimes(1);
      expect(component.ended).toBeFalse();
      expect(sounds.playSuccess).not.toHaveBeenCalled();
      settle(REVEAL_RIGHT * 1000 - CATCH);
      expect(component.ended).toBeTrue();
      expect(sounds.playSuccess).toHaveBeenCalledTimes(1);
    });

    it('keeps the fly, the tongue and the rings from a screen reader, so the slider is still read as "0 10 20"', () => {
      playOn(LINE_0_20, 13);
      hopTo(9);
      // a first miss: rings and the chevron on the board, and nothing more to read in the slider
      expect(textsShown(svg() as unknown as HTMLElement)).toEqual(['0', '10', '20']);
      hopTo(13);
      ['.frog-ripple', '.frog-fly', '.frog-tongue'].forEach(part => {
        all(part).forEach(drawn => {
          expect(drawn.closest('[aria-hidden="true"]')).withContext(part).not.toBeNull();
          expect(textsShown(drawn)).withContext(part).toEqual([]);
        });
      });
    });

    it('celebrates passing the best as it happens: "Nieuw record!" at the catch, for 1.6 s, once a game', () => {
      recordBonusBest(TestBed.inject(ProgressService).ownerKey(SUMS_BEST_KEY), 'frog', 3);
      playOn(LINE_0_20, 13);
      const buzzes = () => (sounds.vibrate as jasmine.Spy).calls.allArgs().filter(([buzz]) => buzz === END_BUZZ).length;
      const swells = () => (pulses.pulse as jasmine.Spy).calls.allArgs().filter(([swell]) => swell === RECORD_PULSE).length;
      // 2 points: not past 3
      hopTo(13);
      settle(REVEAL_RIGHT * 1000);
      expect(q('.bonus-record')).toBeNull();
      // 5 points: past it
      hopTo(component.game.target);
      expect(component.points).toBe(5);
      expect(q('.bonus-record')).toBeNull();
      settle(CATCH - 1);
      expect(q('.bonus-record')).toBeNull();
      expect(sounds.playStar).not.toHaveBeenCalledWith(3);
      settle(1);
      const record = q('.bonus-record');
      expect(record.textContent!.trim()).toBe('🏆 Nieuw record!');
      expect(record.getAttribute('aria-live')).toBe('polite');
      expect(sounds.playStar).toHaveBeenCalledWith(3);
      expect(buzzes()).toBe(1);
      expect(swells()).toBe(1);
      settle(RECORD_SHOW_MS - 1);
      expect(q('.bonus-record')).not.toBeNull();
      settle(1);
      expect(q('.bonus-record')).toBeNull();
      // the rest of the game: never again
      while (component.game.settled < FROG_NUMBERS - 1) {
        hopTo(component.game.target);
        settle(CATCH);
        expect(q('.bonus-record')).toBeNull();
        settle(REVEAL_RIGHT * 1000);
      }
      expect(buzzes()).toBe(1);
      expect(swells()).toBe(1);
    });

    it('says nothing mid-game with no best kept yet', () => {
      playOn(LINE_0_20, 13);
      for (let n = 0; n < 3; n++) {
        hopTo(component.game.target);
        settle(CATCH);
        expect(q('.bonus-record')).toBeNull();
        settle(REVEAL_RIGHT * 1000);
      }
      expect(pulses.pulse).not.toHaveBeenCalledWith(RECORD_PULSE);
    });

    it('leaves passing the best on the tenth number to the end card', () => {
      recordBonusBest(TestBed.inject(ProgressService).ownerKey(SUMS_BEST_KEY), 'frog', 4);
      playOn(LINE_0_20, 13, { settled: FROG_NUMBERS - 1, points: 4 });
      component.points = 4;
      hopTo(13);
      settle(CATCH);
      expect(q('.bonus-record')).toBeNull();
      expect(pulses.pulse).not.toHaveBeenCalledWith(RECORD_PULSE);
      settle(REVEAL_RIGHT * 1000);
      expect(component.ended).toBeTrue();
      expect(q('.bonus-card[role=status]').textContent).toContain('🏆 Nieuw record!');
    });

    /** After a first miss on 9: the chevron, and where the frog sits, in the board's units. */
    function chevronAfterMiss(target: number) {
      playOn(LINE_0_20, target);
      hopTo(9);
      return q('.frog-chevron') as unknown as SVGPathElement;
    }

    [[13, 1], [3, -1]].forEach(([target, way]) => {
      it(`points the way after a first miss with a solid triangle towards ${target}, at least 9 by 14, clear of the marks, bubble and eyes`, () => {
        const chevron = chevronAfterMiss(target);
        expect(chevron.tagName).toBe('path');
        expect(chevron.getAttribute('aria-hidden')).toBe('true');
        expect(chevron.textContent!.trim()).toBe('');
        expect(getComputedStyle(chevron).fill).toBe(token('--accent-blue-text'));
        const box = chevron.getBoundingClientRect();
        expect(box.width / scale()).toBeGreaterThanOrEqual(9 - 0.01);
        expect(box.height / scale()).toBeGreaterThanOrEqual(14 - 0.01);
        // a triangle with its base by the frog and its tip towards the number
        const x = component.markX(9);
        const y = component.lineY;
        // isPointInFill is newer than this TypeScript's DOM types
        const shape = chevron as unknown as { isPointInFill(point: DOMPointInit): boolean };
        const inFill = (across: number, down: number) => shape.isPointInFill(new DOMPoint(x + across * way, y + down));
        expect(inFill(21, -24)).withContext('by the base, high').toBeTrue();
        expect(inFill(21, -14)).withContext('by the base, low').toBeTrue();
        expect(inFill(28, -19)).withContext('by the tip').toBeTrue();
        expect(inFill(28, -24)).withContext('beside the tip').toBeFalse();
        expect(inFill(19, -19)).withContext('the frog\'s side').toBeFalse();
        // clear of the tallest mark by 4px, of the bubble and of the eyes
        const marks = all('.frog-mark').map(mark => mark.getBoundingClientRect().top);
        expect(box.bottom).toBeLessThanOrEqual(Math.min(...marks) - 4 * scale() + 0.01);
        expect(apart(box, q('.frog-bubble').getBoundingClientRect())).withContext('the bubble').toBeTrue();
        // the eyes reach 10.5 either side of the frog's middle
        const eyes = frogX() + 10.5 * scale() * way;
        expect(way > 0 ? box.left >= eyes : box.right <= eyes).withContext('clear of the eyes').toBeTrue();
        // a second miss shows the mark itself: no chevron
        hopTo(15);
        expect(q('.frog-chevron')).toBeNull();
      });
    });
  });

  describe('the end', () => {
    beforeEach(() => open());

    /** Plays the ten numbers: found first time, found on a second try, or missed twice, in turn. */
    function playTen(found: number[] = [0, 1, 2, 3, 4, 5, 6, 7]) {
      component.start();
      fixture.detectChanges();
      for (let n = 0; n < FROG_NUMBERS; n++) {
        const { target, frog, line } = component.game;
        const wrong = [target + 1, target - 1].find(mark => mark !== frog && mark <= line.steps) as number;
        if (found.indexOf(n) >= 0) {
          component.hop(target);
          settle();
          settle(REVEAL_RIGHT * 1000);
        } else {
          component.hop(wrong);
          settle();
          component.hop(wrong === 0 ? line.steps : 0);
          settle();
          settle(REVEAL_MISSED * 1000);
        }
        fixture.detectChanges();
      }
    }

    it('ends after exactly ten numbers with the shared end card: points, numbers found, XP paid once and the best', () => {
      const progress = TestBed.inject(ProgressService);
      spyOn(progress, 'addXp').and.callThrough();
      const avatar = TestBed.inject(AvatarService);
      spyOn(avatar, 'refresh');
      recordBonusBest(progress.ownerKey(SUMS_BEST_KEY), 'frog', 3);
      component.start();
      fixture.detectChanges();
      for (let n = 0; n < FROG_NUMBERS; n++) {
        expect(component.ended).withContext(`number ${n + 1}`).toBeFalse();
        component.hop(component.game.target);
        settle();
        if (n < FROG_NUMBERS - 1) {
          settle(REVEAL_RIGHT * 1000);
        }
      }
      // the tenth stands answered for its moment first
      expect(component.ended).toBeFalse();
      settle(REVEAL_RIGHT * 1000);
      expect(component.ended).toBeTrue();
      const points = 2 + 3 + 4 + 5 * 7;
      expect(component.points).toBe(points);
      const card = q('.bonus-card[role=status]');
      const text = card.textContent!.replace(/\s+/g, ' ');
      expect(text).toContain('🐸 Goed gesprongen!');
      expect(text).toContain(`${points} bonuspunten`);
      expect(text).toContain('✓ 10 getallen gevonden');
      expect(text).toContain(`+${bonusXp(points)} XP`);
      expect(text).toContain('Nieuw record!');
      expect(text).toContain(`Beste tot nu toe: ${points}`);
      expect(progress.addXp).toHaveBeenCalledOnceWith(bonusXp(points));
      expect(avatar.refresh).toHaveBeenCalledTimes(1);
      expect(bonusBest(progress.ownerKey(SUMS_BEST_KEY), 'frog')).toBe(points);
      expect(bonusBest(progress.ownerKey(SUMS_BEST_KEY), 'balloons')).toBe(0);
      expect(sounds.playSuccess).toHaveBeenCalledTimes(1);
      expect(sounds.vibrate).toHaveBeenCalledWith(END_BUZZ);
      expect(pulses.pulse).toHaveBeenCalledWith(END_PULSE);
      // nothing more lands, and nothing is paid again
      component.hop(1);
      settle(5000);
      expect(progress.addXp).toHaveBeenCalledTimes(1);
      expect(q('.bonus-sum')).toBeNull();
      (card.querySelector('.bonus-button') as HTMLButtonElement).click();
      expect(router.navigate).toHaveBeenCalledWith(['/grade']);
    });

    it('says one number found in the singular, and hides the line when none was', () => {
      playTen([4]);
      expect(component.ended).toBeTrue();
      expect(q('.bonus-card[role=status]').textContent).toContain('✓ 1 getal gevonden');
      component.ngOnDestroy();
    });

    it('hides the numbers found when there were none, and plays no success for no points', () => {
      playTen([]);
      expect(component.ended).toBeTrue();
      expect(component.points).toBe(0);
      expect(q('.bonus-solved')).toBeNull();
      expect(sounds.playSuccess).not.toHaveBeenCalled();
      expect(pulses.pulse).toHaveBeenCalledWith(END_PULSE);
    });
  });

  describe('in English and Spanish', () => {
    it('speaks English, and writes tenths with a point', async () => {
      await open('en', 6);
      expect(q('h1').textContent).toContain('Frog Hop');
      expect(q('.bonus-card').textContent).toContain('Tap the line where the number goes. The frog hops there!');
      expect(svg().getAttribute('aria-label')).toBe('The number line with the frog');
      playOn(TENTHS_3_4, 7);
      expect(q('.bonus-sum').textContent!.replace(/\s+/g, ' ').trim()).toBe('Hop to 3.7');
      expect(q('.frog-track').getAttribute('aria-label')).toBe('0 of 10 numbers');
      component.hop(2);
      settle();
      expect(q('.frog-bubble').getAttribute('aria-label')).toBe('This is 3.2');
      component.hop(4);
      settle();
      expect(q('.bonus-sum').textContent!.replace(/\s+/g, ' ').trim()).toBe('3.7 goes here');
    });

    it('speaks Spanish, and writes tenths with a comma and numbers below nought with a true minus', async () => {
      await open('es', 7);
      expect(q('h1').textContent).toContain('Salto de rana');
      expect(q('.bonus-card').textContent).toContain('Toca la recta donde va el número. ¡La rana salta allí!');
      expect(svg().getAttribute('aria-label')).toBe('La recta numérica con la rana');
      expect(textsShown(q('svg.frog-board'))).toEqual(['−10', '0', '10']);
      playOn({ from: -10, step: 1, steps: 20, labelled: [0, 10, 20], places: 0 }, 6);
      expect(q('.bonus-sum').textContent!.replace(/\s+/g, ' ').trim()).toBe('Salta al −4');
      component.hop(2);
      settle();
      expect(q('.frog-bubble').getAttribute('aria-label')).toBe('Aquí está el −8');
      component.hop(4);
      settle();
      expect(q('.bonus-sum').textContent!.replace(/\s+/g, ' ').trim()).toBe('El −4 va aquí');
      component.game = { ...component.game, line: TENTHS_3_4 };
      expect(component.written(7)).toBe('3,7');
    });

    [['en', '🏆 New best!'], ['es', '🏆 ¡Nuevo récord!']].forEach(([language, words]) => {
      it(`says "${words}" mid-game in ${language}, with the other games' words`, async () => {
        await open(language);
        recordBonusBest(TestBed.inject(ProgressService).ownerKey(SUMS_BEST_KEY), 'frog', 1);
        playOn(LINE_0_20, 13);
        hopTo(13);
        settle(CATCH);
        expect(q('.bonus-record').textContent!.trim()).toBe(words);
      });
    });

    it('says the end card\'s words in English and Spanish', async () => {
      await open('es');
      component.start();
      component.game = { ...component.game, settled: FROG_NUMBERS - 1, found: 0 };
      component.hop(component.game.target);
      settle();
      settle(REVEAL_RIGHT * 1000);
      const text = q('.bonus-card[role=status]').textContent!.replace(/\s+/g, ' ');
      expect(text).toContain('🐸 ¡Buenos saltos!');
      expect(text).toContain('✓ 1 número encontrado');
    });
  });

  describe('with reduced motion', () => {
    beforeEach(async () => {
      calm = true;
      await open();
      playOn(LINE_0_20, 13);
    });

    it('puts the frog on the new mark at once, with no arc, squash or slide, and all the feedback still there', () => {
      expect(component.calm).toBeTrue();
      component.hop(9);
      fixture.detectChanges();
      expect(component.frogMark).toBe(9);
      expect(q('.frog-bubble').textContent!.trim()).toBe('9');
      const frog = q('.frog');
      expect(getComputedStyle(frog).transitionDuration).toBe('0s');
      el().querySelectorAll('.frog *').forEach(part => expect(getComputedStyle(part).animationName).toBe('none'));
      component.hop(13);
      fixture.detectChanges();
      expect(component.frogMark).toBe(13);
      expect(component.points).toBe(1);
      settle(CATCH);
      expect(sounds.playStar).toHaveBeenCalled();
      settle(REVEAL_RIGHT * 1000 - CATCH);
      expect(component.game.settled).toBe(1);
    });

    it('plops with no ripple, and shows the fly and the tongue still for 420 ms, the chime at the catch', () => {
      component.hop(9);
      fixture.detectChanges();
      expect(sounds.playPop).toHaveBeenCalledTimes(1);
      expect(q('.frog-ripple')).toBeNull();
      component.hop(13);
      fixture.detectChanges();
      expect(sounds.playPop).toHaveBeenCalledTimes(2);
      expect(q('.frog-ripple')).toBeNull();
      expect(component.frogMark).toBe(13);
      const fly = q('.frog-fly');
      const tongue = q('.frog-tongue');
      expect(getComputedStyle(fly).animationName).toBe('none');
      expect(getComputedStyle(tongue).animationName).toBe('none');
      // the tongue at full length, reaching the fly
      expect(apart(tongue.getBoundingClientRect(), fly.getBoundingClientRect())).toBeFalse();
      expect(sounds.playStar).not.toHaveBeenCalled();
      settle(CATCH - 1);
      expect(sounds.playStar).not.toHaveBeenCalled();
      settle(1);
      expect(sounds.playStar).toHaveBeenCalledOnceWith(0);
      settle(FLY - CATCH - 1);
      expect(q('.frog-fly')).not.toBeNull();
      settle(1);
      expect(q('.frog-fly')).toBeNull();
      expect(q('.frog-tongue')).toBeNull();
      expect(sounds.playTap).not.toHaveBeenCalled();
    });

    it('plops as the frog lands on the right mark by itself, with no ripple', () => {
      component.hop(9);
      component.hop(15);
      fixture.detectChanges();
      expect(sounds.playPop).toHaveBeenCalledTimes(2);
      settle(GIVE_MS - 1);
      expect(sounds.playPop).toHaveBeenCalledTimes(2);
      settle(1);
      expect(sounds.playPop).toHaveBeenCalledTimes(3);
      expect(q('.frog-ripple')).toBeNull();
      expect(q('.frog-fly')).toBeNull();
    });

    it('still hops the frog to the right mark after a second miss, without the arc', () => {
      component.hop(9);
      component.hop(15);
      fixture.detectChanges();
      expect(component.frogMark).toBe(15);
      settle(GIVE_MS);
      expect(component.frogMark).toBe(13);
      el().querySelectorAll('.frog *').forEach(part => expect(getComputedStyle(part).animationName).toBe('none'));
    });
  });

  describe('with reduced motion and a best kept', () => {
    beforeEach(async () => {
      calm = true;
      await open();
    });

    it('celebrates passing the best at the catch, as without reduced motion', () => {
      recordBonusBest(TestBed.inject(ProgressService).ownerKey(SUMS_BEST_KEY), 'frog', 1);
      playOn(LINE_0_20, 13);
      component.hop(13);
      fixture.detectChanges();
      settle(CATCH - 1);
      expect(q('.bonus-record')).toBeNull();
      settle(1);
      expect(q('.bonus-record').textContent!.trim()).toBe('🏆 Nieuw record!');
      expect(sounds.playStar).toHaveBeenCalledWith(3);
    });
  });

  describe('showing how before Start (step 2b, 2026-12-11)', () => {
    /** The time since the start card showed, moved on by `at`. */
    let now = 0;
    function at(ms: number) {
      settle(ms - now);
      now = ms;
    }

    beforeEach(async () => {
      await open();
      // 13 asked first, so the frog shows how on 6 and 14 of the 0 to 20 line; and opened a second time, as can happen
      component.game = { ...component.game, target: 13 };
      component.ngAfterViewInit();
      fixture.detectChanges();
      now = 0;
    });

    /** The two rings of a landing, centred on the mark on the line. */
    function ripplesOn(mark: number, when: string) {
      const rings = all('.frog-ripple');
      expect(rings.length).withContext(`two rings ${when}`).toBe(2);
      rings.forEach(ring => {
        const drawn = ring.getBoundingClientRect();
        expect(Math.abs(drawn.left + drawn.width / 2 - markOnScreen(mark))).withContext(`rings across ${when}`).toBeLessThan(1);
        expect(Math.abs(drawn.top + drawn.height / 2 - lineOnScreen())).withContext(`rings down ${when}`).toBeLessThan(1);
      });
    }

    it('shows a finger under 6, the ring on it and the frog\'s hop there, the same to 14, then rests on 6 and moves no more', () => {
      at(SHOW_FINGER - 1);
      expect(nothingShowing()).withContext('before 800 ms').toBeTrue();
      expect(drawnFrogX()).toBe(component.markX(0));
      [[6, 0, SHOW_FINGER], [14, 6, SHOW_FINGER + SHOW_GAP]].forEach(([mark, from, shown], hop) => {
        at(shown);
        fingerUnder(mark, `at ${now} ms`);
        expect(q('.frog-aim')).withContext(`no ring yet at ${now} ms`).toBeNull();
        at(shown + SHOW_PRESS - 1);
        expect(q('.frog-aim')).withContext(`no ring yet at ${now} ms`).toBeNull();
        at(shown + SHOW_PRESS);
        ringOn(mark, `at ${now} ms`);
        fingerUnder(mark, `at ${now} ms`);
        // drawn after the ring and before the frog
        const parts = Array.from(svg().children);
        const place = (selector: string) => parts.findIndex(part => part.matches(selector));
        expect(place('.frog-finger')).toBeGreaterThan(place('.frog-aim'));
        expect(place('.frog-finger')).toBeLessThan(place('.frog'));
        at(shown + SHOW_LIFT - 1);
        expect(drawnFrogX()).withContext(`still at ${now} ms`).toBe(component.markX(from));
        at(shown + SHOW_LIFT);
        expect(nothingShowing()).withContext(`finger and ring gone at ${now} ms`).toBeTrue();
        expect(drawnFrogX()).withContext(`hopping to ${mark}`).toBe(component.markX(mark));
        expect(hopping()).toBeTrue();
        expect(component.hops).withContext('one hop at a time, though the showing was started twice').toBe(hop + 1);
        expect(component.hopMs).toBe(component.hopTime(from, mark));
        expect(component.arcPx).toBe(component.arc(from, mark));
        at(now + component.hopMs - 1);
        expect(q('.frog-ripple')).withContext(`in the air at ${now} ms`).toBeNull();
        at(now + 1);
        ripplesOn(mark, `at touchdown on ${mark}`);
      });
      at(SHOW_REST - 1);
      expect(q('.frog-finger')).toBeNull();
      expect(q('.frog-ripple')).withContext('the rings gone before the rest').toBeNull();
      at(SHOW_REST);
      fingerUnder(6, 'at rest');
      ringOn(6, 'at rest');
      expect(drawnFrogX()).withContext('the frog stays on 14').toBe(component.markX(14));
      const rest = svg().innerHTML;
      for (let ms = SHOW_REST + 1000; ms <= 60000; ms += 1000) {
        at(ms);
        expect(svg().innerHTML).withContext(`changed at ${ms} ms`).toBe(rest);
      }
      expect(component.hops).toBe(2);
      expect(sounds.playPop).not.toHaveBeenCalled();
    });

    it('shows how on round(0.3 × steps) and round(0.7 × steps), one mark nearer the middle where that is the first number: 1000 games a grade', () => {
      const wrong: string[] = [];
      for (let grade = 1; grade <= 10; grade++) {
        [false, true].forEach(warmUp => {
          const random = seeded(grade * 31 + (warmUp ? 7 : 0));
          for (let n = 0; n < 1000; n++) {
            const game = newFrogGame({ grade, warmUp }, random);
            const { steps, labelled } = game.line;
            const a = Math.round(0.3 * steps);
            const b = Math.round(0.7 * steps);
            const expected = [a === game.target ? a + 1 : a, b === game.target ? b - 1 : b];
            const marks = demoMarks(game);
            const where = `grade ${grade}${warmUp ? ' warm-up' : ''} game ${n}, ${steps} steps, ${game.target} first: ${marks}`;
            if (marks[0] !== expected[0] || marks[1] !== expected[1]) {
              wrong.push(`${where}, not ${expected}`);
            }
            marks.forEach(mark => {
              if (mark <= game.frog || mark >= steps || labelled.indexOf(mark) >= 0 || mark === game.target) {
                wrong.push(`${where}: ${mark} is home, an end, written or the first number`);
              }
            });
          }
        });
      }
      expect(wrong.slice(0, 5)).toEqual([]);
      expect(wrong.length).toBe(0);
    });

    it('makes no sound, buzz or pulse, and moves nothing the game or a screen reader keeps, through the whole showing', () => {
      // every SoundService method, not only the ones the game plays
      const sound = sounds as unknown as { [name: string]: () => void };
      const methods = Object.getOwnPropertyNames(Object.getPrototypeOf(sounds))
        .filter(name => name !== 'constructor' && typeof Object.getOwnPropertyDescriptor(Object.getPrototypeOf(sounds), name)!.value === 'function');
      methods.filter(name => !jasmine.isSpy(sound[name])).forEach(name => spyOn(sound, name));
      const opening = component.game;
      const track = [...component.track];
      let fingerSeen = false;
      let hopSeen = false;
      for (let ms = 0; ms <= SHOW_REST + 1000; ms += 100) {
        at(ms);
        fingerSeen = fingerSeen || q('.frog-finger') !== null;
        hopSeen = hopSeen || hopping();
        const when = `at ${ms} ms`;
        expect(component.game).withContext(when).toBe(opening);
        expect(component.frogMark).withContext(when).toBe(0);
        expect(component.aim).withContext(when).toBeNull();
        expect(component.points).withContext(when).toBe(0);
        expect(component.track).withContext(when).toEqual(track);
        expect(component.started).withContext(when).toBeFalse();
        expect(svg().getAttribute('aria-valuetext')).withContext(when).toBe('0');
      }
      expect(fingerSeen && hopSeen).withContext('the frog showed how').toBeTrue();
      // a tap, and a press slid along the board, before Start
      finger('pointerdown', 5, component.height - 30);
      finger('pointermove', 8, component.height - 30);
      finger('pointerup', 8, component.height - 30);
      settle();
      expect(component.frogMark).toBe(0);
      expect(component.aim).toBeNull();
      expect(component.game).toBe(opening);
      expect(drawnFrogX()).withContext('the frog where the showing left it').toBe(component.markX(14));
      methods.forEach(name => expect(sound[name]).withContext(name).not.toHaveBeenCalled());
      expect(pulses.pulse).not.toHaveBeenCalled();
      expect(pulses.tap).not.toHaveBeenCalled();
    });

    it('keeps the finger from a screen reader: the slider still reads "0 10 20", its value the frog\'s home', () => {
      [SHOW_FINGER, SHOW_FINGER + SHOW_PRESS, SHOW_FINGER + SHOW_LIFT + 100, SHOW_REST].forEach(ms => {
        at(ms);
        expect(textsRead(svg())).withContext(`at ${ms} ms`).toEqual(['0', '10', '20']);
        expect(svg().getAttribute('aria-valuetext')).withContext(`at ${ms} ms`).toBe('0');
      });
      expect(all('.frog-finger').map(shown => shown.getAttribute('aria-hidden'))).toEqual(['true']);
    });

    /** Pressing Start, as a finger does. */
    function pressStart() {
      startButton().click();
      fixture.detectChanges();
    }

    /** The first number asked lands as in step 1, from a tap below the line. */
    function firstPressLands() {
      finger('pointerdown', 13, component.height - 30);
      finger('pointerup', 13, component.height - 30);
      settle();
      expect(component.frogMark).toBe(13);
      expect(component.points).toBe(rightPoints(0));
    }

    /** Long after Start nothing of the showing comes back: no finger or ring, no hop, the frog drawn where it landed. */
    function nothingComesBack() {
      const hops = component.hops;
      settle(60000);
      expect(nothingShowing()).withContext('no finger or ring in the game').toBeTrue();
      expect(component.hops).withContext('no hop of the showing').toBe(hops);
      expect(drawnFrogX()).withContext('drawn where it landed').toBe(component.markX(component.frogMark));
    }

    ([
      [SHOW_REST, 14, 'at rest, the frog on 14'],
      [SHOW_FINGER + SHOW_LIFT + 100, 6, 'with the frog in the air to 6'],
      [SHOW_FINGER + SHOW_LIFT + 500, 6, 'with the rings spreading on 6'],
      [SHOW_FINGER + SHOW_GAP + SHOW_PRESS, 6, 'with the ring on 14, the frog on 6']
    ] as [number, number, string][]).forEach(([when, from, what]) => {
      it(`hops the frog home at Start ${what}, silent with no ring, and takes a press once it is down`, () => {
        const progress = TestBed.inject(ProgressService);
        spyOn(progress, 'useBonus').and.callThrough();
        at(when);
        pressStart();
        expect(nothingShowing()).withContext('finger and ring gone at once').toBeTrue();
        expect(q('.frog-ripple')).toBeNull();
        expect(drawnFrogX()).withContext('hopping home').toBe(component.markX(0));
        expect(hopping()).toBeTrue();
        expect(component.hopMs).toBe(component.hopTime(from, 0));
        expect(component.hopMs).toBeLessThanOrEqual(500);
        expect(component.arcPx).toBe(component.arc(from, 0));
        expect(component.busy).toBeTrue();
        expect(q('.bonus-sum').textContent!.replace(/\s+/g, ' ').trim()).toBe('Spring naar 13');
        expect(progress.useBonus).toHaveBeenCalledTimes(1);
        // a press while the frog is in the air does nothing
        finger('pointerdown', 13, component.height - 30);
        finger('pointerup', 13, component.height - 30);
        expect(component.game.frog).toBe(0);
        expect(component.game.missed).toBe(0);
        expect(component.aim).toBeNull();
        settle(component.hopMs - 1);
        expect(component.busy).toBeTrue();
        settle(1);
        expect(component.busy).toBeFalse();
        expect(q('.frog-ripple')).withContext('no ring at home').toBeNull();
        expect(sounds.playPop).not.toHaveBeenCalled();
        firstPressLands();
        expect(progress.useBonus).toHaveBeenCalledTimes(1);
        nothingComesBack();
      });
    });

    [0, SHOW_FINGER + SHOW_PRESS].forEach(when => {
      it(`hops nothing at Start at ${when} ms, with the frog still home, and takes a press at once`, () => {
        at(when);
        pressStart();
        expect(nothingShowing()).toBeTrue();
        expect(hopping()).toBeFalse();
        expect(component.busy).toBeFalse();
        expect(drawnFrogX()).toBe(component.markX(0));
        expect(q('.bonus-sum').textContent!.replace(/\s+/g, ' ').trim()).toBe('Spring naar 13');
        firstPressLands();
        nothingComesBack();
      });
    });
  });

  describe('showing how under reduced motion (step 2b, 2026-12-11)', () => {
    beforeEach(async () => {
      calm = true;
      await open();
      component.game = { ...component.game, target: 13 };
      component.ngAfterViewInit();
      fixture.detectChanges();
    });

    it('shows the finger under 6 and the ring on it from the start, still, with the frog home; Start takes them away with no hop', () => {
      fingerUnder(6, 'as the card shows');
      ringOn(6, 'as the card shows');
      expect(drawnFrogX()).toBe(component.markX(0));
      const still = svg().innerHTML;
      for (let n = 1; n <= 60; n++) {
        settle(1000);
        expect(svg().innerHTML).withContext(`changed at ${n} s`).toBe(still);
      }
      expect(hopping()).toBeFalse();
      expect(q('.frog-ripple')).toBeNull();
      startButton().click();
      fixture.detectChanges();
      expect(nothingShowing()).toBeTrue();
      expect(hopping()).toBeFalse();
      expect(component.busy).toBeFalse();
      expect(q('.bonus-sum').textContent!.replace(/\s+/g, ' ').trim()).toBe('Spring naar 13');
      finger('pointerdown', 13, component.height - 30);
      finger('pointerup', 13, component.height - 30);
      expect(component.frogMark).toBe(13);
    });
  });

  describe('on a phone', () => {
    /** The board as the phone has it: as wide as the screen leaves, as tall as the room under the bar. */
    function asPhone(width: number, height: number) {
      // the app's header above the game, about 74px on a phone
      const header = 74;
      const host = el();
      host.style.display = 'block';
      host.style.width = `${width}px`;
      const board = q('.bonus-board');
      const top = board.getBoundingClientRect().top - host.getBoundingClientRect().top + header;
      spyOnProperty(window, 'innerHeight', 'get').and.returnValue(board.getBoundingClientRect().top + (height - top));
      component.fit();
      fixture.detectChanges();
    }

    beforeEach(() => open());

    [[320, 568], [360, 740], [390, 844]].forEach(([width, height]) => {
      it(`shows the line, the frog and the whole start card at ${width}x${height}, the card below the line's numbers`, () => {
        asPhone(width, height);
        const host = el();
        expect(host.scrollWidth).toBeLessThanOrEqual(width);
        const board = q('.bonus-board').getBoundingClientRect();
        const card = q('.bonus-card').getBoundingClientRect();
        expect(component.height).toBeGreaterThanOrEqual(MIN_BOARD);
        expect(component.height).toBeLessThanOrEqual(Math.round(component.width * FROG_SHAPE));
        expect(card.bottom).toBeLessThanOrEqual(board.bottom);
        expect(card.left).toBeGreaterThanOrEqual(board.left);
        expect(card.right).toBeLessThanOrEqual(board.right);
        const numbers = Array.from(host.querySelectorAll('.frog-written')).map(text => text.getBoundingClientRect().bottom);
        expect(numbers.length).toBe(3);
        expect(card.top).toBeGreaterThanOrEqual(Math.max(...numbers));
        expect(q('.frog').getBoundingClientRect().bottom).toBeLessThanOrEqual(card.top);
        // the line's ends and their numbers inside the board
        host.querySelectorAll('.frog-written').forEach(text => {
          expect(text.getBoundingClientRect().left).toBeGreaterThanOrEqual(board.left);
          expect(text.getBoundingClientRect().right).toBeLessThanOrEqual(board.right);
        });
      });
    });

    /** The phone turned: the screen's sides swap, and the window says so. */
    function turn(width: number, height: number) {
      el().style.width = `${width}px`;
      const screenHeight = Object.getOwnPropertyDescriptor(window, 'innerHeight')!.get as jasmine.Spy;
      screenHeight.and.returnValue(window.innerHeight - width + height);
      window.dispatchEvent(new Event('resize'));
      fixture.detectChanges();
    }

    // a phone of 320x568, turned on its side and back
    [[320, 568], [568, 320]].forEach(([from, to]) => {
      it(`lands on the drawn mark under a tap, with the bubble over it, when the phone turns mid-game from ${from} to ${to}`, () => {
        asPhone(from, to);
        playOn(LINE_0_20, 13);
        const scroll = spyOn(window, 'scrollBy');
        turn(to, from);
        // the whole board brought on screen again, as at Start, when its foot ran off it
        const board = q('.bonus-board').getBoundingClientRect();
        const offScreen = board.bottom + BOARD_MARGIN > window.innerHeight && board.top > 0;
        expect(scroll.calls.count() > 0).withContext('scrolled to the board').toBe(offScreen);
        finger('pointerdown', 5, component.height - 20);
        finger('pointerup', 5, component.height - 20);
        settle();
        expect(component.game.frog).withContext('landed on').toBe(5);
        const mark = centreX(el().querySelectorAll('.frog-mark')[5]);
        expect(Math.abs(centreX(q('.frog-bubble')) - mark)).withContext('bubble off the mark by').toBeLessThan(3);
      });
    });

    [[320, 568], [390, 844], [568, 320]].forEach(([width, height]) => {
      it(`keeps the fly and the tongue on the board at both ends of the line at ${width}x${height}`, () => {
        asPhone(width, height);
        const board = q('.bonus-board').getBoundingClientRect();
        // the last mark, from the left end; then the left end, from the middle
        [[20, 0, -1], [0, 10, 1]].forEach(([target, from, side]) => {
          playOn(LINE_0_20, target, { frog: from });
          hopTo(target);
          const frog = frogX();
          ['.frog-fly', '.frog-tongue'].forEach(part => {
            // drawn at full size, as at the catch
            q(part).style.animation = 'none';
            const drawn = q(part).getBoundingClientRect();
            expect(drawn.left).withContext(`${part} at ${target}`).toBeGreaterThanOrEqual(board.left);
            expect(drawn.right).withContext(`${part} at ${target}`).toBeLessThanOrEqual(board.right);
            expect(drawn.top).withContext(`${part} at ${target}`).toBeGreaterThanOrEqual(board.top);
            expect(Math.sign(centreX(q(part)) - frog)).withContext(`${part} towards the middle`).toBe(side);
          });
          settle(REVEAL_RIGHT * 1000);
        });
      });

      it(`puts "Nieuw record!" below the found number, inside the board and clear of the chip, frog and "+n", at ${width}x${height}`, () => {
        asPhone(width, height);
        recordBonusBest(TestBed.inject(ProgressService).ownerKey(SUMS_BEST_KEY), 'frog', 1);
        playOn(LINE_0_20, 13);
        hopTo(13);
        settle(CATCH);
        // each at its largest, not as at the test's first frame: the fly drawn at full size, as at the catch, and
        // the banner held at its 1.15 swell (15% of its animation); its words, as the full-width box of the shared
        // rule is wider than the board at the swell in all four games
        q('.frog-fly').style.animation = 'none';
        const [swell] = q('.bonus-record').getAnimations();
        swell.pause();
        swell.currentTime = 0.15 * Number(swell.effect!.getComputedTiming().duration);
        const words = document.createRange();
        words.selectNodeContents(q('.bonus-record'));
        const record = words.getBoundingClientRect();
        const board = q('.bonus-board').getBoundingClientRect();
        expect(record.top).toBeGreaterThanOrEqual(q('.frog-tag').getBoundingClientRect().bottom);
        expect(record.bottom).toBeLessThanOrEqual(board.bottom);
        expect(record.left).toBeGreaterThanOrEqual(board.left);
        expect(record.right).toBeLessThanOrEqual(board.right);
        expect(q('.frog-bubble')).toBeNull();
        ['.bonus-sum', '.frog', '.frog-float', '.frog-fly'].forEach(part =>
          expect(apart(record, q(part).getBoundingClientRect())).withContext(part).toBeTrue());
      });
    });

    it('spreads the rings across the line at the landing mark at 320, clear of the written numbers, the bubble and the chip', () => {
      asPhone(320, 568);
      playOn(LINE_0_20, 13);
      // beside a written number: 10
      hopTo(10);
      const line = svg().getBoundingClientRect().top + component.lineY;
      expect(all('.frog-ripple').length).toBe(2);
      all('.frog-ripple').forEach(ring => {
        // spread to full size, as at the end of its life
        ring.style.animation = 'none';
        const drawn = ring.getBoundingClientRect();
        expect(drawn.top).toBeLessThan(line);
        expect(drawn.bottom).toBeGreaterThan(line);
        expect(drawn.width).toBeLessThanOrEqual(34);
        [...all('.frog-written'), q('.frog-bubble'), q('.bonus-sum')].forEach(part =>
          expect(apart(drawn, part.getBoundingClientRect())).withContext(part.getAttribute('class')!).toBeTrue());
      });
    });

    it('keeps a 20-step line\'s marks about 12px apart at 320', () => {
      asPhone(320, 568);
      expect(component.markX(1) - component.markX(0)).toBeGreaterThanOrEqual(11);
    });

    it('keeps Start, and Verder, on the board of a phone on its side, the board as small as the others allow', () => {
      asPhone(568, 320);
      expect(component.height).toBe(MIN_BOARD);
      const board = q('.bonus-board').getBoundingClientRect();
      const start = q('.bonus-card .bonus-button').getBoundingClientRect();
      expect(start.bottom).toBeLessThanOrEqual(board.bottom);
      expect(start.top).toBeGreaterThanOrEqual(board.top);
      component.start();
      component.game = { ...component.game, settled: FROG_NUMBERS - 1 };
      component.hop(component.game.target);
      settle();
      settle(REVEAL_RIGHT * 1000);
      const done = q('.bonus-card[role=status] .bonus-button').getBoundingClientRect();
      expect(done.bottom).toBeLessThanOrEqual(board.bottom);
      expect(done.top).toBeGreaterThanOrEqual(board.top);
    });

    it('fits the Spanish ask in its chip at 320, even with a number as long as 10 000', () => {
      asPhone(320, 568);
      component.languageService.setLanguage('es');
      // never asked (it is a written end), but the longest number a line has
      playOn({ from: 0, step: 1000, steps: 10, labelled: [0, 10], places: 0 }, 10);
      expect(q('.bonus-sum').textContent!.replace(/\s+/g, ' ').trim()).toBe('Salta al 10 000');
      // The chip itself is held to 92% of the board; on one line, its words and number must not run out of it
      const chip = q('.bonus-sum').getBoundingClientRect();
      const number = q('.bonus-sum .frog-number').getBoundingClientRect();
      expect(number.left).toBeGreaterThanOrEqual(chip.left);
      expect(number.right).toBeLessThanOrEqual(chip.right);
      expect(q('.bonus-sum').scrollWidth).toBeLessThanOrEqual(q('.bonus-sum').clientWidth);
    });

    // Showing how before Start (step 2b, 2026-12-11)
    [[320, 568], [390, 844], [568, 320]].forEach(([width, height]) => {
      (['nl', 'en', 'es'] as Language[]).forEach(language => {
        it(`puts the finger just under its mark, clear of the line's numbers and the start card, at ${width}x${height} in ${language}`, () => {
          asPhone(width, height);
          component.languageService.setLanguage(language);
          spyOn(window, 'scrollBy');
          [LINE_0_20, BELOW_NOUGHT, TO_10000].forEach(line => {
            const a = Math.round(0.3 * line.steps);
            const b = Math.round(0.7 * line.steps);
            // each first number that moves a mark, so all four places are seen
            [a, b].forEach(first => {
              component.game = { ...component.game, line, frog: 0, target: first };
              component.frogMark = 0;
              component.showAsked();
              component.ngAfterViewInit();
              fixture.detectChanges();
              const shown = [first === a ? a + 1 : a, first === b ? b - 1 : b];
              let now = 0;
              ([[SHOW_FINGER, shown[0]], [SHOW_FINGER + SHOW_GAP, shown[1]], [SHOW_REST, shown[0]]]).forEach(([ms, mark]) => {
                settle(ms - now);
                now = ms;
                const where = `${component.written(0)} to ${component.written(line.steps)}, mark ${mark} at ${ms} ms`;
                const drawn = q('.frog-finger').getBoundingClientRect();
                const board = svg().getBoundingClientRect();
                const k = scale();
                const lineY = lineOnScreen();
                expect(drawn.left).withContext(where).toBeGreaterThanOrEqual(board.left);
                expect(drawn.right).withContext(where).toBeLessThanOrEqual(board.right);
                expect(drawn.top).withContext(where).toBeGreaterThanOrEqual(board.top);
                expect(drawn.bottom).withContext(where).toBeLessThanOrEqual(board.bottom);
                expect(drawn.top - lineY).withContext(`${where}: below the line by`).toBeGreaterThanOrEqual(1 * k);
                expect(drawn.top - lineY).withContext(`${where}: below the line by`).toBeLessThanOrEqual(6 * k);
                expect(drawn.bottom).withContext(`${where}: its foot`).toBeLessThanOrEqual(lineY + 27 * k);
                all('.frog-written').forEach(text =>
                  expect(apart(drawn, text.getBoundingClientRect())).withContext(`${where}: clear of ${text.textContent}`).toBeTrue());
                expect(apart(drawn, q('.bonus-card').getBoundingClientRect())).withContext(`${where}: clear of the card`).toBeTrue();
                expect(Math.abs(centreX(q('.frog-finger')) - markOnScreen(mark))).withContext(`${where}: off its mark by`).toBeLessThanOrEqual(8);
              });
            });
          });
        });
      });
    });

    // A turn before Start (step 2b, 2026-12-11): the board, and Start, on screen with no swipe
    [[320, 568], [390, 844]].forEach(([width, height]) => {
      (['nl', 'en', 'es'] as Language[]).forEach(language => {
        it(`brings the board and Start on screen when the phone turns before Start, ${width}x${height} on its side and back, in ${language}`, () => {
          // the app's header above the game, so the page can come up to meet the board as on the phone
          el().style.marginTop = '74px';
          asPhone(width, height);
          component.languageService.setLanguage(language);
          fixture.detectChanges();
          const scroll = spyOn(window, 'scrollBy');
          [[height, width], [width, height]].forEach(([across, down]) => {
            scroll.calls.reset();
            turn(across, down);
            const board = q('.bonus-board').getBoundingClientRect();
            const by = scrollToShow(board.top, board.bottom, window.innerHeight, BOARD_MARGIN);
            const where = `turned to ${across}x${down}`;
            if (across > down) {
              expect(by).withContext(`${where}: the board's foot off the screen`).toBeGreaterThan(0);
            }
            if (by > 0) {
              expect(scroll).withContext(where).toHaveBeenCalledOnceWith(0, by);
            } else {
              expect(scroll).withContext(where).not.toHaveBeenCalled();
            }
            const start = startButton().getBoundingClientRect();
            expect(start.top - by).withContext(`${where}: Start's top`).toBeGreaterThanOrEqual(window.innerHeight - down);
            expect(start.bottom - by).withContext(`${where}: Start's foot`).toBeLessThanOrEqual(window.innerHeight);
            expect(board.top - by).withContext(`${where}: the board's top`).toBeGreaterThanOrEqual(0);
          });
        });
      });
    });

    it('scrolls before Start only when the board\'s foot and its margin are off the screen, by that much, never pushing its top off', () => {
      const board = q('.bonus-board');
      const box = spyOn(board, 'getBoundingClientRect');
      const scroll = spyOn(window, 'scrollBy');
      const resized = (top: number, bottom: number) => {
        box.and.returnValue({ top, bottom } as DOMRect);
        scroll.calls.reset();
        window.dispatchEvent(new Event('resize'));
      };
      resized(162, window.innerHeight + 82);
      expect(scroll).toHaveBeenCalledOnceWith(0, 82 + BOARD_MARGIN);
      resized(40, window.innerHeight + 82);
      expect(scroll).withContext('as far as the board\'s top').toHaveBeenCalledOnceWith(0, 40);
      resized(162, window.innerHeight - BOARD_MARGIN);
      expect(scroll).withContext('foot on screen').not.toHaveBeenCalled();
      resized(-30, window.innerHeight + 82);
      expect(scroll).withContext('top already off').not.toHaveBeenCalled();
    });

    /** The screen's height alone changes, as when a URL bar folds away or comes back. */
    function heightBy(px: number) {
      const screenHeight = Object.getOwnPropertyDescriptor(window, 'innerHeight')!.get as jasmine.Spy;
      screenHeight.and.returnValue(window.innerHeight + px);
      window.dispatchEvent(new Event('resize'));
      fixture.detectChanges();
    }

    /** The board's drawing: its size, its line and every mark across it. */
    const drawing = () => ({ width: component.width, height: component.height, lineY: component.lineY, marks: all('.frog-mark').map(centreX) });

    [[320, 288, 'a 288px board'], [240, 240, 'a board narrower than 240px']].forEach(([phone, drawn, what]) => {
      it(`never refits mid-game when only the screen's height changes, on ${what}`, () => {
        asPhone(phone as number, 568);
        if (drawn === 240) {
          expect(q('.bonus-board').clientWidth).toBeLessThan(240);
        }
        expect(component.width).toBe(drawn as number);
        // 20px more room than the board may take, so a refit 56px shorter would show in its height
        const screenHeight = Object.getOwnPropertyDescriptor(window, 'innerHeight')!.get as jasmine.Spy;
        const tallest = Math.round(component.width * FROG_SHAPE);
        screenHeight.and.returnValue(q('.bonus-board').getBoundingClientRect().top + BOARD_MARGIN + tallest + 20);
        component.fit();
        fixture.detectChanges();
        expect(component.height).toBe(tallest);
        playOn(LINE_0_20, 13);
        hopTo(9);
        const before = drawing();
        const fit = spyOn(component, 'fit').and.callThrough();
        const scroll = spyOn(window, 'scrollBy');
        heightBy(-56);
        expect(drawing()).withContext('56px shorter').toEqual(before);
        heightBy(56);
        expect(drawing()).withContext('and back').toEqual(before);
        expect(fit).not.toHaveBeenCalled();
        expect(scroll).not.toHaveBeenCalled();
        expect(component.frogMark).toBe(9);
        expect(component.game.frog).toBe(9);
      });
    });

    it('draws a board narrower than 240px 240 wide, as fit() does, and refits mid-game only when that drawn width changes', () => {
      asPhone(240, 568);
      const board = q('.bonus-board');
      expect(board.clientWidth).toBeLessThan(240);
      expect(component.width).toBe(240);
      playOn(LINE_0_20, 13);
      const fit = spyOn(component, 'fit').and.callThrough();
      // narrower still: still drawn 240 wide, nothing to refit
      el().style.width = '230px';
      window.dispatchEvent(new Event('resize'));
      expect(board.clientWidth).toBeLessThan(230);
      expect(fit).not.toHaveBeenCalled();
      expect(component.width).toBe(240);
      // wide enough to draw wider: refitted to the board
      el().style.width = '320px';
      window.dispatchEvent(new Event('resize'));
      expect(fit).toHaveBeenCalledTimes(1);
      expect(component.width).toBe(Math.max(240, Math.round(board.clientWidth)));
      expect(component.width).toBeGreaterThan(240);
    });
  });

  /**
   * Springen, Kikkersprong's second game (step 3a, design brief 40,
   * 2026-12-12): "Spring van 38 naar 65" with four keys, −10 −1 +1 +10, a
   * star for the fewest hops and the fewest way shown after a longer one.
   * Half of groep 4's games; everything else is mode A as above.
   */
  describe('Springen (step 3a, 2026-12-12)', () => {
    /** The four keys' faces, left to right, with the true minus. */
    const FACES = ['−10', '−1', '+1', '+10'];
    /** The hops' times and arcs as the brief gives them, written here so a changed constant is seen. */
    const ONE_MS = 300;
    const TEN_MS = 420;
    const WAY_NEXT = 2400;

    /** Opened as a child of this grade, with random() at this value as the game picks; seeded after. */
    async function openAt(at: number, language = 'nl', grade = 2) {
      const draws = spyOn(Math, 'random').and.returnValue(at);
      await open(language, grade);
      draws.and.callFake(seeded(40));
    }

    /** On a task the test chooses: started, unless it is to be seen before Start. */
    function jumpFrom(from: number, to: number, at: Partial<FrogGame> = {}, started = true) {
      if (started && !component.started) {
        component.start();
        settle(KEYS_AFTER_MS);
      }
      component.jump = { from, to };
      component.game = { ...onJump(component.game, component.jump), ...at };
      component.frogMark = component.game.frog;
      component.showAsked();
      fixture.detectChanges();
    }

    const keys = () => all('.frog-key') as HTMLButtonElement[];
    const keyFor = (face: string) => keys().find(key => key.textContent!.trim() === face)!;
    /** A finger on a key, as a child presses it. */
    function tap(face: string) {
      keyFor(face).click();
      fixture.detectChanges();
    }
    /** The number the frog is on (or hopping to). */
    const at = () => Number(component.written(component.frogMark));
    const chipText = () => q('.bonus-sum').textContent!.replace(/\s+/g, ' ').trim();
    const disabled = () => keys().map(key => key.disabled);
    /** Where an arc starts and ends, across the board, in its units. */
    const ends = (path: Element) => {
      const drawn = path as SVGPathElement;
      return [drawn.getPointAtLength(0).x, drawn.getPointAtLength(drawn.getTotalLength()).x];
    };
    /** The fewest way's hops, pressed in turn, each landing before the next. */
    function hopAll(sizes: number[]) {
      sizes.forEach(size => {
        tap(size > 0 ? `+${size}` : `−${-size}`);
        settle(component.hopMs);
      });
    }
    /** Nothing of a miss: no missed chip, no chevron, no grey dot. */
    function noMiss(when: string) {
      expect(q('.bonus-sum.missed')).withContext(`missed chip ${when}`).toBeNull();
      expect(q('.frog-chevron')).withContext(`chevron ${when}`).toBeNull();
      expect(q('.frog-dot.lost')).withContext(`grey dot ${when}`).toBeNull();
    }

    describe('who gets it', () => {
      it('comes for groep 4 at random() 0.49: its own words, the frog on the first number and the ring on the second', async () => {
        await openAt(0.49);
        expect(component.jump).not.toBeNull();
        const { from, to } = component.jump!;
        expect(q('.bonus-card').textContent).toContain('Spring met de knoppen naar het getal. Kortste weg: een ster!');
        expect(q('.bonus-card').textContent).not.toContain('Tik op de lijn');
        expect(at()).toBe(from);
        expect(q('.frog-bubble').textContent!.trim()).toBe(String(from));
        expect(q('.frog-goal')).not.toBeNull();
        expect(Math.abs(centreX(q('.frog-goal')) - markOnScreen(component.game.target))).toBeLessThan(2);
        expect(q('.frog-tag').textContent!.trim()).toBe(String(to));
        expect(Number(q('.frog-tag').getAttribute('y'))).toBe(component.lineY + 47);
        // its own showing before Start (step 3b, 2026-12-13): two key faces, a ten and a one hopped, still from 5.2 s; no keys yet
        expect(all('.frog-pill').length).toBe(2);
        settle(SHOW_REST);
        expect(q('.frog-finger')).not.toBeNull();
        expect(all('.frog-trail').length).toBe(2);
        expect(component.drawnMark).not.toBeNull();
        expect(component.drawnMark).not.toBe(component.frogMark);
        const still = svg().innerHTML;
        settle(6000 - SHOW_REST);
        expect(svg().innerHTML).toBe(still);
        expect(keys().length).toBe(0);
        expect(sounds.playPop).not.toHaveBeenCalled();
        // a picture with a name, not a slider: the keys are what the child uses
        expect(svg().getAttribute('role')).toBe('img');
        expect(svg().hasAttribute('tabindex')).toBeFalse();
        expect(svg().getAttribute('aria-label')).toBe('De getallenlijn met de kikker');
      });

      it('is mode A at random() 0.5, with step 2b\'s showing, and no keys after Start', async () => {
        await openAt(0.5);
        expect(component.jump).toBeNull();
        expect(q('.bonus-card').textContent).toContain('Tik op de lijn waar het getal hoort.');
        expect(svg().getAttribute('role')).toBe('slider');
        settle(SHOW_FINGER);
        expect(q('.frog-finger')).not.toBeNull();
        startButton().click();
        fixture.detectChanges();
        expect(keys().length).toBe(0);
        expect(chipText()).toContain('Spring naar');
      });

      [1, 3, 6].forEach(grade => {
        it(`is never Springen for grade ${grade} off the warm-up, even at random() 0`, async () => {
          await openAt(0, 'nl', grade);
          expect(component.jump).toBeNull();
          component.start();
          fixture.detectChanges();
          expect(keys().length).toBe(0);
        });
      });

      it('is Springen for groep 5\'s warm-up, which plays groep 4', async () => {
        await openAt(0.49);
        localStorage.setItem('roundHistory:guest', JSON.stringify([{ correctAnswers: 8, total: 10, percentage: 80, score: 80, grade: 3, difficulty: 'easy', date: new Date().toISOString() }]));
        (Math.random as jasmine.Spy).and.returnValue(0.49);
        component.ngOnInit();
        expect(component.jump).not.toBeNull();
        (Math.random as jasmine.Spy).and.returnValue(0.5);
        component.ngOnInit();
        expect(component.jump).toBeNull();
      });

      it('spends the bonus once at Start, brings the keys and the chip, and hops nothing: the frog is already there', async () => {
        await openAt(0.49);
        jumpFrom(38, 65, {}, false);
        const hops = component.hops;
        startButton().click();
        fixture.detectChanges();
        expect(TestBed.inject(ProgressService).hasBonus()).toBeFalse();
        expect(component.hops).toBe(hops);
        expect(component.busy).toBeFalse();
        expect(chipText()).toBe('Spring van 38 naar 65');
        expect(q('.bonus-sum .frog-number').textContent!.trim()).toBe('65');
        expect(keys().map(key => key.textContent!.trim())).toEqual(FACES);
        expect(keys().every(key => key.type === 'button')).toBeTrue();
      });

      // Review round 1, 2026-12-12: the keys come where Start was, so a double tap's second tap lands on +1
      [false, true].forEach(still => {
        it(`takes no hop from a double tap on Start: the keys take a press only ${KEYS_AFTER_MS} ms after it${still ? ', under reduced motion too' : ''}`, async () => {
          calm = still;
          await openAt(0.49);
          jumpFrom(38, 65, {}, false);
          startButton().click();
          fixture.detectChanges();
          const untaken = (when: string) => {
            expect(at()).withContext(`frog ${when}`).toBe(38);
            expect(component.jumpHops).withContext(`hops ${when}`).toBe(0);
            expect(sounds.playPop).withContext(`plop ${when}`).not.toHaveBeenCalled();
          };
          settle(250);
          tap('+1');
          untaken('at 250 ms');
          settle(KEYS_AFTER_MS - 1 - 250);
          tap('+1');
          untaken(`at ${KEYS_AFTER_MS - 1} ms`);
          settle(1);
          tap('+1');
          expect(at()).toBe(39);
          expect(component.jumpHops).toBe(1);
          settle(component.hopMs);
          // one plop, this hop's: neither early tap made one
          expect(sounds.playPop).toHaveBeenCalledTimes(1);
          expect(q('.frog-bubble').textContent!.trim()).toBe('39');
        });
      });
    });

    describe('the line', () => {
      beforeEach(() => openAt(0.49));

      it('runs to scale over whole tens round both numbers, marking only the tens, written, and the fives', () => {
        jumpFrom(38, 65);
        expect(component.game.line).toEqual({ from: 20, step: 1, steps: 60, labelled: [0, 10, 20, 30, 40, 50, 60], places: 0 });
        const marks = all('.frog-mark');
        expect(marks.length).toBe(13);
        expect(marks.filter(mark => mark.classList.contains('big')).length).toBe(7);
        expect(all('.frog-written').map(text => text.textContent!.trim())).toEqual(['20', '30', '40', '50', '60', '70', '80']);
        marks.forEach(mark => {
          const tall = Number(mark.getAttribute('y2')) - Number(mark.getAttribute('y1'));
          expect(tall).toBe(mark.classList.contains('big') ? 16 : 12);
        });
      });

      it('lays the line again for the next task, the frog\'s number kept, sliding there with no hop', () => {
        jumpFrom(38, 54);
        hopAll([10, 10, -1, -1, -1, -1]);
        const hops = component.hops;
        const ms = component.hopMs;
        settle(REVEAL_RIGHT * 1000);
        expect(component.jump!.from).toBe(54);
        expect(at()).toBe(54);
        expect(component.hops).withContext('no leap').toBe(hops);
        expect(drawnFrogX()).toBe(component.markX(component.frogMark));
        expect(q('.frog').style.transitionDuration).toBe(`${ms}ms`);
        expect(q('.frog-bubble').textContent!.trim()).toBe('54');
      });
    });

    describe('the keys on a phone', () => {
      /** The board as the phone has it, as the phone specs above lay it. */
      function phone(width: number, height: number) {
        const header = 74;
        const host = el();
        host.style.display = 'block';
        host.style.width = `${width}px`;
        const board = q('.bonus-board');
        const top = board.getBoundingClientRect().top - host.getBoundingClientRect().top + header;
        spyOnProperty(window, 'innerHeight', 'get').and.returnValue(board.getBoundingClientRect().top + (height - top));
        component.fit();
        fixture.detectChanges();
      }

      beforeEach(() => openAt(0.49));

      [[320, 568, 60], [390, 844, 77], [568, 320, 96]].forEach(([width, height, wide]) => {
        it(`puts four keys in a row, −10 −1 +1 +10, inside the board and on screen, clear of the numbers and the record, at ${width}x${height}`, () => {
          phone(width, height);
          spyOn(window, 'scrollBy');
          jumpFrom(38, 65);
          const board = q('.bonus-board').getBoundingClientRect();
          const by = scrollToShow(board.top, board.bottom, window.innerHeight, BOARD_MARGIN);
          const boxes = keys().map(key => key.getBoundingClientRect());
          expect(keys().map(key => key.textContent!.trim())).toEqual(FACES);
          boxes.forEach((box, i) => {
            const where = `${FACES[i]} at ${width}x${height}`;
            if (i > 0) {
              expect(box.left).withContext(`${where}: right of the one before`).toBeGreaterThanOrEqual(boxes[i - 1].right + 7.5);
            }
            expect(box.height).withContext(where).toBeGreaterThanOrEqual(56);
            expect(box.width).withContext(where).toBeGreaterThanOrEqual(56);
            expect(box.width).withContext(where).toBeLessThanOrEqual(96);
            expect(Math.abs(box.width - wide)).withContext(`${where}: wide`).toBeLessThanOrEqual(1);
            expect(box.left).withContext(where).toBeGreaterThanOrEqual(board.left);
            expect(box.right).withContext(where).toBeLessThanOrEqual(board.right);
            expect(box.bottom).withContext(where).toBeLessThanOrEqual(board.bottom);
            expect(box.top - by).withContext(`${where}: on screen`).toBeGreaterThanOrEqual(0);
            expect(box.bottom - by).withContext(`${where}: on screen`).toBeLessThanOrEqual(window.innerHeight);
          });
          // the row centred on the board
          expect(Math.abs((boxes[0].left + boxes[3].right) / 2 - (board.left + board.right) / 2)).toBeLessThanOrEqual(1);
          // the record, as passing the best shows it, held at its swell
          component.recordShown = true;
          fixture.detectChanges();
          const [swell] = q('.bonus-record').getAnimations();
          swell.pause();
          swell.currentTime = 0.15 * Number(swell.effect!.getComputedTiming().duration);
          const words = document.createRange();
          words.selectNodeContents(q('.bonus-record'));
          const above = [q('.frog-tag').getBoundingClientRect(), words.getBoundingClientRect(), ...all('.frog-written').map(text => text.getBoundingClientRect())];
          const top = Math.min(...boxes.map(box => box.top));
          above.forEach((box, i) => expect(top - box.bottom).withContext(`clear of part ${i} by`).toBeGreaterThanOrEqual(8));
        });
      });

      [[320, 568], [390, 844]].forEach(([width, height]) => {
        (['nl', 'en', 'es'] as Language[]).forEach(language => {
          it(`shows the start card's words on two lines, its top 8px or more below the number to reach, at ${width}x${height} in ${language}`, () => {
            phone(width, height);
            component.languageService.setLanguage(language);
            jumpFrom(38, 65, {}, false);
            const words = document.createRange();
            words.selectNodeContents(q('.bonus-card p'));
            const lines = new Set(Array.from(words.getClientRects()).map(box => Math.round(box.top)));
            expect(lines.size).toBeLessThanOrEqual(2);
            expect(q('.bonus-card').getBoundingClientRect().top - q('.frog-tag').getBoundingClientRect().bottom).toBeGreaterThanOrEqual(8);
          });
        });
      });

      it('gives at least 4px to each number at 320, 5.2 at 390 and 7.2 at 568x320, on the widest line', () => {
        [[320, 568, 4], [390, 844, 5.1], [568, 320, 7.2]].forEach(([width, height, px]) => {
          el().style.display = 'block';
          el().style.width = `${width}px`;
          component.fit();
          jumpFrom(38, 65);
          expect(component.markX(1) - component.markX(0)).withContext(`${width}x${height}`).toBeGreaterThanOrEqual(px - 0.05);
        });
      });
    });

    describe('a press is a hop', () => {
      beforeEach(async () => {
        await openAt(0.49);
        jumpFrom(38, 65);
      });

      it('moves the frog by the key, a ten in 420 ms with a 36px arc and a one in 300 ms with 16px, one plop at each touchdown', () => {
        tap('+10');
        expect(at()).toBe(48);
        expect(component.hopMs).toBe(TEN_MS);
        expect(component.arcPx).toBe(36);
        expect(hopping()).toBeTrue();
        expect(q('.frog-arc').style.getPropertyValue('--arc')).toBe('-36px');
        expect(q('.frog-arc').style.animationDuration).toBe(`${TEN_MS}ms`);
        expect(q('.frog').style.transitionDuration).toBe(`${TEN_MS}ms`);
        expect(drawnFrogX()).toBe(component.markX(component.frogMark));
        settle(TEN_MS - 1);
        expect(sounds.playPop).not.toHaveBeenCalled();
        expect(q('.frog-bubble')).toBeNull();
        settle(1);
        expect(sounds.playPop).toHaveBeenCalledTimes(1);
        expect(all('.frog-ripple').length).toBe(2);
        expect(q('.frog-bubble').textContent!.trim()).toBe('48');
        expect(q('.frog-bubble').getAttribute('role')).toBe('status');
        expect(q('.frog-bubble').getAttribute('aria-label')).toBe('Hier is 48');
        tap('−1');
        expect(at()).toBe(47);
        expect(component.hopMs).toBe(ONE_MS);
        expect(component.arcPx).toBe(16);
        expect(q('.frog-arc').style.getPropertyValue('--arc')).toBe('-16px');
        settle(ONE_MS);
        expect(sounds.playPop).toHaveBeenCalledTimes(2);
        expect(q('.frog-bubble').textContent!.trim()).toBe('47');
        tap('−10');
        settle(TEN_MS);
        tap('+1');
        settle(ONE_MS);
        expect(at()).toBe(38);
        expect(sounds.playPop).toHaveBeenCalledTimes(4);
        expect(sounds.playTap).not.toHaveBeenCalled();
        noMiss('after four hops');
      });

      (['en', 'es'] as Language[]).forEach(language => {
        it(`says where the frog is in ${language}`, () => {
          component.languageService.setLanguage(language);
          tap('+1');
          settle(ONE_MS);
          expect(q('.frog-bubble').getAttribute('aria-label')).toBe(language === 'en' ? 'This is 39' : 'Aquí está el 39');
        });
      });

      it('leaves a thin arc above the line for each hop, under the frog, high for a ten and low for a one', () => {
        tap('+10');
        expect(all('.frog-trail').length).withContext('in the air').toBe(0);
        settle(TEN_MS);
        tap('+1');
        settle(ONE_MS);
        const trail = all('.frog-trail');
        expect(trail.length).toBe(2);
        const y = component.lineY;
        const x = (n: number) => component.markX(n - 20);
        expect(trail[0].getAttribute('d')).toBe(`M${x(38)} ${y} Q${(x(38) + x(48)) / 2} ${y - 18} ${x(48)} ${y}`);
        expect(trail[1].getAttribute('d')).toBe(`M${x(48)} ${y} Q${(x(48) + x(49)) / 2} ${y - 6} ${x(49)} ${y}`);
        trail.forEach(arc => {
          expect(getComputedStyle(arc).stroke).toBe(token('--accent-blue-text'));
          expect(getComputedStyle(arc).fill).toBe('none');
          expect(getComputedStyle(arc).strokeWidth).toBe('1.5px');
          expect(Number(getComputedStyle(arc).opacity)).toBeCloseTo(0.7, 2);
        });
        // drawn before the frog, so it stays under it
        const parts = Array.from(svg().children);
        expect(parts.indexOf(trail[1])).toBeLessThan(parts.indexOf(q('.frog')));
      });

      it('plays one press made in the air at the touchdown, and drops any more: three presses, two hops', () => {
        tap('+10');
        settle(100);
        tap('+1');
        settle(100);
        // dropped: the first press made in the air is the one that waits
        tap('−1');
        settle(TEN_MS - 200);
        expect(sounds.playPop).toHaveBeenCalledTimes(1);
        expect(at()).withContext('the waiting press leaves at the touchdown').toBe(49);
        expect(component.hopMs).toBe(ONE_MS);
        settle(ONE_MS);
        expect(at()).toBe(49);
        expect(sounds.playPop).toHaveBeenCalledTimes(2);
        settle(5000);
        expect(at()).withContext('the third press dropped').toBe(49);
        expect(all('.frog-trail').length).toBe(2);
        expect(sounds.playPop).toHaveBeenCalledTimes(2);
      });

      it('drops a press waiting as the frog comes down on the number', () => {
        jumpFrom(38, 49);
        tap('+10');
        settle(TEN_MS);
        tap('+1');
        settle(100);
        tap('+1');
        settle(ONE_MS - 100);
        expect(at()).toBe(49);
        expect(component.game.settled).toBe(1);
        settle(REVEAL_RIGHT * 1000 - 1);
        expect(at()).withContext('no hop past the number').toBe(49);
        expect(q('.frog-float').textContent!.trim()).toBe('⭐ +2');
      });

      it('disables a key whose hop would leave the line, and every key from the reach until the next task', () => {
        expect(disabled()).toEqual([false, false, false, false]);
        // 72 on a line of 20 to 80: +10 would leave it
        component.game = { ...component.game, frog: 52 };
        component.frogMark = 52;
        fixture.detectChanges();
        expect(disabled()).toEqual([false, false, false, true]);
        tap('+10');
        expect(at()).toBe(72);
        component.game = { ...component.game, frog: 60 };
        component.frogMark = 60;
        fixture.detectChanges();
        expect(disabled()).toEqual([false, false, true, true]);
        component.game = { ...component.game, frog: 0 };
        component.frogMark = 0;
        fixture.detectChanges();
        expect(disabled()).toEqual([true, true, false, false]);
        component.game = { ...component.game, frog: 5 };
        component.frogMark = 5;
        fixture.detectChanges();
        expect(disabled()).toEqual([true, false, false, false]);
        jumpFrom(38, 49);
        tap('+10');
        settle(TEN_MS);
        tap('+1');
        settle(ONE_MS);
        expect(disabled()).withContext('reached').toEqual([true, true, true, true]);
        settle(REVEAL_RIGHT * 1000 - 1);
        expect(disabled()).withContext('reached, at 799 ms').toEqual([true, true, true, true]);
        settle(1);
        expect(disabled()).withContext('the next task').toContain(false);
      });

      it('does nothing for a tap or a slide on the board, nor for the arrow keys', () => {
        const box = svg().getBoundingClientRect();
        ['pointerdown', 'pointermove', 'pointerup'].forEach(type =>
          svg().dispatchEvent(new PointerEvent(type, { clientX: box.left + box.width - 30, clientY: box.top + component.height - 30, pointerId: 1, bubbles: true, cancelable: true })));
        svg().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
        svg().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        fixture.detectChanges();
        settle(1000);
        expect(at()).toBe(38);
        expect(component.aim).toBeNull();
        expect(q('.frog-aim')).toBeNull();
        expect(sounds.playPop).not.toHaveBeenCalled();
      });
    });

    describe('reaching the number', () => {
      beforeEach(() => openAt(0.49));

      it('ends the task at the first touchdown on it; the fewest hops score as a right answer, with a star', () => {
        jumpFrom(38, 65, { streak: 1, points: 2 });
        hopAll([10, 10, 10, -1, -1]);
        tap('−1');
        settle(ONE_MS - 1);
        expect(component.game.settled).withContext('in the air').toBe(0);
        expect(component.busy).toBeTrue();
        settle(1);
        expect(component.game.settled).toBe(1);
        expect(component.points).toBe(2 + rightPoints(1));
        expect(component.game.streak).toBe(2);
        expect(q('.frog-float').textContent!.trim()).toBe(`⭐ +${rightPoints(1)}`);
        expect(chipText()).toBe('✓ 65');
        expect(q('.bonus-sum').classList).toContain('right');
        const dot = q('.frog-track .frog-dot.star');
        expect(dot).not.toBeNull();
        expect(dot.textContent!.trim()).toBe('⭐');
        expect(q('.frog-track').getAttribute('aria-label')).toBe('1 van 10 getallen');
        expect(sounds.vibrate).toHaveBeenCalledWith(POINT_BUZZ);
        expect(pulses.pulse).toHaveBeenCalledWith(HIT_PULSE);
        expect(q('.frog-fly')).not.toBeNull();
        expect(q('.frog-tongue')).not.toBeNull();
        settle(CATCH - 1);
        expect(sounds.playStar).not.toHaveBeenCalled();
        settle(1);
        expect(sounds.playStar).toHaveBeenCalledOnceWith(1);
        noMiss('at the catch');
        settle(REVEAL_RIGHT * 1000 - CATCH - 1);
        expect(chipText()).toBe('✓ 65');
        settle(1);
        expect(component.jump!.from).toBe(65);
        expect(chipText()).toBe(`Spring van 65 naar ${component.jump!.to}`);
        expect(all('.frog-trail').length).toBe(0);
        expect(q('.frog-way')).toBeNull();
      });

      it('scores more hops 1, with a green dot, then says it can be done in fewer and draws that way dashed, the next task at 2.4 s', () => {
        jumpFrom(38, 65, { streak: 2, points: 9 });
        hopAll([10, 10, 1, 1, 1, 1, 1, 1]);
        expect(component.game.settled).toBe(0);
        tap('+1');
        settle(ONE_MS);
        expect(component.game.settled).toBe(1);
        expect(component.points).toBe(10);
        expect(component.game.streak).toBe(0);
        expect(q('.frog-float').textContent!.trim()).toBe('+1');
        expect(q('.frog-dot.found')).not.toBeNull();
        expect(q('.frog-dot.star')).toBeNull();
        expect(chipText()).toBe('✓ 65');
        expect(sounds.vibrate).toHaveBeenCalledWith(POINT_BUZZ);
        settle(CATCH);
        expect(sounds.playStar).toHaveBeenCalledOnceWith(2);
        settle(REVEAL_RIGHT * 1000 - CATCH - 1);
        expect(chipText()).toBe('✓ 65');
        expect(all('.frog-trail').length).toBe(9);
        expect(q('.frog-way')).toBeNull();
        settle(1);
        expect(chipText()).toBe('Het kan ook in 6 sprongen');
        expect(q('.bonus-sum').classList).toContain('right');
        expect(q('.bonus-sum .frog-number').textContent!.trim()).toBe('6');
        expect(all('.frog-trail').length).withContext('the child\'s trail gone').toBe(0);
        const way = all('.frog-way');
        expect(way.length).toBe(6);
        expect(Math.abs(ends(way[0])[0] - component.markX(38 - 20))).toBeLessThanOrEqual(1);
        expect(Math.abs(ends(way[5])[1] - component.markX(65 - 20))).toBeLessThanOrEqual(1);
        way.forEach(arc => {
          expect(arc.getAttribute('stroke-dasharray')).toBe('4 3');
          expect(getComputedStyle(arc).stroke).toBe(token('--good-on-dark'));
          expect(getComputedStyle(arc).fill).toBe('none');
          expect(Number(getComputedStyle(arc).opacity)).toBe(1);
        });
        // the tens past 65, then the ones back
        expect(way.map(arc => Math.round(Math.abs(ends(arc)[1] - ends(arc)[0]) / (component.markX(1) - component.markX(0))))).toEqual([10, 10, 10, 1, 1, 1]);
        noMiss('as the way is shown');
        expect(disabled()).toEqual([true, true, true, true]);
        settle(WAY_NEXT - REVEAL_RIGHT * 1000 - 1);
        expect(chipText()).toBe('Het kan ook in 6 sprongen');
        settle(1);
        expect(component.jump!.from).toBe(65);
        expect(chipText()).toContain('Spring van 65 naar');
        expect(q('.frog-way')).toBeNull();
        noMiss('at the next task');
      });

      (['nl', 'en', 'es'] as Language[]).forEach(language => {
        it(`reads the task and the hint word for word in ${language}`, async () => {
          component.languageService.setLanguage(language);
          jumpFrom(38, 54);
          const words = {
            nl: ['Spring van 38 naar 54', 'Het kan ook in 6 sprongen'],
            en: ['Hop from 38 to 54', 'It can be done in 6 hops'],
            es: ['Salta del 38 al 54', 'También se puede en 6 saltos']
          }[language];
          expect(chipText()).toBe(words[0]);
          expect(q('.bonus-sum .frog-number').textContent!.trim()).toBe('54');
          hopAll([10, 1, 1, 1, 1, 1, 1]);
          settle(REVEAL_RIGHT * 1000);
          expect(chipText()).toBe(words[1]);
          expect(q('.bonus-sum .frog-number').textContent!.trim()).toBe('6');
        });
      });

      it('plays ten tasks to the end card, "✓ 10", and keeps the best as frog\'s, shared with mode A', () => {
        component.start();
        settle(KEYS_AFTER_MS);
        for (let task = 0; task < FROG_NUMBERS; task++) {
          hopAll(fewestWay(component.jump!));
          noMiss(`task ${task + 1}`);
          settle(REVEAL_RIGHT * 1000);
        }
        expect(component.ended).toBeTrue();
        expect(component.points).toBe(44);
        expect(all('.frog-dot.star').length).toBe(10);
        const card = q('.bonus-card[role=status]').textContent!.replace(/\s+/g, ' ');
        expect(card).toContain('Goed gesprongen!');
        expect(card).toContain('✓ 10 getallen gevonden');
        expect(card).toContain('44');
        expect(bonusBest(TestBed.inject(ProgressService).ownerKey(SUMS_BEST_KEY), 'frog')).toBe(44);
        expect(keys().length).toBe(0);
      });
    });

    describe('under reduced motion', () => {
      beforeEach(async () => {
        calm = true;
        await openAt(0.49);
        jumpFrom(38, 65);
      });

      it('puts the frog on its mark at once, with no arc, squash or rings, so no press ever waits', () => {
        tap('+10');
        expect(at()).toBe(48);
        expect(hopping()).toBeFalse();
        expect(q('.frog').style.transitionDuration).toBe('0ms');
        expect(q('.frog-bubble').textContent!.trim()).toBe('48');
        expect(sounds.playPop).toHaveBeenCalledTimes(1);
        expect(q('.frog-ripple')).toBeNull();
        tap('+10');
        tap('+1');
        expect(at()).toBe(59);
        expect(sounds.playPop).toHaveBeenCalledTimes(3);
        expect(all('.frog-trail').length).toBe(3);
        expect(getComputedStyle(q('.frog-goal')).animationName).toBe('none');
      });

      it('draws the trail and the fewest way still, holds the fly still, and the keys never shrink', () => {
        keys().forEach(key => expect(key.style.transform).toBe('none'));
        hopAll([10, 10, 1, 1, 1, 1, 1, 1, 1]);
        expect(q('.frog-fly').style.animationName || q('.frog-fly').style.animation).toContain('none');
        all('.frog-trail').forEach(arc => expect(getComputedStyle(arc).animationName).toBe('none'));
        settle(REVEAL_RIGHT * 1000);
        expect(all('.frog-way').length).toBe(6);
        const still = svg().innerHTML;
        all('.frog-way').forEach(arc => expect(getComputedStyle(arc).animationName).toBe('none'));
        settle(1000);
        expect(svg().innerHTML).toBe(still);
        settle(WAY_NEXT - REVEAL_RIGHT * 1000 - 1000);
        expect(chipText()).toContain('Spring van 65 naar');
      });
    });

    describe('its own showing before Start (step 3b, 2026-12-13)', () => {
      /** The time since the showing started, moved on by `till`; 0 at each spec's start, whatever ran before (2026-12-13). */
      let now = 0;
      beforeEach(() => now = 0);
      function till(ms: number) {
        settle(ms - now);
        now = ms;
      }

      /** A task before Start, its showing started afresh as a second opening does. */
      function showing(from: number, to: number) {
        jumpFrom(from, to, {}, false);
        component.ngAfterViewInit();
        fixture.detectChanges();
        now = 0;
      }

      const pills = () => all('.frog-pill');
      const face = (pill: Element) => pill.textContent!.trim();
      const pillBox = (shown: string) => pills().find(pill => face(pill) === shown)!.querySelector('rect')!.getBoundingClientRect();
      const pressed = () => pills().filter(pill => pill.classList.contains('pressed')).map(face);
      const trails = () => all('.frog-trail');
      const bubbleText = () => q('.frog-bubble')?.textContent!.trim();
      /** The number the frog is drawn on, or hopping to, as the showing has it. */
      const drawnOn = (mark: number) => component.markX(mark);

      /** One 👆, for the eyes only, just under the face: its middle within 8px, its top 6px above to 2px below the face's foot. */
      function fingerOn(shown: string, when: string) {
        const fingers = all('.frog-finger');
        expect(fingers.length).withContext(`one finger ${when}`).toBe(1);
        fingers.forEach(finger => {
          const pill = pillBox(shown);
          const k = scale();
          expect(finger.textContent!.trim()).toBe('👆');
          expect(finger.closest('[aria-hidden="true"]')).withContext(`finger hidden ${when}`).not.toBeNull();
          expect(Math.abs(centreX(finger) - (pill.left + pill.width / 2))).withContext(`finger off ${shown} ${when}`).toBeLessThanOrEqual(8 * k);
          expect(finger.getBoundingClientRect().top - pill.bottom).withContext(`finger's top under ${shown} ${when}`).toBeGreaterThanOrEqual(-6 * k);
          expect(finger.getBoundingClientRect().top - pill.bottom).withContext(`finger's top under ${shown} ${when}`).toBeLessThanOrEqual(2 * k);
        });
      }

      /** The two rings of a landing, centred on the mark. */
      function ringsOn(mark: number, when: string) {
        const rings = all('.frog-ripple');
        expect(rings.length).withContext(`two rings ${when}`).toBe(2);
        rings.forEach(ring => expect(Math.abs(centreX(ring) - markOnScreen(mark))).withContext(`rings ${when}`).toBeLessThan(1));
      }

      /** An arc of the trail as school draws it: from mark to mark, its top a lift above the line. */
      function arcIs(arc: Element, from: number, to: number, lift: number) {
        const [x1, x2] = [component.markX(from), component.markX(to)];
        expect(arc.getAttribute('d')).toBe(`M${x1} ${component.lineY} Q${(x1 + x2) / 2} ${component.lineY - lift} ${x2} ${component.lineY}`);
      }

      describe('with motion', () => {
        beforeEach(() => openAt(0.49));

        it('shows +1 +10, presses +10 and the frog hops a ten, then +1 and a one, the bubble 28, 38, 39, still from 5.2 s', () => {
          // a second opening half way through the first one's showing starts it afresh, never twice over
          till(SHOW_FINGER + SHOW_LIFT + TEN_MS);
          component.ngAfterViewInit();
          fixture.detectChanges();
          expect(component.drawnMark).toBeNull();
          expect(trails().length).withContext('no arc after a second opening').toBe(0);
          expect(q('.frog-ripple')).toBeNull();
          expect(bubbleText()).toBe(component.written(component.frogMark));
          showing(28, 55);
          const home = component.frogMark;
          const hops = component.hops;
          expect(pills().map(face)).withContext('in line order').toEqual(['+1', '+10']);
          expect(pills().every(pill => pill.closest('[aria-hidden="true"]') !== null)).toBeTrue();
          pills().forEach(pill => {
            const rect = pill.querySelector('rect')!;
            expect([rect.getAttribute('width'), rect.getAttribute('height'), rect.getAttribute('rx')]).toEqual(['48', '30', '10']);
            expect(getComputedStyle(rect).fill).toBe(token('--surface-read'));
            expect(getComputedStyle(pill.querySelector('text')!).fill).toBe(token('--text-read'));
          });
          expect(pressed()).toEqual([]);
          expect(bubbleText()).toBe('28');
          till(SHOW_FINGER - 1);
          expect(q('.frog-finger')).withContext('no finger before 800 ms').toBeNull();
          ([
            ['+10', home, home + 10, TEN_MS, 36, 18, '38', SHOW_FINGER],
            ['+1', home + 10, home + 11, ONE_MS, 16, 6, '39', SHOW_FINGER + SHOW_GAP]
          ] as [string, number, number, number, number, number, string, number][]).forEach(([shown, from, to, ms, arc, lift, said, start], hop) => {
            till(start);
            fingerOn(shown, `at ${now} ms`);
            expect(pressed()).withContext(`at ${now} ms`).toEqual([]);
            till(start + SHOW_PRESS - 1);
            expect(pressed()).withContext(`at ${now} ms`).toEqual([]);
            till(start + SHOW_PRESS);
            expect(pressed()).withContext(`at ${now} ms`).toEqual([shown]);
            expect(q('.frog-aim')).withContext(`no aim ring at ${now} ms`).toBeNull();
            const pill = pills().find(drawn => face(drawn) === shown)!;
            expect(getComputedStyle(pill.querySelector('rect')!).fill).toBe(token('--surface-read-press'));
            expect(getComputedStyle(pill).transform).toMatch(/^matrix\(0\.94, 0, 0, 0\.94,/);
            fingerOn(shown, `at ${now} ms`);
            till(start + SHOW_LIFT - 1);
            expect(drawnFrogX()).withContext(`still at ${now} ms`).toBeCloseTo(drawnOn(from), 2);
            expect(bubbleText()).toBe(component.written(from));
            till(start + SHOW_LIFT);
            expect(q('.frog-finger')).withContext(`finger gone at ${now} ms`).toBeNull();
            expect(pressed()).withContext(`up again at ${now} ms`).toEqual([]);
            expect(q('.frog-bubble')).withContext(`bubble gone at the lift, ${now} ms`).toBeNull();
            expect(drawnFrogX()).withContext(`hopping to ${to}`).toBeCloseTo(drawnOn(to), 2);
            expect(hopping()).toBeTrue();
            expect(component.hops).withContext('one leap a hop').toBe(hops + hop + 1);
            expect(component.hopMs).toBe(ms);
            expect(component.arcPx).toBe(arc);
            expect(q('.frog-arc').style.getPropertyValue('--arc')).toBe(`-${arc}px`);
            till(now + ms - 1);
            expect(q('.frog-ripple')).withContext(`in the air at ${now} ms`).toBeNull();
            expect(trails().length).toBe(hop);
            till(now + 1);
            ringsOn(to, `at the touchdown on ${said}, ${now} ms`);
            expect(trails().length).toBe(hop + 1);
            arcIs(trails()[hop], from, to, lift);
            expect(bubbleText()).withContext(`at ${now} ms`).toBe(said);
            expect(q('.frog-bubble').getAttribute('aria-hidden')).toBe('true');
            expect(parseFloat(q('.frog-bubble').style.left)).toBe(component.bubbleX(to));
          });
          expect(now).toBe(4100);
          till(4100 + RIPPLE + RIPPLE_GAP - 1);
          expect(q('.frog-ripple')).not.toBeNull();
          till(4100 + RIPPLE + RIPPLE_GAP);
          expect(q('.frog-ripple')).withContext('rings gone at 4720 ms').toBeNull();
          till(4800);
          const settled = svg().innerHTML;
          let rest = '';
          for (let ms = 5000; ms <= 60000; ms += 200) {
            till(ms);
            expect(trails().length).withContext(`two arcs at ${ms} ms`).toBe(2);
            if (ms < SHOW_REST) {
              expect(svg().innerHTML).withContext(`changed at ${ms} ms`).toBe(settled);
            } else if (ms === SHOW_REST) {
              fingerOn('+10', 'at rest');
              expect(pressed()).toEqual([]);
              rest = svg().innerHTML;
              expect(rest).not.toBe(settled);
            } else {
              expect(svg().innerHTML).withContext(`changed at ${ms} ms`).toBe(rest);
            }
          }
          expect(drawnFrogX()).withContext('the frog stays on 39').toBeCloseTo(drawnOn(home + 11), 2);
          expect(bubbleText()).toBe('39');
          expect(component.hops).toBe(hops + 2);
          expect(sounds.playPop).not.toHaveBeenCalled();
        });

        ([
          [79, 52, ['−10', '−1'], [69, 68]],
          [38, 49, ['−10', '−1'], [28, 27]],
          [95, 84, ['−10', '+1'], [85, 86]]
        ] as [number, number, string[], number[]][]).forEach(([from, to, faces, landings]) => {
          it(`shows ${faces.join(' ')} for ${from} to ${to}, and hops to ${landings.join(' and ')}, never onto ${to}`, () => {
            showing(from, to);
            expect(pills().map(face)).toEqual(faces);
            const mark = (n: number) => n - component.game.line.from;
            till(SHOW_FINGER);
            fingerOn(faces.find(shown => shown.endsWith('10'))!, 'under the ten');
            till(SHOW_FINGER + SHOW_GAP);
            fingerOn(faces.find(shown => !shown.endsWith('10'))!, 'under the one');
            till(SHOW_REST);
            expect(drawnFrogX()).toBeCloseTo(drawnOn(mark(landings[1])), 2);
            expect(bubbleText()).toBe(String(landings[1]));
            arcIs(trails()[0], mark(from), mark(landings[0]), 18);
            arcIs(trails()[1], mark(landings[0]), mark(landings[1]), 6);
          });
        });

        it('makes no sound, buzz or pulse, and changes nothing the game, the score or a screen reader keeps, for 60 s', () => {
          // every SoundService method, not only the ones the game plays
          const sound = sounds as unknown as { [name: string]: () => void };
          const methods = Object.getOwnPropertyNames(Object.getPrototypeOf(sounds))
            .filter(name => name !== 'constructor' && typeof Object.getOwnPropertyDescriptor(Object.getPrototypeOf(sounds), name)!.value === 'function');
          methods.filter(name => !jasmine.isSpy(sound[name])).forEach(name => spyOn(sound, name));
          /** What each live region a screen reader hears says: its text and its name. */
          const heard = () => all('[role="status"], [role="alert"], [aria-live]')
            .filter(region => !region.closest('[aria-hidden="true"]'))
            .map(region => `${region.textContent!.trim()} | ${region.getAttribute('aria-label')}`);
          const opening = component.game;
          const frog = component.frogMark;
          const track = [...component.track];
          const said = heard();
          let shown = false;
          for (let ms = 0; ms <= 60000; ms += ms < 6000 ? 100 : 1000) {
            till(ms);
            shown = shown || trails().length > 0;
            const when = `at ${ms} ms`;
            expect(component.game).withContext(when).toBe(opening);
            expect(component.frogMark).withContext(when).toBe(frog);
            expect(component.jumpHops).withContext(when).toBe(0);
            expect(component.points).withContext(when).toBe(0);
            expect(component.track).withContext(when).toEqual(track);
            heard().forEach(words => expect(said).withContext(`${when}: "${words}" is new`).toContain(words));
            expect(svg().getAttribute('role')).withContext(when).toBe('img');
            expect(svg().getAttribute('aria-label')).withContext(when).toBe('De getallenlijn met de kikker');
          }
          expect(shown).withContext('the frog showed how').toBeTrue();
          methods.forEach(name => expect(sound[name]).withContext(name).not.toHaveBeenCalled());
          expect(pulses.pulse).not.toHaveBeenCalled();
          expect(pulses.tap).not.toHaveBeenCalled();
        });

        ([
          [SHOW_REST, 'at rest on 39'],
          [SHOW_FINGER + SHOW_LIFT + 100, 'in the air to 38'],
          [SHOW_FINGER + SHOW_LIFT + TEN_MS + 100, 'with the rings on 38'],
          [SHOW_FINGER + SHOW_GAP + SHOW_LIFT + 100, 'in the air to 39']
        ] as [number, string][]).forEach(([when, what]) => {
          it(`hops the frog home to 28 at Start ${what}, in 420 ms with a 36px arc, silent with no rings; the keys, never dimmed, take a press from 420 ms`, () => {
            showing(28, 55);
            const home = component.frogMark;
            till(when);
            const hops = component.hops;
            startButton().click();
            fixture.detectChanges();
            expect(pills().length).withContext('faces gone at once').toBe(0);
            expect(q('.frog-finger')).withContext('finger gone at once').toBeNull();
            expect(trails().length).withContext('the showing\'s arcs gone at once').toBe(0);
            expect(q('.frog-ripple')).toBeNull();
            expect(q('.frog-bubble')).withContext('the bubble goes at the lift').toBeNull();
            expect(drawnFrogX()).withContext('hopping home').toBeCloseTo(drawnOn(home), 2);
            expect(hopping()).toBeTrue();
            expect(component.hops).toBe(hops + 1);
            expect(component.hopMs).toBe(TEN_MS);
            expect(component.arcPx).toBe(36);
            expect(chipText()).toBe('Spring van 28 naar 55');
            expect(component.game.frog).toBe(home);
            expect(component.jumpHops).toBe(0);
            const undimmed = (ms: number) => keys().forEach(key => {
              expect(getComputedStyle(key).opacity).withContext(`${key.textContent} at ${ms} ms`).toBe('1');
              expect(key.disabled).withContext(`${key.textContent} at ${ms} ms`).toBeFalse();
            });
            undimmed(0);
            settle(200);
            undimmed(200);
            settle(TEN_MS - 1 - 200);
            undimmed(TEN_MS - 1);
            tap('+1');
            expect(at()).withContext('no hop at 419 ms').toBe(28);
            expect(component.jumpHops).toBe(0);
            expect(q('.frog-bubble')).toBeNull();
            settle(1);
            expect(bubbleText()).withContext('home at 420 ms').toBe('28');
            expect(q('.frog-bubble').getAttribute('aria-hidden')).toBeNull();
            expect(q('.frog-ripple')).withContext('no rings at home').toBeNull();
            expect(sounds.playPop).not.toHaveBeenCalled();
            tap('+1');
            expect(at()).withContext('a hop at 420 ms').toBe(29);
            expect(component.jumpHops).toBe(1);
          });
        });

        [0, SHOW_FINGER + SHOW_PRESS].forEach(when => {
          it(`hops nothing at Start at ${when} ms, the frog home, and the keys take a press from ${KEYS_AFTER_MS} ms as in 3a`, () => {
            showing(28, 55);
            const home = component.frogMark;
            till(when);
            const hops = component.hops;
            startButton().click();
            fixture.detectChanges();
            expect(pills().length).toBe(0);
            expect(q('.frog-finger')).toBeNull();
            expect(component.hops).toBe(hops);
            expect(hopping()).toBeFalse();
            expect(drawnFrogX()).toBeCloseTo(drawnOn(home), 2);
            expect(bubbleText()).toBe('28');
            settle(KEYS_AFTER_MS - 1);
            tap('+1');
            expect(at()).withContext(`no hop at ${KEYS_AFTER_MS - 1} ms`).toBe(28);
            settle(1);
            tap('+1');
            expect(at()).withContext(`a hop at ${KEYS_AFTER_MS} ms`).toBe(29);
          });
        });

        it('scores the first task as if there had been no showing: no hops and no trail at Start, a star for the fewest', () => {
          showing(28, 55);
          till(SHOW_REST);
          const track = [...component.track];
          startButton().click();
          fixture.detectChanges();
          expect(component.jumpHops).toBe(0);
          expect(trails().length).toBe(0);
          expect(component.points).toBe(0);
          expect(component.game.points).toBe(0);
          expect(at()).toBe(28);
          expect(component.track.filter(dot => dot === 'star' || dot === 'found')).toEqual(track.filter(dot => dot === 'star' || dot === 'found'));
          settle(TEN_MS);
          hopAll(fewestWay({ from: 28, to: 55 }));
          expect(component.points).toBe(rightPoints(0));
          expect(q('.frog-float').textContent).toContain('⭐');
          expect(all('.frog-dot.star').length).toBe(1);
          expect(trails().length).toBe(fewestWay({ from: 28, to: 55 }).length);
        });
      });

      describe('under reduced motion', () => {
        beforeEach(async () => {
          calm = true;
          await openAt(0.49);
          showing(28, 55);
        });

        it('shows only the resting picture: +1 +10 and the finger under +10, the frog home, still for 60 s; Start hops nothing', () => {
          expect(pills().map(face)).toEqual(['+1', '+10']);
          fingerOn('+10', 'as the card shows');
          expect(pressed()).toEqual([]);
          expect(drawnFrogX()).toBeCloseTo(component.markX(component.frogMark), 2);
          expect(trails().length).toBe(0);
          expect(q('.frog-ripple')).toBeNull();
          const hops = component.hops;
          const still = svg().innerHTML;
          for (let n = 1; n <= 60; n++) {
            settle(1000);
            expect(svg().innerHTML).withContext(`changed at ${n} s`).toBe(still);
          }
          expect(hopping()).toBeFalse();
          startButton().click();
          fixture.detectChanges();
          expect(pills().length).toBe(0);
          expect(q('.frog-finger')).toBeNull();
          expect(component.hops).toBe(hops);
          expect(hopping()).toBeFalse();
          settle(KEYS_AFTER_MS - 1);
          tap('+1');
          expect(at()).toBe(28);
          settle(1);
          tap('+1');
          expect(at()).toBe(29);
        });
      });

      describe('on a phone', () => {
        let tall: jasmine.Spy;
        /** The board as the phone has it, as the phone specs above lay it; a second call turns the phone. */
        function phone(width: number, height: number) {
          const header = 74;
          const host = el();
          host.style.display = 'block';
          host.style.width = `${width}px`;
          const board = q('.bonus-board');
          const top = board.getBoundingClientRect().top - host.getBoundingClientRect().top + header;
          const room = board.getBoundingClientRect().top + (height - top);
          tall = tall ?? spyOnProperty(window, 'innerHeight', 'get');
          tall.and.returnValue(room);
          component.onResize();
        }

        /** Whether two boxes are this far apart, or more. */
        function clear(a: DOMRect, b: DOMRect, by: number): boolean {
          return a.right + by <= b.left || b.right + by <= a.left || a.bottom + by <= b.top || b.bottom + by <= a.top;
        }

        /** A box on the board, from its units to the screen's. */
        function onBoard(x: number, y: number, width: number, height: number): DOMRect {
          const board = svg().getBoundingClientRect();
          const k = scale();
          return new DOMRect(board.left + x * k, board.top + y * k, width * k, height * k);
        }

        /** What the faces and the finger keep clear of at rest: the bubble, the frog, the ring at its widest beat, the tens and the card. */
        function others(): [string, DOMRect][] {
          const frog = component.markX(component.drawnMark ?? component.frogMark);
          const ring = component.markX(component.game.target);
          return [
            ['the bubble', q('.frog-bubble').getBoundingClientRect()],
            ['the frog', onBoard(frog - 15, component.lineY - 25, 30, 26.5)],
            ['the ring', onBoard(ring - 16, component.lineY - 16, 32, 32)],
            ...all('.frog-written').map(text => [`${text.textContent!.trim()}`, text.getBoundingClientRect()] as [string, DOMRect]),
            ['the card', q('.bonus-card').getBoundingClientRect()]
          ];
        }

        beforeEach(async () => {
          tall = undefined as unknown as jasmine.Spy;
          await openAt(0.49);
          spyOn(window, 'scrollBy');
        });

        [[320, 568], [360, 740], [390, 844], [568, 320]].forEach(([width, height]) => {
          (['nl', 'en', 'es'] as Language[]).forEach(language => {
            it(`puts each face straight above its key and the finger just under it, clear of the bubble, frog, ring, tens and card, at ${width}x${height} in ${language}`, () => {
              phone(width, height);
              component.languageService.setLanguage(language);
              const centres: { [shown: string]: number } = {};
              [[28, 55], [79, 52], [38, 49]].forEach(([from, to]) => {
                showing(from, to);
                const faces = pills().map(face);
                const ten = faces.find(shown => shown.endsWith('10'))!;
                const one = faces.find(shown => !shown.endsWith('10'))!;
                ([[SHOW_FINGER, ten], [SHOW_FINGER + SHOW_GAP, one], [SHOW_REST, ten]] as [number, string][]).forEach(([ms, shown]) => {
                  till(ms);
                  const where = `${from} to ${to} at ${ms} ms`;
                  const board = svg().getBoundingClientRect();
                  [...pills().map(pill => pill.querySelector('rect')!.getBoundingClientRect()), q('.frog-finger').getBoundingClientRect()].forEach((box, i) => {
                    expect(box.left).withContext(`${where}: part ${i} inside`).toBeGreaterThanOrEqual(board.left);
                    expect(box.right).withContext(`${where}: part ${i} inside`).toBeLessThanOrEqual(board.right);
                    expect(box.top).withContext(`${where}: part ${i} inside`).toBeGreaterThanOrEqual(board.top);
                    expect(box.bottom).withContext(`${where}: part ${i} inside`).toBeLessThanOrEqual(board.bottom);
                  });
                  fingerOn(shown, where);
                });
                const drawn = [...faces.map(shown => [shown, pillBox(shown)] as [string, DOMRect]), ['the finger', q('.frog-finger').getBoundingClientRect()] as [string, DOMRect]];
                drawn.forEach(([part, box]) => others().forEach(([other, near]) =>
                  expect(clear(box, near, 4)).withContext(`${from} to ${to} at rest: ${part} 4px clear of ${other}`).toBeTrue()));
                faces.forEach(shown => centres[shown] = pillBox(shown).left + pillBox(shown).width / 2);
              });
              startButton().click();
              fixture.detectChanges();
              expect(Object.keys(centres).sort()).toEqual([...FACES].sort());
              keys().forEach(key => expect(Math.abs(centreX(key) - centres[key.textContent!.trim()]))
                .withContext(`${key.textContent} under its face`).toBeLessThanOrEqual(1));
            });
          });
        });

        it('follows a resize before Start: the faces over the new keys, the frog and its arcs on their marks', () => {
          phone(320, 568);
          showing(28, 55);
          const home = component.frogMark;
          till(SHOW_REST);
          const narrow = component.width;
          phone(390, 844);
          fixture.detectChanges();
          expect(component.width).toBeGreaterThan(narrow);
          expect(drawnFrogX()).toBeCloseTo(drawnOn(home + 11), 2);
          arcIs(trails()[0], home, home + 10, 18);
          arcIs(trails()[1], home + 10, home + 11, 6);
          fingerOn('+10', 'after the turn');
          const centres = pills().map(pill => [face(pill), pillBox(face(pill))] as [string, DOMRect]);
          startButton().click();
          fixture.detectChanges();
          centres.forEach(([shown, box]) =>
            expect(Math.abs(centreX(keyFor(shown)) - (box.left + box.width / 2))).withContext(shown).toBeLessThanOrEqual(1));
        });

        it('rests the finger at least 4px clear of the bubble in 1000 first tasks at 568x320', () => {
          phone(568, 320);
          const random = seeded(41);
          const near: string[] = [];
          for (let n = 0; n < 1000; n++) {
            const { from, to } = firstJump(random);
            showing(from, to);
            till(SHOW_REST);
            if (!clear(q('.frog-finger').getBoundingClientRect(), q('.frog-bubble').getBoundingClientRect(), 4)) {
              near.push(`${from} to ${to}`);
            }
          }
          expect(near.slice(0, 5)).toEqual([]);
          expect(near.length).toBe(0);
        });
      });
    });
  });
});
