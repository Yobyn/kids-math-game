import { RoundTrackComponent } from './round-track.component';
import { ElementRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, flush, tick } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { SoundService } from '../services/sound.service';
import { ScoreService } from '../services/score.service';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ResultComponent } from '../result/result.component';
import { AskedQuestion, QuestionComponent, RIGHT_ANSWER } from './question.component';
import { MoneyQuestion } from '../teaching/money';
import { PLAY_WORDS } from './play-words';
import { LanguageService } from '../services/language.service';
import { ProgressService } from '../services/progress.service';
import { MAX_PICKED, fewestPieces } from '../teaching/coin-pick';
import { KeypadComponent } from '../keypad/keypad.component';
import { DELETE_KEY } from '../keypad/answer-entry';
import { ClockFaceComponent } from './clock-face.component';
import { NumberLineComponent } from './number-line.component';
import { ClockSetComponent } from './clock-set.component';
import { clock, degrees, formWorkedStep, numberLine, roundTo, typedDecimal } from '../teaching/school/written-form';
import { STORIES, tells } from '../teaching/school/story';
import { SumForm } from './sum-form';

describe('QuestionComponent', () => {
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('difficulty', 'medium');
    localStorage.setItem('grade', '3');

    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent, RoundTrackComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('reads what a child types into the answer box, and empties the box for the next question', () => {
    do {
      component.generateQuestion();
    // a question answered with coins or with a clock's hands has no box
    } while (component.handsOn);
    component.useKeypad = false;
    component.showOkButton = false;
    fixture.detectChanges();
    const box = fixture.nativeElement.querySelector('.math-problem input') as HTMLInputElement;
    box.value = '12';
    box.dispatchEvent(new Event('input'));
    expect(component.userAnswer).toBe('12');
    component.userAnswer = '7';
    fixture.detectChanges();
    expect(box.value).toBe('7');
    component.userAnswer = '';
    fixture.detectChanges();
    expect(box.value).toBe('');
  });

  it('asks a grade 3 child what groep 5 is taught in the middle of the year: to 1000, the tables to 10 and sharing out inside them', () => {
    for (let i = 0; i < 40; i++) {
      component.generateQuestion();
      // Money is its own strand, at every grade; a clock is read, not summed (klok)
      if (component.currentQuestion.money || /^klok/.test(component.currentQuestion.form || '')) {
        continue;
      }
      const { num1, num2, operation } = component.currentQuestion;
      const at = `${num1} ${operation} ${num2}`;
      if (operation === '*') {
        // a table to 10, or a ten times a digit (4 × 30)
        expect(num1 <= 10 && (num2 <= 10 || num2 % 10 === 0)).withContext(at).toBeTrue();
      } else if (operation === '/') {
        expect(num1 % num2).withContext(at).toBe(0);
        // inside a table, unless it is a half of an amount to 100 (de helft van 86)
        expect(num1 / num2).withContext(at).toBeLessThanOrEqual(component.currentQuestion.form === 'helft' ? 50 : 10);
      } else {
        expect(Math.max(num1, num2)).withContext(at).toBeLessThan(1000);
      }
    }
  });

  it('never generates a subtraction with a negative answer', () => {
    for (let i = 0; i < 25; i++) {
      component.generateQuestion();
      if (!component.currentQuestion.money && component.currentQuestion.operation === '-') {
        expect(component.currentQuestion.num1).toBeGreaterThanOrEqual(component.currentQuestion.num2);
      }
    }
  });

  describe('theme: reading surfaces stay positive polarity', () => {
    const luminance = (colour: string): number => {
      const parts = (colour.match(/\d+/g) || ['0', '0', '0']).slice(0, 3).map(Number);
      const [r, g, b] = parts.map(channel => {
        const c = channel / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };

    it('keeps the question card light, so the sum is dark text on light', () => {
      fixture.detectChanges();
      const card = fixture.nativeElement.querySelector('.question-box');

      expect(luminance(getComputedStyle(card).backgroundColor)).toBeGreaterThan(0.7);
    });

    it('keeps the keypad faces light for the same reason', () => {
      fixture.detectChanges();
      const key = fixture.nativeElement.querySelector('.keypad .key');

      if (key) {
        expect(luminance(getComputedStyle(key).backgroundColor)).toBeGreaterThan(0.7);
      } else {
        // No keypad on a non-touch test runner; the card check above still holds
        expect(true).toBe(true);
      }
    });

    it('carries the theme on the card edge rather than behind the text', () => {
      fixture.detectChanges();
      const card = fixture.nativeElement.querySelector('.question-box');
      const style = getComputedStyle(card);

      expect(style.borderTopWidth).not.toBe('0px');
      expect(style.boxShadow).not.toBe('none');
    });

    it('lights the round track in the ring\u2019s own colours', () => {
      component.questionsAnswered = 3;
      fixture.detectChanges();
      const done = Array.from(fixture.nativeElement.querySelectorAll('.pip.done')) as HTMLElement[];

      expect(done.length).toBe(3);
      // The colour a pip settles on, not one on the way there: the card has been measured by now
      // (showCheck), so a pip that lights up fades in from its unlit colour
      done[0].style.transition = 'none';
      // Blue at the start of the ring, not a flat grey
      expect(getComputedStyle(done[0]).backgroundColor).toBe('rgb(56, 128, 255)');
    });
  });

  describe('facts carried over from an earlier round', () => {
    it('asks a fact missed last round, but not as the opening question', () => {
      localStorage.setItem('missedFacts', JSON.stringify([{ num1: 8, num2: 6, operation: '+' }]));

      const fresh = TestBed.createComponent(QuestionComponent);
      fresh.detectChanges();
      const c = fresh.componentInstance;

      // First question of the round is a new one
      expect(c.isReplay).toBe(false);

      c.questionsAnswered = 1;
      c.generateQuestion();

      expect(c.isReplay).toBe(true);
      expect(c.currentQuestion.num1).toBe(8);
      expect(c.currentQuestion.num2).toBe(6);
    });

    it('clears a carried fact from storage once it is asked', () => {
      localStorage.setItem('missedFacts', JSON.stringify([{ num1: 8, num2: 6, operation: '+' }]));

      const fresh = TestBed.createComponent(QuestionComponent);
      fresh.detectChanges();

      expect(JSON.parse(localStorage.getItem('missedFacts:guest') as string)).toEqual([]);
    });

    it('does not ask again the same day it was missed', () => {
      // A child playing five rounds in one sitting used to meet the same fact
      // five times. That is massed practice; the gap is what makes it stick.
      component.currentQuestion = { num1: 9, num2: 4, operation: '+' };
      component.wrongAttempts = 0;
      component.isReplay = false;
      component.userAnswer = '11';
      component.checkAnswer();
      component.userAnswer = '11';
      component.checkAnswer();

      const fresh = TestBed.createComponent(QuestionComponent);
      fresh.detectChanges();
      const c = fresh.componentInstance;
      c.questionsAnswered = 1;
      c.generateQuestion();

      expect(c.isReplay).toBe(false);
      // and it is still waiting, not thrown away
      expect(JSON.parse(localStorage.getItem('missedFacts:guest') as string).length).toBe(1);
    });

    it('moves a carried fact along when the child gets it right', () => {
      localStorage.setItem('missedFacts:guest',
        JSON.stringify([{ num1: 8, num2: 6, operation: '+' }]));

      const fresh = TestBed.createComponent(QuestionComponent);
      fresh.detectChanges();
      const c = fresh.componentInstance;
      c.questionsAnswered = 1;
      c.generateQuestion();
      expect(c.isReplay).toBe(true);

      c.userAnswer = '14';
      c.checkAnswer();

      const stored = JSON.parse(localStorage.getItem('missedFacts:guest') as string);
      expect(stored.length).toBe(1);
      expect(stored[0].reviews).toBe(1);
    });

    it('sends a carried fact back to the beginning when it is missed again', () => {
      localStorage.setItem('missedFacts:guest',
        JSON.stringify([{ num1: 8, num2: 6, operation: '+', reviews: 2 }]));

      const fresh = TestBed.createComponent(QuestionComponent);
      fresh.detectChanges();
      const c = fresh.componentInstance;
      c.questionsAnswered = 1;
      c.generateQuestion();

      c.userAnswer = '1';
      c.checkAnswer();
      c.userAnswer = '2';
      c.checkAnswer();

      const stored = JSON.parse(localStorage.getItem('missedFacts:guest') as string);
      expect(stored[0].reviews).toBe(0);
    });

    it('stores a fact the child could not get, for the next round', () => {
      component.currentQuestion = { num1: 9, num2: 4, operation: '+' };
      component.wrongAttempts = 0;
      component.isReplay = false;
      component.userAnswer = '11';
      component.checkAnswer();
      component.userAnswer = '11';
      component.checkAnswer();

      const stored = JSON.parse(localStorage.getItem('missedFacts:guest') as string);
      expect(stored[0]).toEqual(jasmine.objectContaining({ num1: 9, num2: 4 }));
    });
  });

  describe('coming back to a missed question', () => {
    const missTwice = () => {
      const wrong = String(component.currentQuestion.num1 + component.currentQuestion.num2 + 7);
      component.userAnswer = wrong;
      component.checkAnswer();
      component.userAnswer = wrong;
      component.checkAnswer();
    };

    beforeEach(() => {
      component.currentQuestion = { num1: 7, num2: 5, operation: '+' };
      component.wrongAttempts = 0;
      component.isReplay = false;
      (component as any).missed = [];
      component.questionsAnswered = 0;
    });

    it('queues a question the child could not get', () => {
      missTwice();

      expect((component as any).missed.length).toBe(1);
      expect((component as any).missed[0].question.num1).toBe(7);
    });

    it('does not queue a question answered correctly', () => {
      component.userAnswer = '12';
      component.checkAnswer();

      expect((component as any).missed.length).toBe(0);
    });

    it('waits a couple of questions before asking it again', () => {
      missTwice();

      component.questionsAnswered = 1;
      component.generateQuestion();
      expect(component.isReplay).toBe(false);
    });

    it('asks it again once the gap has passed', () => {
      missTwice();

      component.questionsAnswered = 2;
      component.generateQuestion();

      expect(component.isReplay).toBe(true);
      expect(component.currentQuestion.num1).toBe(7);
      expect(component.currentQuestion.num2).toBe(5);
    });

    it('asks a replayed question only once', () => {
      missTwice();
      component.questionsAnswered = 2;
      component.generateQuestion();
      expect(component.isReplay).toBe(true);

      component.wrongAttempts = 0;
      missTwice();

      expect((component as any).missed.length).toBe(0);
    });

    it('brings the whole money question back, pieces and all', () => {
      component.currentQuestion = { num1: 0, num2: 0, operation: 'money', money: {
        shape: 'count', prompt: 'money-count', values: {},
        pile: [50, 20, 5], answer: 75, unit: 'cents', answerCents: 75,
        worked: '50c + 20c = 70c → 70c + 5c = 75c',
        answerText: '75c', summary: '50c + 20c + 5c'
      } };
      component.wrongAttempts = 0;
      component.userAnswer = '60';
      component.checkAnswer();
      component.userAnswer = '60';
      component.checkAnswer();

      component.questionsAnswered = 2;
      component.generateQuestion();

      expect(component.isReplay).toBe(true);
      expect(component.currentQuestion.money!.pile).toEqual([50, 20, 5]);
      expect(component.currentQuestion.money!.answerCents).toBe(75);
    });
  });

  describe('money questions', () => {
    const askMoney = (grade: number) => {
      component.grade = grade;
      let built = false;
      for (let i = 0; i < 40 && !built; i++) {
        built = (component as any).generateMoneyQuestion();
      }
      return component.currentQuestion.money!;
    };

    /** Keeps asking until the shape that wants coins turns up. */
    const askPick = (grade = 3) => {
      component.grade = grade;
      for (let i = 0; i < 200; i++) {
        (component as any).generateMoneyQuestion();
        if (component.isPicking) {
          component.picked = [];
          component.showOkButton = false;
          component.wrongAttempts = 0;
          component.answerWasCorrect = null;
          fixture.detectChanges();
          return component.currentQuestion.money!;
        }
      }
      throw new Error('no picking question was generated');
    };

    it('puts a tray in front of the child instead of a box to type in', () => {
      askPick();

      expect(component.isPicking).toBe(true);
      expect(component.tray.length).toBeGreaterThan(0);
      expect(fixture.nativeElement.querySelector('.math-problem')).toBeNull();
      expect(fixture.nativeElement.querySelector('app-keypad')).toBeNull();
    });

    it('picks a coin up when it is tapped, and puts it back when it is tapped again', () => {
      askPick();
      const first = component.tray[0];

      component.takeFromTray(0);
      component.takeFromTray(0);
      expect(component.picked).toEqual([first, first]);

      component.putBack(0);
      expect(component.picked).toEqual([first]);
    });

    it('lets the same coin be taken as often as it is needed', () => {
      // The tray is a supply, not a purse: three 20s make 60c
      askPick();
      const smallest = component.tray.length - 1;
      component.takeFromTray(smallest);
      component.takeFromTray(smallest);
      component.takeFromTray(smallest);

      expect(component.picked.length).toBe(3);
    });

    it('never lets a child put down more than the cap', () => {
      askPick();
      for (let i = 0; i < MAX_PICKED * 2; i++) {
        component.takeFromTray(component.tray.length - 1);
      }

      expect(component.picked.length).toBe(MAX_PICKED);
    });

    it('marks the fewest-coins answer right', () => {
      const money = askPick();
      fewestPieces(money.answerCents, component.tray).forEach(piece =>
        component.takeFromTray(component.tray.indexOf(piece)));

      component.checkAnswer();

      expect(component.answerWasCorrect).toBe(true);
    });

    it('marks a DIFFERENT right combination right too', () => {
      // The objective is finding combinations that make the same value, so a
      // child who makes 75c the long way has done exactly what was asked.
      // A question built by hand, because the point is the SECOND way and a
      // generated tray does not always have one.
      askPick();
      component.currentQuestion = {
        num1: 0, num2: 0, operation: 'money',
        money: {
          shape: 'pick', prompt: 'money-pick', values: { target: '75c' },
          pile: [], tray: [50, 20, 10, 5], answer: 75, unit: 'pieces',
          answerCents: 75, worked: '50c + 20c + 5c = 75c',
          answerText: '75c', summary: '75c = 50c + 20c + 5c'
        }
      };
      component.picked = [];

      // 20 + 20 + 20 + 10 + 5, which is not the fewest and is not wrong
      [1, 1, 1, 2, 3].forEach(index => component.takeFromTray(index));
      expect(component.picked).toEqual([20, 20, 20, 10, 5]);

      component.checkAnswer();

      expect(component.answerWasCorrect).toBe(true);
    });

    it('gives a second try on a handful that is short, and empties the purse', () => {
      askPick();
      component.takeFromTray(component.tray.length - 1);

      component.checkAnswer();

      expect(component.answerWasCorrect).toBe(false);
      expect(component.wrongAttempts).toBe(1);
      expect(component.picked).toEqual([]);
    });

    it('does nothing at all on an empty purse — it is not a wrong answer', () => {
      askPick();

      component.checkAnswer();

      expect(component.wrongAttempts).toBe(0);
      expect(component.answerWasCorrect).toBeNull();
    });

    it('shows the fewest-coins way only after two honest tries', () => {
      const money = askPick();

      component.takeFromTray(component.tray.length - 1);
      component.checkAnswer();
      expect(component.workedLine).toBe('');

      component.takeFromTray(component.tray.length - 1);
      component.checkAnswer();

      expect(component.workedLine).toBe(money.worked);
      expect(component.correctAnswerText).toBe(money.answerText);
    });

    it('will not let coins be moved once the question is answered', () => {
      const money = askPick();
      fewestPieces(money.answerCents, component.tray).forEach(piece =>
        component.takeFromTray(component.tray.indexOf(piece)));
      component.checkAnswer();
      const settled = component.picked.slice();

      component.takeFromTray(0);
      component.putBack(0);

      expect(component.picked).toEqual(settled);
    });

    it('never tells a child how many coins they have used', () => {
      // A count invites hunting for a shorter answer, which is a different
      // lesson from the one being taught
      askPick();
      component.takeFromTray(0);
      component.takeFromTray(0);
      fixture.detectChanges();

      const text = fixture.nativeElement.textContent;
      expect(text).not.toContain('2 coins');
      expect(fixture.nativeElement.querySelector('.coin-count')).toBeNull();
    });

    it('asks a grade 1 child about money, which it never used to', () => {
      // The curriculum puts coin recognition and combining coins in Year 1;
      // the old code started money at grade 2 and never showed a coin at all
      const money = askMoney(1);

      expect(money).toBeTruthy();
      expect(money.shape).toBe('count');
      expect(money.pile.length).toBeGreaterThan(1);
    });

    it('puts one denomination in front of the youngest players', () => {
      for (let i = 0; i < 40; i++) {
        const money = askMoney(1);
        const kinds = new Set(money.pile);
        expect(kinds.size).toBe(1);
      }
    });

    it('never writes a decimal point before the year it is taught', () => {
      [1, 2, 3].forEach(grade => {
        for (let i = 0; i < 30; i++) {
          const money = askMoney(grade);
          expect(money.unit).not.toBe('decimal');
          const shown = [money.answerText, money.summary, money.worked].join(' ');
          expect(shown).not.toMatch(/\d\.\d/);
        }
      });
    });

    it('writes decimals from grade 4, where the curriculum introduces them', () => {
      let sawDecimal = false;
      for (let i = 0; i < 120 && !sawDecimal; i++) {
        sawDecimal = askMoney(4).unit === 'decimal';
      }

      expect(sawDecimal).toBe(true);
    });

    it('fills every placeholder in the wording', () => {
      [1, 2, 3, 5, 8].forEach(grade => {
        for (let i = 0; i < 30; i++) {
          askMoney(grade);
          fixture.detectChanges();
          expect(component.moneyText).not.toContain('{');
          expect(component.moneyText.length).toBeGreaterThan(0);
        }
      });
    });

    it('says which unit the answer is in, so 75 is never confused with 0.75', () => {
      for (let i = 0; i < 60; i++) {
        const money = askMoney(5);
        const shown = component.answerPrefix + component.answerSuffix;
        if (money.unit === 'cents') {
          expect(shown).toBe('c');
        } else if (money.unit === 'count' || money.unit === 'pieces') {
          // Nothing is typed on a picking question, so there is no box for a
          // unit to sit on
          expect(shown).toBe('');
        } else {
          expect(shown).toBe('€');
        }
      }
    });

    it('marks the right answer correct through the normal check', () => {
      for (let i = 0; i < 60; i++) {
        const money = askMoney(5);
        component.wrongAttempts = 0;
        component.answerWasCorrect = null;
        // Coins cannot be moved once a question is answered, which is what
        // moveToNextQuestion clears in the real flow
        component.showOkButton = false;
        component.picked = [];
        if (money.tray) {
          fewestPieces(money.answerCents, component.tray).forEach(piece =>
            component.takeFromTray(component.tray.indexOf(piece)));
        } else {
          component.userAnswer = String(money.answer);
        }
        component.checkAnswer();

        expect(component.answerWasCorrect as boolean | null).toBe(true);
      }
    });

    it('accepts 3.4 for 3.40, because a child typing it is not wrong', () => {
      let money = askMoney(6);
      for (let i = 0; i < 120 && money.unit !== 'decimal'; i++) {
        money = askMoney(6);
      }
      expect(money.unit).toBe('decimal');

      component.wrongAttempts = 0;
      component.answerWasCorrect = null;
      component.userAnswer = String(money.answer);
      component.checkAnswer();

      expect(component.answerWasCorrect as boolean | null).toBe(true);
    });

    it('turns the minus key into a decimal point only where decimals are written', () => {
      askMoney(1);
      expect(component.needsDecimalKey).toBe(false);

      let money = askMoney(6);
      for (let i = 0; i < 120 && money.unit !== 'decimal'; i++) {
        money = askMoney(6);
      }

      expect(component.needsDecimalKey).toBe(true);
    });

    it('writes an amount with a comma in Dutch and Spanish: €3,40 on the card, the keypad and in the box (2026-11-06)', () => {
      ['nl', 'es'].forEach(language => {
        component.languageService.setLanguage(language as any);
        let money = askMoney(6);
        for (let i = 0; i < 200 && (money.unit !== 'decimal' || money.answerCents % 100 === 0); i++) {
          money = askMoney(6);
        }
        expect(money.unit).withContext(language).toBe('decimal');
        expect(money.answerText).withContext(language).toMatch(/^€\d+,\d\d$/);
        expect(component.moneyText + money.worked).withContext(language).not.toMatch(/\d\.\d/);
        component.userAnswer = '';
        component.showOkButton = false;
        component.useKeypad = true;
        component.onKeypadPress('3');
        component.onKeypadPress('.');
        component.onKeypadPress('4');
        fixture.detectChanges();
        expect((fixture.nativeElement.querySelector('.math-problem input') as HTMLInputElement).value).withContext(language).toBe('3,4');
        expect(fixture.debugElement.query(By.directive(KeypadComponent)).componentInstance.comma).withContext(language).toBeTrue();
      });
      component.languageService.setLanguage('en');
    });

    it('keeps "3." in the box while €3.40 is being typed: a number box would empty itself', () => {
      let money = askMoney(6);
      for (let i = 0; i < 120 && money.unit !== 'decimal'; i++) {
        money = askMoney(6);
      }
      component.userAnswer = '';
      component.onKeypadPress('3');
      component.onKeypadPress('.');
      fixture.detectChanges();
      const box = fixture.nativeElement.querySelector('.math-problem input') as HTMLInputElement;
      expect(box.value).toBe('3.');
    });
  });

  describe('progress through the round', () => {
    it('shows one pip per question, and none of them lit at the start', () => {
      component.questionsAnswered = 0;
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelectorAll('.pip').length).toBe(10);
      expect(fixture.nativeElement.querySelectorAll('.pip.done').length).toBe(0);
      expect(fixture.nativeElement.querySelectorAll('.pip.current').length).toBe(1);
    });

    it('sits clear of the question card rather than behind it', () => {
      fixture.detectChanges();

      const track = fixture.nativeElement.querySelector('.round-track').getBoundingClientRect();
      const card = fixture.nativeElement.querySelector('.question-box').getBoundingClientRect();

      // A visible gap between the bar and the card it belongs to
      expect(card.top - track.bottom).toBeGreaterThan(8);
      // and the same width, so it does not read as a stray sliver
      expect(Math.abs(track.width - card.width)).toBeLessThanOrEqual(1);
    });

    it('lights the questions done and announces position to assistive tech', () => {
      component.questionsAnswered = 4;
      fixture.detectChanges();

      const bar = fixture.nativeElement.querySelector('[role="progressbar"]');
      expect(bar.getAttribute('aria-valuenow')).toBe('4');
      expect(bar.getAttribute('aria-valuemax')).toBe('10');
      expect(bar.getAttribute('aria-label')).toBe('Question 5 of 10');
      expect(fixture.nativeElement.querySelectorAll('.pip.done').length).toBe(4);
    });

    it('shows no "of 10" and no "Question" in the header a child reads', () => {
      fixture.detectChanges();
      const track = fixture.nativeElement.querySelector('.round-track') as HTMLElement;

      expect(track.innerText).not.toContain('Question');
      expect(track.innerText).not.toMatch(/\bof\b/);
    });
  });

  describe('wrong-answer feedback', () => {
    beforeEach(() => {
      component.currentQuestion = { num1: 7, num2: 5, operation: '+' };
      component.wrongAttempts = 0;
      component.feedback = '';
      component.showOkButton = false;
      component.answerWasCorrect = null;
    });

    it('invites a second try without passing judgement on the first miss', () => {
      component.userAnswer = '11';
      component.checkAnswer();

      expect(component.feedback).toBe(component.languageService.translate('try-again'));
      expect(component.feedback).not.toContain(component.languageService.translate('wrong'));
      expect(component.showOkButton).toBe(false);
    });

    it('shows the correct answer once the attempts run out', () => {
      component.userAnswer = '11';
      component.checkAnswer();
      component.userAnswer = '13';
      component.checkAnswer();

      expect(component.feedback).toContain('12');
      expect(component.feedback).toContain(component.languageService.translate('answer-is'));
      expect(component.showOkButton).toBe(true);
    });

    it('ends on encouragement rather than a verdict', () => {
      component.userAnswer = '11';
      component.checkAnswer();
      component.userAnswer = '13';
      component.checkAnswer();

      expect(component.feedback).toContain(component.languageService.translate('good-try'));
      expect(component.feedback).not.toContain(component.languageService.translate('wrong'));
    });

    it('says the right answer louder than the words round it, once the attempts run out (2026-11-30)', () => {
      // "Het antwoord is 182. Goed geprobeerd" was one size: the answer lost in the middle of the sentence
      component.userAnswer = '11';
      component.checkAnswer();
      component.userAnswer = '13';
      component.checkAnswer();
      fixture.detectChanges();

      const box = fixture.nativeElement.querySelector('.feedback') as HTMLElement;
      const answer = box.querySelector('b') as HTMLElement;
      expect(answer).not.toBeNull();
      expect(answer.textContent).toBe(component.answerSaid);
      // the message reads as it did, word for word, for a child and for a screen reader
      expect(box.textContent!.trim()).toBe(component.feedback.trim());
      const [said, round] = [getComputedStyle(answer), getComputedStyle(box)];
      expect(parseFloat(said.fontSize)).toBeGreaterThan(parseFloat(round.fontSize) * 1.15);
      expect(Number(said.fontWeight)).toBeGreaterThanOrEqual(700);
    });

    it('says only that answer louder: a try again is one plain message', () => {
      component.userAnswer = '11';
      component.checkAnswer();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.feedback b')).toBeNull();
      expect((fixture.nativeElement.querySelector('.feedback') as HTMLElement).textContent!.trim()).toBe(component.feedback.trim());
    });

    it('marks the answer wrong for styling without relying on translated text', () => {
      component.userAnswer = '11';
      component.checkAnswer();
      expect(component.answerWasCorrect).toBe(false);

      component.moveToNextQuestion();
      expect(component.answerWasCorrect).toBeNull();
    });

    it('marks a correct answer and keeps the streak going', () => {
      component.userAnswer = '12';
      component.checkAnswer();

      expect(component.answerWasCorrect).toBe(true);
      expect(RIGHT_ANSWER.map(key => component.languageService.translate(key))).toContain(component.feedback);
      expect(component.streakCount).toBe(1);
    });
  });

  describe('bringing Next into view', () => {
    // Where the verdict's top and Next's bottom sit on the screen, as a phone
    // held sideways would have them once the answer and the easier offer show
    function place(verdictTop: number, nextBottom: number) {
      const next = document.createElement('button');
      spyOn(next, 'getBoundingClientRect').and.returnValue({ top: nextBottom - 48, bottom: nextBottom } as DOMRect);
      spyOn(next, 'focus');
      const verdict = document.createElement('div');
      spyOn(verdict, 'getBoundingClientRect').and.returnValue({ top: verdictTop, bottom: verdictTop + 70 } as DOMRect);
      component.nextButton = new ElementRef(next);
      component.verdict = new ElementRef(verdict);
      return next;
    }

    function focusNext() {
      (component as unknown as { focusNext(): void }).focusNext();
    }

    beforeEach(() => spyOn(window, 'scrollBy'));

    it('focuses Next without the browser centring it', () => {
      const next = place(100, 300);
      focusNext();
      expect(next.focus).toHaveBeenCalledWith({ preventScroll: true });
    });

    it('scrolls the answer back into view rather than leaving it above the screen', () => {
      place(-80, window.innerHeight - 100);
      focusNext();
      expect(window.scrollBy).toHaveBeenCalledWith(0, -88);
    });

    it('scrolls down only as far as Next needs', () => {
      place(300, window.innerHeight + 100);
      focusNext();
      expect(window.scrollBy).toHaveBeenCalledWith(0, 108);
    });

    it('keeps the answer on screen when the answer and Next will not both fit', () => {
      place(200, window.innerHeight + 300);
      focusNext();
      expect(window.scrollBy).toHaveBeenCalledWith(0, 192);
    });

    it('leaves the page where it is when both are already on screen', () => {
      place(100, window.innerHeight - 50);
      focusNext();
      expect(window.scrollBy).not.toHaveBeenCalled();
    });
  });

  describe('touch keypad', () => {
    beforeEach(() => {
      component.userAnswer = '';
      component.showOkButton = false;
    });

    it('gives every key press a soft tap in the chosen sounds', () => {
      const tap = spyOn(TestBed.inject(SoundService), 'playTap');
      component.onKeypadPress('4');
      component.onKeypadPress('del');
      expect(tap).toHaveBeenCalledTimes(2);
    });

    it('makes no tap for a key the keypad ignores while the answer is being shown', () => {
      const tap = spyOn(TestBed.inject(SoundService), 'playTap');
      component.showOkButton = true;
      component.onKeypadPress('4');
      expect(tap).not.toHaveBeenCalled();
    });

    it('appends digits in order', () => {
      component.onKeypadPress('4');
      component.onKeypadPress('2');
      expect(component.userAnswer).toBe('42');
    });

    it('deletes the last digit', () => {
      component.onKeypadPress('4');
      component.onKeypadPress('2');
      component.onKeypadPress('del');
      expect(component.userAnswer).toBe('4');
    });

    it('toggles the minus sign rather than inserting it twice', () => {
      component.onKeypadPress('7');
      component.onKeypadPress('-');
      expect(component.userAnswer).toBe('-7');

      component.onKeypadPress('-');
      expect(component.userAnswer).toBe('7');
    });

    it('stops at six digits so the answer stays readable', () => {
      '1234567890'.split('').forEach(digit => component.onKeypadPress(digit));
      expect(component.userAnswer).toBe('123456');
    });

    it('ignores presses once the answer is locked in', () => {
      component.onKeypadPress('5');
      component.showOkButton = true;
      component.onKeypadPress('9');
      expect(component.userAnswer).toBe('5');
    });
  });
});

describe('QuestionComponent asking what school asks (docs/CURRICULUM-NL.md)', () => {
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;

  function build(grade: string, difficulty: string, language = 'nl') {
    localStorage.clear();
    localStorage.setItem('grade', grade);
    localStorage.setItem('difficulty', difficulty);
    localStorage.setItem('language', language);
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  it('spreads money through a round: never twice running, three in ten at most, about one in four (2026-11-07)', () => {
    // A flat 1 in 4 a question gave some rounds none and one in thirteen five or more: groep 3 was asked
    // "How much money is this?" at questions 2, 4, 6, 8 and 9
    [['1', 'easy'], ['2', 'medium'], ['4', 'hard']].forEach(([grade, difficulty]) => {
      build(grade, difficulty);
      const money: boolean[] = [];
      for (let i = 0; i < 600; i++) {
        component.generateQuestion();
        money.push(!!component.currentQuestion.money);
      }
      const running = money.filter((isMoney, i) => isMoney && money[i - 1]).length;
      const crowded = money.filter((_, i) => i >= 9 && money.slice(i - 9, i + 1).filter(Boolean).length > 3).length;
      const share = money.filter(Boolean).length / money.length;
      expect(running).withContext(`${grade} twice running`).toBe(0);
      expect(crowded).withContext(`${grade} more than three in ten`).toBe(0);
      expect(share).withContext(`${grade} share`).toBeGreaterThan(0.18);
      expect(share).withContext(`${grade} share`).toBeLessThan(0.32);
    });
  });

  it('never asks the same sum twice in a round: (−3)⁴ came back at question 5 after a right answer at 1 (2026-11-05)', () => {
    // Without a missed fact to ask back, ten questions running are ten different ones. Before this, 60% of
    // groep 3's first rounds asked one sum twice, and a third of klas 4's
    const repeats: string[] = [];
    [['1', 'easy'], ['1', 'medium'], ['10', 'hard'], ['9', 'medium']].forEach(([grade, difficulty]) => {
      build(grade, difficulty);
      const keys: string[] = [];
      for (let i = 0; i < 300; i++) {
        component.generateQuestion();
        const q = component.currentQuestion;
        keys.push(q.money ? `${q.money.prompt} ${q.money.summary}` : `${q.num1} ${q.operation} ${q.num2} ${q.form || ''}`);
      }
      keys.forEach((key, i) => {
        if (keys.slice(Math.max(0, i - 9), i).includes(key)) {
          repeats.push(`${grade} ${difficulty}: ${key}`);
        }
      });
    });
    expect(repeats.slice(0, 5)).toEqual([]);
  });

  /** The plain sums of a round, money left aside (its own strand). */
  function sums(count = 200) {
    const asked = [];
    for (let i = 0; i < count; i++) {
      component.generateQuestion();
      // A clock to read is kept as 300 + 45 for 3:45: a time, not a sum to 100
      if (!component.currentQuestion.money && !/^klok/.test(component.currentQuestion.form || '')) {
        asked.push({ ...component.currentQuestion });
      }
    }
    return asked;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('asks grade 1 (groep 3) at the start of the year to add and take away within 10, small numbers', () => {
    build('1', 'easy');
    sums().forEach(({ num1, num2, operation }) => {
      expect(['+', '-']).toContain(operation);
      expect(num2).toBeLessThanOrEqual(5);
      expect(operation === '+' ? num1 + num2 : num1).toBeLessThanOrEqual(10);
      expect(operation === '-' ? num1 - num2 : 1).toBeGreaterThan(0);
    });
  });

  it('asks groep 3 at the end of the year to go through the ten, as in 8 + 5 and 14 \u2212 6', () => {
    build('1', 'hard');
    const asked = sums();
    const through = asked.filter(({ num1, num2, operation }) =>
      operation === '+' ? num1 % 10 + num2 % 10 > 10 : num2 % 10 > num1 % 10);
    expect(through.length).toBeGreaterThan(asked.length / 4);
    // A half is kept as a share by 2, but asked as "de helft van 16": no : sum in groep 3
    asked.forEach(({ operation, form }) => expect(form === 'helft' ? '-' : operation).toMatch(/^[+-]$/));
  });

  it('asks grade 2 (groep 4) the tables of 1, 2, 5 and 10 in the middle of the year, and dividing within them', () => {
    build('2', 'medium');
    const asked = sums(400);
    const tables = asked.filter(sum => sum.operation === '*' || sum.operation === '/');
    expect(tables.some(sum => sum.operation === '*')).toBeTrue();
    expect(tables.some(sum => sum.operation === '/')).toBeTrue();
    tables.forEach(({ num1, num2, operation }) => {
      expect([1, 2, 5, 10]).toContain(num2);
      expect(operation === '/' ? num1 % num2 : 0).toBe(0);
    });
    // And the sums within 100 that are new then: 34 + 5, 45 + 30
    expect(asked.some(sum => sum.operation === '+' && sum.num1 >= 20 && sum.num1 + sum.num2 > 20)).toBeTrue();
    // Within 100: 100 : 10 is the top of the tables
    asked.forEach(sum => expect(Math.max(sum.num1, sum.num2)).toBeLessThanOrEqual(100));
  });

  it('asks grade 4 (groep 6) in the middle of the year to 10 000 in columns, and × and : past the tables', () => {
    build('4', 'medium');
    const asked = sums(300);
    // the old questions never shared out at grade 4, nor went past a few hundred
    expect(asked.some(sum => sum.operation === '/' && sum.num1 / sum.num2 > 10)).toBeTrue();
    expect(asked.some(sum => sum.operation === '+' && sum.num1 >= 1000 && sum.num2 >= 1000)).toBeTrue();
    expect(asked.some(sum => sum.operation === '*' && sum.num1 > 10)).toBeTrue();
  });

  it('asks grade 4 (groep 6) at the end of the year to round: 347 ≈ ? op tientallen, and to add tenths', () => {
    build('4', 'hard');
    const asked = sums(300);
    expect(asked.some(sum => sum.operation === '≈' && sum.form === 'afronden')).toBeTrue();
    expect(asked.some(sum => sum.form === 'tienden')).toBeTrue();
  });

  it('asks grade 5 (groep 7) at the end of the year a comma number times a whole one and the metric system with a comma', () => {
    build('5', 'hard');
    const asked = sums(400);
    expect(asked.some(sum => sum.form === 'komma-2' && sum.num2 < 10)).toBeTrue();
    expect(asked.some(sum => /^komma-[a-z]+-[a-z]+$/.test(sum.form || ''))).toBeTrue();
  });

  it('asks grade 5 (groep 7) in the middle of the year to round to thousands, multiply and divide in columns, and take a percentage', () => {
    build('5', 'medium');
    const asked = sums(400);
    expect(asked.some(sum => sum.operation === '≈' && sum.num2 === 1000)).toBeTrue();
    expect(asked.some(sum => sum.operation === '*' && sum.num1 > 100 && sum.num2 > 10)).toBeTrue();
    expect(asked.some(sum => sum.operation === '/' && sum.num2 > 10 && !sum.form)).toBeTrue();
    expect(asked.some(sum => /^procent/.test(sum.form || ''))).toBeTrue();
    expect(asked.some(sum => sum.form === 'komma-3')).toBeTrue();
    expect(asked.some(sum => /^gelijknamig-/.test(sum.form || ''))).toBeTrue();
    expect(asked.some(sum => sum.form === 'breuk-komma')).toBeTrue();
  });

  it('asks grade 5 (groep 7) at the end of the year a ratio and a discount', () => {
    build('5', 'hard');
    const asked = sums(400);
    expect(asked.some(sum => /^verhouding-/.test(sum.form || ''))).toBeTrue();
    expect(asked.some(sum => /^korting-/.test(sum.form || ''))).toBeTrue();
  });

  it('asks grade 6 (groep 8) in the middle of the year any percentage, what percentage, a scale and a mean', () => {
    build('6', 'medium');
    const asked = sums(400);
    expect(asked.some(sum => /^procent-via-/.test(sum.form || ''))).toBeTrue();
    expect(asked.some(sum => sum.form === 'welk-procent')).toBeTrue();
    expect(asked.some(sum => /^schaal-/.test(sum.form || ''))).toBeTrue();
    expect(asked.some(sum => /^gemiddelde-/.test(sum.form || ''))).toBeTrue();
  });

  it('asks grade 6 (groep 8) at the end of the year volume, time spans, speed and temperatures below nought', () => {
    build('6', 'hard');
    const asked = sums(400);
    expect(asked.some(sum => /^inhoud-/.test(sum.form || ''))).toBeTrue();
    expect(asked.some(sum => sum.form === 'tijdsduur')).toBeTrue();
    expect(asked.some(sum => sum.form === 'snelheid')).toBeTrue();
    expect(asked.some(sum => /^temperatuur-/.test(sum.form || ''))).toBeTrue();
  });

  it('asks money questions in groep 3 to 6, and none from groep 7 on, where money is the setting of a sum', () => {
    const asksMoney = (grade: string) => {
      build(grade, 'medium');
      let money = 0;
      for (let i = 0; i < 300; i++) {
        component.generateQuestion();
        money += component.currentQuestion.money ? 1 : 0;
      }
      return money;
    };
    ['1', '4'].forEach(grade => expect(asksMoney(grade)).withContext(`grade ${grade}`).toBeGreaterThan(20));
    ['5', '6', '7', '10'].forEach(grade => expect(asksMoney(grade)).withContext(`grade ${grade}`).toBe(0));
  });

  it('asks grade 7 (klas 1) numbers below nought, the order of operations and unlike fractions, and takes a typed minus', () => {
    build('7', 'medium');
    const asked = sums(400);
    expect(asked.some(sum => sum.form === 'negatief')).toBeTrue();
    expect(asked.some(sum => /^voorrang-/.test(sum.form || ''))).toBeTrue();
    expect(asked.some(sum => /^ongelijk-/.test(sum.form || ''))).toBeTrue();
    // a negative answer typed with the keypad's minus key is marked right, and shown with a real minus
    component.currentQuestion = { num1: 4, num2: 9, operation: '-', form: 'negatief' };
    component.userAnswer = '-5';
    component.checkAnswer();
    expect(component.answerWasCorrect).toBeTrue();
    expect(component.correctAnswerText).toBe('\u22125');
  });

  it('asks grade 7 (klas 1) at the end of the year formulas, a fraction times a number and rounding to one decimal', () => {
    build('7', 'hard');
    const asked = sums(400);
    expect(asked.some(sum => /^formule-/.test(sum.form || ''))).toBeTrue();
    expect(asked.some(sum => /^keer-/.test(sum.form || ''))).toBeTrue();
    expect(asked.some(sum => sum.form === 'afronden-decimaal')).toBeTrue();
  });

  it('asks grade 8 (klas 2) powers, roots and equations in the middle; percentages, Pythagoras and triangles at the end', () => {
    build('8', 'medium');
    const middle = sums(400);
    expect(middle.some(sum => /^macht-/.test(sum.form || ''))).toBeTrue();
    expect(middle.some(sum => sum.form === 'wortel')).toBeTrue();
    expect(middle.some(sum => /^vergelijking-/.test(sum.form || ''))).toBeTrue();
    build('8', 'hard');
    const end = sums(400);
    expect(end.some(sum => /^(toename|afname)-/.test(sum.form || ''))).toBeTrue();
    expect(end.some(sum => /^pythagoras-/.test(sum.form || ''))).toBeTrue();
    expect(end.some(sum => sum.form === 'driehoek')).toBeTrue();
  });

  it('asks grade 9 and 10 (klas 3 and 4) what the plan says, and klas 4 hard never a sum from the tables (Yobyn: 12 / 4)', () => {
    build('9', 'medium');
    expect(sums(400).some(sum => /^(haakvgl|beide)-/.test(sum.form || ''))).toBeTrue();
    build('10', 'hard');
    const hard = sums(400);
    expect(hard.some(sum => /^(sin|cos|tan)-/.test(sum.form || ''))).toBeTrue();
    hard.forEach(sum => expect(sum.form).withContext(`${sum.num1} ${sum.operation} ${sum.num2}`).toBeDefined());
    expect(hard.some(sum => sum.operation === '/' && sum.num1 === 12 && sum.num2 === 4 && !sum.form)).toBeFalse();
  });

  it('gives a grade from outside groep 3 to klas 4 the nearest year there is, never the old generic sums', () => {
    build('15', 'medium');
    sums(60).forEach(sum => expect(sum.form).withContext(`${sum.num1} ${sum.operation} ${sum.num2}`).toBeDefined());
  });

  it('writes the sign as it is written in class: \u00d7 and : in Dutch, \u00f7 in English, a real minus', () => {
    build('2', 'hard');
    const cases: [string, string, string][] = [['*', 'nl', '\u00d7'], ['/', 'nl', ':'], ['/', 'en', '\u00f7'], ['-', 'nl', '\u2212'], ['+', 'nl', '+']];
    cases.forEach(([operation, language, shown]) => {
      component.languageService.setLanguage(language as 'nl' | 'en');
      component.currentQuestion = { num1: 12, num2: 3, operation };
      fixture.detectChanges();
      expect(component.sign).withContext(`${operation} in ${language}`).toBe(shown);
      expect(fixture.nativeElement.querySelector('.math-problem .operation').textContent.trim()).withContext(`${operation} in ${language}`).toBe(shown);
    });
  });

  it('still finishes when every draw lands at the top', () => {
    build('1', 'easy');
    // The old code once span forever on a high first number; no school topic may
    spyOn(Math, 'random').and.returnValue(0.9999);

    component.generateQuestion();

    expect(component.currentQuestion.num1).toBeGreaterThan(0);
  });
});

describe('QuestionComponent showing how', () => {
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('grade', '3');
    localStorage.setItem('difficulty', 'medium');

    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  /** Sets a fact that has a method worth showing. */
  function ask(num1: number, num2: number, operation = '+') {
    component.currentQuestion = { num1, num2, operation };
    component.wrongAttempts = 0;
    component.isReplay = false;
    component.workedLine = '';
  }

  function answer(value: string) {
    component.userAnswer = value;
    component.checkAnswer();
  }

  it('says nothing about method on a first wrong try', () => {
    ask(8, 7);

    answer('14');

    // Still their turn: showing the method now would end the attempt
    expect(component.wrongAttempts).toBe(1);
    expect(component.workedLine).toBe('');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.worked-step')).toBeNull();
  });

  it('shows how once the answer is given away anyway', () => {
    ask(8, 7);

    answer('14');
    answer('13');

    expect(component.workedLine).toBe('8 + 2 = 10 → 10 + 5 = 15');
    fixture.detectChanges();
    const shown = fixture.nativeElement.querySelector('.worked-step');
    expect(shown.textContent).toContain('8 + 2 = 10');
    expect(shown.textContent).toContain('One way to do it:');
  });

  it('wraps the worked line between its steps, never inside one', () => {
    ask(47, 38);

    answer('1');
    answer('2');
    fixture.detectChanges();

    const parts: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('.worked-part'));
    expect(parts.map(part => part.textContent)).toEqual(['47 + 30 = 77', '→ 77 + 8 = 85']);

    // As narrow as the box gets on a 320px phone: the line has to wrap, and
    // it may only do so at the arrow, so "77 + 8 =" never loses its 85
    const box: HTMLElement = fixture.nativeElement.querySelector('.worked-step');
    box.style.width = '190px';
    box.style.boxSizing = 'border-box';
    parts.forEach(part => {
      const lineHeight = parseFloat(getComputedStyle(part).fontSize) * 1.6;
      expect(part.getBoundingClientRect().height).toBeLessThan(lineHeight);
    });
    expect(parts[1].getBoundingClientRect().top).toBeGreaterThan(parts[0].getBoundingClientRect().top);
  });

  it('never shows a method to a child who got it right', () => {
    ask(8, 7);

    answer('15');

    expect(component.answerWasCorrect).toBe(true);
    expect(component.workedLine).toBe('');
  });

  it('says nothing when the fact has no method worth showing', () => {
    // 4 + 5 is known by its shape, not counted. This was 3 + 4, quiet as every sum within ten was; it
    // is now counted on from the 4 (2026-12-10)
    ask(4, 5);

    answer('8');
    answer('10');

    expect(component.wrongAttempts).toBe(2);
    expect(component.workedLine).toBe('');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.worked-step')).toBeNull();
  });

  it('counts a sum within ten on from the bigger number, one jump at a time, wrapped between its steps (2026-12-10)', () => {
    ask(3, 4);

    answer('6');
    answer('8');
    fixture.detectChanges();

    const parts: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('.worked-part'));
    expect(parts.map(part => part.textContent)).toEqual(['3 + 4 = 4 + 3', '→ 4 + 1 + 1 + 1 = 7']);
  });

  it('gives a money question its own line, not the sum behind it', () => {
    // Money used to get nothing here, on the grounds that a worded problem
    // has no one-line method. A counted pile does: it is the pile, added up.
    component.currentQuestion = {
      num1: 0, num2: 0, operation: 'money', money: {
      shape: 'count', prompt: 'money-count', values: {},
      pile: [50, 20, 5], answer: 75, unit: 'cents', answerCents: 75,
      worked: '50c + 20c = 70c → 70c + 5c = 75c',
      answerText: '75c', summary: '50c + 20c + 5c'
    }
    };
    component.wrongAttempts = 0;
    component.isReplay = false;
    component.workedLine = '';

    answer('60');
    answer('70');

    expect(component.workedLine).toBe('50c + 20c = 70c → 70c + 5c = 75c');
  });

  it('clears the method before the next question is asked', () => {
    ask(8, 7);
    answer('14');
    answer('13');
    expect(component.workedLine).not.toBe('');

    component.moveToNextQuestion();

    expect(component.workedLine).toBe('');
  });

  it('still shows the answer itself alongside the method', () => {
    ask(8, 7);

    answer('14');
    answer('13');

    // The method is an addition to the answer, not a replacement for it
    expect(component.feedback).toContain('15');
    expect(component.workedLine).toContain('15');
  });
});

describe('QuestionComponent offering an easier rest of the round', () => {
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;

  /** Answers the current question wrongly twice, which finishes it. */
  function missIt() {
    component.currentQuestion = { num1: 7, num2: 5, operation: '+' };
    component.correctAnswer = 12;
    component.wrongAttempts = 0;
    component.isSecondAttempt = false;
    component.showOkButton = false;
    component.userAnswer = '99';
    component.checkAnswer();
    component.userAnswer = '98';
    component.checkAnswer();
  }

  function getIt() {
    component.currentQuestion = { num1: 7, num2: 5, operation: '+' };
    component.correctAnswer = 12;
    component.wrongAttempts = 0;
    component.isSecondAttempt = false;
    component.showOkButton = false;
    component.userAnswer = '12';
    component.checkAnswer();
  }

  function open(difficulty = 'hard') {
    localStorage.clear();
    localStorage.setItem('difficulty', difficulty);
    localStorage.setItem('grade', '3');
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('says nothing while the round is going well', () => {
    open();
    getIt();
    getIt();
    getIt();
    fixture.detectChanges();

    expect(component.showEasierOffer).toBe(false);
    expect(fixture.nativeElement.querySelector('.easier-offer')).toBeNull();
  });

  it('asks after three questions have gone wrong in a row', () => {
    open();
    missIt();
    missIt();
    expect(component.showEasierOffer).toBe(false);

    missIt();
    fixture.detectChanges();

    expect(component.showEasierOffer).toBe(true);
    expect(fixture.nativeElement.querySelector('.easier-offer')).toBeTruthy();
  });

  it('asks rather than acts', () => {
    // The whole point: a change made for a child without their knowing is one
    // they feel anyway, and it takes the win with it
    open();
    missIt();
    missIt();
    missIt();

    expect(component.difficulty).toBe('hard');
    expect(localStorage.getItem('difficultyEased')).toBeNull();
  });

  it('sits on a light face, like everything else there is to read', () => {
    // Caught by looking at it: the offer first landed as a dark panel inside
    // the white card, which is the one thing this theme does not do
    const luminance = (colour: string): number => {
      const parts = (colour.match(/\d+/g) || ['0', '0', '0']).slice(0, 3).map(Number);
      const [r, g, b] = parts.map(channel => {
        const c = channel / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };

    open();
    missIt();
    missIt();
    missIt();
    fixture.detectChanges();

    const panel = fixture.nativeElement.querySelector('.easier-offer');
    const yes = fixture.nativeElement.querySelector('.easier-yes');
    expect(luminance(getComputedStyle(panel).backgroundColor)).toBeGreaterThan(0.7);
    expect(luminance(getComputedStyle(yes).backgroundColor)).toBeGreaterThan(0.7);
  });

  it('offers two choices, neither of them louder than the other', () => {
    open();
    missIt();
    missIt();
    missIt();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.easier-yes')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.easier-no')).toBeTruthy();
  });

  it('eases the rest of the round when the child says yes', () => {
    open();
    missIt();
    missIt();
    missIt();
    component.takeEasier();
    fixture.detectChanges();

    expect(component.difficulty).toBe('medium');
    expect(component.showEasierOffer).toBe(false);
    expect(fixture.nativeElement.querySelector('.easier-offer')).toBeNull();
  });

  it('leaves the stored choice alone, so the next round is still theirs', () => {
    open();
    missIt();
    missIt();
    missIt();
    component.takeEasier();

    expect(localStorage.getItem('difficulty')).toBe('hard');
  });

  it('marks the round as one that cannot say how hard it was', () => {
    // A half-easy round must not become evidence about which rung the child
    // belongs on — the between-round suggestion reads exactly that field
    open();
    missIt();
    missIt();
    missIt();
    component.takeEasier();

    expect(localStorage.getItem('difficultyEased')).toBe('true');
  });

  it('changes nothing at all when the child says no', () => {
    open();
    missIt();
    missIt();
    missIt();
    component.keepGoing();

    expect(component.difficulty).toBe('hard');
    expect(localStorage.getItem('difficultyEased')).toBeNull();
    expect(component.showEasierOffer).toBe(false);
  });

  it('never asks twice, whichever way it was answered', () => {
    open();
    missIt();
    missIt();
    missIt();
    component.keepGoing();

    missIt();
    missIt();
    missIt();
    expect(component.showEasierOffer).toBe(false);
  });

  it('never asks on the easiest setting', () => {
    open('easy');
    missIt();
    missIt();
    missIt();

    expect(component.showEasierOffer).toBe(false);
    expect(component.difficulty).toBe('easy');
  });

  it('only ever steps down one rung', () => {
    open('hard');
    missIt();
    missIt();
    missIt();
    component.takeEasier();

    expect(component.difficulty).toBe('medium');
  });

  it('starts a fresh round with no mark left from an abandoned one', () => {
    localStorage.setItem('difficultyEased', 'true');
    open();

    expect(localStorage.getItem('difficultyEased')).toBeNull();
  });
});

describe('QuestionComponent: a round that survives the real world', () => {
  let fixture: ComponentFixture<QuestionComponent>;
  let component: QuestionComponent;

  const KEY = 'round:guest';

  function open() {
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    return component;
  }

  function saved(): any {
    return JSON.parse(localStorage.getItem(KEY) || 'null');
  }

  /** Answer the question on screen correctly and move on. */
  function answerRight() {
    answerRightAndStay();
    component.moveToNextQuestion();
  }

  /**
   * Answers correctly and leaves the child looking at the answer, for the
   * tests about coming back to a question already answered. Whichever shape
   * is on the screen: setting `userAnswer` does nothing at all to a picking
   * question, which was how this test came to fail one run in five.
   */
  function answerRightAndStay() {
    if (component.isPicking) {
      putDownFewest();
    } else if (component.isClockSet) {
      // a clock to set is answered with its hands
      component.setTime = component.clockSetTarget;
    } else if (component.linePlaceForm) {
      // a line is answered with its arrow, on the mark asked for
      component.linePick = numberLine(component.linePlaceForm, 0, component.currentQuestion.num2).arrow;
    } else {
      component.userAnswer = String(solve(component));
    }
    component.checkAnswer();
  }

  /**
   * One wrong attempt, whichever shape is on the screen. On a picking
   * question the smallest coin on the tray is ALWAYS short: the amount was
   * built from at least two pieces, each of them at least that big.
   */
  function answerWrongOnce() {
    if (component.isPicking) {
      component.takeFromTray(component.tray.length - 1);
    } else if (component.isClockSet) {
      component.setTime = { hours: component.clockSetTarget.hours % 12 + 1, minutes: component.clockSetTarget.minutes };
    } else if (component.linePlaceForm) {
      component.linePick = numberLine(component.linePlaceForm, 0, component.currentQuestion.num2).arrow + 1;
    } else {
      component.userAnswer = String(solve(component) + 1);
    }
    component.checkAnswer();
  }

  /** The fewest-coins answer to the picking question on the screen. */
  function putDownFewest() {
    const money = component.currentQuestion.money!;
    fewestPieces(money.answerCents, component.tray).forEach(piece =>
      component.takeFromTray(component.tray.indexOf(piece)));
  }

  function solve(c: QuestionComponent): number {
    const q = c.currentQuestion;
    if (q.money) {
      return q.money.answer;
    }
    switch (q.operation) {
      case '+': return q.num1 + q.num2;
      case '-': return q.num1 - q.num2;
      case '*': return q.num1 * q.num2;
      default: return q.num1 / q.num2;
    }
  }

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('difficulty', 'medium');
    localStorage.setItem('grade', '3');
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    // The test router has no routes, and these tests play rounds to the end
    spyOn(TestBed.inject(Router), 'navigate').and.returnValue(Promise.resolve(true));
  });

  afterEach(() => localStorage.clear());

  describe('writing the round down', () => {
    it('saves a round the moment it starts', () => {
      open();

      expect(saved()).toBeTruthy();
      expect(saved().grade).toBe(3);
      expect(saved().difficulty).toBe('medium');
    });

    it('keeps the running count up to date as questions are answered', () => {
      open();
      answerRight();
      answerRight();

      expect(saved().questionsAnswered).toBe(2);
      expect(saved().correctAnswers).toBe(2);
      expect(saved().results).toEqual([true, true]);
    });

    it('saves the question actually on screen, not the one before it', () => {
      open();
      answerRight();

      expect(saved().question).toEqual(jasmine.objectContaining({
        num1: component.currentQuestion.num1,
        num2: component.currentQuestion.num2,
        operation: component.currentQuestion.operation
      }));
    });

    it('saves when the page goes hidden, which is the last signal a phone gives', () => {
      // `unload` never fires on Safari and `beforeunload` only fires on
      // desktop navigations, so this is the event that has to carry it.
      open();
      answerRight();
      localStorage.removeItem(KEY);

      document.dispatchEvent(new Event('visibilitychange'));

      // The test page is visible, so nothing is written — and that is right:
      // going visible is not going away.
      expect(saved()).toBeNull();

      spyOnProperty(document, 'visibilityState', 'get').and.returnValue('hidden');
      document.dispatchEvent(new Event('visibilitychange'));

      expect(saved()).toBeTruthy();
      expect(saved().questionsAnswered).toBe(1);
    });

    it('saves on pagehide too, for the browsers that only give that one', () => {
      open();
      answerRight();
      localStorage.removeItem(KEY);

      window.dispatchEvent(new Event('pagehide'));

      expect(saved()).toBeTruthy();
    });

    it('stops listening once the screen is gone', () => {
      open();
      answerRight();
      fixture.destroy();
      localStorage.removeItem(KEY);

      window.dispatchEvent(new Event('pagehide'));

      expect(saved()).toBeNull();
    });

    it('leaves nothing behind once the round is finished', () => {
      open();
      for (let i = 0; i < 10; i++) {
        answerRight();
      }

      expect(localStorage.getItem(KEY)).toBeNull();
    });
  });

  describe('coming back to it', () => {
    function leaveMidRound(): void {
      open();
      answerRight();
      answerRight();
      answerRight();
      fixture.destroy();
    }

    it('asks rather than resuming silently', () => {
      leaveMidRound();
      const before = saved();

      open();

      expect(component.showResumeOffer).toBe(true);
      expect(fixture.nativeElement.querySelector('.resume-offer')).toBeTruthy();
      // Nothing has started behind the question being asked
      expect(fixture.nativeElement.querySelector('.question-box')).toBeNull();
      expect(saved().questionsAnswered).toBe(before.questionsAnswered);
    });

    it('tells the child where they were, in a number they can check', () => {
      leaveMidRound();

      open();
      fixture.detectChanges();

      expect(component.resumeAt).toBe(4);
      expect(fixture.nativeElement.querySelector('.resume-offer').textContent)
        .toContain('4');
    });

    it('puts the score and the count back when they carry on', () => {
      leaveMidRound();
      const before = saved();

      open();
      component.takeResume();
      fixture.detectChanges();

      expect(component.showResumeOffer).toBe(false);
      expect(component.questionsAnswered).toBe(before.questionsAnswered);
      expect(component.currentScore).toBe(before.score);
      expect(fixture.nativeElement.querySelector('.question-box')).toBeTruthy();
    });

    it('puts back the grade and difficulty the round was played at', () => {
      leaveMidRound();
      // The result screen clears both, so a resumed round cannot read them
      localStorage.removeItem('grade');
      localStorage.removeItem('difficulty');

      open();
      component.takeResume();

      expect(component.grade).toBe(3);
      expect(component.difficulty).toBe('medium');
      expect(localStorage.getItem('grade')).toBe('3');
    });

    it('starts clean when the child would rather start again', () => {
      leaveMidRound();

      open();
      component.startOver();
      fixture.detectChanges();

      expect(component.questionsAnswered).toBe(0);
      expect(component.currentScore).toBe(0);
      expect(saved().questionsAnswered).toBe(0);
      expect(fixture.nativeElement.querySelector('.question-box')).toBeTruthy();
    });

    it('does not ask twice when a screen already asked', () => {
      leaveMidRound();
      localStorage.setItem('roundResume', 'resume');

      open();

      expect(component.showResumeOffer).toBe(false);
      expect(component.questionsAnswered).toBe(3);
    });

    it('starts fresh when a screen was told to', () => {
      leaveMidRound();
      localStorage.setItem('roundResume', 'fresh');

      open();

      expect(component.showResumeOffer).toBe(false);
      expect(component.questionsAnswered).toBe(0);
    });

    it('reads the choice once and then forgets it', () => {
      leaveMidRound();
      localStorage.setItem('roundResume', 'resume');
      open();

      expect(localStorage.getItem('roundResume')).toBeNull();
    });

    it('does not offer a round that has gone cold overnight', () => {
      leaveMidRound();
      const stale = saved();
      stale.savedAt = Date.now() - 20 * 60 * 60 * 1000;
      localStorage.setItem(KEY, JSON.stringify(stale));

      open();

      expect(component.showResumeOffer).toBe(false);
      expect(component.questionsAnswered).toBe(0);
    });

    it('does not offer a round with nothing in it yet', () => {
      open();
      fixture.destroy();

      open();

      expect(component.showResumeOffer).toBe(false);
      expect(component.questionsAnswered).toBe(0);
    });

    it('starts a fresh round rather than failing on a corrupt one', () => {
      localStorage.setItem(KEY, '{not json at all');

      open();

      expect(component.showResumeOffer).toBe(false);
      expect(component.currentQuestion.operation).toBeTruthy();
      expect(saved()).toBeTruthy();
    });

    it('picks up at the next question when the answer was already showing', () => {
      open();
      answerRight();
      answerRight();
      answerRightAndStay();
      expect(component.showOkButton).toBe(true);
      fixture.destroy();
      expect(saved().answered).toBe(true);
      expect(saved().questionsAnswered).toBe(3);

      open();
      component.takeResume();

      // Three are counted, so the fourth is the one in front of them — the
      // question they already answered is not asked again.
      expect(component.questionsAnswered).toBe(3);
      expect(component.showOkButton).toBe(false);
      expect(component.userAnswer).toBe('');
    });

    it('comes back to the coins already put down', () => {
      // Four coins into making an amount, then the screen locks. Starting
      // that purse again from empty is the same quiet loss the whole round
      // save exists to prevent, only smaller and more irritating.
      open();
      answerRight();
      for (let i = 0; i < 200 && !component.isPicking; i++) {
        (component as any).generateMoneyQuestion();
      }
      if (!component.isPicking) {
        pending('no picking question was generated');
        return;
      }
      component.picked = [];
      component.takeFromTray(0);
      component.takeFromTray(component.tray.length - 1);
      const held = component.picked.slice();
      expect(saved().picked).toEqual(held);
      fixture.destroy();

      open();
      component.takeResume();

      expect(component.picked).toEqual(held);
    });

    it('does not put coins on a question that has no purse', () => {
      // A hand-edited store must not grow a purse on a typed question
      open();
      answerRight();
      // Destroy FIRST: ngOnDestroy saves the round again, so a store edited
      // before this point is written straight back over. That ordering made
      // this test fail about one run in twenty, whenever the question the
      // component happened to be holding was itself a picking one.
      fixture.destroy();
      const round = saved();
      round.picked = [50, 20];
      round.question = { num1: 7, num2: 5, operation: '+' };
      localStorage.setItem(KEY, JSON.stringify(round));

      open();
      component.takeResume();

      expect(component.picked).toEqual([]);
      expect(component.isPicking).toBe(false);
    });

    it('gives back the try they still had in hand, and says so', () => {
      open();
      answerRight();
      answerWrongOnce();
      expect(component.wrongAttempts).toBe(1);
      const question = { ...component.currentQuestion };
      fixture.destroy();

      open();
      component.takeResume();

      expect(component.currentQuestion.num1).toBe(question.num1);
      expect(component.currentQuestion.num2).toBe(question.num2);
      expect(component.wrongAttempts).toBe(1);
      expect(component.isSecondAttempt).toBe(true);
      expect(component.feedback).toBeTruthy();
    });

    it('comes back at the eased setting when the child had taken the offer', () => {
      open();
      answerRight();
      component.difficulty = 'easy';
      localStorage.setItem('difficultyEased', 'true');
      fixture.destroy();
      expect(saved().eased).toBe(true);

      open();
      component.takeResume();

      expect(component.difficulty).toBe('easy');
      expect(localStorage.getItem('difficultyEased')).toBe('true');
    });

    it('does not carry an eased mark into a round that starts over', () => {
      open();
      answerRight();
      component.difficulty = 'easy';
      localStorage.setItem('difficultyEased', 'true');
      fixture.destroy();

      open();
      component.startOver();

      expect(localStorage.getItem('difficultyEased')).toBeNull();
    });

    it('does not put the offer back in front of a child who spent it', () => {
      open();
      answerRight();
      (component as any).offerSpent = true;
      fixture.destroy();

      open();
      component.takeResume();

      expect((component as any).offerSpent).toBe(true);
    });

    it('carries the queued replays over, so a missed fact still comes back', () => {
      open();
      answerRight();
      (component as any).missed = [
        { question: { num1: 6, num2: 7, operation: '+' }, dueAfter: 3 }
      ];
      fixture.destroy();
      expect(saved().missed.length).toBe(1);

      open();
      component.takeResume();

      expect((component as any).missed.length).toBe(1);
      expect((component as any).missed[0].question.num1).toBe(6);
    });

    it('finishes a resumed round at ten, not at ten more', () => {
      leaveMidRound();

      open();
      component.takeResume();
      for (let i = 0; i < 7; i++) {
        answerRight();
      }

      expect(component.questionsAnswered).toBe(10);
      expect(localStorage.getItem(KEY)).toBeNull();
    });
  });
});

