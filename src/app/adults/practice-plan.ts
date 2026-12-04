import {
  DECIMAL_MEASURES, FRACTIONS, MEASURES, SUPERSCRIPTS, TRIG_NAMES, UNIT_FRACTIONS, VOLUME_MEASURES, clock, clockTime, decimal, degrees,
  formWorkedStep, lineValue, markValue, meanList, numberLine, oneDecimal, roundTo, roundedSides, roundsToOneDecimal, signed,
  tenths
} from '../teaching/school/written-form';
import {
  PythagorasForm, TrigForm, UnlikeFractionForm, denominatorOf, denominatorsOf, lastNumberOf, lengthOf, packsOf, percentOf, placesOf, scaleOf, sidesOf,
  stepOf
} from '../question/sum-form';
import { MissedFact, RoundResult } from '../services/progress.service';
import { workedStep } from '../teaching/worked-step';
import { REVIEWS_TO_GRADUATE, reviewsOf, waitingFacts } from '../teaching/review-schedule';
import { LearnedFact } from '../teaching/learned';
import { learnedSince } from '../teaching/learned-since';

/**
 * What an adult is shown about a child's practice, and — more importantly —
 * what they are asked to do about it.
 *
 * The obvious design is a dashboard: the trend, the weak spots, and an
 * implied "now go and help". The research says that is the design most likely
 * to do harm. Maloney et al. (Psychological Science, 2015) followed first and
 * second graders across a school year: children of maths-anxious parents
 * learned significantly less maths and ended the year more anxious themselves
 * — but ONLY where those parents reported helping with maths homework often.
 * Where anxious parents helped less, there was no effect at all. The parents'
 * own maths knowledge did not matter. Wu et al. (Child Development, 2022)
 * adds the sting: parents are least constructively involved exactly when a
 * child is struggling, which is exactly when a dashboard would summon them.
 *
 * So the harm travels through anxious, unstructured helping, not through the
 * information. The protective factor in the follow-up work is structure — a
 * short, scripted activity, done and finished.
 *
 * This module is built to produce that shape instead of a report card:
 *   - a small, fixed number of facts, so the ask ends,
 *   - each one already worked out, so an adult never has to invent an
 *     explanation on the spot in front of their child,
 *   - and the honest trend beside it, which belongs here and nowhere a child
 *     can read it.
 */

/** Short enough to finish. Three facts is a five-minute job, not homework. */
export const FACTS_TO_PRACTISE = 3;

/** Below this, one bad answer would read as a pattern. */
const PATTERN_THRESHOLD = 2;

export interface TrendPoint {
  /** ISO date the round was played. */
  date: string;
  percentage: number;
}

export interface PracticeItem {
  /** The fact as it was asked, e.g. "8 + 7" or a money question's wording. */
  question: string;
  answer: string;
  /** One line of method, when the fact has one worth showing. */
  worked?: string;
  /** Times it has been answered right since it was last missed. */
  reviews: number;
  /** Times it needs before it is done with, so the count has a denominator. */
  toGraduate: number;
}

export interface PracticePlan {
  /** Oldest first, dips included. Nobody is protected from this one. */
  trend: TrendPoint[];
  facts: PracticeItem[];
  /** Correct answers as a percentage of all of them, or null before any. */
  accuracy: number | null;
  /** The operation missed most often, when there is enough to call it that. */
  weakest?: string;
  /**
   * Facts that are not due yet. Part of the honest answer to "is it
   * working": one that stuck is not on this list at all any more.
   */
  waiting: number;
  /**
   * The rest of that answer, and the part this screen never had: the facts
   * that DID stick recently, newest first. Written out the same way the ones
   * to practise are, so an adult reads the same thing in both places.
   */
  stuck: PracticeItem[];
}

const SYMBOLS: { [operation: string]: string } = {
  '+': '+',
  '-': '−',
  '*': '×',
  '/': '÷'
};

/** The sign an adult reads, rather than the one the generator stores. */
export function operationSymbol(operation: string): string {
  return SYMBOLS[operation] || operation;
}

/**
 * A fact as it was asked: 7 + ? = 10 for one missed as aanvullen, not the
 * 10 - 7 it is kept as (question/sum-form.ts). Doubles and halves read
 * plainly enough to a grown-up as 7 + 7 and 16 : 2; a part of an amount
 * as ¼ × 20.
 */
