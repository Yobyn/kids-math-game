import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FROG_SHAPE, FrogComponent, GIVE_MS, HOP_LONG_MS, HOP_MS, LINE_AT } from './frog.component';
import { FROG_NUMBERS, FrogGame, FrogLine } from './frog-hop';
import { BOARD_MARGIN, END_PULSE, HIT_PULSE, MIN_BOARD } from './bonus.component';
import { END_BUZZ, POINT_BUZZ, RECORD_PULSE, RECORD_SHOW_MS } from './game-feel';
import { REVEAL_MISSED, REVEAL_RIGHT, rightPoints } from './game-sums';
import { FieldPulseService } from '../services/field-pulse.service';
import { ProgressService } from '../services/progress.service';
import { SoundService } from '../services/sound.service';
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
  });
});
