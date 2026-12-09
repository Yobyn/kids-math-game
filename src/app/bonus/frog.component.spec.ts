import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FROG_SHAPE, FrogComponent, GIVE_MS, HOP_LONG_MS, HOP_MS, LINE_AT } from './frog.component';
import { FROG_NUMBERS, FrogGame, FrogLine } from './frog-hop';
import { BOARD_MARGIN, END_PULSE, HIT_PULSE, MIN_BOARD } from './bonus.component';
import { END_BUZZ, POINT_BUZZ } from './game-feel';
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
      expect(sounds.playStar).toHaveBeenCalledWith(1);
    });

    it('says where the frog landed after a first miss, above it, with a chevron towards the number and no buzz', () => {
      component.hop(9);
      settle();
      const bubble = q('.frog-bubble');
      expect(bubble.getAttribute('role')).toBe('status');
      expect(bubble.getAttribute('aria-label')).toBe('Hier is 9');
      expect(bubble.textContent!.trim()).toBe('9');
      expect(q('.frog-chevron').textContent!.trim()).toBe('›');
      // seen, not read out: the slider's content was heard as "0 10 20 ‹"
      expect(q('.frog-chevron').getAttribute('aria-hidden')).toBe('true');
      // above the frog; the line's numbers are below it
      expect(bubble.getBoundingClientRect().bottom).toBeLessThanOrEqual(q('.frog').getBoundingClientRect().top + 1);
      expect(sounds.playTap).toHaveBeenCalled();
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
      expect(q('.frog-chevron').textContent!.trim()).toBe('‹');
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
      expect(sounds.playStar).toHaveBeenCalled();
      settle(REVEAL_RIGHT * 1000);
      expect(component.game.settled).toBe(1);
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