/** Klas 1's sums as asked, in signs that read the same in any language; undefined for any other form. */
function klasFactText(fact: MissedFact): string | undefined {
  const form = fact.form!;
  const sign = operationSymbol(fact.operation);
  if (form === 'negatief') {
    return `${signed(fact.num1)} ${sign} ${signed(fact.num2)}`;
  }
  if (form.startsWith('voorrang-')) {
    return `${fact.num1} ${sign} ${fact.num2 / lastNumberOf(form)} × ${lastNumberOf(form)}`;
  }
  if (form.startsWith('haakjes-')) {
    return `(${lastNumberOf(form)} + ${fact.num1 - lastNumberOf(form)}) × ${fact.num2}`;
  }
  if (form.startsWith('ongelijk-')) {
    const [first, second, common] = denominatorsOf(form as UnlikeFractionForm);
    return `${fact.num1 * first / common}/${first} ${sign} ${fact.num2 * second / common}/${second} = ?/${common}`;
  }
  if (form.startsWith('keer-')) {
    return `${FRACTIONS[`${fact.num2}/${lastNumberOf(form)}`]} × ${fact.num1 * lastNumberOf(form)}`;
  }
  if (form.startsWith('formule-')) {
    return `a = ${lastNumberOf(form)} × b + ${fact.num2}, b = ${fact.num1 / lastNumberOf(form)} → a = ?`;
  }
  if (form === 'afronden-decimaal') {
    return `${decimal(fact.num1, 2)} ≈ ? (0,1)`;
  }
  if (form === 'schuine-zijde') {
    const [a, b] = roundedSides(fact.num1);
    return `${a}² + ${b}² = c², c ≈ ? (0,1)`;
  }
  if (form.startsWith('macht-')) {
    return `${fact.num2}${SUPERSCRIPTS[lastNumberOf(form)]}`;
  }
  if (form === 'wortel') {
    return `√${fact.num1}`;
  }
  if (form.startsWith('vergelijking-')) {
    return `${fact.num2 === 1 ? '' : fact.num2}x + ${lastNumberOf(form)} = ${fact.num1 + lastNumberOf(form)}, x = ?`;
  }
  if (form.startsWith('invullen-')) {
    return `${fact.num1}(x + ${fact.num2 - lastNumberOf(form)}), x = ${lastNumberOf(form)}`;
  }
  if (form.startsWith('toename-') || form.startsWith('afname-')) {
    return `€${fact.num1} ${form.startsWith('toename-') ? '+' : '−'} ${lastNumberOf(form)}%`;
  }
  if (form.startsWith('pythagoras-')) {
    const [a, b] = sidesOf(form as PythagorasForm, fact.num2);
    return `${a}² + ${b}² = c², c = ?`;
  }
  if (form === 'driehoek') {
    return `½ × ${fact.num1 * 2} × ${fact.num2}`;
  }
  return klas34FactText(fact);
}

/** Klas 3 and 4's sums as asked, in signs that read the same in any language; undefined for any other form. */
function klas34FactText(fact: MissedFact): string | undefined {
  const form = fact.form!;
  const { num1, num2 } = fact;
  const power = (value: number) => SUPERSCRIPTS[Math.round(Math.log10(value))];
  if (form.startsWith('haakvgl-')) {
    return `${lastNumberOf(form)}(x + ${num2}) = ${lastNumberOf(form) * num1}, x = ?`;
  }
  if (form.startsWith('beide-')) {
    const right = lastNumberOf(form) - num2;
    return `${lastNumberOf(form)}x = ${right === 1 ? '' : right}x + ${num1}, x = ?`;
  }
  if (form.startsWith('negmacht-')) {
    return `(${signed(num2)})${SUPERSCRIPTS[lastNumberOf(form)]}`;
  }
  const texts: { [form: string]: () => string } = {
    'minkwadraat': () => `${signed(-num1)}²`,
    'wetenschap': () => `${tenths(num1)} · 10${power(num2)}`,
    'wetenschap-min': () => `${num1 / 1000} · 10⁻${power(num2)}`,
    'groeifactor': () => `${num2} × ${decimal(num1, 2)}`,
    'kwadraat-vgl': () => `x² = ${num1}, x > 0`,
    'kwadratisch': () => `x² − ${num1}x + ${num2 * (num1 - num2)} = 0, x = ? (max)`,
    'groei-2': () => `${num2} × ${tenths(Math.sqrt(num1))}²`,
    'wortel-vereenvoudig': () => `√${(num1 / num2) ** 2 * num2} = ?√${num2}`,
    'herleiden': () => `A = l × b, A = ${num1}, l = ${num2} → b = ?`,
    'procent-stappen': () => `+${num1 - 100}% → −${100 - num2}% → × ?`
  };
  if (texts[form]) {
    return texts[form]();
  }
  return form in TRIG_NAMES ? `${TRIG_NAMES[form as TrigForm]} × ${num2}` : undefined;
}

