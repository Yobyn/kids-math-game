import { AfterViewChecked, Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { ScoreService } from '../services/score.service';
import { LanguageService } from '../services/language.service';
import { SoundService } from '../services/sound.service';
import { MissedFact, ProgressService } from '../services/progress.service';
import { FieldPulseService } from '../services/field-pulse.service';
import { workedStep } from '../teaching/worked-step';
import {
  MoneyQuestion,
  formatCents,
  moneyAnswerMatches,
  moneyQuestion,
  teachesMoney,
  unitPrefix,
  unitSuffix
} from '../teaching/money';
import { MAX_PICKED, addPiece, pickMatches, removeAt } from '../teaching/coin-pick';
import { applyKey, placeholderFor } from '../keypad/answer-entry';
import { EASED_KEY, OfferState, easierThan, shouldOfferEasier } from '../levels/in-round-tuner';
import { momentFor, schoolSum } from '../teaching/school/groep';
import { pickStory, storyEmoji, storyText } from '../teaching/school/story';
import { StoryPick } from './story-pick';
import {
  SumLayout, SumPart, clockTime, decimal, formWorkedStep, grouped, lineValue, markValue, numberLine, oneDecimal, roundTo, roundsToOneDecimal,
  signed, sumLayout, typedDecimal
} from '../teaching/school/written-form';
import { NUMBER_LINE_FORMS, NUMBER_LINE_PLACE_FORMS, NumberLineForm, NumberLinePlaceForm, SumForm, placesOf } from './sum-form';
import { ClockTime } from './clock-set.component';
import {
  QUESTIONS_IN_ROUND,
  RESUME_CHOICE_KEY,
  ROUND_VERSION,
  ResumeChoice,
  SavedRound,
  isResumable,
  resumeQuestionNumber
} from './round-state';
import { PLAY_WORDS, PlayKey } from './play-words';

/** The quiz is ten questions long; ScoreService.isGameComplete() agrees. */
const TOTAL_QUESTIONS = QUESTIONS_IN_ROUND;
/** A missed question comes back this many questions later — soon, not last. */
const REPLAY_GAP = 2;
/**
 * Between the answer given after two misses and the encouragement: built here and split again by
 * feedbackParts (2026-12-06). The space stays, so it reads "…14. Good try", not "…14.Good try".
 */
const ANSWER_STOP = '. ';
/** The ways a right answer is told it is right: more than one word, and more than one way */
export const RIGHT_ANSWER: PlayKey[] = ['right-1', 'right-2', 'right-3', 'right-4'];

/**
 * What is on the screen. A money question carries its whole self — the
 * pieces to draw, the wording, the unit the answer is in — because it is no
 * longer a sum with a sentence in front of it.
 */
export interface AskedQuestion {
  num1: number;
  num2: number;
  operation: string;
  money?: MoneyQuestion;
  /** Written as 7 + ? = 10 rather than 10 - 7 = ?; see sum-form.ts. */
  form?: SumForm;
  /** Told as a story ("Er zitten 7 vogels in de boom...") rather than shown as the sum; see teaching/school/story.ts. */
  story?: StoryPick;
}

interface PendingReplay {
  question: AskedQuestion;
  dueAfter: number;
  /**
   * The stored fact this came from, when it came from an earlier day's queue
   * rather than from a miss in this round. Getting it right is what moves it
   * along its schedule, so the fact itself has to travel with it.
   */
  reviewOf?: MissedFact;
}

/**
 * A whole number of five figures or more with its thousands set apart, as the card and the box write
 * it: "9,3 × 100 000 = 930 000". Figures after a comma or a point are left as they are, and so are four.
 */
function longGrouped(text: string): string {
  return text.replace(/(^|[^\d,.\u202f])(\d{5,})/g, (_, before: string, figures: string) => before + grouped(Number(figures)));
}

@Component({
  selector: 'app-question',
  templateUrl: './question.component.html',
  styleUrls: ['./question.component.css'],
})
export class QuestionComponent implements AfterViewChecked, OnInit, OnDestroy {
  @ViewChild('answerInput') answerInput!: ElementRef;
  @ViewChild('nextButton') nextButton!: ElementRef;
  @ViewChild('verdict') verdict?: ElementRef;
  @ViewChild('questionBox') questionBox?: ElementRef;
  @ViewChild('checkButton') checkButton?: ElementRef;
  @ViewChild('keypad', { read: ElementRef }) keypad?: ElementRef;
  /** The question Check Answer was last brought on screen for (showCheck). */
  private shownQuestion?: unknown;
  
  isReplay = false;
  private missed: PendingReplay[] = [];
  /** The stories told this round, so none is told twice. */
  private storiesTold: string[] = [];

  /**
   * The last nine questions asked, so ten running are ten different ones: 60% of groep 3's first rounds
   * asked one sum twice. A missed fact asked back on purpose comes by another way and is not held back.
   */
  private recentlyAsked: string[] = [];

  /** Draws again, a bounded number of times, while the draw is one of the last nine; keeps the one it has then. */
  private freshDraw<T>(draw: () => T, keyOf: (made: T) => string): T {
    let made = draw();
    for (let tries = 0; tries < 20 && this.recentlyAsked.includes(keyOf(made)); tries++) {
      made = draw();
    }
    this.recentlyAsked = [...this.recentlyAsked, keyOf(made)].slice(-9);
    return made;
  }
  /** Set while the question on screen is a review from an earlier day. */
  private reviewing?: MissedFact;
  currentQuestion: AskedQuestion = {
    num1: 0,
    num2: 0,
    operation: '+'
  };
  userAnswer: string = '';
  feedback: string = '';
  operations = ['+', '-', '*', '/'];
  currentScore = 0;
  questionsAnswered = 0;
  difficulty: string;
  grade: number;
  inputPlaceholder: string = '?';
  isSecondAttempt: boolean = false;
  showOkButton: boolean = false;
  wrongAttempts = 0;
  /** How the fact is reached, shown only once the answer is given away. */
  workedLine = '';
  correctAnswer = 0;
  /** The answer as the child would write it, which for money is not a bare number. */
  correctAnswerText = '';
  showShakeAnimation: boolean = false;
  answerWasCorrect: boolean | null = null;
  readonly totalQuestions = TOTAL_QUESTIONS;
  streakCount: number = 0;
  private lastPraise?: PlayKey;
  useKeypad: boolean = false;
  /**
   * The coins a child has put down, for the one money shape whose answer is
   * a handful rather than a number. Empty for every other question.
   */
  picked: number[] = [];
  /**
   * Every finished question this round, in order, so the offer below can read
   * a run of misses rather than a single bad question.
   */
  private results: boolean[] = [];
  /** True while the "easier ones?" offer is in front of the child. */
  showEasierOffer = false;
  /** Set once the offer has been answered, either way. It never comes back. */
  private offerSpent = false;
  /** What the offer would switch to, for naming it on the button. */
  easierSetting = '';
  /**
   * True while the child is being asked whether to pick an interrupted round
   * back up. Nothing else is on screen while it is: restoring silently, or
   * wiping silently, are both decisions taken FOR a child about their own
   * work, and this game does not do that anywhere else either.
   */
  showResumeOffer = false;
  /** The round behind that offer, held until the child answers it. */
  private pendingRound: SavedRound | null = null;
  /** Where they had got to, for saying so in words they can check. */
  resumeAt = 0;
  /** Set once the round is live, so half-built state is never written down. */
  private roundLive = false;

  /**
   * The page is not reliably told it is closing. `unload` never fires on
   * Safari, `beforeunload` only fires on desktop navigations, and neither
   * runs when the OS closes a backgrounded tab. Going hidden is the last
   * signal that can be counted on, so it is the one the round is saved on.
   */
  private readonly onVisibilityChange = () => {
    if (typeof document === 'undefined' || document.visibilityState === 'hidden') {
      this.saveRound();
    }
  };
  /** Next best, and the one that fires on a back-forward-cache eviction. */
  private readonly onPageHide = () => this.saveRound();

  constructor(
    private scoreService: ScoreService,
    private router: Router,
    public languageService: LanguageService,
    private soundService: SoundService,
    private progressService: ProgressService,
    private fieldPulse: FieldPulseService
  ) {
    languageService.extend(PLAY_WORDS);
    this.difficulty = localStorage.getItem('difficulty') || 'medium';
    this.grade = Number(localStorage.getItem('grade')) || 1;
  }

  ngOnInit() {
    this.useKeypad = this.isTouchDevice();
    this.listenForHiding();

    // Two ways back into an interrupted round, and they are not the same.
    // A grade screen that has already asked sends a choice with the child;
    // an OS that quietly reloaded this tab underneath them sends nothing, and
    // that second case is the common one on a phone. So when no choice
    // arrives and there is a round to come back to, ask here.
    const choice = this.takeResumeChoice();
    const saved = this.progressService.readRound();

    if (choice !== 'fresh' && isResumable(saved, Date.now(), TOTAL_QUESTIONS)) {
      if (choice === 'resume') {
        this.restoreRound(saved);
      } else {
        this.pendingRound = saved;
        this.resumeAt = resumeQuestionNumber(saved, TOTAL_QUESTIONS);
        this.showResumeOffer = true;
      }
      return;
    }

    this.progressService.clearRound();
    this.startFreshRound();
  }

  ngOnDestroy() {
    // Leaving the screen on purpose is itself a moment worth saving at: a
    // child who taps back and returns has not abandoned anything.
    this.saveRound();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', this.onPageHide);
    }
  }

  private listenForHiding() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', this.onPageHide);
    }
  }

  private startFreshRound() {
    if (!localStorage.getItem('difficulty') || !localStorage.getItem('grade')) {
      this.router.navigate(['/difficulty']);
      return;
    }
    this.scoreService.resetScore();
    this.storiesTold = [];
    this.recentlyAsked = [];
    this.moneyLately = [];
    // A round abandoned half way could leave this set; a new round is honest
    // about its own setting until it is not.
    this.clearEasedFlag();
    this.seedMissedFromLastRound();
    this.roundLive = true;
    this.generateQuestion();
    this.watchScore();
    this.saveRound();
  }

  private watchScore() {
    this.scoreService.getCurrentScore().subscribe(score => {
      this.currentScore = score;
    });
    this.scoreService.getQuestionsAnswered().subscribe(questions => {
      this.questionsAnswered = questions;
    });
  }

  /** Yes: back to exactly where they were. */
  takeResume() {
    const round = this.pendingRound;
    this.showResumeOffer = false;
    this.pendingRound = null;
    if (round) {
      this.restoreRound(round);
    } else {
      this.startFreshRound();
    }
  }

  /** No: the old round is gone, and a new one starts at their own settings. */
  startOver() {
    this.showResumeOffer = false;
    this.pendingRound = null;
    this.progressService.clearRound();
    this.startFreshRound();
  }

  /**
   * Puts a saved round back. The grade and difficulty travel WITH the round
   * rather than being read from storage, because the result screen clears
   * them: a round resumed after the app was closed would otherwise come back
   * at whatever the defaults happen to be, which is not the round they left.
   */
  private restoreRound(round: SavedRound) {
    this.grade = round.grade;
    this.difficulty = round.difficulty;
    try {
      localStorage.setItem('grade', String(round.grade));
      localStorage.setItem('difficulty', round.difficulty);
    } catch {
      // The round in memory is already right; storage only has to agree later
    }

    this.scoreService.restore({
      score: round.score,
      questionsAnswered: round.questionsAnswered,
      correctAnswers: round.correctAnswers
    });
    this.results = round.results.slice();
    this.missed = round.missed.map(item => ({
      question: { ...item.question },
      dueAfter: item.dueAfter,
      reviewOf: item.reviewOf
    }));
    this.offerSpent = round.offerSpent;
    this.streakCount = round.streak;
    this.setEasedFlag(round.eased);
    this.roundLive = true;
    this.watchScore();

    if (round.answered) {
      // They had already answered it and were reading the answer. Asking it
      // again would count a question they have been counted for, so the
      // round picks up at the next one instead.
      this.generateQuestion();
    } else {
      this.currentQuestion = { ...round.question };
      this.isReplay = round.isReplay;
      this.reviewing = round.reviewing;
      this.wrongAttempts = round.wrongAttempts;
      this.isSecondAttempt = round.wrongAttempts > 0;
      this.userAnswer = '';
      // Only for the question actually being restored, and only what it can
      // hold: a store hand-edited to carry coins for a typed question must
      // not put a purse on the screen
      this.picked = round.question.money && round.question.money.tray
        ? (round.picked || []).slice(0, MAX_PICKED)
        : [];
      this.workedLine = '';
      this.inputPlaceholder = '?';
      this.showOkButton = false;
      this.answerWasCorrect = null;
      // A child coming back to a second attempt should be told it is one,
      // rather than left to wonder why they have a try in hand.
      this.feedback = round.wrongAttempts > 0
        ? this.languageService.translate('try-again')
        : '';
    }

    this.saveRound();
  }

  /** The choice a screen that has already asked left behind, read once. */
  private takeResumeChoice(): ResumeChoice | null {
    try {
      const raw = localStorage.getItem(RESUME_CHOICE_KEY);
      localStorage.removeItem(RESUME_CHOICE_KEY);
      return raw === 'resume' || raw === 'fresh' ? raw : null;
    } catch {
      return null;
    }
  }

  /**
   * Writes the round down. Called after every question and whenever the page
   * goes away — never on a timer, because a save that only happens every few
   * seconds is a save that misses the interruption it exists for.
   */
  private saveRound() {
    if (!this.roundLive || this.scoreService.isGameComplete()) {
      return;
    }
    const counters = this.scoreService.snapshot();
    this.progressService.saveRound({
      version: ROUND_VERSION,
      savedAt: Date.now(),
      grade: this.grade,
      difficulty: this.difficulty,
      eased: this.isEased(),
      questionsAnswered: counters.questionsAnswered,
      correctAnswers: counters.correctAnswers,
      score: counters.score,
      streak: this.streakCount,
      results: this.results.slice(),
      question: { ...this.currentQuestion },
      isReplay: this.isReplay,
      reviewing: this.reviewing,
      missed: this.missed.map(item => ({
        question: { ...item.question },
        dueAfter: item.dueAfter,
        reviewOf: item.reviewOf
      })),
      offerSpent: this.offerSpent,
      picked: this.picked.slice(),
      answered: this.showOkButton,
      wrongAttempts: this.wrongAttempts
    });
  }

  /** The round is over; there is nothing left to come back to. */
  private finishRound() {
    this.roundLive = false;
    this.progressService.clearRound();
  }

  /** What to tell the child about where they were, in their own language. */
  get resumeLine(): string {
    return this.languageService.translate('resume-progress')
      .replace('{number}', String(this.resumeAt))
      .replace('{total}', String(TOTAL_QUESTIONS));
  }

  private isTouchDevice(): boolean {
    return typeof window !== 'undefined' &&
      (('ontouchstart' in window) ||
        (!!window.matchMedia && window.matchMedia('(pointer: coarse)').matches));
  }

  /**
   * What a key does to the answer box. The keypad emits a key and says
   * nothing about what it means; the rules live in answer-entry.ts, where
   * they can be checked against every state of the box.
   */
  onKeypadPress(key: string) {
    if (this.showOkButton) {
      return;
    }
    this.vibrate(10);
    this.soundService.playTap();
    this.userAnswer = applyKey(this.userAnswer, key);
    this.inputPlaceholder = placeholderFor(this.userAnswer);
  }

  /**
   * The answer box is not always on the screen — the resume card takes it
   * over, and the screen can be left before a queued focus comes round. The
   * button below has always been checked before being focused; this was not,
   * and a focus arriving after the box had gone threw.
   */
  private focusAnswer() {
    if (this.answerInput) {
      this.answerInput.nativeElement.focus();
    }
  }

  private vibrate(pattern: number | number[]) {
    this.soundService.vibrate(pattern);
  }

  onInputFocus() {
    this.inputPlaceholder = '';
  }

  onInputBlur() {
    if (!this.userAnswer) {
      this.inputPlaceholder = '?';
    }
  }

  /**
   * Facts missed in an earlier round come back near the start of this one —
   * but never as the very first question, which would open on a failure.
   */
  private seedMissedFromLastRound() {
    this.progressService.takeMissedFacts(2).forEach((fact, index) => {
      this.missed.push({
        question: { num1: fact.num1, num2: fact.num2, operation: fact.operation,
                    money: fact.money, ...(fact.form ? { form: fact.form } : {}) },
        dueAfter: index + 1,
        reviewOf: fact
      });
    });
  }

  /**
   * Money is a strand of its own now rather than a themed sum: which shapes
   * of question a child meets, which pieces are on the table, and whether
   * amounts are written €3 and 40c or €3.40, all follow the band for their
   * grade. See teaching/money.ts, which holds the progression and the reason
   * for it. Every grade from 1 gets money; it used to start at 2. And it
   * stops after groep 6 (teachesMoney): from groep 7 on money is the setting
   * of a sum, korting and pakken, not coins to count.
   */
  private shouldAskAboutMoney(): boolean {
    // Spread through the round: never twice running and three in ten at most. A flat 1 in 4 gave some
    // rounds none and one in thirteen five or more. A third of the questions that may be money are,
    // which keeps it about one in four
    const lately = this.moneyLately;
    if (!teachesMoney(this.grade) || lately[lately.length - 1] || lately.filter(Boolean).length >= 3) {
      return false;
    }
    return Math.random() < 1 / 3;
  }

  /** Whether each of the last nine questions was a money one (shouldAskAboutMoney). */
  private moneyLately: boolean[] = [];

  /** Notes the question just set, money or not. */
  private noteMoney() {
    this.moneyLately = [...this.moneyLately, !!this.currentQuestion.money].slice(-9);
  }

  private generateMoneyQuestion(): boolean {
    const words = { and: this.languageService.translate('money-and'), point: this.decimalSign };
    const question = this.freshDraw(() => moneyQuestion(this.grade, Math.random, words),
                                    made => made ? `${made.prompt} ${made.summary}` : '');
    if (!question) {
      return false;
    }
    this.currentQuestion = { num1: 0, num2: 0, operation: 'money', money: question };
    return true;
  }

  /** The wording, with the amounts already written the way this band writes them. */
  get moneyText(): string {
    const money = this.currentQuestion.money;
    if (!money) {
      return '';
    }
    return Object.keys(money.values).reduce(
      (text, name) => text.split(`{${name}}`).join(money.values[name]),
      this.languageService.translate(money.prompt as any)
    );
  }

  /** The story this question is told as, in the child's language, or '' for a sum shown as a sum. */
  get storyLine(): string {
    const { story, money, num1, num2, form } = this.currentQuestion;
    return story && !money ? storyText(story, num1, num2, this.languageService.getLanguage(), form) : '';
  }

  /** The story's picture. */
  get storyPicture(): string {
    return this.currentQuestion.story ? storyEmoji(this.currentQuestion.story) : '';
  }

  /** What sits in front of the answer box, and what sits after it. */
  get answerPrefix(): string {
    return this.currentQuestion.money ? unitPrefix(this.currentQuestion.money.unit) : '';
  }

  get answerSuffix(): string {
    return this.currentQuestion.money ? unitSuffix(this.currentQuestion.money.unit) : '';
  }

  /**
   * The sum as written round the answer box: in front of it for 7 + 5 = ?,
   * between its halves for 7 + ? = 10 (sum-form.ts). Kept until the sum or
   * the language changes, so the pieces are not redrawn on every check.
   */
  get layout(): SumLayout {
    const q = this.currentQuestion;
    const key = [q.num1, q.operation, q.num2, q.form, this.languageService.getLanguage()].join('|');
    if (key !== this.layoutKey) {
      this.layoutKey = key;
      this.layoutCache = sumLayout({ num1: q.num1, num2: q.num2, sign: this.sign, form: q.form }, {
        double: this.languageService.translate('sum-double'),
        half: this.languageService.translate('sum-half'),
        of: this.languageService.translate('sum-part-of'),
        remainder: this.languageService.translate('sum-remainder'),
        hours: this.languageService.translate('unit-hours'),
        minutes: this.languageService.translate('unit-minutes'),
        toTens: this.languageService.translate('round-tens'),
        toHundreds: this.languageService.translate('round-hundreds'),
        toThousands: this.languageService.translate('round-thousands'),
        area: this.languageService.translate('sum-area'),
        point: this.decimalSign,
        packs: this.languageService.translate('sum-packs'),
        cost: this.languageService.translate('sum-cost'),
        discount: this.languageService.translate('sum-discount'),
        scale: this.languageService.translate('sum-scale'),
        mean: this.languageService.translate('sum-mean'),
        minutesBetween: this.languageService.translate('sum-minutes-between'),
        degreesBetween: this.languageService.translate('sum-degrees-between'),
        perHour: this.languageService.translate('sum-per-hour'),
        volume: this.languageService.translate('sum-volume'),
        toOneDecimal: this.languageService.translate('round-one-decimal'),
        hypotenuse: this.languageService.translate('sum-hypotenuse'),
        triangleArea: this.languageService.translate('sum-triangle'),
        largestX: this.languageService.translate('sum-largest-x'),
        totalFactor: this.languageService.translate('sum-total-factor')
      });
    }
    return this.layoutCache!;
  }

  private layoutKey = '';
  private layoutCache?: SumLayout;

  /**
   * The worked line in its steps, each from its arrow to its answer, so a
   * narrow phone wraps it between steps and never inside one: "77 + 8 ="
   * left at a line's end, with its 85 alone on the next, reads as a sum
   * with no answer.
   */
  get workedSteps(): string[] {
    return this.workedLine.split(' → ').map((step, i) => (i ? '→ ' + step : step));
  }

  /** A question newly on the card, with Check Answer under it: once for each, however it came (a new round, Next, a round resumed). */
  ngAfterViewChecked() {
    if (this.currentQuestion !== this.shownQuestion && this.checkButton) {
      this.shownQuestion = this.currentQuestion;
      this.showCheck();
    }
  }

  /**
   * Brings Check Answer on screen with a new question. On the smallest
   * phone (320 by 568) the header and the round track leave the card less
   * room than it takes: a round opened with Check Answer cut off at the
   * bottom, and a money question put it wholly under the screen. The page
   * comes up only as far as the button needs, and never past the top of
   * the card: the sum is to be seen before the button. Once for a
   * question, so a child who scrolls back is not pulled down again.
   *
   * Up as well as down (2026-12-07): it only ever went down, so after one
   * tall card (a story, coins, a number line) the page stayed down for the
   * rest of the round, and on a 320 by 568 phone the round track was above
   * the screen on most questions. Each question now gets the least scroll
   * its own card needs, which also puts Check Answer in the same place,
   * where Next was. The keys count with the button: on a phone on its side
   * they stand beside the box and reach lower, and their bottom row was cut.
   */
  private showCheck() {
    if (!this.questionBox || !this.checkButton || typeof window === 'undefined') {
      return;
    }
    const margin = 8;
    const top = (this.questionBox.nativeElement as HTMLElement).getBoundingClientRect().top;
    // Keys set aside after an answer keep their place's rect, so they count only while they are in use. A
    // safeguard: Check Answer, which this runs for, is only there before an answer, while Next is not shown
    const keys = this.keypad && !this.answerGiven ? (this.keypad.nativeElement as HTMLElement).getBoundingClientRect().bottom : -Infinity;
    // A new Check Answer pops in from 80% of its size (styles.css, pop-in) and is measured as it starts: its foot
    // is taken from its centre and its own height, where it stands once grown, or it lands 4 to 5px low
    const check = this.checkButton.nativeElement as HTMLElement;
    const popping = check.getBoundingClientRect();
    const bottom = Math.max(keys, (popping.top + popping.bottom + check.offsetHeight) / 2);
    // As far as the button needs, no further than the card's top allows (that cap as the games' board-view.ts
    // has it, which only scrolls down; not imported from there: sharing it between the two lazy chunks put 30
    // bytes in the first load), and never above the page's own top. Whole pixels, each rounded towards its own
    // margin, so the box never stands above 8px nor the button's foot below it, and a card where the page
    // already stands is left alone.
    const foot = bottom + margin - window.innerHeight;
    const by = Math.max(-window.scrollY, Math.min(Math.ceil(foot), Math.floor(top - margin)));
    if (by) {
      window.scrollBy(0, by);
    }
  }

  /**
   * Puts focus on Next without the browser's own scroll, which centres it:
   * on a short screen, such as a phone on its side, that pushed the verdict
   * ("the answer is 85") off the top whenever the easier offer sat between
   * them. The page moves only as far as Next needs, and never past the top
   * of the verdict, which a child has to see more than the button.
   */
  private focusNext() {
    if (!this.nextButton) {
      return;
    }
    const next: HTMLElement = this.nextButton.nativeElement;
    next.focus({ preventScroll: true });

    const margin = 8;
    const top = (this.verdict ? this.verdict.nativeElement as HTMLElement : next).getBoundingClientRect().top;
    const bottom = next.getBoundingClientRect().bottom;
    let by = Math.max(0, bottom - (window.innerHeight - margin));
    if (top - by < margin) {
      by = top - margin;
    }
    if (by) {
      window.scrollBy(0, by);
    }
  }

  /** The whole sum on one line, its answer in the box's place: what a story was, said as a sum. */
  private writtenSum(): string {
    const { before, after } = this.layout;
    const text = (parts: SumPart[]) => parts.filter(part => part.kind !== 'caption').map(part => part.text);
    // 8:35 → 10:10 asks with its heading, not an =; said on one line it needs one
    const asks = before.length && before[before.length - 1].kind === 'number' ? ['='] : [];
    return [...text(before), ...asks, this.correctAnswerText, ...text(after)].join(' ').replace(/€ /g, '€');
  }

  /**
   * A worked line in the card's own signs: − for the minus, not "-", and the card's sign for sharing,
   * : in Dutch and Spanish, ÷ in English. The lines are written with "-", and with ÷ or : as each
   * kind of sum came, so "20 ÷ 5 = 4" stood under a Dutch card that writes 20 : 5.
   */
  private inCardSigns(line: string): string {
    const share = this.languageService.getLanguage() === 'en' ? ' ÷ ' : ' : ';
    return line.replace(/ - /g, ' \u2212 ').replace(/ [÷:] /g, share);
  }

  /** The sign as it is written in class: × for keer, : for delen (÷ in English). */
  get sign(): string {
    const operation = this.currentQuestion.operation;
    if (operation === '*') {
      return '×';
    }
    // A remainder is a share too: 23 : 4 = 5 rest 3
    if (operation === '/' || operation === '%') {
      return this.languageService.getLanguage() === 'en' ? '÷' : ':';
    }
    return operation === '-' ? '−' : operation;
  }

  /**
   * The minus key is for a year that counts below nought: klas 1 and up
   * (grade 7). Groep 3 to 8 never answer below nought, and the key is a
   * toggle, so a stray tap made a right 13 a wrong −13. By the year and
   * not by the answer, so in a klas the key never tells the sign. A sum
   * from below nought that comes back in a lower year's round (a missed
   * fact) keeps the key too.
   */
  get needsMinusKey(): boolean {
    const { num1, num2, operation } = this.currentQuestion;
    return this.grade >= 7 || num1 < 0 || num2 < 0 || (operation === '-' && num1 < num2);
  }

  /** True where the band writes €3.40, which needs a point on the keypad. */
  get needsDecimalKey(): boolean {
    return this.currentQuestion.money ? this.currentQuestion.money.unit === 'decimal' : this.inDecimals;
  }

  /**
   * How many figures after the comma the sum counts in: 1 for 0,3 + 0,4 and
   * 2,5 km, 2 for 3,45 × 100, 3 for 72 : 100; 0 for whole numbers (sum-form.ts).
   */
  get decimalPlaces(): number {
    return placesOf(this.currentQuestion.form);
  }

  /** A sum with a comma in it, written and typed with the decimal sign. */
  get inDecimals(): boolean {
    return this.decimalPlaces > 0;
  }

  /** The decimal sign as the child's school writes it: 0,7 in Dutch and Spanish, 0.7 in English. */
  get decimalSign(): string {
    return this.languageService.getLanguage() === 'en' ? '.' : ',';
  }

  /**
   * The answer as the box shows it, with the child's own decimal sign: 0,7 and €3,40 in Dutch and
   * Spanish, as the card writes them (money kept the point in every language until 2026-11-06).
   */
  get shownAnswer(): string {
    // Out of tries, the box holds the answer itself: the card then reads 19 − 3 = 16, the fact to
    // remember, and not the 7 that was typed, left standing in red beside the sum
    if (this.answerGiven && this.currentQuestion.money) {
      // What goes in the box, the € or c round it left out: 6 for 6c, 3.40 for €3.40
      const money = this.currentQuestion.money;
      return money.unit === 'decimal'
        ? formatCents(money.answerCents, true, { and: '', point: this.decimalSign }).replace('€', '') : String(money.answer);
    }
    if (this.answerGiven) {
      const given = this.correctAnswerText;
      const figures = given.replace('\u2212', '');
      return /^\d{5,}$/.test(figures) ? given.replace(figures, grouped(Number(figures))) : given;
    }
    // Right, and rounded to one decimal: read back as school writes it, as a clock reads 345 back as 3:45.
    // 25 typed is marked right and shown 25,0, the nought that says "to one decimal" (2026-12-04)
    if (this.answerWasCorrect === true && roundsToOneDecimal(this.currentQuestion.form)) {
      return this.correctAnswerText;
    }
    // 3, 4, 5 typed for a clock reads back as the time: 3:45
    if (this.isClock) {
      const typed = String(this.userAnswer || '');
      return typed.length > 2 ? `${typed.slice(0, -2)}:${typed.slice(-2)}` : typed;
    }
    const shown = this.needsDecimalKey ? String(this.userAnswer).replace('.', this.decimalSign) : this.userAnswer;
    if (!this.useKeypad) {
      return shown;
    }
    // On the keypad the box is only shown, never typed in, so it writes the answer as the card
    // writes its numbers: the minus as −, and from five figures the thousands set apart, 244 000.
    // The answer kept and marked stays as typed: "-9", "244000"
    const typed = String(shown || '');
    const figures = this.typedMinus ? typed.slice(1) : typed;
    const written = /^\d{5,}$/.test(figures) ? grouped(Number(figures)) : figures;
    return this.typedMinus ? `\u2212${written}` : written;
  }

  /**
   * The message in parts: the words before the answer, the answer, its full stop, and the encouragement.
   * After two tries the answer is said louder than "Het antwoord is" and "Goed geprobeerd" round it, and
   * the encouragement goes on a line of its own under it (2026-12-06): balanced as one run of text, the
   * break fell inside it ("Good try / — you'll get…", "¡Buen / intento"). Any other message is one part.
   */
  get feedbackParts(): string[] {
    const lead = `${this.languageService.translate('answer-is')} `;
    if (this.answerWasCorrect !== false || !this.feedback.startsWith(lead)) {
      return [this.feedback];
    }
    const answer = this.answerSaid;
    const cheer = this.languageService.translate('good-try');
    return this.feedback === `${lead}${answer}${ANSWER_STOP}${cheer}`
      ? [lead, answer, ANSWER_STOP, cheer]
      : [this.feedback];
  }

  /**
   * The answer as the card writes it round the box, for the line that gives it: 6/10 and not 6
   * for 9/10 − 3/10 = ?/10, 300 cm, 25%, €14, 5√2. The box holds only what goes in it.
   */
  get answerSaid(): string {
    if (this.currentQuestion.money) {
      return this.correctAnswerText;
    }
    const words = (parts: SumPart[]) => parts.filter(part => part.kind !== 'caption').map(part => part.text);
    const { before } = this.layout;
    // 7 + ? = 10: the box in the middle of the sum, what follows it is the sum's, not the answer's
    const after = this.layout.after.some(part => part.kind === 'equals') ? [] : this.layout.after;
    const euro = before.length && before[before.length - 1].text === '€' ? '€' : '';
    // A fraction bar, a root or a percent sign holds on to the answer; a unit stands a space away
    return euro + [this.correctAnswerText, ...words(after)].join(' ').replace(/ \/ /g, '/').replace(/ (√|%)/g, '$1');
  }

  /**
   * Two tries spent and the answer given. Shown in the box, in the box's own colours rather than red:
   * a money question's too, its unit staying round the box (2c 2c 2c = 6 c). Coins put down have no box.
   */
  get answerGiven(): boolean {
    return this.answerWasCorrect === false && this.showOkButton && !this.isPicking;
  }

  /** The box shows what a number box cannot: a comma, a clock's colon, a −, a space between the thousands. */
  get boxIsText(): boolean {
    return this.needsDecimalKey || this.isClock || this.answerGiven
      || (this.useKeypad && this.shownAnswer !== String(this.userAnswer || ''));
  }

  /** Wide enough for 244 000 as it is typed: the box's own width holds four figures. */
  get boxWidth(): number | null {
    const shown = String(this.shownAnswer || '');
    return shown.length > 4 ? shown.length + 1 : null;
  }

  /** A minus typed on the keypad, shown as − (a number box cannot show one, so the box is then text). */
  get typedMinus(): boolean {
    return this.useKeypad && String(this.userAnswer || '').startsWith('-');
  }

  /** A clock to read (klokkijken, groep 3 to 5): the time is kept as 300 + 45 for 3:45 (groep.ts). */
  get isClock(): boolean {
    return this.currentQuestion.form === 'klok';
  }

  /** A clock to set (zet de klok op 3:45, 2026-11-25): the hands dragged into place, kept as 300 + 45 too. */
  get isClockSet(): boolean {
    return this.currentQuestion.form === 'klok-zet';
  }

  /** The hands as the child has set them; they start at 12:00, and stay put through a second try. */
  setTime: ClockTime = { hours: 12, minutes: 0 };

  /** The long hand moves every 5 minutes, or every minute for a time to the minute (groep 5). */
  get clockSetStep(): number {
    return this.currentQuestion.num2 % 5 ? 1 : 5;
  }

  /** The time asked, as the question says it, and as the hands show it once the answer is given. */
  get clockSetTarget(): ClockTime {
    return { hours: this.currentQuestion.num1 / 100, minutes: this.currentQuestion.num2 };
  }

  get clockSetAsk(): string {
    return this.languageService.translate('clock-set-ask').replace('{time}', clockTime(this.currentQuestion.num1, this.currentQuestion.num2));
  }

  /** The hands turned: what is checked is where they stand. */
  moveHands(time: ClockTime) {
    this.setTime = time;
    this.vibrate(5);
  }

  /** Answered with the hands, the arrow or coins, not typed: no box, no keypad. */
  get handsOn(): boolean {
    return this.isPicking || this.isClockSet || !!this.linePlaceForm;
  }

  /** A number line to put the arrow on (waar hoort 47?, 2026-11-25), kept as a read one is. */
  get linePlaceForm(): NumberLinePlaceForm | null {
    const form = this.currentQuestion.form;
    return form && (NUMBER_LINE_PLACE_FORMS as string[]).includes(form) ? form as NumberLinePlaceForm : null;
  }

  /** The mark the child has put the arrow on, from the line's left end; none at first, and kept for a second try. */
  linePick: number | null = null;

  /** The number asked for, as the line writes its numbers: 47, 3,7, −6. */
  get linePlaceAsk(): string {
    const form = this.linePlaceForm!;
    const line = numberLine(form, this.currentQuestion.num1, this.currentQuestion.num2);
    return this.languageService.translate('line-place-ask')
      .replace('{n}', lineValue(line, markValue(line, line.arrow), this.decimalSign));
  }

  /** Where the arrow is shown: the child's mark, or the mark asked for once the answer is given. */
  get lineShown(): number | null {
    return this.answerGiven ? this.currentQuestion.num2 / numberLine(this.linePlaceForm!, 0, 0).step : this.linePick;
  }

  /** Out of tries, the mark the child had put the arrow on, when it is not where the number goes (2026-11-26). */
  get lineMissed(): number | null {
    return this.answerGiven && this.linePick !== null && this.linePick !== this.lineShown ? this.linePick : null;
  }

  /** Once answered, right or given (2026-11-28): the number at the arrow, for the line to say beside it. */
  get lineSaid(): string | null {
    const form = this.numberLineForm || this.linePlaceForm;
    if (!form || !this.showOkButton) {
      return null;
    }
    const line = numberLine(form, this.currentQuestion.num1, this.currentQuestion.num2);
    return lineValue(line, markValue(line, line.arrow), this.decimalSign);
  }

  chooseMark(mark: number) {
    this.linePick = mark;
    this.vibrate(5);
  }

  /** A number line to read (getallenlijn): welk getal hoort bij de pijl? Kept as the line's left end + how far along (groep.ts). */
  get numberLineForm(): NumberLineForm | null {
    const form = this.currentQuestion.form;
    return form && (NUMBER_LINE_FORMS as string[]).includes(form) ? form as NumberLineForm : null;
  }

  get clockHours(): number {
    return this.currentQuestion.num1 / 100;
  }

  generateQuestion() {
    if (this.scoreService.isGameComplete()) {
      this.finishRound();
      this.router.navigate(['/result']);
      return;
    }

    this.isReplay = false;
    this.reviewing = undefined;
    const dueIndex = this.missed.findIndex(item => item.dueAfter <= this.questionsAnswered);
    if (dueIndex !== -1) {
      const [due] = this.missed.splice(dueIndex, 1);
      this.currentQuestion = { ...due.question };
      this.noteMoney();
      this.isReplay = true;
      this.reviewing = due.reviewOf;
      this.userAnswer = '';
      this.picked = [];
      this.setTime = { hours: 12, minutes: 0 };
      this.linePick = null;
      this.feedback = '';
      this.workedLine = '';
      this.inputPlaceholder = '?';
      this.showOkButton = false;
      return;
    }

    if (this.shouldAskAboutMoney() && this.generateMoneyQuestion()) {
      this.noteMoney();
      this.userAnswer = '';
      this.picked = [];
      this.setTime = { hours: 12, minutes: 0 };
      this.linePick = null;
      this.feedback = '';
      this.workedLine = '';
      this.inputPlaceholder = '?';
      this.showOkButton = false;
      return;
    }

    // What a Dutch school sets this groep or klas at this moment of its year (teaching/school/groep.ts).
    // Every grade, groep 3 to klas 4, has its own now: the old generic sums are gone. A grade from
    // outside them (a hand-edited store) gets the nearest year there is.
    const grade = Math.min(10, Math.max(1, Math.round(this.grade) || 1));
    const school = this.freshDraw(() => schoolSum(grade + 2, momentFor(this.difficulty)) || schoolSum(3, 'B')!,
                                  made => `${made.num1} ${made.operation} ${made.num2} ${made.form || ''}`);
    this.currentQuestion = { num1: school.num1, num2: school.num2, operation: school.operation };
    this.noteMoney();
    if (school.form) {
      this.currentQuestion.form = school.form;
    }
    // Now and then told as a story, from the middle of groep 3, never the same story twice in a round
    const story = pickStory(school, grade + 2, momentFor(this.difficulty), this.storiesTold);
    if (story) {
      this.currentQuestion.story = story;
      this.storiesTold.push(story.id);
    }
    this.userAnswer = '';
    this.picked = [];
    this.setTime = { hours: 12, minutes: 0 };
    this.linePick = null;
    this.feedback = '';
    this.workedLine = '';
    this.inputPlaceholder = '?';
    this.showOkButton = false;
  }

  /** True when this question wants coins put down rather than a number typed. */
  get isPicking(): boolean {
    return !!(this.currentQuestion.money && this.currentQuestion.money.tray);
  }

  /** The denominations on offer, or none when the question is not that shape. */
  get tray(): number[] {
    return (this.currentQuestion.money && this.currentQuestion.money.tray) || [];
  }

  /**
   * Take a coin from the tray. The tray is not consumed — a child making 60c
   * from three 20s needs the same coin three times, and a real purse is not
   * the constraint being taught here.
   */
  takeFromTray(index: number) {
    if (this.showOkButton || index < 0 || index >= this.tray.length) {
      return;
    }
    this.picked = addPiece(this.picked, this.tray[index]);
    this.vibrate(10);
    this.saveRound();
  }

  /** Put one back. Every tap is undoable, exactly as on the keypad. */
  putBack(index: number) {
    if (this.showOkButton) {
      return;
    }
    this.picked = removeAt(this.picked, index);
    this.vibrate(10);
    this.saveRound();
  }

  checkAnswer() {
    const picking = this.currentQuestion.money;
    if (picking && picking.tray) {
      if (!this.picked.length) {
        this.showShakeAnimation = true;
        setTimeout(() => this.showShakeAnimation = false, 500);
        return;
      }
      this.correctAnswer = picking.answer;
      this.correctAnswerText = picking.answerText;
      // Any handful that comes to the amount. Which coins, how many, and in
      // what order are all beside the point — see teaching/coin-pick.ts.
      if (pickMatches(this.picked, picking.answerCents)) {
        this.handleCorrectAnswer();
      } else {
        this.handleWrongAnswer();
      }
      return;
    }

    // A clock set by hand: its answer is where the hands stand, 3:45 as 345, marked as a typed time is
    if (this.isClockSet) {
      this.userAnswer = String(this.setTime.hours * 100 + this.setTime.minutes);
    }
    // An arrow put on a line: its answer is the number at its mark, as it would be typed (3.7 for tenths)
    const placing = this.linePlaceForm;
    if (placing) {
      const line = numberLine(placing, this.currentQuestion.num1, this.currentQuestion.num2);
      this.userAnswer = this.linePick === null ? ''
        : line.places ? decimal(markValue(line, this.linePick), line.places, '.') : String(markValue(line, this.linePick));
    }

    if (this.userAnswer === null || this.userAnswer === undefined || this.userAnswer === '') {
      this.showShakeAnimation = true;
      setTimeout(() => this.showShakeAnimation = false, 500);
      return;
    }

    const money = this.currentQuestion.money;
    if (money) {
      this.correctAnswer = money.answer;
      this.correctAnswerText = money.answerText;
      if (moneyAnswerMatches(this.userAnswer, money)) {
        this.handleCorrectAnswer();
      } else {
        this.handleWrongAnswer();
      }
      return;
    }

    // A sum with a comma is marked in whole tenths or hundredths: "0,7" is 7, as 0,3 + 0,4 is kept as 3 + 4
    const answer = this.inDecimals ? typedDecimal(this.userAnswer, this.decimalPlaces) : Number(this.userAnswer);
    let isCorrect = false;

    switch (this.currentQuestion.operation) {
      case '+':
        isCorrect = answer === this.currentQuestion.num1 + this.currentQuestion.num2;
        this.correctAnswer = this.currentQuestion.num1 + this.currentQuestion.num2;
        break;
      case '-':
        isCorrect = answer === this.currentQuestion.num1 - this.currentQuestion.num2;
        this.correctAnswer = this.currentQuestion.num1 - this.currentQuestion.num2;
        break;
      case '*':
        isCorrect = answer === this.currentQuestion.num1 * this.currentQuestion.num2;
        this.correctAnswer = this.currentQuestion.num1 * this.currentQuestion.num2;
        break;
      case '/':
        isCorrect = answer === this.currentQuestion.num1 / this.currentQuestion.num2;
        this.correctAnswer = this.currentQuestion.num1 / this.currentQuestion.num2;
        break;      // What is left over: 23 : 4 = 5 rest 3 (sum-form.ts)
      case '%':
        isCorrect = answer === this.currentQuestion.num1 % this.currentQuestion.num2;
        this.correctAnswer = this.currentQuestion.num1 % this.currentQuestion.num2;
        break;
      // Rounded to the nearest ten or hundred: 347 ≈ 350
      case '≈':
        this.correctAnswer = roundTo(this.currentQuestion.num1, this.currentQuestion.num2);
        isCorrect = answer === this.correctAnswer;
        break;
    }

    // A clock is read as 3:45, and 15:45 is the same time on a digital clock in the afternoon
    if (this.isClock && this.correctAnswer < 1200 && answer === this.correctAnswer + 1200) {
      isCorrect = true;
    }
    // Rounded to one decimal, the answer is written with it: 25,0, never 25 (2026-12-04)
    this.correctAnswerText = this.isClock || this.isClockSet ? clockTime(this.currentQuestion.num1, this.currentQuestion.num2)
      : roundsToOneDecimal(this.currentQuestion.form) ? longGrouped(oneDecimal(this.correctAnswer, this.decimalSign))
      : this.inDecimals ? longGrouped(decimal(this.correctAnswer, this.decimalPlaces, this.decimalSign)) : signed(this.correctAnswer);

    if (isCorrect) {
      this.handleCorrectAnswer();
    } else {
      this.handleWrongAnswer();
    }
  }

  private handleCorrectAnswer() {
    this.answerWasCorrect = true;
    this.results.push(true);
    // A fact retrieved correctly on its review day moves along its schedule,
    // and leaves the queue entirely once it has been retrieved often enough.
    if (this.reviewing) {
      this.progressService.passedReview(this.reviewing);
      this.reviewing = undefined;
    }
    this.streakCount++;
    const bonusPoints = this.calculateBonusPoints();
    this.feedback = this.languageService.translate(this.nextPraise());
    if (bonusPoints > 1) {
      this.feedback += ` +${bonusPoints} ${this.languageService.translate('bonus-points')}!`;
    }
    this.scoreService.incrementCorrectAnswers();
    this.scoreService.incrementScore(bonusPoints);
    this.showOkButton = true;
    this.saveRound();
    // A streak is worth more of a surge than a single right answer
    this.fieldPulse.pulse(this.streakCount >= 3 ? 0.85 : 0.5);
    this.vibrate([0, 30, 40, 30]);
    this.playSuccessSound();
    // Set focus on the next button after it appears
    setTimeout(() => this.focusNext(), 0);
  }

  /** Which way a right answer is praised: of the sum, never of the child, and not the same twice running */
  private nextPraise(): PlayKey {
    const others = RIGHT_ANSWER.filter(key => key !== this.lastPraise);
    this.lastPraise = others[Math.floor(Math.random() * others.length)];
    return this.lastPraise;
  }

  private handleWrongAnswer() {
    this.answerWasCorrect = false;
    this.streakCount = 0;
    this.wrongAttempts++;
    this.vibrate(120);

    if (this.wrongAttempts === 1) {
      // No verdict on the first miss — an invitation to try again teaches more
      this.feedback = this.languageService.translate('try-again');
      this.isSecondAttempt = true;
      this.userAnswer = '';
      this.picked = [];
      if (!this.useKeypad) {
        setTimeout(() => this.focusAnswer(), 100);
      }
    } else {
      // Retrieval practice works best when a missed fact returns a couple of
      // questions later, not at the very end — so queue it, unless this was
      // already a second look at the same question.
      if (!this.isReplay) {
        this.missed.push({
          question: { ...this.currentQuestion },
          dueAfter: this.questionsAnswered + REPLAY_GAP
        });
      }
      // Kept for the next round too, whether or not this was already a replay:
      // a fact missed twice in one round is exactly the one to revisit later.
      // The fact behind a story is its sum, so it comes back on another day as the sum
      const fact: AskedQuestion = { ...this.currentQuestion };
      delete fact.story;
      this.progressService.recordMissed(fact);

      // Out of attempts: show the answer itself. A child who only hears "wrong"
      // learns nothing from the question they just spent two tries on.
      this.feedback = `${this.languageService.translate('answer-is')} ${this.answerSaid}${ANSWER_STOP}` +
        this.languageService.translate('good-try');
      // The answer is being given away either way, so give the method with
      // it. Money questions used to get nothing here; they now carry their
      // own line — a pile counted up, or change counted on from the price.
      const step = this.currentQuestion.money
        ? this.currentQuestion.money.worked
        : formWorkedStep(this.currentQuestion.form, this.currentQuestion.num1, this.currentQuestion.num2,
                         this.currentQuestion.operation, this.decimalSign, {
                           of: this.languageService.translate('sum-part-of'),
                           or: this.languageService.translate('sum-or'),
                           language: this.languageService.getLanguage()
                         })
          || workedStep(this.currentQuestion.num1, this.currentQuestion.num2,
                        this.currentQuestion.operation) || '';
      // A story's sum comes first: turning the story into it was the question.
      // Written as the workbook writes it: 23 : 4 = 5 rest 3, 3 m = 300 cm, ¼ van 20 = 5
      const storySum = this.inCardSigns(this.storyLine ? this.writtenSum() : '');
      const line = this.inCardSigns(step);
      // A step that ends on the story's own sum already says it: "2 + 6 = 8 → 20 + 60 = 80", not that sum twice.
      // So does a sum's line that opens on it, "2 + 5 = 5 + 2 → 5 + 1 + 1 = 7": not "2 + 5 = 7" in front. A
      // written form's line keeps the sum in front as before (but see walksSum): klas 1 and 2's "12 − 15 = 12 + −15 → …"
      // opens on it too, and was not weighed in this change (2026-12-10)
      const opensOnSum = !this.currentQuestion.form && line.startsWith(`${storySum.split(' = ')[0]} = `);
      // A sum written A → B = N, a time span or a temperature, is walked by its line from A past B to N: "8:35 →
      // 9:00 → 10:00 → 10:10 → 25 + 60 + 10 = 95" is "8:35 → 10:10 = 95" written out, which in front of it said
      // the answer before the way (2026-12-11)
      const walk = storySum.match(/^([^=→]+) → ([^=→]+) = ([^=→]+)$/);
      const walksSum = !!walk && line.startsWith(`${walk[1]} → `) && line.includes(` → ${walk[2]} → `)
        && line.endsWith(` = ${walk[3]}`);
      const saysSum = storySum !== '' && (line === storySum || line.endsWith(` → ${storySum}`) || opensOnSum || walksSum);
      this.workedLine = longGrouped([saysSum ? '' : storySum, line].filter(Boolean).join(' → '));
      this.showOkButton = true;
      this.results.push(false);
      this.saveRound();
      this.considerEasierOffer();
      // Use the service to increment questions answered
      this.scoreService.incrementQuestionsAnswered();
      if (this.scoreService.isGameComplete()) {
        this.finishRound();
        // Only for a round still waiting for its result: this timer outlives the screen, and once
        // Next has opened the result (which lets the round go) it pulled a child who had gone on
        // back to /result (2026-12-07). Left during the wait, the round is still shown, once
        setTimeout(() => {
          if (this.scoreService.isGameComplete()) {
            this.router.navigate(['/result']);
          }
        }, 1500);
      }
      // Set focus on the next button after it appears
      setTimeout(() => this.focusNext(), 0);
    }
    this.playErrorSound();
  }

  /**
   * Asks, once a round at most, whether the child would like the rest of it
   * easier. It asks rather than acts on purpose: see in-round-tuner.ts. A
   * change made for a child without their knowing is one they will feel
   * anyway, and it takes the win with it.
   */
  private considerEasierOffer() {
    const state: OfferState = {
      results: this.results,
      difficulty: this.difficulty,
      totalQuestions: TOTAL_QUESTIONS,
      spent: this.offerSpent
    };

    if (!shouldOfferEasier(state)) {
      return;
    }

    this.easierSetting = easierThan(this.difficulty) || '';
    this.showEasierOffer = true;
  }

  /** Yes: the rest of the round runs a rung easier, and says so. */
  takeEasier() {
    const easier = easierThan(this.difficulty);
    this.dismissOffer();
    if (!easier) {
      return;
    }

    this.difficulty = easier;
    // The stored choice is left alone: this is a decision about the rest of
    // this round, not about what the child picked or what they play next.
    try {
      localStorage.setItem(EASED_KEY, 'true');
    } catch {
      // Worth carrying on without; the round still gets easier
    }
  }

  /** No: nothing changes, and nothing asks again. */
  keepGoing() {
    this.dismissOffer();
  }

  private dismissOffer() {
    this.showEasierOffer = false;
    this.offerSpent = true;
  }

  private clearEasedFlag() {
    try {
      localStorage.removeItem(EASED_KEY);
    } catch {
      // Nothing to clean up if storage is unavailable
    }
  }

  private isEased(): boolean {
    try {
      return localStorage.getItem(EASED_KEY) === 'true';
    } catch {
      return false;
    }
  }

  /** Put back with a resumed round, so it stays the round they were playing. */
  private setEasedFlag(eased: boolean) {
    if (!eased) {
      this.clearEasedFlag();
      return;
    }
    try {
      localStorage.setItem(EASED_KEY, 'true');
    } catch {
      // The round in memory is already at the eased setting either way
    }
  }

  private calculateBonusPoints(): number {
    if (this.streakCount >= 5) return 3;
    if (this.streakCount >= 3) return 2;
    return 1;
  }

  private playSuccessSound() {
    this.soundService.playSuccess();
  }

  private playErrorSound() {
    this.soundService.playError();
  }

  moveToNextQuestion() {
    this.feedback = '';
    this.answerWasCorrect = null;
    this.userAnswer = '';
    this.picked = [];
    this.setTime = { hours: 12, minutes: 0 };
    this.linePick = null;
    this.isSecondAttempt = false;
    this.showOkButton = false;
    this.wrongAttempts = 0;
    this.generateQuestion();
    this.saveRound();
    if (!this.useKeypad) {
      setTimeout(() => this.focusAnswer(), 100);
    }
  }

  returnToGrade() {
    this.router.navigate(['/grade']);
  }
}