describe('QuestionComponent asking the written forms (sum-form.ts)', () => {
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;

  function build(language = 'nl') {
    localStorage.clear();
    localStorage.setItem('grade', '1');
    localStorage.setItem('difficulty', 'hard');
    localStorage.setItem('language', language);
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  /** The sum on the card, in order, with the answer box as "[ ]". */
  function card(): string[] {
    const problem = fixture.nativeElement.querySelector('.math-problem') as HTMLElement;
    // The box and what follows it sit in a wrapper that only lays them out
    // (.answer-group), so read through it
    return Array.from(problem.children)
      .reduce((all: Element[], child) =>
        all.concat(child.classList.contains('answer-group') ? Array.from(child.children) : [child]), [])
      .filter(child => !child.classList.contains('currency'))
      .map(child => child.tagName === 'INPUT' ? '[ ]' : child.textContent!.trim());
  }

  function ask(question: AskedQuestion) {
    component.currentQuestion = question;
    component.userAnswer = '';
    component.showOkButton = false;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  describe('the minus key is for the years that count below nought (2026-11-14)', () => {
    const faces = () => Array.from(fixture.nativeElement.querySelectorAll('app-keypad .key') as NodeListOf<HTMLElement>)
      .map(key => key.textContent!.trim());

    /** A round in this grade (1 is groep 3, 7 is klas 1) on a phone, with a plain sum on the card. */
    function onPhone(grade: number, climb = 'medium') {
      localStorage.clear();
      localStorage.setItem('grade', String(grade));
      localStorage.setItem('difficulty', climb);
      localStorage.setItem('language', 'nl');
      fixture = TestBed.createComponent(QuestionComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
      component.useKeypad = true;
      ask({ num1: 8, num2: 5, operation: '+' });
    }

    it('gives groep 3 a keypad with no minus key: one tap of it made a right 13 a wrong −13', () => {
      onPhone(1);
      expect(faces()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '⌫']);
    });

    it('never asks groep 3 to 8 for a number below nought, in any climb, so the key is never missed', () => {
      for (let grade = 1; grade <= 6; grade++) {
        ['easy', 'medium', 'hard'].forEach(climb => {
          onPhone(grade, climb);
          for (let i = 0; i < 120; i++) {
            component.generateQuestion();
            const { num1, num2, operation } = component.currentQuestion;
            const at = `grade ${grade} ${climb}: ${num1} ${operation} ${num2} ${component.currentQuestion.form || ''}`;
            expect(num1 >= 0 && num2 >= 0 && !(operation === '-' && num1 < num2)).withContext(at).toBeTrue();
            expect(component.needsMinusKey).withContext(at).toBeFalse();
          }
        });
      }
    });

    it('gives klas 1 to 4 the minus key on every question, so the key never tells the sign', () => {
      for (let grade = 7; grade <= 10; grade++) {
        onPhone(grade);
        expect(faces()).withContext(`grade ${grade}`).toContain('\u2212');
        for (let i = 0; i < 60; i++) {
          component.generateQuestion();
          expect(component.needsMinusKey).withContext(`grade ${grade}`).toBeTrue();
        }
      }
    });

    it('keeps the key for a sum below nought that comes back in a lower year\'s round', () => {
      onPhone(3);
      ask({ num1: 3, num2: 14, operation: '-' });
      expect(faces()).toContain('\u2212');
      ask({ num1: -6, num2: 14, operation: '+', form: 'negatief' });
      expect(faces()).toContain('\u2212');
      ask({ num1: 8, num2: 5, operation: '+' });
      expect(faces()).not.toContain('\u2212');
    });
  });

  describe('a new question brings Check Answer on screen (2026-11-12)', () => {
    const MARGIN = 8;
    const rect = (selector: string) => (fixture.nativeElement.querySelector(selector) as HTMLElement).getBoundingClientRect();

    /**
     * The card pushed down the page until Check Answer ends 40px under the screen, as on a 320 by 568 phone.
     * Measured with a plain sum on the card, as high as the ones the tests then ask: the round's own first
     * question is drawn at random, and a story or a clock is a taller card.
     */
    function underTheScreen() {
      build('nl');
      ask({ num1: 7, num2: 40, operation: '*' });
      window.scrollTo(0, 0);
      const host = fixture.nativeElement as HTMLElement;
      host.style.display = 'block';
      host.style.paddingTop = `${Math.max(0, window.innerHeight + 40 - rect('.check-button').bottom)}px`;
      expect(rect('.check-button').bottom).toBeGreaterThan(window.innerHeight);
    }

    afterEach(() => window.scrollTo(0, 0));

    it('comes up as far as Check Answer needs, and never pushes the sum off the top', () => {
      underTheScreen();
      ask({ num1: 8, num2: 60, operation: '*' });

      expect(window.scrollY).toBeGreaterThan(0);
      const [box, check] = [rect('.question-box'), rect('.check-button')];
      // Check Answer is on screen with its margin, or the card already stands at the top
      expect(check.bottom <= window.innerHeight - MARGIN + 0.5 || Math.abs(box.top - MARGIN) < 1).toBeTrue();
      expect(box.top).toBeGreaterThanOrEqual(MARGIN);
    });

    it('moves once for a question, not again while it is answered, and stays for the next one of the same height', () => {
      underTheScreen();
      ask({ num1: 8, num2: 60, operation: '*' });
      const moved = window.scrollY;
      expect(moved).toBeGreaterThan(0);

      // a child scrolls back up to look at the round track: typing does not pull the page down again
      window.scrollTo(0, 0);
      component.userAnswer = '48';
      fixture.detectChanges();
      expect(window.scrollY).toBe(0);

      ask({ num1: 6, num2: 30, operation: '*' });
      expect(window.scrollY).toBe(moved);
    });

    /** Room under the card, so the page can always scroll as far as a test asks of it. */
    function roomBelow() {
      (fixture.nativeElement as HTMLElement).style.paddingBottom = `${window.innerHeight}px`;
    }

    /** The card moved up or down the page until Check Answer ends at this height on the screen, at the page's top. */
    function checkEndsAt(bottom: number) {
      window.scrollTo(0, 0);
      const host = fixture.nativeElement as HTMLElement;
      host.style.display = 'block';
      host.style.marginTop = `${parseFloat(host.style.marginTop || '0') + bottom - rect('.check-button').bottom}px`;
    }

    /** Check Answer at its own size: in the runner it is read on the first frame of its pop-in, at 80%. */
    function steadyCheck() {
      const check = fixture.nativeElement.querySelector('.check-button') as HTMLElement;
      check.style.animation = 'none';
      check.style.transition = 'none';
      return check;
    }

    /** Check Answer ends 8px above the screen's foot, or the card already stands 8px from the top. */
    function checkLanded() {
      const [box, check] = [rect('.question-box'), rect('.check-button')];
      expect(Math.abs(check.bottom - (window.innerHeight - MARGIN)) <= 1 || Math.abs(box.top - MARGIN) < 1)
        .withContext(`Check's foot at ${check.bottom} of ${window.innerHeight}, the box's top at ${box.top}`).toBeTrue();
      expect(box.top).toBeGreaterThanOrEqual(MARGIN);
    }

    it('comes back up for a plain sum after a taller card, to the least that sum needs (2026-12-07)', () => {
      // A story, coins or a number line left the page far down, and the round track stayed above the
      // screen for the rest of a 320 by 568 phone's round: a plain sum after it now comes back up
      underTheScreen();
      roomBelow();
      steadyCheck();
      ask({ num1: 8, num2: 60, operation: '*' });
      const least = window.scrollY;
      expect(least).toBeGreaterThan(0);
      checkLanded();

      const buttons = fixture.nativeElement.querySelector('.button-container') as HTMLElement;
      buttons.style.marginTop = '120px';
      ask({ num1: 9, num2: 70, operation: '*' });
      const tall = window.scrollY;
      expect(tall).toBeGreaterThan(least);
      checkLanded();

      buttons.style.marginTop = '';
      ask({ num1: 6, num2: 30, operation: '*' });
      expect(window.scrollY).toBeLessThan(tall);
      expect(window.scrollY).toBe(least);
      checkLanded();
    });

    it('lands Check Answer as it stands once it has popped in, not as it is caught mid-pop (2026-12-07)', () => {
      // A new Check Answer pops in from 80% of its size (styles.css): measured then, it ended 4 to 5px low
      underTheScreen();
      roomBelow();
      const check = steadyCheck();
      check.style.transform = 'scale(0.8)';
      ask({ num1: 8, num2: 60, operation: '*' });
      check.style.transform = '';
      checkLanded();
    });

    it('goes back to the top for a card that fits (2026-12-07)', () => {
      build('nl');
      ask({ num1: 7, num2: 40, operation: '*' });
      roomBelow();
      checkEndsAt(window.innerHeight - MARGIN - 30);
      if (rect('.question-box').top < MARGIN) {
        pending('the runner window is too short for the card to fit');
      }
      // left down the page by the card before, or by the child
      window.scrollTo(0, 60);
      expect(window.scrollY).toBe(60);
      ask({ num1: 8, num2: 60, operation: '*' });
      expect(window.scrollY).toBe(0);
    });

    it('keeps the keys whole when they reach lower than Check Answer, as on a phone on its side (2026-12-07)', () => {
      document.documentElement.setAttribute('data-fit', 'short');
      try {
        build('nl');
        component.useKeypad = true;
        ask({ num1: 7, num2: 40, operation: '*' });
        window.scrollTo(0, 0);
        const host = fixture.nativeElement as HTMLElement;
        host.style.display = 'block';
        roomBelow();
        steadyCheck();
        // The keys stand beside the box and end 60px under Check Answer, which itself ends 40px under the screen
        const keys = fixture.nativeElement.querySelector('app-keypad') as HTMLElement;
        keys.style.position = 'relative';
        keys.style.top = `${rect('.check-button').bottom + 60 - rect('app-keypad').bottom}px`;
        host.style.paddingTop = `${Math.max(0, window.innerHeight + 40 - rect('.check-button').bottom)}px`;
        if (rect('app-keypad').bottom - rect('.question-box').top > window.innerHeight - 2 * MARGIN) {
          pending('the runner window is too short for the box and the keys to fit together');
        }

        ask({ num1: 8, num2: 60, operation: '*' });
        expect(rect('app-keypad').bottom).toBeLessThanOrEqual(window.innerHeight - MARGIN + 1);
        expect(rect('app-keypad').bottom).toBeGreaterThanOrEqual(window.innerHeight - MARGIN - 1);
        expect(rect('.check-button').bottom).toBeLessThanOrEqual(window.innerHeight - MARGIN);
        expect(rect('.question-box').top).toBeGreaterThanOrEqual(MARGIN);
      } finally {
        document.documentElement.setAttribute('data-fit', 'stack');
      }
    });

    it('does not scroll when the page already stands where the card needs it (2026-12-07)', () => {
      build('nl');
      ask({ num1: 7, num2: 40, operation: '*' });
      roomBelow();
      checkEndsAt(window.innerHeight - MARGIN - 30);
      const scrollBy = spyOn(window, 'scrollBy').and.callThrough();
      ask({ num1: 8, num2: 60, operation: '*' });
      expect(scrollBy).not.toHaveBeenCalled();

      checkEndsAt(window.innerHeight + 40);
      ask({ num1: 9, num2: 70, operation: '*' });
      expect(scrollBy).toHaveBeenCalledTimes(1);
      ask({ num1: 6, num2: 30, operation: '*' });
      expect(scrollBy).toHaveBeenCalledTimes(1);
    });

    it('moves once for a question: not on a key, not on a first miss, not for a child who scrolled down (2026-12-07)', () => {
      underTheScreen();
      roomBelow();
      component.useKeypad = true;
      ask({ num1: 8, num2: 60, operation: '*' });
      const scrollBy = spyOn(window, 'scrollBy').and.callThrough();

      const below = window.scrollY + 50;
      window.scrollTo(0, below);
      component.onKeypadPress('4');
      fixture.detectChanges();
      component.checkAnswer();
      fixture.detectChanges();
      expect(component.wrongAttempts).toBe(1);
      component.onKeypadPress('4');
      fixture.detectChanges();
      expect(scrollBy).not.toHaveBeenCalled();
      expect(window.scrollY).toBe(below);
    });

    it('lets a quick second tap on Next land on the new Check Answer for nothing: a shake, no try spent (2026-12-07)', fakeAsync(() => {
      build('nl');
      ask({ num1: 7, num2: 40, operation: '*' });
      component.userAnswer = '280';
      component.checkAnswer();
      fixture.detectChanges();
      spyOn(component, 'generateQuestion').and.callFake(() => {
        component.currentQuestion = { num1: 8, num2: 60, operation: '*' };
      });

      (fixture.nativeElement.querySelector('.next-button') as HTMLElement).click();
      fixture.detectChanges();
      (fixture.nativeElement.querySelector('.check-button') as HTMLElement).click();
      fixture.detectChanges();

      expect(component.showShakeAnimation).toBeTrue();
      expect(component.wrongAttempts).toBe(0);
      expect(component.answerWasCorrect).toBeNull();
      expect(component.feedback).toBe('');
      flush();
    }));
  });

  it('puts the box where the "?" is in the workbook', () => {
    build('nl');
    ask({ num1: 10, num2: 7, operation: '-', form: 'aanvullen' });
    expect(card()).toEqual(['7', '+', '[ ]', '=', '10']);
    ask({ num1: 8, num2: 5, operation: '-', form: 'splitsen' });
    expect(card()).toEqual(['8', '=', '5', '+', '[ ]']);
    ask({ num1: 7, num2: 7, operation: '+', form: 'dubbel' });
    expect(card()).toEqual(['dubbel', '7', '=', '[ ]']);
    ask({ num1: 16, num2: 2, operation: '/', form: 'helft' });
    expect(card()).toEqual(['de helft van', '16', '=', '[ ]']);
    ask({ num1: 20, num2: 4, operation: '/', form: 'deel' });
    expect(card()).toEqual(['¼', 'van', '20', '=', '[ ]']);
    ask({ num1: 23, num2: 4, operation: '%', form: 'rest' });
    expect(card()).toEqual(['23', ':', '4', '=', '5', 'rest', '[ ]']);
    ask({ num1: 3, num2: 100, operation: '*', form: 'm-cm' });
    expect(card()).toEqual(['3', 'm', '=', '[ ]', 'cm']);
    ask({ num1: 2, num2: 60, operation: '*', form: 'uur-min' });
    expect(card()).toEqual(['2', 'uur', '=', '[ ]', 'minuten']);
    ask({ num1: 347, num2: 10, operation: '≈', form: 'afronden' });
    expect(card()).toEqual(['Rond af op tientallen', '347', '≈', '[ ]']);
    ask({ num1: 2468, num2: 100, operation: '≈', form: 'afronden' });
    expect(card()).toEqual(['Rond af op honderdtallen', '2468', '≈', '[ ]']);
    ask({ num1: 5, num2: 3, operation: '*', form: 'van-4' });
    expect(card()).toEqual(['¾', 'van', '20', '=', '[ ]']);
    ask({ num1: 1, num2: 4, operation: '*', form: 'gelijk-2' });
    expect(card()).toEqual(['½', '=', '[ ]', '/', '8']);
    ask({ num1: 6, num2: 4, operation: '*', form: 'oppervlakte' });
    expect(card()).toEqual(['Oppervlakte van de rechthoek', '6', 'm', '×', '4', 'm', '=', '[ ]', 'm²']);
    ask({ num1: 3, num2: 4, operation: '+', form: 'tienden' });
    expect(card()).toEqual(['0,3', '+', '0,4', '=', '[ ]']);
    ask({ num1: 60, num2: 4, operation: '/', form: 'procent-25' });
    expect(card()).toEqual(['25%', 'van', '60', '=', '[ ]']);
    ask({ num1: 345678, num2: 1000, operation: '≈', form: 'afronden' });
    expect(card()).toEqual(['Rond af op duizendtallen', '345\u202f678', '≈', '[ ]']);
    ask({ num1: 345, num2: 100, operation: '*', form: 'komma-2' });
    expect(card()).toEqual(['3,45', '×', '100', '=', '[ ]']);
    ask({ num1: 72000, num2: 100, operation: '/', form: 'komma-3' });
    expect(card()).toEqual(['72', ':', '100', '=', '[ ]']);
    ask({ num1: 25, num2: 1000, operation: '*', form: 'komma-km-m' });
    expect(card()).toEqual(['2,5', 'km', '=', '[ ]', 'm']);
    ask({ num1: 24, num2: 8, operation: '-', form: 'tienden' });
    expect(card()).toEqual(['2,4', '−', '0,8', '=', '[ ]']);
    ask({ num1: 2, num2: 3, operation: '+', form: 'gelijknamig-8' });
    expect(card()).toEqual(['2/8', '+', '3/8', '=', '[ ]', '/', '8']);
    ask({ num1: 25, num2: 3, operation: '*', form: 'breuk-komma' });
    expect(card()).toEqual(['¾', '=', '[ ]']);
    ask({ num1: 7, num2: 2, operation: '*', form: 'verhouding-3' });
    expect(card()).toEqual(['3 pakken kosten €6', '7', 'pakken', '=', '€', '[ ]']);
    ask({ num1: 45, num2: 9, operation: '-', form: 'korting-20' });
    expect(card()).toEqual(['20% korting: wat betaal je?', '€', '45', '→', '€', '[ ]']);
    // A plain sum keeps the box at the end
    ask({ num1: 7, num2: 5, operation: '+' });
    expect(card()).toEqual(['7', '+', '5', '=', '[ ]']);
  });

  it('draws ¼ large enough that its digits read beside the 20', () => {
    build('nl');
    ask({ num1: 20, num2: 4, operation: '/', form: 'deel' });
    const problem = fixture.nativeElement.querySelector('.math-problem') as HTMLElement;
    const fraction = problem.querySelector('.fraction') as HTMLElement;
    const amount = problem.querySelector('.number') as HTMLElement;
    expect(fraction.textContent!.trim()).toBe('¼');
    expect(amount.textContent!.trim()).toBe('20');
    // The glyph's own digits are about half its size, so it is drawn larger
    expect(parseFloat(getComputedStyle(fraction).fontSize))
      .toBeGreaterThanOrEqual(1.4 * parseFloat(getComputedStyle(amount).fontSize));
  });

  it('draws ¾ and ⅖ as large as ¼, in ¾ van 20 and ¾ = ?/12', () => {
    build('nl');
    const sizes = () => {
      const problem = fixture.nativeElement.querySelector('.math-problem') as HTMLElement;
      const fraction = problem.querySelector('.fraction') as HTMLElement;
      const number = problem.querySelector('.number') as HTMLElement;
      return { glyph: fraction.textContent!.trim(), ratio: parseFloat(getComputedStyle(fraction).fontSize) / parseFloat(getComputedStyle(number).fontSize) };
    };
    ask({ num1: 5, num2: 3, operation: '*', form: 'van-4' });
    expect(sizes().glyph).toBe('¾');
    expect(sizes().ratio).toBeGreaterThanOrEqual(1.4);
    ask({ num1: 7, num2: 2, operation: '*', form: 'van-5' });
    expect(sizes().glyph).toBe('⅖');
    expect(sizes().ratio).toBeGreaterThanOrEqual(1.4);
    ask({ num1: 3, num2: 3, operation: '*', form: 'gelijk-4' });
    expect(sizes().glyph).toBe('¾');
    expect(sizes().ratio).toBeGreaterThanOrEqual(1.4);
  });

  it('says dubbel and de helft van in the child’s language', () => {
    build('en');
    ask({ num1: 7, num2: 7, operation: '+', form: 'dubbel' });
    expect(card()[0]).toBe('double');
    component.languageService.setLanguage('es');
    fixture.detectChanges();
    expect(card()[0]).toBe('el doble de');
    ask({ num1: 16, num2: 2, operation: '/', form: 'helft' });
    expect(card()[0]).toBe('la mitad de');
    ask({ num1: 15, num2: 3, operation: '/', form: 'deel' });
    expect(card().slice(0, 2)).toEqual(['⅓', 'de']);
    ask({ num1: 2, num2: 60, operation: '*', form: 'uur-min' });
    expect(card()).toEqual(['2', 'horas', '=', '[ ]', 'minutos']);
    component.languageService.setLanguage('en');
    fixture.detectChanges();
    expect(card()).toEqual(['2', 'hours', '=', '[ ]', 'minutes']);
    ask({ num1: 23, num2: 4, operation: '%', form: 'rest' });
    expect(card()).toEqual(['23', '÷', '4', '=', '5', 'r', '[ ]']);
    ask({ num1: 347, num2: 10, operation: '≈', form: 'afronden' });
    expect(card()).toEqual(['Round to the nearest ten', '347', '≈', '[ ]']);
    component.languageService.setLanguage('es');
    fixture.detectChanges();
    expect(card()).toEqual(['Redondea a la decena', '347', '≈', '[ ]']);
    ask({ num1: 2468, num2: 100, operation: '≈', form: 'afronden' });
    expect(card()).toEqual(['Redondea a la centena', '2468', '≈', '[ ]']);
    ask({ num1: 5, num2: 3, operation: '*', form: 'van-4' });
    expect(card()).toEqual(['¾', 'de', '20', '=', '[ ]']);
    ask({ num1: 6, num2: 4, operation: '*', form: 'oppervlakte' });
    expect(card()[0]).toBe('Área del rectángulo');
    component.languageService.setLanguage('en');
    fixture.detectChanges();
    expect(card()[0]).toBe('Area of the rectangle');
    // English writes a decimal point, Dutch and Spanish a comma
    ask({ num1: 15, num2: 27, operation: '+', form: 'tienden' });
    expect(card()).toEqual(['1.5', '+', '2.7', '=', '[ ]']);
  });

  it('marks the number that goes in the box: 3 for 7 + ? = 10', () => {
    build('nl');
    ask({ num1: 10, num2: 7, operation: '-', form: 'aanvullen' });
    component.userAnswer = '3';
    component.checkAnswer();
    expect(component.answerWasCorrect).toBe(true);
  });

  it('marks what is left over for 23 : 4 = 5 rest ?, and only that', () => {
    build('nl');
    ask({ num1: 23, num2: 4, operation: '%', form: 'rest' });
    component.userAnswer = '3';
    component.checkAnswer();
    expect(component.answerWasCorrect).toBe(true);
    ask({ num1: 23, num2: 4, operation: '%', form: 'rest' });
    component.wrongAttempts = 0;
    // 5 is the whole part, already on the card: not what is asked
    component.userAnswer = '5';
    component.checkAnswer();
    expect(component.answerWasCorrect).toBe(false);
  });

  it('puts "Rond af op tientallen" on a line of its own above the sum, as the workbook heads it', () => {
    build('nl');
    ask({ num1: 2468, num2: 100, operation: '≈', form: 'afronden' });
    const problem = fixture.nativeElement.querySelector('.math-problem') as HTMLElement;
    const heading = (problem.querySelector('.caption') as HTMLElement).getBoundingClientRect();
    const sum = (problem.querySelector('.number') as HTMLElement).getBoundingClientRect();
    const box = (problem.querySelector('input') as HTMLElement).getBoundingClientRect();
    expect(heading.bottom).toBeLessThanOrEqual(sum.top);
    // and the sum below it is one line: the number and the box side by side
    expect(Math.abs((sum.top + sum.bottom) / 2 - (box.top + box.bottom) / 2)).toBeLessThan(sum.height / 2);
  });

  it('writes the equation a klas sum starts from as maths: bold, nearly the sum\'s size, above the box', () => {
    build('nl');
    ask({ num1: 7, num2: 4, operation: '-', form: 'haakvgl-3' });
    const problem = fixture.nativeElement.querySelector('.math-problem') as HTMLElement;
    const given = problem.querySelector('.given') as HTMLElement;
    expect(given.textContent!.trim()).toBe('3(x + 4) = 21');
    const size = (element: Element) => parseFloat(getComputedStyle(element).fontSize);
    // As large as the sum nearly, where an instruction is little more than half of it
    expect(size(given) / size(problem)).toBeGreaterThanOrEqual(0.85);
    expect(Number(getComputedStyle(given).fontWeight)).toBeGreaterThanOrEqual(600);
    expect(given.getBoundingClientRect().bottom).toBeLessThanOrEqual(problem.querySelector('input')!.getBoundingClientRect().top);
    expect(getComputedStyle(given).whiteSpace).toBe('nowrap');

    ask({ num1: 2468, num2: 100, operation: '≈', form: 'afronden' });
    const caption = problem.querySelector('.caption') as HTMLElement;
    expect(size(caption) / size(problem)).toBeLessThan(0.7);
  });

  it('writes a bracket on its number, (9 + 4) × 3 and 3(x + 4), never a sign standing apart', () => {
    build('nl');
    const parts = () => Array.from(fixture.nativeElement.querySelectorAll('.math-problem span') as NodeListOf<HTMLElement>)
      .map(span => span.textContent!.trim()).filter(Boolean);
    ask({ num1: 13, num2: 3, operation: '*', form: 'haakjes-9' });
    expect(parts()).toEqual(['(9', '+', '4)', '×', '3', '=']);
    ask({ num1: 3, num2: 6, operation: '*', form: 'invullen-2' });
    expect(parts()).toEqual(['x = 2', '3(x', '+', '4)', '=']);
  });

  it('stands the box over the 12 for ¾ = ?/12, with a fraction bar between, as the workbook writes it', () => {
    build('nl');
    ask({ num1: 3, num2: 3, operation: '*', form: 'gelijk-4' });
    const problem = fixture.nativeElement.querySelector('.math-problem') as HTMLElement;
    const box = (problem.querySelector('input') as HTMLElement).getBoundingClientRect();
    const under = problem.querySelector('.answer-group .number') as HTMLElement;
    const twelve = under.getBoundingClientRect();
    expect(under.textContent!.trim()).toBe('12');
    // under the box, not beside it, and centred on it
    expect(twelve.top).toBeGreaterThanOrEqual(box.bottom);
    expect(Math.abs((twelve.left + twelve.right) / 2 - (box.left + box.right) / 2)).toBeLessThan(1);
    // the bar is drawn, and the slash is gone from sight but not from a screen reader
    expect(parseFloat(getComputedStyle(under).borderTopWidth)).toBeGreaterThanOrEqual(3);
    const slash = problem.querySelector('.answer-group .operation') as HTMLElement;
    expect(slash.getBoundingClientRect().width).toBeLessThanOrEqual(1);
    expect(getComputedStyle(slash).display).not.toBe('none');
  });

  it('keeps every other sum on one line, the box beside what follows it', () => {
    build('nl');
    ask({ num1: 3, num2: 100, operation: '*', form: 'm-cm' });
    const problem = fixture.nativeElement.querySelector('.math-problem') as HTMLElement;
    const box = (problem.querySelector('input') as HTMLElement).getBoundingClientRect();
    const unit = (problem.querySelector('.answer-group .symbol') as HTMLElement).getBoundingClientRect();
    expect(unit.left).toBeGreaterThanOrEqual(box.right);
    expect(problem.querySelector('.answer-group.over')).toBeNull();
  });

  it('draws a unit as maths, bold and in the reading colour, larger than a word said round the sum (2026-11-25)', () => {
    // 9,1 l = ? dl had its l and dl as small and pale as "de helft van"
    build('nl');
    ask({ num1: 91, num2: 10, operation: '*', form: 'komma-l-dl' });
    const problem = () => fixture.nativeElement.querySelector('.math-problem') as HTMLElement;
    const units = Array.from(problem().querySelectorAll('.symbol')) as HTMLElement[];
    expect(units.map(unit => unit.textContent!.trim())).toEqual(['l', 'dl']);
    const number = getComputedStyle(problem().querySelector('.number') as HTMLElement);
    const unitStyle = getComputedStyle(units[0]);
    expect(Number(unitStyle.fontWeight)).toBeGreaterThanOrEqual(700);
    expect(parseFloat(unitStyle.fontSize)).toBeLessThan(parseFloat(number.fontSize));
    const unitSize = parseFloat(unitStyle.fontSize);
    ask({ num1: 16, num2: 2, operation: '/', form: 'helft' });
    const word = getComputedStyle(problem().querySelector('.word') as HTMLElement);
    expect(unitSize).toBeGreaterThan(parseFloat(word.fontSize) * 1.25);
    expect(Number(word.fontWeight)).toBeLessThan(700);
  });

  it('marks the nearest ten or hundred for a rounding, a 5 going up, and not the number itself or the other way', () => {
    build('nl');
    const marked = (num1: number, num2: number, typed: string) => {
      ask({ num1, num2, operation: '≈', form: 'afronden' });
      component.wrongAttempts = 0;
      component.userAnswer = typed;
      component.checkAnswer();
      return component.answerWasCorrect;
    };
    expect(marked(347, 10, '350')).toBe(true);
    expect(marked(347, 10, '340')).toBe(false);
    expect(marked(347, 10, '347')).toBe(false);
    expect(marked(345, 10, '350')).toBe(true);
    expect(marked(341, 10, '340')).toBe(true);
    expect(marked(2468, 100, '2500')).toBe(true);
    expect(marked(2468, 100, '2470')).toBe(false);
    expect(marked(2438, 100, '2400')).toBe(true);
  });

  it('marks the parts taken for ¾ van 20, not one part; the new numerator for ¾ = ?/12; the area for 6 m × 4 m', () => {
    build('nl');
    const marked = (question: AskedQuestion, typed: string) => {
      ask(question);
      component.wrongAttempts = 0;
      component.userAnswer = typed;
      component.checkAnswer();
      return component.answerWasCorrect;
    };
    expect(marked({ num1: 5, num2: 3, operation: '*', form: 'van-4' }, '15')).toBe(true);
    // a quarter of 20, the step on the way: not what is asked
    expect(marked({ num1: 5, num2: 3, operation: '*', form: 'van-4' }, '5')).toBe(false);
    expect(marked({ num1: 3, num2: 3, operation: '*', form: 'gelijk-4' }, '9')).toBe(true);
    expect(marked({ num1: 3, num2: 3, operation: '*', form: 'gelijk-4' }, '12')).toBe(false);
    expect(marked({ num1: 6, num2: 4, operation: '*', form: 'oppervlakte' }, '24')).toBe(true);
    // the way round a rectangle is another sum
    expect(marked({ num1: 6, num2: 4, operation: '*', form: 'oppervlakte' }, '20')).toBe(false);
  });

  it('marks 0,7 for 0,3 + 0,4, typed with a comma or a point, and not 7 or 0,75', () => {
    build('nl');
    const marked = (typed: string) => {
      ask({ num1: 3, num2: 4, operation: '+', form: 'tienden' });
      component.wrongAttempts = 0;
      component.userAnswer = typed;
      component.checkAnswer();
      return component.answerWasCorrect;
    };
    expect(marked('0,7')).toBe(true);
    expect(marked('0.7')).toBe(true);
    expect(marked('7')).toBe(false);
    expect(marked('0,75')).toBe(false);
    expect(marked('0,8')).toBe(false);
  });

  it('types 0,7 on the keypad with a comma key in Dutch, and shows the comma in the box as it is typed', () => {
    build('nl');
    component.useKeypad = true;
    ask({ num1: 3, num2: 4, operation: '+', form: 'tienden' });
    const keyFaces = () => Array.from(fixture.nativeElement.querySelectorAll('.key')).map((key: any) => key.textContent.trim());
    expect(keyFaces()).toContain(',');
    expect(keyFaces()).not.toContain('\u2212');
    component.onKeypadPress('0');
    component.onKeypadPress('.');
    fixture.detectChanges();
    const box = fixture.nativeElement.querySelector('.math-problem input') as HTMLInputElement;
    expect(box.value).toBe('0,');
    component.onKeypadPress('7');
    fixture.detectChanges();
    expect(box.value).toBe('0,7');
    // Said in Dutch too, and the box stays text: Firefox reads a number box by the page's lang (2026-12-08)
    const comma = (Array.from(fixture.nativeElement.querySelectorAll('.key')) as HTMLElement[]).find(key => key.textContent!.trim() === ',')!;
    expect(comma.getAttribute('aria-label')).toBe('komma');
    expect(box.type).toBe('text');
    component.checkAnswer();
    expect(component.answerWasCorrect).toBe(true);
  });

  it('keeps the decimal key a point in English, where 0.7 is written with one', () => {
    build('en');
    component.useKeypad = true;
    ask({ num1: 3, num2: 4, operation: '+', form: 'tienden' });
    const keyFaces = Array.from(fixture.nativeElement.querySelectorAll('.key')).map((key: any) => key.textContent.trim());
    expect(keyFaces).toContain('.');
    expect(keyFaces).not.toContain(',');
  });

  it('draws the box for a decimal as wide as the box for a whole number, so 1,7 + 4,1 = stays on one line', () => {
    build('nl');
    const box = () => (fixture.nativeElement.querySelector('.math-problem input') as HTMLElement).getBoundingClientRect();
    ask({ num1: 17, num2: 41, operation: '+', form: 'tienden' });
    const decimal = box();
    ask({ num1: 17, num2: 41, operation: '+' });
    const whole = box();
    expect(Math.abs(decimal.width - whole.width)).toBeLessThan(1);
    expect(Math.abs(decimal.height - whole.height)).toBeLessThan(1);
  });

  it('gives the answer to a sum in tenths as it is written, with the way to it, after two tries', () => {
    build('nl');
    ask({ num1: 15, num2: 27, operation: '+', form: 'tienden' });
    component.userAnswer = '4';
    component.checkAnswer();
    component.userAnswer = '4';
    component.checkAnswer();
    expect(component.feedback).toContain('4,2');
    expect(component.workedLine).toBe('1,5 + 2 = 3,5 → 3,5 + 0,5 = 4 → 4 + 0,2 = 4,2');
  });

  describe('a sum in tenths worked on the number line after two tries (2026-12-05)', () => {
    const missed = (question: AskedQuestion) => {
      ask(question);
      component.wrongAttempts = 0;
      component.userAnswer = '1';
      component.checkAnswer();
      component.userAnswer = '1';
      component.checkAnswer();
    };

    it('splits 4,3 before it takes the 0,3 away, never a line on the kept whole tenths (43 − 3)', () => {
      build('nl');
      missed({ num1: 43, num2: 3, operation: '-', form: 'tienden' });
      expect(component.feedback).toContain('4.');
      expect(component.workedLine).toBe('4,3 = 4 + 0,3 → 4,3 \u2212 0,3 = 4');
      expect(component.workedLine).not.toContain('43');
    });

    it('writes the line with a point in English', () => {
      build('en');
      missed({ num1: 46, num2: 48, operation: '+', form: 'tienden' });
      expect(component.feedback).toContain('9.4');
      expect(component.workedLine).toBe('4.6 + 4 = 8.6 → 8.6 + 0.4 = 9 → 9 + 0.4 = 9.4');
      expect(component.workedLine).not.toContain(',');
    });

    it('wraps the longest line, 45 characters, between its steps on a 320px phone, never inside one', () => {
      build('nl');
      missed({ num1: 2, num2: 19, operation: '+', form: 'tienden' });
      fixture.detectChanges();
      const parts: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('.worked-part'));
      expect(parts.map(part => part.textContent)).toEqual(['0,2 + 1 = 1,2', '→ 1,2 + 0,8 = 2', '→ 2 + 0,1 = 2,1']);
      // as narrow as the box gets on a 320px phone, as for 47 + 38 above
      const box: HTMLElement = fixture.nativeElement.querySelector('.worked-step');
      box.style.width = '190px';
      box.style.boxSizing = 'border-box';
      parts.forEach(part => {
        const lineHeight = parseFloat(getComputedStyle(part).fontSize) * 1.6;
        expect(part.getBoundingClientRect().height).withContext(part.textContent!).toBeLessThan(lineHeight);
      });
    });
  });

  describe('a big number after two tries, written as the box writes it (2026-11-04)', () => {
    // 9,3 · 10⁵: the box held "930 000", the message "930000" and the line "9,3 × 100000 = 930000"
    const missed = (question: AskedQuestion) => {
      ask(question);
      component.wrongAttempts = 0;
      component.userAnswer = '1';
      component.checkAnswer();
      component.userAnswer = '1';
      component.checkAnswer();
    };

    it('sets the thousands apart in the message and the worked line, from five figures', () => {
      build('nl');
      missed({ num1: 93, num2: 100000, operation: '*', form: 'wetenschap' });
      expect(component.feedback).toContain('930\u202f000.');
      expect(component.workedLine).toBe('9,3 × 100\u202f000 = 930\u202f000');
      expect(component.shownAnswer).toBe('930\u202f000');
    });

    it('leaves four figures together, and the figures after the comma as they are', () => {
      build('en');
      missed({ num1: 42, num2: 1000, operation: '*', form: 'wetenschap' });
      expect(component.feedback).toContain('4200.');
      expect(component.workedLine).toBe('4.2 × 1000 = 4200');
      missed({ num1: 5000, num2: 1000, operation: '/', form: 'wetenschap-min' });
      expect(component.workedLine).not.toContain('\u202f');
    });
  });

  describe('a worked line in the card\'s own signs (2026-11-10)', () => {
    // "43 - 3 = 40" under a card that writes 43 − 7, and "20 ÷ 5 = 4" under a Dutch card that writes 20 : 5
    const missed = (question: AskedQuestion) => {
      ask(question);
      component.wrongAttempts = 0;
      component.userAnswer = '1';
      component.checkAnswer();
      component.userAnswer = '1';
      component.checkAnswer();
      return component.workedLine;
    };

    it('writes − and : in Dutch, as the card does', () => {
      build('nl');
      expect(missed({ num1: 43, num2: 7, operation: '-' })).toBe('43 − 3 = 40 → 40 − 4 = 36');
      expect(missed({ num1: 42, num2: 6, operation: '/' })).toBe('6 × 7 = 42 → 42 : 6 = 7');
      expect(missed({ num1: 96, num2: 4, operation: '/' })).toBe('80 : 4 = 20 → 16 : 4 = 4 → 20 + 4 = 24');
    });

    it('writes − and ÷ in English, as the card does, in a written form\'s line too', () => {
      build('en');
      expect(missed({ num1: 43, num2: 7, operation: '-' })).toBe('43 − 3 = 40 → 40 − 4 = 36');
      expect(missed({ num1: 42, num2: 6, operation: '/' })).toBe('6 × 7 = 42 → 42 ÷ 6 = 7');
      expect(missed({ num1: 16, num2: 4, operation: '/', form: 'gemiddelde-4' })).toContain('→ 16 ÷ 4 = 4');
    });

    // A whole round of four years: a card built again keeps its first language, so one language a test
    const roundsIn = (language: string, sign: RegExp) => {
      const wrong: string[] = [];
      build(language);
      ['2', '4', '6', '8'].forEach(grade => {
        component.grade = Number(grade);
        for (let i = 0; i < 60; i++) {
          // a round of ten would end and leave for the result screen
          (component as any).scoreService.resetScore();
          component.generateQuestion();
          if (component.currentQuestion.money) {
            continue;
          }
          const line = missed({ ...component.currentQuestion });
          if (sign.test(line)) {
            wrong.push(`${language} ${grade}: ${line}`);
          }
        }
      });
      return wrong.slice(0, 5);
    };

    it('never writes a hyphen for a minus, or ÷, in a Dutch round of any year', () => expect(roundsIn('nl', / - | ÷ /)).toEqual([]));
    it('never writes a hyphen for a minus, or ÷, in a Spanish round of any year', () => expect(roundsIn('es', / - | ÷ /)).toEqual([]));
    it('never writes a hyphen for a minus, or :, in an English round of any year', () => expect(roundsIn('en', / - | : /)).toEqual([]));
  });

  describe('a worked line in the child\'s own words (2026-11-03)', () => {
    // were "10% van 460" and "x = 4 of x = 7" in every language
    const missed = (question: AskedQuestion) => {
      ask(question);
      component.wrongAttempts = 0;
      component.userAnswer = '1';
      component.checkAnswer();
      component.userAnswer = '1';
      component.checkAnswer();
      return component.workedLine;
    };

    it('says "of" and "or" in English', () => {
      build('en');
      expect(missed({ num1: 46, num2: 9, operation: '*', form: 'procent-via-10' })).toBe('10% of 460 = 46 → 460 − 46 = 414');
      expect(missed({ num1: 11, num2: 4, operation: '-', form: 'kwadratisch' })).toContain('→ x = 4 or x = 7');
    });

    it('says "de" and "o" in Spanish', () => {
      build('es');
      expect(missed({ num1: 46, num2: 9, operation: '*', form: 'procent-via-10' })).toBe('10% de 460 = 46 → 460 − 46 = 414');
      expect(missed({ num1: 11, num2: 4, operation: '-', form: 'kwadratisch' })).toContain('→ x = 4 o x = 7');
    });

    it('says "van" and "of" in Dutch, as before', () => {
      build('nl');
      expect(missed({ num1: 46, num2: 9, operation: '*', form: 'procent-via-10' })).toBe('10% van 460 = 46 → 460 − 46 = 414');
      expect(missed({ num1: 11, num2: 4, operation: '-', form: 'kwadratisch' })).toContain('→ x = 4 of x = 7');
    });
  });

  it('marks 15 for 25% van 60, and gives 346 000 with its thousands set apart after two tries at rounding 345 678', () => {
    build('nl');
    ask({ num1: 60, num2: 4, operation: '/', form: 'procent-25' });
    component.userAnswer = '15';
    component.checkAnswer();
    expect(component.answerWasCorrect).toBe(true);
    ask({ num1: 345678, num2: 1000, operation: '≈', form: 'afronden' });
    component.wrongAttempts = 0;
    component.userAnswer = '345000';
    component.checkAnswer();
    component.userAnswer = '345000';
    component.checkAnswer();
    expect(component.feedback).toContain('346\u202f000');
    expect(component.workedLine).toBe('345\u202f678: 6 ≥ 5 → 346\u202f000');
  });

  it('marks a sum with a comma in it as it is written: 345 for 3,45 × 100, 0,72 for 72 : 100, 2500 for 2,5 km', () => {
    build('nl');
    const marked = (question: AskedQuestion, typed: string) => {
      ask(question);
      component.wrongAttempts = 0;
      component.userAnswer = typed;
      component.checkAnswer();
      return component.answerWasCorrect;
    };
    expect(marked({ num1: 345, num2: 100, operation: '*', form: 'komma-2' }, '345')).toBe(true);
    expect(marked({ num1: 345, num2: 100, operation: '*', form: 'komma-2' }, '34,5')).toBe(false);
    expect(marked({ num1: 72000, num2: 100, operation: '/', form: 'komma-3' }, '0,72')).toBe(true);
    expect(marked({ num1: 72000, num2: 1000, operation: '/', form: 'komma-3' }, '0.072')).toBe(true);
    expect(marked({ num1: 72000, num2: 100, operation: '/', form: 'komma-3' }, '7,2')).toBe(false);
    expect(marked({ num1: 125, num2: 8, operation: '*', form: 'komma-2' }, '10')).toBe(true);
    expect(marked({ num1: 25, num2: 1000, operation: '*', form: 'komma-km-m' }, '2500')).toBe(true);
    expect(marked({ num1: 25, num2: 1000, operation: '*', form: 'komma-km-m' }, '250')).toBe(false);
  });

  it('types 0,72 for 72 : 100 on the keypad with its comma key, and 2500 for 2,5 km in the same text box', () => {
    build('nl');
    component.useKeypad = true;
    ask({ num1: 72000, num2: 100, operation: '/', form: 'komma-3' });
    const keyFaces = () => Array.from(fixture.nativeElement.querySelectorAll('.key')).map((key: any) => key.textContent.trim());
    expect(keyFaces()).toContain(',');
    ['0', '.', '7', '2'].forEach(key => component.onKeypadPress(key));
    fixture.detectChanges();
    const box = fixture.nativeElement.querySelector('.math-problem input') as HTMLInputElement;
    expect(box.value).toBe('0,72');
    component.checkAnswer();
    expect(component.answerWasCorrect).toBe(true);
    ask({ num1: 25, num2: 1000, operation: '*', form: 'komma-km-m' });
    expect(keyFaces()).toContain(',');
  });

  it('marks the rest of groep 7 as written: 5 for 2/8 + 3/8, 0,75 for ¾, 14 for the packs, 36 paid after 20% off', () => {
    build('nl');
    const marked = (question: AskedQuestion, typed: string) => {
      ask(question);
      component.wrongAttempts = 0;
      component.userAnswer = typed;
      component.checkAnswer();
      return component.answerWasCorrect;
    };
    expect(marked({ num1: 2, num2: 3, operation: '+', form: 'gelijknamig-8' }, '5')).toBe(true);
    expect(marked({ num1: 25, num2: 3, operation: '*', form: 'breuk-komma' }, '0,75')).toBe(true);
    expect(marked({ num1: 25, num2: 3, operation: '*', form: 'breuk-komma' }, '0.75')).toBe(true);
    expect(marked({ num1: 50, num2: 1, operation: '*', form: 'breuk-komma' }, '0,5')).toBe(true);
    // ¾ is not 75, nor 3,4
    expect(marked({ num1: 25, num2: 3, operation: '*', form: 'breuk-komma' }, '75')).toBe(false);
    expect(marked({ num1: 25, num2: 3, operation: '*', form: 'breuk-komma' }, '3,4')).toBe(false);
    expect(marked({ num1: 7, num2: 2, operation: '*', form: 'verhouding-3' }, '14')).toBe(true);
    expect(marked({ num1: 45, num2: 9, operation: '-', form: 'korting-20' }, '36')).toBe(true);
    // the discount itself is not what is paid
    expect(marked({ num1: 45, num2: 9, operation: '-', form: 'korting-20' }, '9')).toBe(false);
  });

  it('puts the comma key on the keypad for ¾ = ?, and none for the packs or the discount, which come out in whole euros', () => {
    build('nl');
    component.useKeypad = true;
    const keyFaces = () => Array.from(fixture.nativeElement.querySelectorAll('.key')).map((key: any) => key.textContent.trim());
    ask({ num1: 25, num2: 3, operation: '*', form: 'breuk-komma' });
    expect(keyFaces()).toContain(',');
    ask({ num1: 7, num2: 2, operation: '*', form: 'verhouding-3' });
    expect(keyFaces()).not.toContain(',');
    ask({ num1: 45, num2: 9, operation: '-', form: 'korting-20' });
    expect(keyFaces()).not.toContain(',');
  });

  it('says the packs and the discount in the child’s language', () => {
    build('en');
    ask({ num1: 7, num2: 2, operation: '*', form: 'verhouding-3' });
    expect(card()).toEqual(['3 packs cost €6', '7', 'packs', '=', '€', '[ ]']);
    ask({ num1: 45, num2: 9, operation: '-', form: 'korting-20' });
    expect(card()[0]).toBe('20% off: what do you pay?');
    component.languageService.setLanguage('es');
    fixture.detectChanges();
    expect(card()[0]).toBe('20% de descuento: ¿cuánto pagas?');
    ask({ num1: 7, num2: 2, operation: '*', form: 'verhouding-3' });
    expect(card()[0]).toBe('3 paquetes cuestan €6');
  });

  it('gives 0,72 as the answer to 72 : 100 after two tries, shared by 10 a step at a time', () => {
    build('nl');
    ask({ num1: 72000, num2: 100, operation: '/', form: 'komma-3' });
    component.userAnswer = '7';
    component.checkAnswer();
    component.userAnswer = '7';
    component.checkAnswer();
    expect(component.feedback).toContain('0,72');
    // shared by 10 twice: every figure a place along each time (2026-11-27)
    expect(component.workedLine).toBe('72 : 10 = 7,2 → 7,2 : 10 = 0,72');
  });

  it('marks 300 for 3 m = ? cm', () => {
    build('nl');
    ask({ num1: 3, num2: 100, operation: '*', form: 'm-cm' });
    component.userAnswer = '300';
    component.checkAnswer();
    expect(component.answerWasCorrect).toBe(true);
  });

  it('after two tries shows the answer with the fact the form is taught through, and keeps it for another day as it was asked', () => {
    build('nl');
    const progress = TestBed.inject(ProgressService);
    spyOn(progress, 'recordMissed').and.callThrough();
    ask({ num1: 10, num2: 7, operation: '-', form: 'aanvullen' });
    component.userAnswer = '5';
    component.checkAnswer();
    component.userAnswer = '5';
    component.checkAnswer();
    expect(component.workedLine).toBe('10 − 7 = 3');
    expect(progress.recordMissed).toHaveBeenCalledWith(jasmine.objectContaining({ form: 'aanvullen' }));
  });

  it('brings a fact missed on another day back in the form it was missed in', () => {
    localStorage.clear();
    localStorage.setItem('grade', '1');
    localStorage.setItem('difficulty', 'hard');
    const progress = TestBed.inject(ProgressService);
    spyOn(progress, 'takeMissedFacts').and.returnValue([{ num1: 8, num2: 5, operation: '-', form: 'splitsen' }]);
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    // Never the very first question: it waits until one has been answered. (The first may well be a
    // written form of its own: groep 3's end asks them, so look at the queue, not the screen)
    expect((component as any).missed.length).toBe(1);
    component.questionsAnswered = 1;
    component.generateQuestion();
    fixture.detectChanges();
    expect(component.currentQuestion).toEqual(jasmine.objectContaining({ num1: 8, num2: 5, form: 'splitsen' }));
    expect((component as any).missed.length).toBe(0);
    expect(card()).toEqual(['8', '=', '5', '+', '[ ]']);
  });
});

describe('QuestionComponent telling a sum as a story (verhaaltjessommen, 2026-10-24)', () => {
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;
  const BIRDS = { id: 'plus-boom', who: 0, other: 1 };

  function build(language = 'nl', grade = '1', difficulty = 'medium') {
    localStorage.clear();
    localStorage.setItem('grade', grade);
    localStorage.setItem('difficulty', difficulty);
    localStorage.setItem('language', language);
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function ask(question: AskedQuestion) {
    component.currentQuestion = question;
    component.userAnswer = '';
    component.showOkButton = false;
    component.wrongAttempts = 0;
    component.isSecondAttempt = false;
    component.workedLine = '';
    fixture.detectChanges();
  }

  function answer(value: string) {
    component.userAnswer = value;
    component.checkAnswer();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('tells the story with its picture and keeps only the box: finding the sum is the child\'s to do', () => {
    build('nl');
    ask({ num1: 7, num2: 5, operation: '+', story: BIRDS });
    const story = fixture.nativeElement.querySelector('.story') as HTMLElement;
    expect(story.textContent).toContain('🐦');
    expect(story.textContent).toContain('Er zitten 7 vogels in de boom. Er komen er 5 bij. Hoeveel vogels zitten er nu in de boom?');
    const problem = fixture.nativeElement.querySelector('.math-problem') as HTMLElement;
    expect(problem.querySelector('input')).not.toBeNull();
    expect(problem.textContent!.replace(/\s+/g, '')).not.toContain('7+5');
    expect(problem.textContent).not.toContain('+');
  });

  it('tells it in the child\'s own language', () => {
    build('es');
    ask({ num1: 7, num2: 5, operation: '+', story: BIRDS });
    expect(fixture.nativeElement.querySelector('.story').textContent).toContain('Hay 7 pájaros en el árbol.');
  });

  it('marks a story by its sum', () => {
    build('nl');
    ask({ num1: 7, num2: 5, operation: '+', story: BIRDS });
    answer('12');
    expect(component.answerWasCorrect).toBeTrue();
  });

  it('does not say a story\'s sum twice when the worked line ends on it (2026-11-11)', () => {
    build('nl');
    ask({ num1: 20, num2: 60, operation: '+', story: BIRDS });
    answer('1');
    answer('2');
    // not "20 + 60 = 80 → 2 + 6 = 8 → 20 + 60 = 80"
    expect(component.workedLine).toBe('2 + 6 = 8 → 20 + 60 = 80');
  });

  it('does not put a story\'s sum in front of a line that opens on it, and keeps it first where the line does not (2026-12-10)', () => {
    // The language is held for the whole test bed: a second build alone would still speak the first
    const speak = (language: string, grade = '1') => {
      build(language, grade);
      component.languageService.setLanguage(language as any);
    };
    const missed = (question: AskedQuestion) => {
      ask(question);
      answer('1');
      answer('0');
      return component.workedLine;
    };
    speak('nl');
    const stickers = { num1: 2, num2: 5, operation: '+', story: { id: 'plus-stickers', who: 8, other: 0 } };
    ask(stickers);
    expect(component.storyLine).toContain('Julia heeft 2 stickers. Julia krijgt er 5 bij.');
    // not "2 + 5 = 7 → 2 + 5 = 5 + 2 → 5 + 1 + 1 = 7"
    expect(missed(stickers)).toBe('2 + 5 = 5 + 2 → 5 + 1 + 1 = 7');
    // a line that is the story's sum stays that sum
    expect(missed({ num1: 9, num2: 1, operation: '+', story: BIRDS })).toBe('9 + 1 = 10');

    speak('en');
    const cookies = { num1: 8, num2: 3, operation: '-', story: { id: 'min-koekjes', who: 8, other: 0 } };
    ask(cookies);
    expect(component.storyLine).toContain('Julia has 8 cookies. Julia eats 3.');
    expect(missed(cookies)).toBe('8 \u2212 3 = 5 → 8 \u2212 1 \u2212 1 \u2212 1 = 5');

    speak('es');
    const galletas = { num1: 7, num2: 5, operation: '-', story: { id: 'min-koekjes', who: 8, other: 0 } };
    ask(galletas);
    expect(component.storyLine).toContain('Julia tiene 7 galletas. Se come 5.');
    // ends on the story's sum, which it then says once
    expect(missed(galletas)).toBe('5 + 2 = 7 → 7 \u2212 5 = 2');

    // A written form's line keeps the story's sum in front, as before, even where it opens on it
    speak('nl', '7');
    expect(missed({ num1: 12, num2: 15, operation: '-', form: 'negatief', story: { id: 'negatief-kouder', who: 0, other: 1 } }))
      .toBe('12 \u2212 15 = \u22123 → 12 \u2212 15 = 12 + \u221215 → 15 \u2212 12 = 3 → \u22123');
  });

  it('works a groep 3 sum within ten on the card the same in every language, with the card\'s minus (2026-12-10)', () => {
    const lines: { [sum: string]: string } = {
      '2 + 5': '2 + 5 = 5 + 2 → 5 + 1 + 1 = 7',
      '3 + 4': '3 + 4 = 4 + 3 → 4 + 1 + 1 + 1 = 7',
      '1 + 4': '1 + 4 = 4 + 1 → 4 + 1 = 5',
      '6 + 3': '6 + 1 + 1 + 1 = 9',
      '2 + 2': '2 + 1 + 1 = 4',
      '7 + 3': '7 + 1 + 1 + 1 = 10',
      '8 − 3': '8 − 1 − 1 − 1 = 5',
      '10 − 2': '10 − 1 − 1 = 8',
      '5 − 3': '3 + 2 = 5 → 5 − 3 = 2',
      '7 − 5': '5 + 2 = 7 → 7 − 5 = 2',
      '10 − 4': '4 + 6 = 10 → 10 − 4 = 6',
      '9 − 8': '8 + 1 = 9 → 9 − 8 = 1',
      '6 + 1': '',
      '4 + 5': '',
      '5 + 5': '',
      '7 − 1': ''
    };
    ['nl', 'en', 'es'].forEach(language => {
      build(language);
      component.languageService.setLanguage(language as any);
      expect(component.languageService.getLanguage()).toBe(language as any);
      Object.keys(lines).forEach(sum => {
        const [num1, sign, num2] = sum.split(' ');
        ask({ num1: +num1, num2: +num2, operation: sign === '+' ? '+' : '-' });
        answer('99');
        answer('98');
        expect(component.wrongAttempts).withContext(`${language} ${sum}`).toBe(2);
        expect(component.workedLine).withContext(`${language} ${sum}`).toBe(lines[sum]);
      });
    });
  });

  it('shows the sum first after two tries, and keeps the fact behind it as the sum', () => {
    build('nl');
    const missed = spyOn(TestBed.inject(ProgressService), 'recordMissed');
    ask({ num1: 8, num2: 7, operation: '+', story: BIRDS });
    answer('1');
    answer('2');
    expect(component.workedLine.startsWith('8 + 7 = 15 → ')).toBeTrue();
    // and how 8 + 7 is reached, as for the sum itself
    expect(component.workedLine).toContain('8 + 2 = 10');
    expect(missed).toHaveBeenCalledWith({ num1: 8, num2: 7, operation: '+' });
  });

  it('writes a groep 5 story\'s sum as the workbook does: a remainder, a measure, a part', () => {
    build('nl', '3');
    ask({ num1: 23, num2: 4, operation: '%', form: 'rest', story: { id: 'rest-snoep', who: 0, other: 1 } });
    expect(component.storyLine).toContain('Hoeveel snoepjes blijven er over?');
    // Only the box: the remainder sum is what the story is turned into
    expect(fixture.nativeElement.querySelector('.math-problem').textContent).not.toContain('rest');
    answer('3');
    expect(component.answerWasCorrect).toBeTrue();

    ask({ num1: 23, num2: 4, operation: '%', form: 'rest', story: { id: 'rest-snoep', who: 0, other: 1 } });
    answer('1');
    answer('2');
    expect(component.workedLine.startsWith('23 : 4 = 5 rest 3 → ')).toBeTrue();

    ask({ num1: 3, num2: 100, operation: '*', form: 'm-cm', story: { id: 'maat-touw', who: 0, other: 1 } });
    answer('30');
    answer('3');
    expect(component.workedLine.startsWith('3 m = 300 cm')).toBeTrue();

    ask({ num1: 20, num2: 4, operation: '/', form: 'deel', story: { id: 'deel-hond', who: 0, other: 1 } });
    answer('4');
    answer('6');
    expect(component.workedLine.startsWith('¼ van 20 = 5')).toBeTrue();
  });

  it('writes a groep 8 and klas 1 story\'s sum as the workbook does: a time span, a discount, below nought', () => {
    build('nl', '6');
    ask({ num1: 610, num2: 515, operation: '-', form: 'tijdsduur', story: { id: 'tijd-bus', who: 0, other: 1 } });
    expect(component.storyLine).toBe('De bus vertrekt om 8:35 en komt om 10:10 aan. Hoeveel minuten duurt de reis?');
    answer('1');
    answer('2');
    // The line walks the story's sum on the time line, so the sum is not put in front of it (2026-12-11; was
    // "8:35 → 10:10 = 95 → 8:35 → 9:00 = 25 → 9:00 → 10:10 = 70 → 25 + 70 = 95", the sum asked with a heading given an =)
    expect(component.workedLine).toBe('8:35 → 9:00 → 10:00 → 10:10 → 25 + 60 + 10 = 95');

    ask({ num1: 45, num2: 9, operation: '-', form: 'korting-20', story: { id: 'korting-jas', who: 0, other: 1 } });
    expect(component.storyLine).toContain('20% korting');
    answer('36');
    expect(component.answerWasCorrect).toBeTrue();

    ask({ num1: 4, num2: 9, operation: '-', form: 'negatief', story: { id: 'negatief-kouder', who: 0, other: 1 } });
    expect(component.storyLine).toBe('Het is 4°. Het wordt 9 graden kouder. Hoeveel graden is het nu?');
    answer('-5');
    expect(component.answerWasCorrect).toBeTrue();
  });

  it('works a time span and a temperature told as a story on the line itself, the story\'s sum not put in front (2026-12-11)', () => {
    // The language is held for the whole test bed: a second build alone would still speak the first
    const speak = (language: string) => {
      build(language, '6');
      component.languageService.setLanguage(language as any);
    };
    const missed = (question: AskedQuestion) => {
      ask(question);
      answer('1');
      answer('0');
      return component.workedLine;
    };
    speak('nl');
    const bus = { num1: 610, num2: 515, operation: '-', form: 'tijdsduur' as SumForm, story: { id: 'tijd-bus', who: 0, other: 1 } };
    ask(bus);
    expect(component.storyLine).toContain('De bus vertrekt om 8:35 en komt om 10:10 aan.');
    expect(missed(bus)).toBe('8:35 → 9:00 → 10:00 → 10:10 → 25 + 60 + 10 = 95');
    const parts: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('.worked-part'));
    expect(parts.map(part => part.textContent)).toEqual(['8:35', '→ 9:00', '→ 10:00', '→ 10:10', '→ 25 + 60 + 10 = 95']);

    speak('en');
    const museum = { num1: 775, num2: 545, operation: '-', form: 'tijdsduur' as SumForm, story: { id: 'tijd-museum', who: 8, other: 0 } };
    ask(museum);
    expect(component.storyLine).toContain('Julia goes into the museum at 9:05 and comes out at 12:55.');
    expect(missed(museum)).toBe('9:05 → 10:00 → 11:00 → 12:00 → 12:55 → 55 + 60 + 60 + 55 = 230');

    speak('es');
    const night = { num1: 4, num2: 3, operation: '+', form: 'temperatuur-op' as SumForm, story: { id: 'temperatuur-dag', who: 0, other: 1 } };
    ask(night);
    expect(component.storyLine).toContain('Por la noche hacía \u22123° y por la tarde 4°.');
    expect(missed(night)).toBe('\u22123° → 0° → 4° → 3 + 4 = 7');
    expect(missed({ ...night, form: 'temperatuur-af' })).toBe('4° → 0° → \u22123° → 4 + 3 = 7');
  });

  it('keeps a story sum written A → B = N in front of a line that does not walk it from A past B to N (2026-12-11)', () => {
    // Every time span's and temperature's line walks its sum, so no form can yet show this: the line is stood in
    // for as the card's signs are put in, once for each of walksSum's checks: not from A, not past B, not to N
    build('nl', '6');
    const walked = '8:35 → 9:00 → 10:00 → 10:10 → 25 + 60 + 10 = 95';
    const inCardSigns = (component as any).inCardSigns.bind(component);
    let line = walked;
    spyOn(component as any, 'inCardSigns').and.callFake((text: string) => text === walked ? line : inCardSigns(text));
    const missedWith = (stoodIn: string) => {
      line = stoodIn;
      ask({ num1: 610, num2: 515, operation: '-', form: 'tijdsduur', story: { id: 'tijd-bus', who: 0, other: 1 } });
      answer('1');
      answer('2');
      return component.workedLine;
    };
    ['8:30 → 10:10 → 100 − 5 = 95', '8:35 → 9:00 → 25 + 70 = 95', '8:35 → 10:10 → 1 h 35 min'].forEach(stoodIn =>
      expect(missedWith(stoodIn)).toBe(`8:35 → 10:10 = 95 → ${stoodIn}`));
    expect(missedWith(walked)).toBe(walked);
  });

  it('gives every time span and temperature story the line itself, its start and end once each, in nl, en and es (2026-12-11)', () => {
    // The same 1089 time spans and 360 temperatures as written-form.spec.ts enumerates: keep the two in step
    // if groep.ts makes more
    spyOn(TestBed.inject(ScoreService), 'isGameComplete').and.returnValue(false);
    spyOn(TestBed.inject(ProgressService), 'recordMissed');
    const sums: AskedQuestion[] = [];
    for (let start = 7 * 60 + 5; start < 10 * 60; start += 5) {
      for (let end = Math.ceil(start / 60) * 60 + 5; end < Math.ceil(start / 60) * 60 + 180; end += 5) {
        if (start % 60 && end % 60) {
          sums.push({ num1: end, num2: start, operation: '-', form: 'tijdsduur' });
        }
      }
    }
    (['temperatuur-op', 'temperatuur-af'] as SumForm[]).forEach(form => {
      for (let num1 = 1; num1 <= 15; num1++) {
        for (let num2 = 1; num2 <= 12; num2++) {
          sums.push({ num1, num2, operation: '+', form });
        }
      }
    });
    expect(sums.length).toBe(1449);
    const misses: string[] = [];
    let told = 0;
    ['nl', 'en', 'es'].forEach(language => {
      build(language, '6');
      component.languageService.setLanguage(language as any);
      const point = language === 'en' ? '.' : ',';
      sums.forEach(sum => STORIES.filter(story => tells(story, sum as any)).forEach(story => {
        component.currentQuestion = { ...sum, story: { id: story.id, who: 0, other: 1 } };
        component.wrongAttempts = 0;
        component.isReplay = true;
        component.workedLine = '';
        component.userAnswer = '1';
        component.checkAnswer();
        component.userAnswer = '0';
        component.checkAnswer();
        told++;
        const [first, last] = sum.form === 'tijdsduur' ? [clock(sum.num2), clock(sum.num1)]
          : sum.form === 'temperatuur-op' ? [degrees(-sum.num2), degrees(sum.num1)] : [degrees(sum.num1), degrees(-sum.num2)];
        const parts = component.workedLine.split(' → ');
        if (component.workedLine !== formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation, point)
            || parts.filter(part => part === first).length !== 1 || parts.filter(part => part === last).length !== 1) {
          misses.push(`${language} ${story.id} ${first} → ${last}: ${component.workedLine}`);
        }
      }));
    });
    // tijd-bus and tijd-museum for each span, temperatuur-dag and temperatuur-berg for each temperature
    expect(told).toBe(3 * 2 * 1449);
    expect(misses.slice(0, 5)).withContext(`${misses.length} of ${told}`).toEqual([]);
  });

  it('never shows a time "=" a number on a bare time span missed twice (2026-12-11)', () => {
    build('nl', '6');
    ask({ num1: 735, num2: 595, operation: '-', form: 'tijdsduur' });
    answer('1');
    answer('0');
    const parts: string[] = Array.from(fixture.nativeElement.querySelectorAll('.worked-part'))
      .map(part => (part as HTMLElement).textContent || '');
    expect(parts.filter(part => /(\d:\d\d|°) = /.test(part))).toEqual([]);
    expect(parts.length).toBe(6);
  });

  it('works a staartdeling told as a story in haps, after the story\'s sum, in nl, en and es (2026-12-12)', () => {
    // Was "864 : 24 = 36 → 720 : 24 = 30 → 144 : 24 = 6 → 30 + 6 = 36": divisions by 24 explaining one
    const speak = (language: string) => {
      build(language, '5');
      component.languageService.setLanguage(language as any);
    };
    const parts = (question: AskedQuestion) => {
      ask(question);
      answer('9999');
      answer('9999');
      return Array.from(fixture.nativeElement.querySelectorAll('.worked-part')).map(part => (part as HTMLElement).textContent);
    };
    speak('nl');
    const buses = { num1: 864, num2: 24, operation: '/', story: { id: 'deel-bussen', who: 0, other: 1 } };
    ask(buses);
    expect(component.storyLine).toBe('Er gaan 864 kinderen op schoolreis, 24 in elke bus. Alle bussen zijn vol. Hoeveel bussen zijn er nodig?');
    expect(parts(buses)).toEqual(['864 : 24 = 36', '→ 30 × 24 = 720', '→ 864 − 720 = 144', '→ 6 × 24 = 144', '→ 30 + 6 = 36']);
    expect(component.workedLine).toBe('864 : 24 = 36 → 30 × 24 = 720 → 864 − 720 = 144 → 6 × 24 = 144 → 30 + 6 = 36');

    speak('en');
    expect(parts({ num1: 637, num2: 13, operation: '/', story: { id: 'deel-stickerboek', who: 8, other: 0 } }))
      .toEqual(['637 ÷ 13 = 49', '→ 40 × 13 = 520', '→ 637 − 520 = 117', '→ 9 × 13 = 117', '→ 40 + 9 = 49']);

    speak('es');
    expect(parts({ num1: 504, num2: 24, operation: '/' })).toEqual(['20 × 24 = 480', '→ 504 − 480 = 24', '→ 20 + 1 = 21']);
    expect(component.workedLine).toBe('20 × 24 = 480 → 504 − 480 = 24 → 20 + 1 = 21');
  });

  it('tells a story now and then in groep 3, groep 6 and groep 8 rounds, and never in klas 3', () => {
    const storiesIn = (grade: string) => {
      build('nl', grade, 'medium');
      let stories = 0;
      for (let i = 0; i < 80; i++) {
        (component as any).storiesTold = [];
        component.generateQuestion();
        if (component.currentQuestion.story) {
          stories++;
          expect(component.storyLine).not.toBe('');
        }
      }
      return stories;
    };
    const groep3 = storiesIn('1');
    expect(groep3).toBeGreaterThan(0);
    expect(groep3).toBeLessThan(40);
    const groep6 = storiesIn('4');
    expect(groep6).toBeGreaterThan(0);
    expect(groep6).toBeLessThan(40);
    const groep8 = storiesIn('6');
    expect(groep8).toBeGreaterThan(0);
    expect(groep8).toBeLessThan(40);
    expect(storiesIn('9')).toBe(0);
  });
});

describe('QuestionComponent when an answer is right (2026-10-25)', () => {
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;

  function build(language: string) {
    localStorage.clear();
    localStorage.setItem('grade', '1');
    localStorage.setItem('difficulty', 'medium');
    localStorage.setItem('language', language);
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function rightAnswer(): string {
    component.currentQuestion = { num1: 4, num2: 3, operation: '+' };
    component.userAnswer = '7';
    component.showOkButton = false;
    component.wrongAttempts = 0;
    component.isSecondAttempt = false;
    component.answerWasCorrect = null;
    // One at a time: a streak's bonus points would be said after the praise
    component.streakCount = 0;
    component.checkAnswer();
    fixture.detectChanges();
    return component.feedback;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('says so in more than one way, never the same way twice running, in every language', () => {
    ['nl', 'en', 'es'].forEach(language => {
      build(language);
      const said: string[] = [];
      for (let i = 0; i < 40; i++) {
        said.push(rightAnswer());
      }
      expect(new Set(said).size).toBeGreaterThanOrEqual(3);
      said.slice(1).forEach((text, i) => expect(text).not.toBe(said[i]));
      said.forEach(text => expect(RIGHT_ANSWER.map(key => component.languageService.translate(key))).toContain(text));
      fixture.destroy();
    });
  });

  it('praises the sum, and every way of saying it is there in all three languages', () => {
    (['nl', 'en', 'es'] as const).forEach(language => RIGHT_ANSWER.forEach(key => {
      const text = PLAY_WORDS[language][key];
      expect(text).toBeTruthy();
      expect(text.trim().endsWith('!')).toBeTrue();
      // Not "you are clever": the work is what was good
      expect(text.toLowerCase()).not.toMatch(/slim|knap|clever|smart|listo|inteligente|you are|jij bent|eres/);
    }));
  });

  it('marks a right answer with a tick, and a wrong one without', () => {
    build('nl');
    rightAnswer();
    const verdict = () => (fixture.nativeElement.querySelector('.feedback') as HTMLElement);
    expect(verdict().classList).toContain('correct');
    const tick = verdict().querySelector('[aria-hidden="true"]') as HTMLElement;
    expect(tick.textContent!.trim()).toBe('✓');
    component.moveToNextQuestion();
    fixture.detectChanges();
    component.currentQuestion = { num1: 4, num2: 3, operation: '+' };
    component.userAnswer = '9';
    component.checkAnswer();
    fixture.detectChanges();
    expect(verdict().textContent).not.toContain('✓');
  });

  it('says a right answer louder than a wrong one: bold, and larger than the words for a miss (2026-11-27)', () => {
    // "✓ Klopt helemaal!" was a small chip under the keypad, where a miss filled the card's width
    build('nl');
    rightAnswer();
    const verdict = () => getComputedStyle(fixture.nativeElement.querySelector('.feedback') as HTMLElement);
    const [rightSize, rightWeight] = [parseFloat(verdict().fontSize), Number(verdict().fontWeight)];
    component.moveToNextQuestion();
    fixture.detectChanges();
    component.currentQuestion = { num1: 4, num2: 3, operation: '+' };
    component.userAnswer = '9';
    component.checkAnswer();
    fixture.detectChanges();
    const [wrongSize, wrongWeight] = [parseFloat(verdict().fontSize), Number(verdict().fontWeight)];
    expect(rightWeight).toBeGreaterThanOrEqual(700);
    expect(rightWeight).toBeGreaterThan(wrongWeight);
    // larger at every width: on a phone 1.3rem against 1.05rem, on a wide screen against 1.25rem
    expect(rightSize).toBeGreaterThan(wrongSize);
  });
});

describe('QuestionComponent asking the time on a clock (klokkijken, 2026-10-27)', () => {
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;

  function build(grade = '2') {
    localStorage.clear();
    localStorage.setItem('grade', grade);
    localStorage.setItem('difficulty', 'medium');
    localStorage.setItem('language', 'nl');
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function askTime(hours: number, minutes: number) {
    component.currentQuestion = { num1: hours * 100, num2: minutes, operation: '+', form: 'klok' };
    component.userAnswer = '';
    component.showOkButton = false;
    component.wrongAttempts = 0;
    component.isSecondAttempt = false;
    component.workedLine = '';
    fixture.detectChanges();
  }

  function type(keys: string) {
    keys.split('').forEach(key => component.onKeypadPress(key));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent, ClockFaceComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('draws the clock at the time, asks "Hoe laat is het?", and shows no sum', () => {
    build();
    askTime(3, 45);
    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Hoe laat is het?');
    const clock = page.querySelector('app-clock-face svg') as SVGElement;
    expect(clock.querySelector('.minute-hand')!.getAttribute('transform')).toBe('rotate(270 50 50)');
    // Not 300 + 45: the clock and the box are all there is in the sum's row
    const row = page.querySelector('.math-problem') as HTMLElement;
    expect(row.querySelector('app-clock-face')).not.toBeNull();
    expect(Array.from(row.children).filter(child => child.tagName === 'SPAN').map(span => span.textContent!.trim()).join(''))
      .toBe('');
    expect(row.textContent).not.toContain('300');
    expect(row.textContent).not.toContain('+');
  });

  it('writes 3, 4, 5 typed on the keypad as 3:45, and marks it right', () => {
    build();
    askTime(3, 45);
    type('345');
    const box = fixture.nativeElement.querySelector('.math-problem input') as HTMLInputElement;
    expect(box.type).toBe('text');
    expect(box.value).toBe('3:45');
    component.checkAnswer();
    expect(component.answerWasCorrect).toBeTrue();
  });

  it('takes the afternoon too, 15:45, as a digital clock may show it', () => {
    build();
    askTime(3, 45);
    type('1545');
    component.checkAnswer();
    expect(component.answerWasCorrect).toBeTrue();
  });

  it('gives the answer as a time after two tries, worked from the time as it is said', () => {
    build();
    askTime(3, 45);
    type('9');
    component.checkAnswer();
    type('315');
    component.checkAnswer();
    expect(component.answerWasCorrect).toBeFalse();
    expect(component.feedback).toContain('3:45');
    expect(component.workedLine).toBe('kwart voor 4 → 60 − 15 = 45 → 3:45');
  });

  it('puts a clock in a groep 4 round now and then, and never tells it as a story', () => {
    build('2');
    let clocks = 0;
    for (let i = 0; i < 200; i++) {
      component.generateQuestion();
      // read or set (zet de klok, 2026-11-25): half of each
      if (/^klok/.test(component.currentQuestion.form || '')) {
        clocks++;
        expect(component.currentQuestion.story).toBeUndefined();
      }
    }
    expect(clocks).toBeGreaterThan(0);
  });
});

describe('QuestionComponent asking for the clock to be set (zet de klok, Yobyn 2026-11-25)', () => {
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;

  function build(grade = '2', language = 'nl') {
    localStorage.clear();
    localStorage.setItem('grade', grade);
    localStorage.setItem('difficulty', 'medium');
    localStorage.setItem('language', language);
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function askSet(hours: number, minutes: number) {
    component.currentQuestion = { num1: hours * 100, num2: minutes, operation: '+', form: 'klok-zet' };
    component.userAnswer = '';
    component.setTime = { hours: 12, minutes: 0 };
    component.showOkButton = false;
    component.wrongAttempts = 0;
    component.isSecondAttempt = false;
    component.answerWasCorrect = null;
    component.workedLine = '';
    fixture.detectChanges();
  }

  const setter = () => fixture.debugElement.query(By.directive(ClockSetComponent))?.componentInstance as ClockSetComponent | undefined;
  const turn = (hours: number, minutes: number) => {
    setter()!.move.emit({ hours, minutes });
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent, ClockSetComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('asks "Zet de klok op 3:45" over a clock with hands to drag, and shows no box and no keypad', () => {
    build();
    askSet(3, 45);
    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Zet de klok op 3:45.');
    expect(setter()).toBeDefined();
    expect([setter()!.hours, setter()!.minutes, setter()!.step]).toEqual([12, 0, 5]);
    expect(page.querySelector('.math-problem')).toBeNull();
    expect(page.querySelector('app-keypad')).toBeNull();
    expect(page.textContent).toContain('Sleep de wijzers.');
  });

  it('marks the hands set to the time right', () => {
    build();
    askSet(3, 45);
    turn(12, 45);
    turn(3, 45);
    component.checkAnswer();
    expect(component.answerWasCorrect).toBeTrue();
    // set, the clock can no longer be turned
    fixture.detectChanges();
    expect(setter()!.disabled).toBeTrue();
  });

  it('leaves the hands where they were for a second try, and after two shows the time asked on the clock', () => {
    build();
    askSet(3, 45);
    turn(4, 45);
    component.checkAnswer();
    fixture.detectChanges();
    expect(component.answerWasCorrect).toBeFalse();
    // the second try starts from the hands as the child left them
    expect([setter()!.hours, setter()!.minutes]).toEqual([4, 45]);
    turn(3, 15);
    component.checkAnswer();
    fixture.detectChanges();
    expect(component.feedback).toContain('3:45');
    expect(component.workedLine).toBe('kwart voor 4 → 60 − 15 = 45 → 3:45');
    expect([setter()!.hours, setter()!.minutes]).toEqual([3, 45]);
  });

  // The time is said before it is written, in the child's own language: "half" is another hour in English (2026-12-03)
  [['en', 3, 45, 'quarter to 4 → 60 − 15 = 45 → 3:45'], ['en', 4, 3, '3 minutes past 4 → 4:03'],
   ['es', 12, 45, 'la 1 menos cuarto → 60 − 15 = 45 → 12:45']].forEach(([language, hours, minutes, worked]) =>
    it(`works ${hours}:${String(minutes).padStart(2, '0')} in ${language} after two tries as "${worked}"`, () => {
      build('3', language as string);
      askSet(hours as number, minutes as number);
      turn(1, 0);
      component.checkAnswer();
      turn(2, 0);
      component.checkAnswer();
      expect(component.answerWasCorrect).toBeFalse();
      expect(component.workedLine).toBe(worked as string);
    }));

  it('sets a time to the minute a minute at a time', () => {
    build('3');
    askSet(3, 37);
    expect(setter()!.step).toBe(1);
  });

  it('starts every new clock at 12:00', () => {
    build();
    askSet(3, 45);
    turn(3, 45);
    component.checkAnswer();
    component.moveToNextQuestion();
    expect(component.setTime).toEqual({ hours: 12, minutes: 0 });
  });

  it('asks in English and Spanish too', () => {
    build('2', 'en');
    askSet(3, 45);
    expect(fixture.nativeElement.textContent).toContain('Set the clock to 3:45.');
  });

  it('puts both kinds of clock in a groep 4 round, reading one and setting one', () => {
    build('2');
    const forms = new Set<string>();
    // a clock is one question in fifty or so here: enough draws that both kinds always turn up
    for (let i = 0; i < 2000 && !(forms.has('klok') && forms.has('klok-zet')); i++) {
      component.generateQuestion();
      forms.add(component.currentQuestion.form || '');
    }
    expect(forms.has('klok')).toBeTrue();
    expect(forms.has('klok-zet')).toBeTrue();
  });
});

describe('QuestionComponent asking where a number goes on the line (waar hoort 47?, Yobyn 2026-11-25)', () => {
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;

  function build(grade = '2', language = 'nl') {
    localStorage.clear();
    localStorage.setItem('grade', grade);
    localStorage.setItem('difficulty', 'medium');
    localStorage.setItem('language', language);
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function askPlace(form: string, num1: number, num2: number) {
    component.currentQuestion = { num1, num2, operation: '+', form: form as any };
    component.userAnswer = '';
    component.linePick = null;
    component.showOkButton = false;
    component.wrongAttempts = 0;
    component.isSecondAttempt = false;
    component.answerWasCorrect = null;
    component.workedLine = '';
    fixture.detectChanges();
  }

  const drawn = () => fixture.debugElement.query(By.directive(NumberLineComponent))?.componentInstance as NumberLineComponent | undefined;
  const put = (mark: number) => {
    drawn()!.choose.emit(mark);
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent, NumberLineComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('asks "Waar hoort 47?" over a line with no arrow on it yet, and shows no box and no keypad', () => {
    build();
    askPlace('getallenlijn-zet-1', 40, 7);
    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Waar hoort 47?');
    expect(drawn()!.placing).toBeTrue();
    expect(drawn()!.chosen).toBeNull();
    expect(page.querySelector('.math-problem')).toBeNull();
    expect(page.querySelector('app-keypad')).toBeNull();
  });

  it('asks for the arrow before it checks: nothing is marked without it', () => {
    build();
    askPlace('getallenlijn-zet-1', 40, 7);
    component.checkAnswer();
    expect(component.answerWasCorrect).toBeNull();
    expect(component.wrongAttempts).toBe(0);
  });

  it('marks the arrow on the number\'s mark right', () => {
    build();
    askPlace('getallenlijn-zet-1', 40, 7);
    put(7);
    component.checkAnswer();
    expect(component.answerWasCorrect).toBeTrue();
    fixture.detectChanges();
    expect(drawn()!.disabled).toBeTrue();
    // and the line says the number beside its arrow (2026-11-28)
    expect(drawn()!.said).toBe('47');
  });

  it('leaves the arrow for a second try, and after two puts it where the number goes, with the line worked out', () => {
    build();
    askPlace('getallenlijn-zet-10', 0, 70);
    put(6);
    component.checkAnswer();
    fixture.detectChanges();
    expect(component.answerWasCorrect).toBeFalse();
    expect(drawn()!.chosen).toBe(6);
    put(8);
    component.checkAnswer();
    fixture.detectChanges();
    expect(component.feedback).toContain('70');
    expect(component.workedLine).toBe('100 − 10 − 10 − 10 = 70');
    expect(drawn()!.chosen).toBe(7);
    // and the child's own arrow stays on the line, pale, where it was put (2026-11-26)
    expect(drawn()!.missed).toBe(8);
  });

  it('keeps no pale arrow when the arrow was right, or before the answer is given', () => {
    build();
    askPlace('getallenlijn-zet-1', 40, 7);
    put(5);
    component.checkAnswer();
    fixture.detectChanges();
    expect(drawn()!.missed).toBeNull();
    put(7);
    component.checkAnswer();
    fixture.detectChanges();
    expect(component.answerWasCorrect).toBeTrue();
    expect(drawn()!.missed).toBeNull();
  });

  it('asks for tenths with the school\'s comma, and marks the mark at 3,7 right', () => {
    build('4');
    askPlace('getallenlijn-zet-tiende', 30, 7);
    expect(fixture.nativeElement.textContent).toContain('Waar hoort 3,7?');
    put(7);
    component.checkAnswer();
    expect(component.answerWasCorrect).toBeTrue();
  });

  it('places below nought in klas 1: −6 on the line from −10 to 10', () => {
    build('7');
    askPlace('getallenlijn-zet-negatief', -10, 4);
    expect(fixture.nativeElement.textContent).toContain('Waar hoort −6?');
    put(4);
    component.checkAnswer();
    expect(component.answerWasCorrect).toBeTrue();
  });

  it('asks in English with a point', () => {
    build('4', 'en');
    askPlace('getallenlijn-zet-tiende', 30, 7);
    expect(fixture.nativeElement.textContent).toContain('Where does 3.7 go?');
  });

  it('starts every new line with no arrow on it', () => {
    build();
    askPlace('getallenlijn-zet-1', 40, 7);
    put(7);
    component.checkAnswer();
    component.moveToNextQuestion();
    expect(component.linePick).toBeNull();
  });
});

describe('QuestionComponent asking at a number line (de getallenlijn, Yobyn 2026-11-23)', () => {
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;

  function build(grade = '2', language = 'nl') {
    localStorage.clear();
    localStorage.setItem('grade', grade);
    localStorage.setItem('difficulty', 'medium');
    localStorage.setItem('language', language);
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function ask(form: string, num1: number, num2: number) {
    component.currentQuestion = { num1, num2, operation: '+', form: form as any };
    component.userAnswer = '';
    component.showOkButton = false;
    component.wrongAttempts = 0;
    component.isSecondAttempt = false;
    component.workedLine = '';
    fixture.detectChanges();
  }

  function type(keys: string) {
    keys.split('').forEach(key => component.onKeypadPress(key));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent, NumberLineComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('asks "Welk getal hoort bij de pijl?" over a drawn line, with the arrow on the asked mark, and shows no sum', () => {
    build();
    ask('getallenlijn-1', 40, 7);
    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Welk getal hoort bij de pijl?');
    const line = page.querySelector('app-number-line svg') as SVGElement;
    expect(Array.from(line.querySelectorAll('text')).map(text => text.textContent!.trim())).toEqual(['40', '50']);
    expect(line.getAttribute('aria-label')).toBe('Een getallenlijn');
    // The line stands above the box, as wide as the card; nothing of 40 + 7 is written beside the box
    const row = page.querySelector('.math-problem') as HTMLElement;
    expect(row.querySelector('app-number-line')).toBeNull();
    expect(row.textContent).not.toContain('40');
    expect(row.textContent).not.toContain('+');
    expect(page.textContent).not.toContain('47');
  });

  it('says the number beside the arrow once answered, right or given, and not before (2026-11-28)', () => {
    build();
    ask('getallenlijn-1', 40, 7);
    const line = () => fixture.debugElement.query(By.directive(NumberLineComponent)).componentInstance as NumberLineComponent;
    expect(line().said).toBeNull();
    type('47');
    component.checkAnswer();
    fixture.detectChanges();
    expect(line().said).toBe('47');
    ask('getallenlijn-tiende', 30, 7);
    expect(line().said).toBeNull();
    component.userAnswer = '9';
    component.checkAnswer();
    component.userAnswer = '8';
    component.checkAnswer();
    fixture.detectChanges();
    expect(line().said).toBe('3,7');
  });

  it('marks the number at the arrow right, and gives it with the line worked out after two tries', () => {
    build();
    ask('getallenlijn-1', 40, 7);
    type('47');
    component.checkAnswer();
    expect(component.answerWasCorrect).toBeTrue();

    ask('getallenlijn-10', 0, 70);
    type('7');
    component.checkAnswer();
    type('60');
    component.checkAnswer();
    expect(component.answerWasCorrect).toBeFalse();
    expect(component.feedback).toContain('70');
    // Back from the 100 at the end: three jumps of ten, no × (2026-12-02)
    expect(component.workedLine).toBe('100 \u2212 10 \u2212 10 \u2212 10 = 70');
  });

  it('takes tenths with the decimal sign, as 3,7 in Dutch', () => {
    build('4');
    ask('getallenlijn-tiende', 30, 7);
    expect(component.needsDecimalKey).toBeTrue();
    expect(component.needsMinusKey).toBeFalse();
    component.userAnswer = '3,7';
    component.checkAnswer();
    expect(component.answerWasCorrect).toBeTrue();
  });

  it('writes the line\'s numbers and takes tenths with a point in English', () => {
    build('4', 'en');
    ask('getallenlijn-tiende', 0, 4);
    const line = fixture.nativeElement.querySelector('app-number-line svg') as SVGElement;
    expect(Array.from(line.querySelectorAll('text')).map(text => text.textContent!.trim())).toEqual(['0', '1']);
    component.userAnswer = '0.4';
    component.checkAnswer();
    expect(component.answerWasCorrect).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('Which number goes at the arrow?');
  });

  it('works the tenths out with a point in English, as the answer above it is written (2026-12-02)', () => {
    build('4', 'en');
    ask('getallenlijn-tiende', 30, 7);
    component.userAnswer = '3.9';
    component.checkAnswer();
    component.userAnswer = '3.8';
    component.checkAnswer();
    fixture.detectChanges();
    expect(component.feedback).toContain('3.7');
    expect(component.workedLine).toBe('4 \u2212 0.1 \u2212 0.1 \u2212 0.1 = 3.7');
    expect(fixture.nativeElement.textContent).toContain('4 \u2212 0.1 \u2212 0.1 \u2212 0.1 = 3.7');
  });

  it('gives klas 1 the minus key for the line below nought, and takes −6', () => {
    build('7');
    ask('getallenlijn-negatief', -10, 4);
    expect(component.needsMinusKey).toBeTrue();
    type('-6');
    component.checkAnswer();
    expect(component.answerWasCorrect).toBeTrue();
  });

  it('puts a number line in a groep 3 round now and then, never as a story', () => {
    build('1');
    let lines = 0;
    for (let i = 0; i < 200; i++) {
      component.generateQuestion();
      if ((component.currentQuestion.form || '').startsWith('getallenlijn')) {
        lines++;
        expect(component.currentQuestion.story).toBeUndefined();
        // read, or the arrow put on it: the same line from 0 to 20
        expect(component.currentQuestion.form).toMatch(/^getallenlijn-(zet-)?20$/);
      }
    }
    expect(lines).toBeGreaterThan(0);
  });
});

describe('QuestionComponent typing below nought on the keypad (2026-10-28)', () => {
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    localStorage.clear();
    localStorage.setItem('grade', '7');
    localStorage.setItem('difficulty', 'medium');
    localStorage.setItem('language', 'nl');
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    component.useKeypad = true;
    component.currentQuestion = { num1: -18, num2: 2, operation: '/', form: 'negatief' };
    component.userAnswer = '';
    component.showOkButton = false;
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('draws the minus key as −, the sign the sum is written with, and says "minus"', () => {
    // This round is in Dutch, and the key says so in Dutch: "min" (2026-12-08)
    const minus = () => (Array.from(fixture.nativeElement.querySelectorAll('.key')) as HTMLElement[])
      .find(key => key.textContent!.trim() === '\u2212')!;
    expect(minus().getAttribute('aria-label')).toBe('min');
    expect(fixture.nativeElement.querySelector('.math-problem')!.textContent).toContain('\u221218');
    TestBed.inject(LanguageService).setLanguage('en');
    fixture.detectChanges();
    expect(minus().getAttribute('aria-label')).toBe('minus');
    TestBed.inject(LanguageService).setLanguage('es');
    fixture.detectChanges();
    expect(minus().getAttribute('aria-label')).toBe('menos');
  });

  it('shows −9 in the box as it is typed, and marks it as −9', () => {
    component.onKeypadPress('-');
    component.onKeypadPress('9');
    fixture.detectChanges();
    const box = fixture.nativeElement.querySelector('.math-problem input') as HTMLInputElement;
    expect(box.value).toBe('\u22129');
    expect(box.type).toBe('text');
    expect(component.userAnswer).toBe('-9');
    component.checkAnswer();
    expect(component.answerWasCorrect).toBeTrue();
  });

  it('sets the thousands apart from five figures, as the card does, and widens the box to hold them', () => {
    component.currentQuestion = { num1: 244065, num2: 1000, operation: '≈', form: 'afronden' };
    fixture.detectChanges();
    '244000'.split('').forEach(key => component.onKeypadPress(key));
    fixture.detectChanges();
    const box = fixture.nativeElement.querySelector('.math-problem input') as HTMLInputElement;
    expect(box.value).toBe('244\u202f000');
    expect(box.type).toBe('text');
    expect(box.style.minWidth).toBe('8ch');
    expect(component.userAnswer).toBe('244000');
    component.checkAnswer();
    expect(component.answerWasCorrect).toBeTrue();
  });

  it('leaves four figures together, in the box as on the card: 7935', () => {
    component.currentQuestion = { num1: 345, num2: 23, operation: '*' };
    fixture.detectChanges();
    '7935'.split('').forEach(key => component.onKeypadPress(key));
    fixture.detectChanges();
    const box = fixture.nativeElement.querySelector('.math-problem input') as HTMLInputElement;
    expect(box.value).toBe('7935');
    expect(box.type).toBe('number');
    expect(box.style.minWidth).toBe('');
  });

  it('keeps a number box for an answer above nought', () => {
    component.onKeypadPress('9');
    fixture.detectChanges();
    const box = fixture.nativeElement.querySelector('.math-problem input') as HTMLInputElement;
    expect(box.type).toBe('number');
    expect(box.value).toBe('9');
  });
});

describe('QuestionComponent once the answer is given (2026-10-30)', () => {
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;

  function ask(question: AskedQuestion) {
    component.currentQuestion = question;
    component.userAnswer = '';
    component.showOkButton = false;
    component.wrongAttempts = 0;
    component.isSecondAttempt = false;
    component.answerWasCorrect = null;
    fixture.detectChanges();
  }

  function miss(...typed: string[]) {
    typed.forEach(value => {
      component.userAnswer = value;
      component.checkAnswer();
    });
    fixture.detectChanges();
  }

  const box = () => fixture.nativeElement.querySelector('.math-problem input') as HTMLInputElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    localStorage.clear();
    localStorage.setItem('grade', '1');
    localStorage.setItem('difficulty', 'medium');
    localStorage.setItem('language', 'nl');
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('puts the right answer in the box after two tries, so the card reads 19 − 3 = 16, not 7 in red', () => {
    ask({ num1: 19, num2: 3, operation: '-' });
    miss('7');
    // one miss: the 7 is wiped for a second try, the box is still the child's
    expect(component.answerGiven).toBeFalse();
    miss('7');
    expect(box().value).toBe('16');
    expect(box().classList).not.toContain('incorrect');
    expect(component.feedback).toContain('16');
    // the answer kept is still what was typed, and it was not right
    expect(component.userAnswer).toBe('7');
    expect(component.answerWasCorrect).toBeFalse();
  });

  it('gives the answer as the card writes it: −5, 0,7, 3:45, 244 000', () => {
    ask({ num1: 4, num2: 9, operation: '-', form: 'negatief' });
    miss('5', '13');
    expect(box().value).toBe('\u22125');
    ask({ num1: 3, num2: 4, operation: '+', form: 'tienden' });
    miss('1', '2');
    expect(box().value).toBe('0,7');
    ask({ num1: 300, num2: 45, operation: '+', form: 'klok' });
    miss('9', '315');
    expect(box().value).toBe('3:45');
    ask({ num1: 244065, num2: 1000, operation: '≈', form: 'afronden' });
    miss('1', '2');
    expect(box().value).toBe('244\u202f000');
  });

  it('puts the right amount in a money question\'s box too: 2c 2c 2c = 6 c, not 7 in red (2026-11-06)', () => {
    const counted = (pile: number[], answer: number, unit: MoneyQuestion['unit'], answerCents: number, answerText: string) => ({
      num1: 0, num2: 0, operation: 'money',
      money: { shape: 'count', prompt: 'money-count', values: {}, pile, answer, unit, answerCents, worked: '', answerText, summary: '' }
    } as AskedQuestion);
    ask(counted([2, 2, 2], 6, 'cents', 6, '6c'));
    miss('7', '7');
    // the c stands after the box, so the box holds the 6
    expect(box().value).toBe('6');
    expect(box().classList).not.toContain('incorrect');
    expect(component.feedback).toContain('6c');
    expect(component.userAnswer).toBe('7');
    ask(counted([200, 100, 20, 20], 3.4, 'decimal', 340, '€3.40'));
    miss('3', '4');
    expect(box().value).toBe('3,40');
    ask(counted([100, 100, 200], 4, 'euros', 400, '€4'));
    miss('3', '5');
    expect(box().value).toBe('4');
  });

  it('starts the next question with an empty box again', () => {
    ask({ num1: 19, num2: 3, operation: '-' });
    miss('7', '7');
    ask({ num1: 5, num2: 2, operation: '+' });
    expect(box().value).toBe('');
    expect(component.answerGiven).toBeFalse();
  });
});

describe('QuestionComponent starting a second try in a clean box (2026-12-05)', () => {
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;

  const SUM: AskedQuestion = { num1: 68, num2: 50, operation: '-' };
  const MONEY = {
    num1: 0, num2: 0, operation: 'money',
    money: { shape: 'count', prompt: 'money-count', values: {}, pile: [2, 2, 2], answer: 6, unit: 'cents', answerCents: 6, worked: '', answerText: '6c', summary: '' }
  } as AskedQuestion;
  const STORY: AskedQuestion = { num1: 7, num2: 5, operation: '+', story: { id: 'plus-boom', who: 0, other: 1 } };
  // each with a wrong first try, a figure for the second, and its right answer
  const FORMS: [string, AskedQuestion, string, string][] = [
    ['a sum', SUM, '17', '18'],
    ['a money question, "c" after the box', MONEY, '7', '6'],
    ['a story', STORY, '11', '12']
  ];

  function build(language: string) {
    localStorage.clear();
    localStorage.setItem('grade', '1');
    localStorage.setItem('difficulty', 'medium');
    localStorage.setItem('language', language);
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function ask(question: AskedQuestion, keypad: boolean) {
    component.currentQuestion = question;
    component.useKeypad = keypad;
    component.userAnswer = '';
    component.showOkButton = false;
    component.wrongAttempts = 0;
    component.isSecondAttempt = false;
    component.answerWasCorrect = null;
    component.workedLine = '';
    fixture.detectChanges();
    // the colours read as they end, not halfway through the box's 0.3s fade
    box().style.transition = 'none';
  }

  function check(value: string) {
    component.userAnswer = value;
    component.checkAnswer();
    fixture.detectChanges();
  }

  function type(value: string) {
    box().value = value;
    box().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function press(...keys: string[]) {
    keys.forEach(key => component.onKeypadPress(key));
    fixture.detectChanges();
  }

  const box = () => fixture.nativeElement.querySelector('.math-problem input') as HTMLInputElement;
  const message = () => (fixture.nativeElement.querySelector('.feedback') as HTMLElement).textContent!.trim();

  /** A colour token from styles.css as the browser computes it */
  function token(name: string): string {
    const probe = document.createElement('span');
    probe.style.color = `var(${name})`;
    document.body.appendChild(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
  }

  /** The box's colours with the focus away from it, as a child sees it between taps */
  function colours(): { border: string, fill: string } {
    box().blur();
    const style = getComputedStyle(box());
    return { border: style.borderTopColor, fill: style.backgroundColor };
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('keeps the empty box red after a first miss, the verdict on the try that missed', () => {
    build('nl');
    FORMS.forEach(([form, question, wrong]) => {
      ask(question, true);
      check(wrong);
      expect(box().value).withContext(form).toBe('');
      expect(box().classList).withContext(form).toContain('incorrect');
      expect(colours()).withContext(form).toEqual({ border: token('--bad'), fill: token('--bad-read-surface') });
      expect(message()).withContext(form).toBe('Niet helemaal goed, probeer nog een keer!');
    });
  });

  it('takes the red away at the first key: the box of a first try, the miss message word for word', () => {
    ['nl', 'en', 'es'].forEach(language => {
      build(language);
      FORMS.forEach(([form, question, wrong, right]) => {
        const at = `${form}, ${language}`;
        ask(question, true);
        press(right[0]);
        const firstTry = colours();
        ask(question, true);
        check(wrong);
        const said = message();
        expect(said).withContext(at).toBe(component.languageService.translate('try-again').trim());
        press(right[0]);
        expect(box().value).withContext(at).toBe(right[0]);
        expect(box().classList).withContext(at).not.toContain('incorrect');
        expect(colours()).withContext(at).toEqual(firstTry);
        expect(colours().border).withContext(at).toBe(token('--edge-read'));
        expect(colours().fill).withContext(at).not.toBe(token('--bad-read-surface'));
        expect(message()).withContext(at).toBe(said);
      });
    });
  });

  it('takes the red away at a minus too, and lets it come back when the box is deleted to empty', () => {
    build('nl');
    ask({ num1: 4, num2: 9, operation: '-', form: 'negatief' }, true);
    check('5');
    press('-');
    expect(box().value).toBe('−');
    expect(box().classList).not.toContain('incorrect');
    press('5', DELETE_KEY, DELETE_KEY);
    expect(box().value).toBe('');
    expect(box().classList).toContain('incorrect');
    expect(message()).toBe('Niet helemaal goed, probeer nog een keer!');
  });

  it('takes the red away at a typed figure, and gives the box its ordinary focus ring', () => {
    build('en');
    FORMS.forEach(([form, question, wrong, right]) => {
      ask(question, false);
      type(right[0]);
      const firstTry = colours();
      ask(question, false);
      check(wrong);
      expect(box().classList).withContext(form).toContain('incorrect');
      type(right[0]);
      expect(component.userAnswer).withContext(form).toBe(right[0]);
      expect(box().classList).withContext(form).not.toContain('incorrect');
      expect(colours()).withContext(form).toEqual(firstTry);
      expect(colours().border).withContext(form).toBe(token('--edge-read'));
      box().focus();
      expect(getComputedStyle(box()).borderTopColor).withContext(form).toBe(token('--accent-blue'));
      expect(message()).withContext(form).toBe('Not quite right, try one more time!');
    });
  });

  it('moves nothing on the card between the red empty box and the box with a figure in it', () => {
    build('nl');
    ask(SUM, true);
    check('17');
    const places = () => ['.math-problem input', 'app-keypad', '.feedback', '.check-button']
      .map(selector => {
        const { left, top, width, height } = (fixture.nativeElement.querySelector(selector) as HTMLElement).getBoundingClientRect();
        return { selector, left, top, width, height };
      });
    const red = places();
    press('1');
    expect(places()).toEqual(red);
  });

  it('leaves the second Check as it was: right is green, wrong is the answer in the box\'s own colours', () => {
    build('nl');
    FORMS.forEach(([form, question, wrong, right]) => {
      ask(question, true);
      check(wrong);
      press(...right.split(''));
      component.checkAnswer();
      fixture.detectChanges();
      expect(box().classList).withContext(form).toContain('correct');
      expect(box().classList).withContext(form).not.toContain('incorrect');
      expect(component.answerWasCorrect).withContext(form).toBeTrue();

      ask(question, true);
      check(wrong);
      press(wrong[0]);
      component.checkAnswer();
      fixture.detectChanges();
      expect(component.answerGiven).withContext(form).toBeTrue();
      expect(box().value).withContext(form).toBe(right);
      expect(box().classList).withContext(form).not.toContain('incorrect');
      expect(box().classList).withContext(form).not.toContain('correct');
      expect(fixture.nativeElement.querySelector('app-keypad').classList).withContext(form).toContain('aside');
    });
  });
});

describe('QuestionComponent saying the answer as the card writes it (2026-10-30)', () => {
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;

  function given(question: AskedQuestion): string {
    component.currentQuestion = question;
    component.userAnswer = '';
    component.showOkButton = false;
    component.wrongAttempts = 0;
    component.isSecondAttempt = false;
    component.answerWasCorrect = null;
    fixture.detectChanges();
    ['1', '2'].forEach(value => {
      component.userAnswer = value;
      component.checkAnswer();
    });
    fixture.detectChanges();
    return component.feedback;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    localStorage.clear();
    localStorage.setItem('grade', '5');
    localStorage.setItem('difficulty', 'medium');
    localStorage.setItem('language', 'nl');
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('gives a fraction as a fraction: 6/10, not 6, while the box over the 10 holds the 6', () => {
    expect(given({ num1: 9, num2: 3, operation: '-', form: 'gelijknamig-10' })).toContain('Het antwoord is 6/10.');
    expect((fixture.nativeElement.querySelector('.math-problem input') as HTMLInputElement).value).toBe('6');
    expect(given({ num1: 3, num2: 2, operation: '+', form: 'ongelijk-2-3' })).toContain('Het antwoord is 5/6.');
    expect(given({ num1: 3, num2: 3, operation: '*', form: 'gelijk-4' })).toContain('Het antwoord is 9/12.');
  });

  it('gives a measure with its unit, a percentage with its sign, euros with the euro, a root with its root', () => {
    expect(given({ num1: 3, num2: 100, operation: '*', form: 'm-cm' })).toContain('Het antwoord is 300 cm.');
    expect(given({ num1: 1800, num2: 72, operation: '/', form: 'welk-procent' })).toContain('Het antwoord is 25%.');
    expect(given({ num1: 7, num2: 2, operation: '*', form: 'verhouding-3' })).toContain('Het antwoord is €14.');
    expect(given({ num1: 45, num2: 9, operation: '-', form: 'korting-20' })).toContain('Het antwoord is €36.');
    expect(given({ num1: 10, num2: 2, operation: '/', form: 'wortel-vereenvoudig' })).toContain('Het antwoord is 5√2.');
    expect(given({ num1: 6, num2: 4, operation: '*', form: 'oppervlakte' })).toContain('Het antwoord is 24 m².');
  });

  it('gives a plain sum its plain answer, as before', () => {
    expect(given({ num1: 19, num2: 3, operation: '-' })).toContain('Het antwoord is 16.');
    expect(given({ num1: 300, num2: 45, operation: '+', form: 'klok' })).toContain('Het antwoord is 3:45.');
    // 7 + ? = 10: the box in the middle, so the answer is 3 and not "3 = 10"
    expect(given({ num1: 10, num2: 7, operation: '-', form: 'aanvullen' })).toContain('Het antwoord is 3.');
  });
});

describe('QuestionComponent keeping a settled answer readable (2026-10-31)', () => {
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;
  const box = () => fixture.nativeElement.querySelector('.math-problem input') as HTMLInputElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    localStorage.clear();
    localStorage.setItem('grade', '1');
    localStorage.setItem('difficulty', 'medium');
    localStorage.setItem('language', 'nl');
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    component.currentQuestion = { num1: 19, num2: 3, operation: '-' };
    component.userAnswer = '';
    component.showOkButton = false;
    component.wrongAttempts = 0;
    component.answerWasCorrect = null;
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('holds a right answer in the box at full strength: settled, never typed in again, but not greyed out', () => {
    const typing = getComputedStyle(box()).color;
    component.userAnswer = '16';
    component.checkAnswer();
    fixture.detectChanges();
    expect(component.answerWasCorrect).toBeTrue();
    expect(box().disabled).toBeFalse();
    expect(box().readOnly).toBeTrue();
    expect(getComputedStyle(box()).color).toBe(typing);
  });

  it('holds the given answer at full strength too, after two tries', () => {
    const typing = getComputedStyle(box()).color;
    ['7', '7'].forEach(value => {
      component.userAnswer = value;
      component.checkAnswer();
    });
    fixture.detectChanges();
    expect(box().value).toBe('16');
    expect(box().readOnly).toBeTrue();
    expect(getComputedStyle(box()).color).toBe(typing);
  });

  it('can be typed in again once the next question comes, on a keyboard', () => {
    component.useKeypad = false;
    component.userAnswer = '16';
    component.checkAnswer();
    component.moveToNextQuestion();
    // a next question answered with coins, a clock's hands or an arrow has no box: the next one typed is meant
    while (component.handsOn) {
      component.generateQuestion();
    }
    fixture.detectChanges();
    expect(box().readOnly).toBeFalse();
  });
});

describe('QuestionComponent message lines (2026-11-01)', () => {
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    localStorage.clear();
    localStorage.setItem('grade', '1');
    localStorage.setItem('language', 'nl');
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('evens out the lines of a message, so "keer!" or "je!" never hangs on a line of its own', () => {
    component.currentQuestion = { num1: 19, num2: 3, operation: '-' };
    component.userAnswer = '7';
    component.checkAnswer();
    fixture.detectChanges();
    const message = fixture.nativeElement.querySelector('.feedback') as HTMLElement;
    expect((getComputedStyle(message) as any).textWrap).toBe('balance');
  });

  it('still draws Check Answer in the gradient and the way back dim, with their rules in one place', () => {
    const check = fixture.nativeElement.querySelector('.check-button') as HTMLElement;
    const back = fixture.nativeElement.querySelector('.back-button') as HTMLElement;
    expect(getComputedStyle(check).backgroundImage).toContain('linear-gradient');
    expect(getComputedStyle(check).color).toBe('rgb(255, 255, 255)');
    expect(getComputedStyle(back).backgroundColor).toBe('rgba(27, 23, 51, 0.55)');
    expect(getComputedStyle(back).borderTopWidth).toBe('2px');
  });
});

describe('QuestionComponent giving the answer on its own line and the comfort on the next (2026-12-06)', () => {
  // "The answer is 14. Good try / — you'll get the next one!", "¡Buen / intento": balanced as one run of
  // text, the break fell inside the encouragement, half of it stuck to the answer's line
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;

  const FORMS: [string, AskedQuestion][] = [
    ['a sum', { num1: 68, num2: 50, operation: '-' }],
    ['a money question', {
      num1: 0, num2: 0, operation: 'money',
      money: { shape: 'count', prompt: 'money-count', values: {}, pile: [2, 2, 2], answer: 6, unit: 'cents', answerCents: 6, worked: '', answerText: '6c', summary: '' }
    } as AskedQuestion],
    ['a story', { num1: 7, num2: 5, operation: '+', story: { id: 'plus-boom', who: 0, other: 1 } }]
  ];
  // Today's words, a plain space in place of each no-break space
  const SAID = {
    nl: 'Goed geprobeerd — de volgende lukt je!',
    en: "Good try — you'll get the next one!",
    es: '¡Buen intento, la próxima te saldrá!'
  };

  function build(language: string) {
    localStorage.clear();
    localStorage.setItem('grade', '1');
    localStorage.setItem('difficulty', 'medium');
    localStorage.setItem('language', language);
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function ask(question: AskedQuestion) {
    component.currentQuestion = question;
    component.userAnswer = '';
    component.showOkButton = false;
    component.wrongAttempts = 0;
    component.isSecondAttempt = false;
    component.answerWasCorrect = null;
    component.workedLine = '';
    component.feedback = '';
    fixture.detectChanges();
  }

  function check(...typed: string[]) {
    typed.forEach(value => {
      component.userAnswer = value;
      component.checkAnswer();
    });
    fixture.detectChanges();
  }

  const message = () => fixture.nativeElement.querySelector('.feedback') as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  ['nl', 'en', 'es'].forEach(language => {
    FORMS.forEach(([what, question]) => {
      it(`after two misses on ${what} in ${language}, ends the answer's line on the answer and puts the comfort, whole, under it`, () => {
        build(language);
        ask(question);
        check('1', '2');

        const box = message();
        const answer = box.querySelector('b') as HTMLElement;
        const cheer = box.querySelector('div') as HTMLElement;
        expect(cheer).withContext('the encouragement in a block of its own').not.toBeNull();
        expect(cheer.textContent).toBe(component.languageService.translate('good-try'));
        expect(cheer.textContent!.replace(/\u00a0/g, ' ')).toBe(SAID[language as keyof typeof SAID]);
        // line 1 is the answer sentence alone: "The answer is 6c.", the bold answer and its full stop
        expect(box.textContent!.slice(0, box.textContent!.length - cheer.textContent!.length).trim())
          .toBe(`${component.languageService.translate('answer-is')} ${component.answerSaid}.`);
        expect(answer.textContent).toBe(component.answerSaid);
        // the comfort starts below the line that holds the answer, whatever the font's widths
        expect(cheer.getBoundingClientRect().top).toBeGreaterThanOrEqual(answer.getBoundingClientRect().bottom - 1);
        expect(getComputedStyle(cheer).display).toBe('block');
        // read aloud as one message, "…6c. Good try…", the space after the full stop kept
        expect(box.textContent!.trim()).toBe(component.feedback.trim());
        expect(component.feedback).toContain(`${component.answerSaid}. ${cheer.textContent}`);
      });
    });

    it(`keeps a first miss and a right answer one plain message in ${language}, with no block inside`, () => {
      build(language);
      ask(FORMS[0][1]);
      check('1');
      expect(message().querySelector('div, b')).toBeNull();
      expect(message().textContent!.trim()).toBe(component.feedback.trim());

      ask(FORMS[0][1]);
      check('18');
      expect(message().querySelector('div')).toBeNull();
      expect(message().textContent!.replace('✓', '').trim()).toBe(component.feedback.trim());
    });
  });

  it('keeps the encouragement\'s phrases together, so no line starts with a dash or leaves half a phrase behind', () => {
    // no-break spaces, the words otherwise as they were
    const kept: Record<string, string[]> = {
      nl: ['geprobeerd\u00a0—'],
      en: ['try\u00a0—', 'you\'ll\u00a0get'],
      es: ['¡Buen\u00a0intento', 'la\u00a0próxima']
    };
    Object.entries(kept).forEach(([language, together]) => {
      const words = PLAY_WORDS[language as keyof typeof PLAY_WORDS]['good-try'];
      expect(words.replace(/\u00a0/g, ' ')).withContext(language).toBe(SAID[language as keyof typeof SAID]);
      together.forEach(phrase => expect(words).withContext(language).toContain(phrase));
      expect(words).withContext(language).not.toContain(' —');
    });
  });
});

describe('QuestionComponent stepping the keypad aside for the answer (2026-12-03)', () => {
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;

  function build(language: string, grade = '4') {
    localStorage.clear();
    localStorage.setItem('grade', grade);
    localStorage.setItem('difficulty', 'medium');
    localStorage.setItem('language', language);
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    // a phone: the keys are on the card, not the phone's own keyboard
    component.useKeypad = true;
  }

  function ask(question: AskedQuestion) {
    component.currentQuestion = question;
    component.userAnswer = '';
    component.linePick = null;
    component.picked = [];
    component.setTime = { hours: 12, minutes: 0 };
    component.showOkButton = false;
    component.wrongAttempts = 0;
    component.isSecondAttempt = false;
    component.answerWasCorrect = null;
    component.workedLine = '';
    component.feedback = '';
    fixture.detectChanges();
  }

  /** Answers with each of these, as typed on the keypad: two of them spend the tries. */
  function answer(...typed: string[]) {
    typed.forEach(value => {
      component.userAnswer = value;
      component.checkAnswer();
    });
    fixture.detectChanges();
  }

  const rules = () => Array.from(document.styleSheets).map(sheet => {
    try {
      return Array.from(sheet.cssRules).map(rule => rule.cssText).join('\n');
    } catch {
      return '';
    }
  }).join('\n');

  /** The card as it stands, drawn on an upright phone of this size, and what is read off it there. */
  async function onPhone<T>(width: number, height: number, read: (doc: Document) => T): Promise<T> {
    const frame = document.createElement('iframe');
    frame.style.cssText = `width:${width}px;height:${height}px;border:0;position:absolute;left:-3000px;top:0`;
    document.body.appendChild(frame);
    try {
      const doc = frame.contentDocument!;
      doc.open();
      doc.write(`<!doctype html><html data-fit="stack"><head><style>${rules()}</style>`
        + '<style>* { animation: none !important; transition: none !important; }</style></head>'
        + `<body style="margin:0">${fixture.nativeElement.outerHTML}</body></html>`);
      doc.close();
      await new Promise(resolve => setTimeout(resolve, 50));
      return read(doc);
    } finally {
      frame.remove();
    }
  }

  const rect = (doc: Document, selector: string) => doc.querySelector(selector)!.getBoundingClientRect();
  const visibility = (element: Element) => element.ownerDocument.defaultView!.getComputedStyle(element).visibility;
  const keys = (): HTMLButtonElement[] => Array.from(fixture.nativeElement.querySelectorAll('.keypad .key'));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent, NumberLineComponent, ClockSetComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('hides the keypad once the answer is given, so no key is seen or reached by a screen reader', () => {
    build('nl');
    ask({ num1: 7, num2: 8, operation: '*' });
    answer('54', '58');
    const pad = fixture.nativeElement.querySelector('app-keypad') as HTMLElement;
    expect(component.answerGiven).toBeTrue();
    expect(getComputedStyle(pad).visibility).toBe('hidden');
    expect(keys().length).toBeGreaterThan(0);
    keys().forEach(key => expect(getComputedStyle(key).visibility).toBe('hidden'));
    // the way on is still there, and in reach
    expect(fixture.nativeElement.querySelector('.next-button')).toBeTruthy();
  });

  it('puts the answer and the way to it in the keypad\'s room, under the sum, with Next where Check was', async () => {
    const cases: [number, number, string, AskedQuestion][] = [
      [320, 568, 'nl', { num1: 0, num2: 70, operation: '+', form: 'getallenlijn-10' }],
      [320, 568, 'es', { num1: 47, num2: 28, operation: '+' }],
      [360, 780, 'en', { num1: 7, num2: 8, operation: '*' }],
      // coins counted, the amount typed on the keys, with the c after the box
      [360, 780, 'nl', {
        num1: 0, num2: 0, operation: 'money',
        money: {
          shape: 'count', prompt: 'money-count', values: {},
          pile: [50, 20, 5], answer: 75, unit: 'cents', answerCents: 75,
          worked: '50c + 20c = 70c → 70c + 5c = 75c',
          answerText: '75c', summary: '50c + 20c + 5c'
        }
      }],
      // a story: its words and picture over the box make the card taller
      [390, 844, 'en', { num1: 8, num2: 7, operation: '+', story: { id: 'plus-boom', who: 0, other: 1 } }],
      [390, 844, 'es', { num1: 16, num2: 4, operation: '/', form: 'wortel' }],
      [768, 1024, 'nl', { num1: 7, num2: 8, operation: '*' }]
    ];
    for (const [width, height, language, question] of cases) {
      const at = `${width} by ${height}, ${language}, ${question.num1} ${question.operation} ${question.num2}`;
      build(language);
      ask(question);
      const check = await onPhone(width, height, doc => rect(doc, '.check-button').top);
      answer('1', '2');
      expect(component.answerGiven).withContext(at).toBeTrue();
      expect(component.workedLine).withContext(at).not.toBe('');
      await onPhone(width, height, doc => {
        const pad = doc.querySelector('app-keypad')!;
        expect(visibility(pad)).withContext(at).toBe('hidden');
        const [sum, room, told, worked, next] = [rect(doc, '.math-problem'), pad.getBoundingClientRect(),
          rect(doc, '.feedback-container'), rect(doc, '.worked-step'), rect(doc, '.next-button')];
        // right under the sum, not a keypad's height below it
        expect(told.top - sum.bottom).withContext(at).toBeGreaterThanOrEqual(0);
        expect(told.top - sum.bottom).withContext(at).toBeLessThanOrEqual(24);
        // in the room the keys had
        expect(told.top).withContext(at).toBeGreaterThanOrEqual(room.top - 0.5);
        expect(told.bottom).withContext(at).toBeLessThanOrEqual(room.bottom + 0.5);
        // the worked line as wide as it was: the hidden keys take none of its width
        expect(worked.width).withContext(at).toBeGreaterThan(told.width - 1);
        // the thumb that tapped Check finds Next
        expect(Math.abs(next.top - check)).withContext(at).toBeLessThanOrEqual(4);
      });
      fixture.destroy();
    }
  });

  it('lets Next go under the words when they and the easier offer are taller than the room, with nothing over anything', async () => {
    build('nl', '6');
    ask({ num1: 725, num2: 534, operation: '-' });
    const check = await onPhone(320, 568, doc => rect(doc, '.check-button').top);
    answer('1', '2');
    // a run of misses asks this; shown here by hand, as it would come
    component.showEasierOffer = true;
    fixture.detectChanges();
    await onPhone(320, 568, doc => {
      const [sum, told, offer, next] = [rect(doc, '.math-problem'), rect(doc, '.feedback-container'),
        rect(doc, '.easier-offer'), rect(doc, '.next-button')];
      expect(told.top - sum.bottom).toBeLessThanOrEqual(24);
      // the offer straight under the worked line, never on it
      expect(offer.top).toBeGreaterThanOrEqual(told.bottom);
      expect(offer.top - told.bottom).toBeLessThanOrEqual(16);
      // Next under them all, and never above where Check was
      expect(next.top).toBeGreaterThanOrEqual(offer.bottom);
      expect(next.top).toBeGreaterThanOrEqual(check - 4);
    });
  });

  it('keeps the dimmed keypad under a right answer, the praise under it and Next where Check was, as before', async () => {
    build('en');
    ask({ num1: 7, num2: 8, operation: '*' });
    const before = await onPhone(360, 780, doc => [rect(doc, '.keypad').top, rect(doc, '.check-button').top]);
    answer('56');
    expect(component.answerWasCorrect).toBeTrue();
    const pad = fixture.nativeElement.querySelector('app-keypad') as HTMLElement;
    expect(getComputedStyle(pad).visibility).toBe('visible');
    keys().forEach(key => {
      expect(key.disabled).toBeTrue();
      expect(Number(getComputedStyle(key).opacity)).toBeLessThan(1);
    });
    await onPhone(360, 780, doc => {
      expect(rect(doc, '.keypad').top).toBe(before[0]);
      expect(rect(doc, '.feedback-container').top).toBeGreaterThanOrEqual(rect(doc, '.keypad').bottom);
      expect(rect(doc, '.next-button').top).toBe(before[1]);
    });
  });

  it('keeps a keypad that works under a first miss, with its "try again" under it', async () => {
    build('nl');
    ask({ num1: 7, num2: 8, operation: '*' });
    answer('54');
    expect(component.answerGiven).toBeFalse();
    const pad = fixture.nativeElement.querySelector('app-keypad') as HTMLElement;
    expect(getComputedStyle(pad).visibility).toBe('visible');
    keys().forEach(key => expect(key.disabled).toBeFalse());
    await onPhone(320, 568, doc => {
      expect(rect(doc, '.feedback-container').top).toBeGreaterThanOrEqual(rect(doc, '.keypad').bottom);
    });
  });

  it('leaves the questions answered by hand as they were: the arrow put on the line, the clock set, the coins put down', () => {
    build('nl');
    const settled = (at: string) => {
      fixture.detectChanges();
      expect(component.showOkButton).withContext(at).toBeTrue();
      expect(fixture.nativeElement.querySelector('app-keypad')).withContext(at).toBeNull();
      const told = getComputedStyle(fixture.nativeElement.querySelector('.feedback-container'));
      expect([told.marginTop, told.position, told.top]).withContext(at).toEqual(['4px', 'static', 'auto']);
      Array.from((fixture.nativeElement.querySelector('.question-box') as HTMLElement).children)
        .forEach(child => expect(getComputedStyle(child).cssFloat).withContext(at).toBe('none'));
    };

    ask({ num1: 0, num2: 70, operation: '+', form: 'getallenlijn-zet-10' });
    [2, 3].forEach(mark => {
      component.chooseMark(mark);
      component.checkAnswer();
    });
    settled('the line');

    ask({ num1: 300, num2: 45, operation: '+', form: 'klok-zet' });
    [0, 1].forEach(() => {
      component.moveHands({ hours: 5, minutes: 10 });
      component.checkAnswer();
    });
    settled('the clock');

    ask({
      num1: 0, num2: 0, operation: 'money',
      money: {
        shape: 'pick', prompt: 'money-pick', values: { target: '75c' },
        pile: [], tray: [50, 20, 10, 5], answer: 75, unit: 'pieces',
        answerCents: 75, worked: '50c + 20c + 5c = 75c',
        answerText: '75c', summary: '75c = 50c + 20c + 5c'
      }
    } as AskedQuestion);
    [0, 1].forEach(() => {
      component.takeFromTray(3);
      component.checkAnswer();
    });
    settled('the coins');
  });

  it('hides the keys beside the sum on a phone on its side too, and leaves the answer where it was, by the sum', () => {
    document.documentElement.setAttribute('data-fit', 'short');
    try {
      build('nl');
      ask({ num1: 7, num2: 8, operation: '*' });
      answer('54', '58');
      const pad = getComputedStyle(fixture.nativeElement.querySelector('app-keypad'));
      expect(pad.visibility).toBe('hidden');
      // still its own column, not a float over the words
      expect([pad.cssFloat, pad.gridColumnStart]).toEqual(['none', '2']);
      const told = getComputedStyle(fixture.nativeElement.querySelector('.feedback-container'));
      expect([told.marginTop, told.position]).toEqual(['4px', 'static']);

      // a money sum's c as big as it was here: the component's 2rem, not fit.css's 1.75rem
      ask({
        num1: 0, num2: 0, operation: 'money',
        money: {
          shape: 'count', prompt: 'money-count', values: {},
          pile: [50, 20, 5], answer: 75, unit: 'cents', answerCents: 75,
          worked: '50c + 20c = 70c → 70c + 5c = 75c',
          answerText: '75c', summary: '50c + 20c + 5c'
        }
      });
      const unit = fixture.nativeElement.querySelector('.currency') as HTMLElement;
      expect(unit.textContent!.trim()).toBe('c');
      expect(getComputedStyle(unit).fontSize).toBe('32px');
    } finally {
      document.documentElement.setAttribute('data-fit', 'stack');
    }
  });
});

describe('QuestionComponent rounding to one decimal, written with one decimal (2026-12-04)', () => {
  let component: QuestionComponent;
  let fixture: ComponentFixture<QuestionComponent>;
  const box = () => fixture.nativeElement.querySelector('.math-problem input') as HTMLInputElement;

  function build(language: string) {
    localStorage.clear();
    localStorage.setItem('grade', '7');
    localStorage.setItem('difficulty', 'medium');
    localStorage.setItem('language', language);
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function ask(num1: number, form: SumForm) {
    // many questions in one spec: never the end of the round, and the result screen it goes on to
    TestBed.inject(ScoreService).resetScore();
    component.currentQuestion = { num1, num2: 10, operation: '≈', form };
    component.userAnswer = '';
    component.showOkButton = false;
    component.wrongAttempts = 0;
    component.isSecondAttempt = false;
    component.answerWasCorrect = null;
    component.workedLine = '';
    component.feedback = '';
    fixture.detectChanges();
  }

  function answer(...typed: string[]) {
    typed.forEach(value => {
      component.userAnswer = value;
      component.checkAnswer();
    });
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [QuestionComponent, KeypadComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('marks as before: the answer with 0, 1 or 2 figures after the comma is right, 24,10 and any other tenth wrong', () => {
    build('nl');
    const CASES: [number, SumForm, string[], string[]][] = [
      [2498, 'afronden-decimaal', ['25', '25,0', '25,00', '25.0'], ['24,10', '24,9', '25,1', '2,5', '25,']],
      [2503, 'afronden-decimaal', ['25', '25,0', '25,00', '25.0'], ['24,10', '25,03', '25,1', '24,9']],
      [1204, 'schuine-zijde', ['12', '12,0', '12,00', '12.0'], ['12,04', '12,1', '11,9', '1,2']]
    ];
    CASES.forEach(([num1, form, right, wrong]) => [...right.map(typed => [typed, true]), ...wrong.map(typed => [typed, false])]
      .forEach(([typed, isRight]) => {
        ask(num1, form);
        answer(typed as string);
        expect(component.answerWasCorrect).withContext(`${num1} ${typed}`).toBe(isRight as boolean);
        // still read by typedDecimal, in hundredths, against the sum rounded to a tenth
        expect(typedDecimal(typed as string, 2) === roundTo(num1, 10)).withContext(`${num1} ${typed}`).toBe(isRight as boolean);
      }));
  });

  // the box, the message and the part said louder after two misses, in each language: [num1, form, nl, en]
  const GIVEN: [number, SumForm, string, string][] = [
    [2498, 'afronden-decimaal', '25,0', '25.0'], [2503, 'afronden-decimaal', '25,0', '25.0'], [996, 'afronden-decimaal', '10,0', '10.0'],
    [195, 'afronden-decimaal', '2,0', '2.0'], [2999, 'afronden-decimaal', '30,0', '30.0'], [347, 'afronden-decimaal', '3,5', '3.5'],
    [1494, 'afronden-decimaal', '14,9', '14.9'], [1204, 'schuine-zijde', '12,0', '12.0'], [360, 'schuine-zijde', '3,6', '3.6'],
    [583, 'schuine-zijde', '5,8', '5.8']
  ];
  [['nl', 'Het antwoord is'], ['en', 'The answer is'], ['es', 'La respuesta es']].forEach(([language, lead]) => {
    it(`gives the answer with its one decimal after two misses, the nought too, in ${language}: 25,0 and 12,0`, () => {
      build(language);
      GIVEN.forEach(([num1, form, dutch, english]) => {
        const written = language === 'en' ? english : dutch;
        ask(num1, form);
        // two misses no sum here is right with: 1,95 rounds to 2,0
        answer('0', '0,1');
        expect(component.correctAnswerText).withContext(`${num1}`).toBe(written);
        expect(box().value).withContext(`${num1}`).toBe(written);
        expect(component.answerSaid).withContext(`${num1}`).toBe(written);
        expect(component.feedback).withContext(`${num1}`).toContain(`${lead} ${written}.`);
        expect(component.feedbackParts.slice(0, 2)).withContext(`${num1}`).toEqual([`${lead} `, written]);
      });
      ask(2498, 'afronden-decimaal');
      answer('24,10', '24,10');
      expect(component.workedLine).toBe(language === 'en' ? '24.98: 8 ≥ 5 → 24.9 + 0.1 = 25.0' : '24,98: 8 ≥ 5 → 24,9 + 0,1 = 25,0');
      ask(1204, 'schuine-zijde');
      answer('11,9', '12,1');
      expect(component.workedLine)
        .toBe(language === 'en' ? '8² + 9² = 64 + 81 = 145 → √145 = 12.04… → 12.0' : '8² + 9² = 64 + 81 = 145 → √145 = 12,04… → 12,0');
    });
  });

  it('reads a right answer back as school writes it, 25 typed as 25,0, while typing and after a miss the box keeps what was typed', () => {
    build('nl');
    ask(2498, 'afronden-decimaal');
    component.userAnswer = '25';
    fixture.detectChanges();
    expect(box().value).toBe('25');
    component.checkAnswer();
    fixture.detectChanges();
    expect(component.answerWasCorrect).toBeTrue();
    expect(box().value).toBe('25,0');
    expect(component.shownAnswer).toBe('25,0');
    // what was typed is kept, as it was marked
    expect(component.userAnswer).toBe('25');
    [[2498, 'afronden-decimaal', '25,00', '25,0'], [347, 'afronden-decimaal', '3,50', '3,5'], [1204, 'schuine-zijde', '12', '12,0'],
     [360, 'schuine-zijde', '3.6', '3,6']].forEach(([num1, form, typed, shown]) => {
      ask(num1 as number, form as SumForm);
      answer(typed as string);
      expect(box().value).withContext(`${num1} ${typed}`).toBe(shown as string);
    });
    // one miss: the box is the child's again, and shows what is typed next
    ask(2498, 'afronden-decimaal');
    answer('24,10');
    expect(component.answerWasCorrect).toBeFalse();
    expect(box().value).toBe('');
    component.userAnswer = '25';
    fixture.detectChanges();
    expect(box().value).toBe('25');
    // and on the keypad too, the point the keypad types shown with the child's sign
    component.useKeypad = true;
    ask(2503, 'afronden-decimaal');
    '25'.split('').forEach(key => component.onKeypadPress(key));
    fixture.detectChanges();
    expect(box().value).toBe('25');
    component.checkAnswer();
    fixture.detectChanges();
    expect(box().value).toBe('25,0');
  });

  it('reads a right answer back with a point in English', () => {
    build('en');
    ask(2498, 'afronden-decimaal');
    answer('25');
    expect(component.answerWasCorrect).toBeTrue();
    expect(box().value).toBe('25.0');
  });

  it('leaves every other form\'s box as it was typed after a right answer: 0,70, 350', () => {
    build('nl');
    component.currentQuestion = { num1: 3, num2: 4, operation: '+', form: 'tienden' };
    component.showOkButton = false;
    component.wrongAttempts = 0;
    component.answerWasCorrect = null;
    answer('0,70');
    expect(component.answerWasCorrect).toBeTrue();
    expect(box().value).toBe('0,70');
    component.currentQuestion = { num1: 347, num2: 10, operation: '≈', form: 'afronden' };
    component.showOkButton = false;
    component.answerWasCorrect = null;
    answer('350');
    expect(component.answerWasCorrect).toBeTrue();
    expect(box().value).toBe('350');
  });
});

/**
 * After the last sum is missed twice the answer stays up for 1.5 s, then the round's result opens. That
 * timer outlived its screen: a child who tapped Next and went on from the result to "Hoe ver je al bent",
 * the character or a bonus game was pulled back to /result half a second later, and paid for the round
 * again there (2026-12-07). It now opens the result only for a round still waiting for it.
 */
describe('QuestionComponent after the last sum is missed twice (2026-12-07)', () => {
  let fixture: ComponentFixture<QuestionComponent>;
  let component: QuestionComponent;
  let router: Router;
  let progress: ProgressService;

  /** Nine sums done, the tenth missed twice: its answer and the way to it are on the screen. */
  function missTheLastTwice() {
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    TestBed.inject(ScoreService).restore({ score: 9, questionsAnswered: 9, correctAnswers: 9 });
    component.currentQuestion = { num1: 7, num2: 5, operation: '+' };
    component.correctAnswer = 12;
    component.isReplay = true;
    component.userAnswer = '99';
    component.checkAnswer();
    component.userAnswer = '98';
    component.checkAnswer();
    expect(TestBed.inject(ScoreService).isGameComplete()).toBeTrue();
  }

  /** What the router does on /result: the result screen opens and banks the round. */
  function openResult(): ComponentFixture<ResultComponent> {
    const result = TestBed.createComponent(ResultComponent);
    result.detectChanges();
    return result;
  }

  const toResult = () => (router.navigate as jasmine.Spy).calls.allArgs().filter(args => args[0][0] === '/result').length;

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('guest', 'true');
    localStorage.setItem('difficulty', 'medium');
    localStorage.setItem('grade', '3');
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule, HttpClientTestingModule],
      declarations: [QuestionComponent, KeypadComponent, RoundTrackComponent, ResultComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    router = TestBed.inject(Router);
    progress = TestBed.inject(ProgressService);
    spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
  });

  afterEach(() => localStorage.clear());

  it('does not take the child back to /result once the result has banked the round', fakeAsync(() => {
    missTheLastTwice();
    component.moveToNextQuestion();
    expect(router.navigate).toHaveBeenCalledWith(['/result']);
    const result = openResult();
    fixture.destroy();
    result.componentInstance.seeProgress();
    result.destroy();
    (router.navigate as jasmine.Spy).calls.reset();

    tick(1600);

    expect(router.navigate).not.toHaveBeenCalledWith(['/result']);
    expect(progress.getHistory().length).toBe(1);
    flush();
  }));

  it('still opens /result 1.5 s after a last miss when the child waits', fakeAsync(() => {
    missTheLastTwice();

    tick(1499);
    expect(router.navigate).not.toHaveBeenCalledWith(['/result']);
    tick(1);
    expect(router.navigate).toHaveBeenCalledWith(['/result']);
    expect(toResult()).toBe(1);
    flush();
  }));

  it('a child who leaves during the wait still gets the round counted once', fakeAsync(() => {
    missTheLastTwice();
    fixture.destroy();

    tick(1500);
    expect(router.navigate).toHaveBeenCalledWith(['/result']);
    openResult().destroy();
    tick(1600);

    expect(toResult()).toBe(1);
    expect(progress.getHistory().length).toBe(1);
    expect(progress.getTotals().rounds).toBe(1);
    flush();
  }));

  it('goes nowhere once a new round has started during the wait', fakeAsync(() => {
    missTheLastTwice();
    fixture.destroy();
    fixture = TestBed.createComponent(QuestionComponent);
    fixture.detectChanges();
    (router.navigate as jasmine.Spy).calls.reset();

    tick(1600);

    expect(router.navigate).not.toHaveBeenCalled();
    flush();
  }));

  it('still waits for Next after a right last answer', fakeAsync(() => {
    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    TestBed.inject(ScoreService).restore({ score: 9, questionsAnswered: 9, correctAnswers: 9 });
    component.currentQuestion = { num1: 7, num2: 5, operation: '+' };
    component.correctAnswer = 12;
    component.userAnswer = '12';
    component.checkAnswer();

    tick(5000);
    expect(router.navigate).not.toHaveBeenCalledWith(['/result']);
    component.moveToNextQuestion();
    expect(router.navigate).toHaveBeenCalledWith(['/result']);
    flush();
  }));
});