export function factText(fact: MissedFact): string {
  const klas = fact.form ? klasFactText(fact) : undefined;
  if (klas) {
    return klas;
  }
  switch (fact.form) {
    case 'aanvullen':
      return `${fact.num2} + ? = ${fact.num1}`;
    case 'splitsen':
      return `${fact.num1} = ${fact.num2} + ?`;
    case 'rest':
      return `${fact.num1} : ${fact.num2} = ${Math.floor(fact.num1 / fact.num2)} r ?`;
    // ¾ van 20, read in any language as ¾ × 20
    case 'van-3':
    case 'van-4':
    case 'van-5':
    case 'van-6':
    case 'van-8':
      return `${FRACTIONS[`${fact.num2}/${denominatorOf(fact.form)}`]} × ${fact.num1 * denominatorOf(fact.form)}`;
    case 'gelijk-2':
    case 'gelijk-3':
    case 'gelijk-4':
    case 'gelijk-5':
      return `${FRACTIONS[`${fact.num1}/${denominatorOf(fact.form)}`]} = ?/${denominatorOf(fact.form) * fact.num2}`;
    case 'oppervlakte':
      return `${fact.num1} m × ${fact.num2} m = ? m²`;
    // 25% van 60, kept as 60 : 4
    case 'procent-50':
    case 'procent-25':
    case 'procent-10':
      return `${percentOf(fact.form)}% × ${fact.num1}`;
    // 3,45 × 100, 72 : 100, kept in hundredths and thousandths
    case 'komma-2':
    case 'komma-3':
      return `${decimal(fact.num1, placesOf(fact.form))} ${operationSymbol(fact.operation)} ${fact.num2}`;
    // 2,5 km = ? m
    case 'komma-km-m':
    case 'komma-kg-g':
    case 'komma-l-dl':
    case 'komma-m-cm': {
      const measure = DECIMAL_MEASURES[fact.form];
      return `${tenths(fact.num1)} ${measure.from} = ? ${measure.to}`;
    }
    // 2/8 + 3/8, kept as 2 + 3 eighths
    case 'gelijknamig-4':
    case 'gelijknamig-5':
    case 'gelijknamig-6':
    case 'gelijknamig-8':
    case 'gelijknamig-10':
    case 'gelijknamig-12': {
      const under = denominatorOf(fact.form);
      return `${fact.num1}/${under} ${operationSymbol(fact.operation)} ${fact.num2}/${under} = ?/${under}`;
    }
    // ¾ = 0,75, kept as 25 × 3 hundredths
    case 'breuk-komma':
      return `${FRACTIONS[`${fact.num2}/${100 / fact.num1}`]} = ?`;
    // 3 → €6, 7 → €?, read in any language
    case 'verhouding-2':
    case 'verhouding-3':
    case 'verhouding-4':
    case 'verhouding-5': {
      const packs = packsOf(fact.form);
      return `${packs} → €${packs * fact.num2}, ${fact.num1} → €?`;
    }
    // €45 − 20%, kept as 45 − 9
    case 'korting-10':
    case 'korting-20':
    case 'korting-25':
    case 'korting-50':
      return `€${fact.num1} − ${percentOf(fact.form)}%`;
    // 15% van 60, kept as 3 × 3 through 5%
    case 'procent-via-10':
    case 'procent-via-5':
    case 'procent-via-1':
      return `${stepOf(fact.form) * fact.num2}% × ${fact.num1 * 100 / stepOf(fact.form)}`;
    // 18 van 72 = ?%, kept as 1800 : 72
    case 'welk-procent':
      return `${fact.num1 / 100} / ${fact.num2} = ?%`;
    // 1 : 500, 4 cm = ? m
    case 'schaal-100':
    case 'schaal-200':
    case 'schaal-500':
    case 'schaal-1000':
      return `1 : ${scaleOf(fact.form)}, ${fact.num1} cm = ? m`;
    // the mean of 12, 17 and 7, read in any language as the total shared by the count
    case 'gemiddelde-3':
    case 'gemiddelde-4':
      return `(${meanList(fact.num1, fact.num2).join(' + ')}) : ${fact.num2}`;
    // 10 × 5 × 4 = ? cm³, kept as 50 × 4
    case 'inhoud-2':
    case 'inhoud-4':
    case 'inhoud-5':
    case 'inhoud-10':
      return `${lengthOf(fact.form)} × ${fact.num1 / lengthOf(fact.form)} × ${fact.num2} = ? cm³`;
    case 'm3-l':
    case 'l-cm3': {
      const measure = VOLUME_MEASURES[fact.form];
      return `${fact.num1} ${measure.from} = ? ${measure.to}`;
    }
    // A clock to read, set to 3:45 for the child: kept as 300 + 45
    case 'klok':
    case 'klok-zet':
      return `🕒 ${clockTime(fact.num1, fact.num2)}`;
    // A number line from 40 to 50 with the arrow on 47, kept as 40 + 7: the line's two ends
    case 'getallenlijn-20':
    case 'getallenlijn-1':
    case 'getallenlijn-10':
    case 'getallenlijn-100':
    case 'getallenlijn-1000':
    case 'getallenlijn-tiende':
    case 'getallenlijn-negatief':
    case 'getallenlijn-zet-20':
    case 'getallenlijn-zet-1':
    case 'getallenlijn-zet-10':
    case 'getallenlijn-zet-100':
    case 'getallenlijn-zet-1000':
    case 'getallenlijn-zet-tiende':
    case 'getallenlijn-zet-negatief': {
      const line = numberLine(fact.form, fact.num1, fact.num2);
      return `📏 ${lineValue(line, line.from)} … ${lineValue(line, markValue(line, line.steps))}`;
    }
    // 9:45 → 11:20, kept as 680 − 585 minutes
    case 'tijdsduur':
      return `${clock(fact.num2)} → ${clock(fact.num1)} = ? min`;
    // 60 km/h for 2,5 h, kept as 5 half hours × 30
    case 'snelheid':
      return `${fact.num2 * 2} km/h × ${tenths(fact.num1 * 5)} h`;
    // −3° → 5°, kept as 5 + 3: the degrees above nought and below it
    case 'temperatuur-op':
      return `${degrees(-fact.num2)} → ${degrees(fact.num1)} = ?°`;
    case 'temperatuur-af':
      return `${degrees(fact.num1)} → ${degrees(-fact.num2)} = ?°`;
    // 0,3 + 0,4, kept as 3 + 4 tenths
    case 'tienden':
      return `${tenths(fact.num1)} ${operationSymbol(fact.operation)} ${tenths(fact.num2)}`;
    // 347 rounded to tens, read in any language as 347 ≈ ? (10)
    case 'afronden':
      return `${fact.num1} ≈ ? (${fact.num2})`;
    case 'm-cm':
    case 'km-m':
    case 'kg-g':
    case 'uur-min': {
      const measure = MEASURES[fact.form];
      return `${fact.num1} ${measure.from} = ? ${measure.to}`;
    }
    // ¼ van 20, written so it reads in any language
    case 'deel':
      return `${UNIT_FRACTIONS[fact.num2] || `1/${fact.num2}`} × ${fact.num1}`;
    default:
      return `${fact.num1} ${operationSymbol(fact.operation)} ${fact.num2}`;
  }
}

export function factAnswer(fact: MissedFact): number {
  switch (fact.operation) {
    case '+': return fact.num1 + fact.num2;
    case '-': return fact.num1 - fact.num2;
    case '*': return fact.num1 * fact.num2;
    case '/': return fact.num2 === 0 ? 0 : fact.num1 / fact.num2;
    case '%': return fact.num2 === 0 ? 0 : fact.num1 % fact.num2;
    case '≈': return fact.num2 === 0 ? 0 : roundTo(fact.num1, fact.num2);
    default: return 0;
  }
}

/**
 * Turns everything stored about a child into the short plan above. Pure: the
 * same history always produces the same plan, so it can be checked directly.
 */
export function practicePlan(
  history: RoundResult[],
  missed: MissedFact[],
  now: Date = new Date(),
  learned: LearnedFact[] = []
): PracticePlan {
  const rounds = (history || []).filter(round => round && Number.isFinite(round.percentage));

  return {
    trend: trendOf(rounds),
    facts: factsToPractise(missed || []),
    accuracy: accuracyOf(rounds),
    weakest: weakestOf(missed || []),
    waiting: waitingFacts(missed || [], now).length,
    stuck: learnedSince(learned || [], now).map(entry => toItem(entry.fact))
  };
}

/**
 * Oldest first, because a trend read left to right is the only direction an
 * adult will read it. History is stored newest first.
 */
function trendOf(rounds: RoundResult[]): TrendPoint[] {
  return rounds
    .slice()
    // Reverse first, then sort. History is stored newest first, and two rounds
    // finished inside the same millisecond share a timestamp — a stable sort
    // over the reversed list leaves those in the order they were played,
    // rather than backwards.
    .reverse()
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map(round => ({
      date: round.date,
      percentage: clampPercentage(round.percentage)
    }));
}

function clampPercentage(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

/**
 * Rounds carry their own totals, so accuracy counts answers rather than
 * averaging percentages — a ten-question round and a three-question one are
 * not the same evidence.
 */
function accuracyOf(rounds: RoundResult[]): number | null {
  const asked = rounds.reduce((sum, round) => sum + Math.max(0, round.total || 0), 0);
  if (!asked) {
    return null;
  }
  const right = rounds.reduce((sum, round) => sum + Math.max(0, round.correctAnswers || 0), 0);
  return clampPercentage((right / asked) * 100);
}

function weakestOf(missed: MissedFact[]): string | undefined {
  const counts: { [operation: string]: number } = {};
  missed.forEach(fact => {
    if (fact && fact.operation && !fact.money) {
      counts[fact.operation] = (counts[fact.operation] || 0) + 1;
    }
  });

  let best: string | undefined;
  Object.keys(counts).forEach(operation => {
    if (counts[operation] >= PATTERN_THRESHOLD
        && (best === undefined || counts[operation] > counts[best])) {
      best = operation;
    }
  });

  return best;
}

/**
 * The most recently missed facts first — those are the ones still live — and
 * never more than a handful, whatever is stored. An adult handed twelve facts
 * does one of two things, and neither of them is three.
 */
function factsToPractise(missed: MissedFact[]): PracticeItem[] {
  return missed
    .filter(fact => fact && (!!fact.money || (Number.isFinite(fact.num1) && Number.isFinite(fact.num2))))
    .slice(0, FACTS_TO_PRACTISE)
    .map(toItem);
}

function toItem(fact: MissedFact): PracticeItem {
  const answer = factAnswer(fact);
  const reviews = reviewsOf(fact);
  const toGraduate = REVIEWS_TO_GRADUATE;

  if (fact.money) {
    // Money questions carry their own summary and their own worked line now,
    // both already written in the notation the child's band uses
    const item: PracticeItem = {
      question: fact.money.summary,
      answer: fact.money.answerText,
      reviews,
      toGraduate
    };
    if (fact.money.worked) {
      item.worked = fact.money.worked;
    }
    return item;
  }

  const item: PracticeItem = {
    question: factText(fact),
    // 24,98 ≈ ? (0,1) is answered 25,0, as the card now gives it (2026-12-04)
    answer: roundsToOneDecimal(fact.form) ? oneDecimal(answer)
      : placesOf(fact.form) ? decimal(answer, placesOf(fact.form))
      : fact.form === 'klok' || fact.form === 'klok-zet' ? clockTime(fact.num1, fact.num2)
      : /^(negatief|negmacht|minkwadraat|getallenlijn)/.test(fact.form || '') ? signed(answer) : String(answer),
    reviews,
    toGraduate
  };

  const worked = formWorkedStep(fact.form, fact.num1, fact.num2, fact.operation) || workedStep(fact.num1, fact.num2, fact.operation);
  if (worked) {
    item.worked = worked;
  }
  return item;
}
