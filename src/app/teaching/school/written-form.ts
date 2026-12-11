import type { Language } from '../../services/language.service';
import {
  DecimalMeasureForm, MeasureForm, NumberLineForm, NumberLinePlaceForm, PythagorasForm, SumForm, TRIG_VALUES, TrigForm, UnlikeFractionForm, VolumeMeasureForm, denominatorOf,
  denominatorsOf, lastNumberOf, lengthOf, packsOf, percentOf, placesOf, scaleOf, sidesOf, stepOf
} from '../../question/sum-form';

/**
 * How a sum is laid out round its answer box, and how its written form is
 * worked out (question/sum-form.ts). Free of the DOM, so both can be tested
 * straight: the box sits where the "?" is in the workbook.
 */

/** One piece of a sum on the screen. `kind` is its CSS class on the question card. */
export interface SumPart {
  /**
   * A caption is an instruction above the sum ("Rond af op tientallen"). A
   * given is what a klas sum starts from, "3(x + 4) = 21" or "x = 2", read
   * as maths and written as large as it. A symbol is maths too: a unit, €,
   * %, × or a letter (9,1 l = ? dl, x =), read with the numbers, where a
   * word ("dubbel", "de helft van") is said round them.
   */
  kind: 'number' | 'fraction' | 'operation' | 'equals' | 'word' | 'caption' | 'given' | 'symbol';
  text: string;
}

/** The sum as written, cut at the answer box: what comes before it, and after. */
export interface SumLayout {
  before: SumPart[];
  after: SumPart[];
  /**
   * The box is a numerator: drawn over what comes after it, with the
   * fraction bar between, as ¾ = ?/12 is written in the workbook.
   */
  over?: boolean;
}

/** The sum as the child reads it. `sign` is the operation as written in class (× : ÷ −). */
export interface SumToShow {
  num1: number;
  num2: number;
  sign: string;
  form?: SumForm;
}

/** The words a written form needs, in the child's language. */
export interface FormWords {
  double: string;
  half: string;
  /** "van" in ¼ van 20 */
  of: string;
  /** "rest" in 23 : 4 = 5 rest ? */
  remainder: string;
  /** The time units, which are words; the others are symbols the same in every language */
  hours: string;
  minutes: string;
  /** "Rond af op tientallen", the heading over 347 ≈ ? (a line of its own) */
  toTens: string;
  toHundreds: string;
  toThousands: string;
  /** "Oppervlakte", the heading over 6 m × 4 m = ? m² */
  area: string;
  /** The decimal sign: a comma in Dutch and Spanish (0,7), a point in English (0.7) */
  point: string;
  /** "pakken" and "kosten" in 3 pakken kosten €6, the line over 7 pakken = €? */
  packs: string;
  cost: string;
  /** "korting: wat betaal je?" after the 20% in the heading over €45 → €? */
  discount: string;
  /** "Schaal", the heading 1 : 500 follows, over 4 cm = ? m */
  scale: string;
  /** "Wat is het gemiddelde?", the heading over 12, 17, 7 → ? */
  mean: string;
  /** "Hoeveel minuten?", the heading over 9:45 → 11:20 = ? */
  minutesBetween: string;
  /** "Hoeveel graden verschil?", the heading over −3° → 5° = ? */
  degreesBetween: string;
  /** "per uur" in 60 km per uur, the heading over 2,5 uur = ? km */
  perHour: string;
  /** "Inhoud in cm³", the heading over 10 × 5 × 4 = ? */
  volume: string;
  /** "Rond af op 1 decimaal", the heading over 3,47 ≈ ? */
  toOneDecimal: string;
  /** "Schuine zijde?", the heading over a = 6, b = 8 → c = ? */
  hypotenuse: string;
  /** "Oppervlakte driehoek", the heading over ½ × 10 × 6 = ? */
  triangleArea: string;
  /** "grootste x =" before the box under x² − 5x + 6 = 0 */
  largestX: string;
  /** "Groeifactor in totaal?", the heading over +10% → −10% → × ? */
  totalFactor: string;
}

/** The small raised figures a power is written with: 2³. */
export const SUPERSCRIPTS: { [power: number]: string } = { 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶' };

/** The power of ten a number is: 3 for 1000. */
function tensIn(value: number): number {
  return Math.round(Math.log10(value));
}

/** The names of the three nice ratios, as they are written: sin 30°. */
export const TRIG_NAMES: { [form in TrigForm]: string } = { 'sin-30': 'sin 30°', 'cos-60': 'cos 60°', 'tan-45': 'tan 45°' };

/** A whole number as klas 1 writes it, with a real minus below nought: −3. */
export function signed(value: number): string {
  return value < 0 ? `\u2212${grouped(-value)}` : grouped(value);
}

/** The volumes groep 8 changes into litres: a cubic metre holds 1000 litres, a litre 1000 cm³. */
export const VOLUME_MEASURES: { [form in VolumeMeasureForm]: { from: string; to: string; factor: number } } = {
  'm3-l': { from: 'm³', to: 'l', factor: 1000 },
  'l-cm3': { from: 'l', to: 'cm³', factor: 1000 }
};

/** A time of day from the minutes since midnight, as a clock shows it: 585 is 9:45. */
export function clock(minutes: number): string {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}

/**
 * Klas 3's Pythagoras to one decimal: the two short sides, 2 to 9, whose
 * long side is not whole. Only those whose a² + b² no other pair makes, so
 * the sides can be read back from the kept sum: √34 = 5,83 is 3 and 5.
 */
export const ROUNDED_SIDES: [number, number][] = (() => {
  const pairs: [number, number][] = [];
  for (let a = 2; a <= 9; a++) {
    for (let b = a; b <= 9; b++) {
      if (!Number.isInteger(Math.sqrt(a * a + b * b))) {
        pairs.push([a, b]);
      }
    }
  }
  return pairs.filter(([a, b]) => pairs.filter(([c, d]) => c * c + d * d === a * a + b * b).length === 1);
})();

/** The short sides of a schuine-zijde sum, read back from the long side kept in hundredths: 583 is √34, so 3 and 5. */
export function roundedSides(hundredths: number): [number, number] {
  const squares = Math.round((hundredths / 100) ** 2);
  return ROUNDED_SIDES.find(([a, b]) => a * a + b * b === squares) || [0, 0];
}

/** The time a klok sum asks, as a digital clock writes it: 300 + 45 is 3:45 (groep.ts). */
export function clockTime(num1: number, num2: number): string {
  return clock(num1 / 100 * 60 + num2);
}

/**
 * A time as a child says it in class (2026-12-03), and the sum from the number said to the minutes when
 * that number is not them. Dutch counts from the hour to a kwartier past, then round the half of the next
 * hour, then to it: 3:20 is "10 voor half 4", 30 − 10 = 20; 3:45 is "kwart voor 4", 60 − 15 = 45, the hour
 * still 3. English and Spanish count past the hour to the half, then to the next: "23 minutes to 4",
 * "las 4 menos 23". English says "minutes" only for a minute that is not a five; Spanish says "la 1".
 */
function saidTime(hours: number, minutes: number, language: Language): { said: string; sum?: string } {
  const next = hours % 12 + 1;
  const toMinutes = (from: number, sign: '+' | '−', said: number) => `${from} ${sign} ${said} = ${minutes}`;
  if (language === 'nl') {
    if (!minutes) {
      return { said: `${hours} uur` };
    }
    if (minutes === 15) {
      return { said: `kwart over ${hours}` };
    }
    if (minutes === 30) {
      return { said: `half ${next}` };
    }
    if (minutes === 45) {
      return { said: `kwart voor ${next}`, sum: toMinutes(60, '−', 15) };
    }
    if (minutes < 15) {
      return { said: `${minutes} over ${hours}` };
    }
    if (minutes < 30) {
      return { said: `${30 - minutes} voor half ${next}`, sum: toMinutes(30, '−', 30 - minutes) };
    }
    if (minutes < 45) {
      return { said: `${minutes - 30} over half ${next}`, sum: toMinutes(30, '+', minutes - 30) };
    }
    return { said: `${60 - minutes} voor ${next}`, sum: toMinutes(60, '−', 60 - minutes) };
  }
  if (language === 'en') {
    const counted = (said: number) => said % 5 ? `${said} minute${said === 1 ? '' : 's'}` : String(said);
    if (!minutes) {
      return { said: `${hours} o'clock` };
    }
    if (minutes === 15 || minutes === 30) {
      return { said: `${minutes === 15 ? 'quarter' : 'half'} past ${hours}` };
    }
    if (minutes === 45) {
      return { said: `quarter to ${next}`, sum: toMinutes(60, '−', 15) };
    }
    return minutes < 30 ? { said: `${counted(minutes)} past ${hours}` }
      : { said: `${counted(60 - minutes)} to ${next}`, sum: toMinutes(60, '−', 60 - minutes) };
  }
  const at = (hour: number) => hour === 1 ? 'la 1' : `las ${hour}`;
  if (!minutes) {
    return { said: at(hours) };
  }
  if (minutes === 15 || minutes === 30) {
    return { said: `${at(hours)} y ${minutes === 15 ? 'cuarto' : 'media'}` };
  }
  if (minutes === 45) {
    return { said: `${at(next)} menos cuarto`, sum: toMinutes(60, '−', 15) };
  }
  return minutes < 30 ? { said: `${at(hours)} y ${minutes}` }
    : { said: `${at(next)} menos ${60 - minutes}`, sum: toMinutes(60, '−', 60 - minutes) };
}

/**
 * A number line as a getallenlijn sum draws it (sum-form.ts): kept as the
 * left end plus how far along the arrow is, 40 + 7 for the arrow at 47 on
 * a line from 40 to 50. All in the sum's own units: tenths on a line of
 * tenths, so 3,7 is 30 + 7.
 */
export interface NumberLine {
  /** The left end, the step from one mark to the next, and how many steps the line has. */
  from: number;
  step: number;
  steps: number;
  /** The marks that carry their number, counted from the left end: the two ends, and the middle of a line of twenty. */
  labelled: number[];
  /** The mark the arrow points at, never one with its number on it. */
  arrow: number;
  /** Figures after the comma: 1 on a line of tenths. */
  places: number;
}

/** The step of each line, and how many steps it has: ten, or twenty for 0 to 20 and −10 to 10. */
const NUMBER_LINE_STEPS: { [form in NumberLineForm]: [number, number] } = {
  'getallenlijn-20': [1, 20],
  'getallenlijn-1': [1, 10],
  'getallenlijn-10': [10, 10],
  'getallenlijn-100': [100, 10],
  'getallenlijn-1000': [1000, 10],
  'getallenlijn-tiende': [1, 10],
  'getallenlijn-negatief': [1, 20]
};

/** The line a form draws, whichever way it is asked: getallenlijn-zet-1 is getallenlijn-1's line. */
export function lineFormOf(form: NumberLineForm | NumberLinePlaceForm): NumberLineForm {
  return form.replace('-zet', '') as NumberLineForm;
}

export function numberLine(asked: NumberLineForm | NumberLinePlaceForm, num1: number, num2: number): NumberLine {
  const form = lineFormOf(asked);
  const [step, steps] = NUMBER_LINE_STEPS[form];
  return {
    from: num1, step, steps, labelled: steps === 20 ? [0, 10, 20] : [0, 10], arrow: num2 / step,
    places: form === 'getallenlijn-tiende' ? 1 : 0
  };
}

/** A value on a number line as it is written: 3,7 on a line of tenths, −6, 10 000. */
export function lineValue(line: NumberLine, value: number, point = ','): string {
  return line.places ? decimal(value, line.places, point) : signed(value);
}

/** The number a mark of the line carries, counted from its left end. */
export function markValue(line: NumberLine, mark: number): number {
  return line.from + mark * line.step;
}

/** A temperature as written, with a real minus below nought: −3°. */
export function degrees(value: number): string {
  return `${value < 0 ? '\u2212' : ''}${Math.abs(value)}°`;
}

/**
 * The numbers a mean is asked of, made from the total and how many there are
 * (a sum keeps two numbers: gemiddelde-3 is kept as total : 3). Always the
 * same list for the same sum, so a missed one comes back as it was; all
 * different, all above nothing, and adding up to the total, so the mean is
 * the whole number the sum says.
 */
export function meanList(total: number, count: number): number[] {
  const mean = total / count;
  const a = 1 + mean % 4;
  const b = a + 1 + mean % 2;
  return count === 3 ? [mean - a, mean + a + b, mean - b] : [mean + a, mean - b, mean - a, mean + b];
}

/**
 * The measures groep 5 changes into a smaller unit, and by how much. The
 * unit is written in symbols (m, cm, kg, g) as on a ruler or a scale; hours
 * and minutes are words in the child's language.
 */
export const MEASURES: { [form in MeasureForm]: { from: string; to: string; factor: number } } = {
  'm-cm': { from: 'm', to: 'cm', factor: 100 },
  'km-m': { from: 'km', to: 'm', factor: 1000 },
  'kg-g': { from: 'kg', to: 'g', factor: 1000 },
  'uur-min': { from: 'h', to: 'min', factor: 60 }
};

/** The fraction a part of an amount is written with: ¼ van 20. Only the ones groep 5 meets. */
export const UNIT_FRACTIONS: { [parts: number]: string } = { 2: '½', 3: '⅓', 4: '¼', 5: '⅕' };

/**
 * Every fraction groep 6 writes, as the one character a workbook prints:
 * ¾ under its numerator and denominator. Only fractions in their simplest
 * form, each with a character of its own.
 */
export const FRACTIONS: { [fraction: string]: string } = {
  '1/2': '½', '1/3': '⅓', '2/3': '⅔', '1/4': '¼', '3/4': '¾', '1/5': '⅕', '2/5': '⅖', '3/5': '⅗', '4/5': '⅘',
  '1/6': '⅙', '5/6': '⅚', '1/8': '⅛', '3/8': '⅜', '5/8': '⅝', '7/8': '⅞', '1/10': '⅒'
};

/** The numerators a denominator is written with in FRACTIONS: 2 for thirds, 3 for quarters, 2, 3, 4 for fifths. */
export function numeratorsOf(denominator: number, from = 1): number[] {
  return Object.keys(FRACTIONS).map(key => key.split('/').map(Number))
    .filter(([top, bottom]) => bottom === denominator && top >= from).map(([top]) => top);
}

/** A number rounded to the nearest ten or hundred, a 5 going up as at school: 345 → 350. */
export function roundTo(value: number, to: number): number {
  return Math.round(value / to) * to;
}

/**
 * A number counted in tenths, hundredths or thousandths as it is written:
 * 7 tenths as 0,7, 345 hundredths as 3,45, 720 thousandths as 0,72, 40
 * tenths as 4. Decimal sums keep whole numbers, so nothing is ever a float
 * on the way.
 */
export function decimal(value: number, places: number, point = ','): string {
  const unit = 10 ** places;
  const whole = Math.floor(value / unit);
  const figures = String(value % unit).padStart(places, '0').replace(/0+$/, '');
  return figures ? `${whole}${point}${figures}` : String(whole);
}

/**
 * A form whose answer is rounded to one decimal and written with it, the nought too: 25,0 for 24,98,
 * 12,0 for √145. Kept and marked in hundredths, as placesOf says. Here and not in sum-form.ts, which
 * the first load carries (2026-12-04).
 */
export function roundsToOneDecimal(form: SumForm | undefined): boolean {
  return form === 'afronden-decimaal' || form === 'schuine-zijde';
}

/**
 * An amount kept in hundredths, rounded to one decimal, as school writes it: one figure after the
 * comma, always, a nought too. 2500 → 25,0, 350 → 3,5. decimal() drops the nought, which is right
 * for 2,5 + 2,5 = 5, but 25 is the answer to rounding to a whole number: 24,98 ≈ 25,0 (2026-12-04).
 */
export function oneDecimal(hundredths: number, point = ','): string {
  const tenths = Math.round(hundredths / 10);
  return `${Math.floor(tenths / 10)}${point}${tenths % 10}`;
}

/**
 * A root cut off at the hundredths with both its figures, a nought too: 360 → 3,60, for √13 = 3,605….
 * The second figure is the one it is rounded by, so it is never left out (2026-12-04).
 */
export function twoDecimals(hundredths: number, point = ','): string {
  return `${Math.floor(hundredths / 100)}${point}${String(hundredths % 100).padStart(2, '0')}`;
}

/**
 * A typed answer read as a whole number of tenths, hundredths or
 * thousandths: "0,72", "0.72" and ".72" are 72 hundredths, "4" is 400.
 * NaN for anything with more figures after the comma than the unit has, so
 * 0,75 is never taken for 0,8.
 */
export function typedDecimal(typed: string, places: number): number {
  const text = String(typed == null ? '' : typed).trim().replace(',', '.');
  const match = text.match(/^(\d*)(?:\.(\d+?)0*)?$/);
  if (!text || !match || (match[2] || '').length > places) {
    return NaN;
  }
  return Number(match[1] || 0) * 10 ** places + Number((match[2] || '').padEnd(places, '0') || 0);
}

/** A number of tenths as it is written: 7 as 0,7 (decimal with one figure). */
export const tenths = (value: number, point = ',') => decimal(value, 1, point);

/** A typed answer read as tenths: "0,7" is 7 (typedDecimal with one figure). */
export const typedTenths = (typed: string) => typedDecimal(typed, 1);

/** The measures groep 7 changes into a smaller unit with a comma: 2,5 km = ? m. */
export const DECIMAL_MEASURES: { [form in DecimalMeasureForm]: { from: string; to: string; factor: number } } = {
  'komma-km-m': { from: 'km', to: 'm', factor: 1000 },
  'komma-kg-g': { from: 'kg', to: 'g', factor: 1000 },
  'komma-l-dl': { from: 'l', to: 'dl', factor: 10 },
  'komma-m-cm': { from: 'm', to: 'cm', factor: 100 }
};

/**
 * A number as a Dutch workbook prints it: from 10 000 up, the thousands set
 * apart by a narrow space (345 678), so six figures can be read at a glance.
 * Four figures stay together (2345).
 */
export function grouped(value: number): string {
  return value >= 10000 ? String(value).replace(/\B(?=(\d{3})+$)/g, '\u202f') : String(value);
}

const number = (value: number): SumPart => ({ kind: 'number', text: grouped(value) });
/** A unit, €, %, × or a letter: maths, read with the numbers (9,1 l = ? dl), not a word said round them. */
const symbol = (text: string): SumPart => ({ kind: 'symbol', text });
/** A bracket on the number it belongs to: (3 and 4), not ( 3 and 4 ) */
const opens = (part: SumPart): SumPart => ({ ...part, text: `(${part.text}` });
const closes = (part: SumPart): SumPart => ({ ...part, text: `${part.text})` });
const operation = (text: string): SumPart => ({ kind: 'operation', text });
const equals: SumPart = { kind: 'equals', text: '=' };

export function sumLayout(sum: SumToShow, words: FormWords): SumLayout {
  const klas = klasLayout(sum, words);
  if (klas) {
    return klas;
  }
  switch (sum.form) {
    // 7 + ? = 10, kept as 10 - 7
    case 'aanvullen':
      return { before: [number(sum.num2), operation('+')], after: [equals, number(sum.num1)] };
    // 8 = 5 + ?, kept as 8 - 5
    case 'splitsen':
      return { before: [number(sum.num1), equals, number(sum.num2), operation('+')], after: [] };
    // dubbel 7 = ?, kept as 7 + 7
    case 'dubbel':
      return { before: [{ kind: 'word', text: words.double }, number(sum.num1), equals], after: [] };
    // de helft van 16 = ?, kept as 16 : 2
    case 'helft':
      return { before: [{ kind: 'word', text: words.half }, number(sum.num1), equals], after: [] };
    // ¼ van 20 = ?, kept as 20 : 4
    case 'deel':
      return {
        // The fraction is what the sum is about: it is as big as the numbers, only "van" is a word
        before: [{ kind: 'fraction', text: UNIT_FRACTIONS[sum.num2] }, { kind: 'word', text: words.of }, number(sum.num1), equals],
        after: []
      };
    // 23 : 4 = 5 rest ?, kept as 23 % 4: the box is what is left over
    case 'rest':
      return {
        before: [number(sum.num1), operation(sum.sign), number(sum.num2), equals,
                 number(Math.floor(sum.num1 / sum.num2)), { kind: 'word', text: words.remainder }],
        after: []
      };
    // Rond af op tientallen: 347 ≈ ?, kept as 347 ≈ 10. The instruction is a
    // heading on a line of its own, as in the workbook, so it never crowds the sum
    case 'afronden':
      return {
        before: [{ kind: 'caption', text: sum.num2 === 1000 ? words.toThousands : sum.num2 === 100 ? words.toHundreds : words.toTens },
                 number(sum.num1), operation('≈')],
        after: []
      };
    // ¾ van 20 = ?, kept as 5 × 3: the amount is one part times the parts
    case 'van-3':
    case 'van-4':
    case 'van-5':
    case 'van-6':
    case 'van-8':
      return {
        before: [{ kind: 'fraction', text: FRACTIONS[`${sum.num2}/${denominatorOf(sum.form)}`] }, { kind: 'word', text: words.of },
                 number(sum.num1 * denominatorOf(sum.form)), equals],
        after: []
      };
    // ¾ = ?/12, kept as 3 × 3: the box is the new numerator, over the new denominator
    case 'gelijk-2':
    case 'gelijk-3':
    case 'gelijk-4':
    case 'gelijk-5':
      return {
        before: [{ kind: 'fraction', text: FRACTIONS[`${sum.num1}/${denominatorOf(sum.form)}`] }, equals],
        after: [operation('/'), number(denominatorOf(sum.form) * sum.num2)],
        over: true
      };
    // 0,3 + 0,4 = ?, kept as 3 + 4 in tenths
    case 'tienden':
      return {
        before: [{ kind: 'number', text: tenths(sum.num1, words.point) }, operation(sum.sign),
                 { kind: 'number', text: tenths(sum.num2, words.point) }, equals],
        after: []
      };
    // 3,45 × 100 = ?, 72 : 100 = ?, 2,5 × 4 = ?: the comma number first, the whole number after
    case 'komma-2':
    case 'komma-3':
      return {
        before: [{ kind: 'number', text: decimal(sum.num1, placesOf(sum.form), words.point) }, operation(sum.sign),
                 number(sum.num2), equals],
        after: []
      };
    // 2,5 km = ? m, kept as 25 × 1000 in tenths
    case 'komma-km-m':
    case 'komma-kg-g':
    case 'komma-l-dl':
    case 'komma-m-cm': {
      const measure = DECIMAL_MEASURES[sum.form];
      return {
        before: [{ kind: 'number', text: tenths(sum.num1, words.point) }, symbol(measure.from), equals],
        after: [symbol(measure.to)]
      };
    }
    // 25% van 60 = ?, kept as 60 : 4
    case 'procent-50':
    case 'procent-25':
    case 'procent-10':
      return {
        before: [{ kind: 'number', text: `${percentOf(sum.form)}%` }, { kind: 'word', text: words.of }, number(sum.num1), equals],
        after: []
      };
    // 2/8 + 3/8 = ?/8, kept as 2 + 3: the box is the new numerator, over the same denominator
    case 'gelijknamig-4':
    case 'gelijknamig-5':
    case 'gelijknamig-6':
    case 'gelijknamig-8':
    case 'gelijknamig-10':
    case 'gelijknamig-12': {
      const under = denominatorOf(sum.form);
      return {
        before: [{ kind: 'number', text: `${sum.num1}/${under}` }, operation(sum.sign), { kind: 'number', text: `${sum.num2}/${under}` }, equals],
        after: [operation('/'), number(under)],
        // tenths and twelfths: "7/12 + 4/12 = ? / 12" is too wide for one line of a 320px phone,
        // so the box stands over the 12 as the workbook writes the answer, a fraction bar between
        over: under >= 10
      };
    }
    // ¾ = ?, kept as 25 × 3 in hundredths: the answer is written with a comma
    case 'breuk-komma':
      return { before: [{ kind: 'number', text: FRACTIONS[`${sum.num2}/${100 / sum.num1}`] }, equals], after: [] };
    // 3 pakken kosten €6 over 7 pakken = €?, kept as 7 × 2: what is known is the heading, what is asked the sum
    case 'verhouding-2':
    case 'verhouding-3':
    case 'verhouding-4':
    case 'verhouding-5': {
      const packs = packsOf(sum.form);
      return {
        before: [{ kind: 'caption', text: `${packs} ${words.packs} ${words.cost} €${packs * sum.num2}` },
                 number(sum.num1), { kind: 'word', text: words.packs }, equals, symbol('€')],
        after: []
      };
    }
    // 20% korting: wat betaal je? over €45 → €?, kept as 45 − 9
    case 'korting-10':
    case 'korting-20':
    case 'korting-25':
    case 'korting-50':
      return {
        before: [{ kind: 'caption', text: `${percentOf(sum.form)}% ${words.discount}` },
                 symbol('€'), number(sum.num1), operation('→'), symbol('€')],
        after: []
      };
    // 15% van 60 = ?, kept as 3 × 3: 5% of 60 is 3
    case 'procent-via-10':
    case 'procent-via-5':
    case 'procent-via-1': {
      const step = stepOf(sum.form);
      return {
        before: [{ kind: 'number', text: `${step * sum.num2}%` }, { kind: 'word', text: words.of }, number(sum.num1 * 100 / step), equals],
        after: []
      };
    }
    // 18 van 72 = ?%, kept as 1800 : 72
    case 'welk-procent':
      return {
        before: [number(sum.num1 / 100), { kind: 'word', text: words.of }, number(sum.num2), equals],
        after: [symbol('%')]
      };
    // Schaal 1 : 500 over 4 cm = ? m, kept as 4 × 5
    case 'schaal-100':
    case 'schaal-200':
    case 'schaal-500':
    case 'schaal-1000':
      return {
        before: [{ kind: 'caption', text: `${words.scale} 1 : ${grouped(scaleOf(sum.form))}` },
                 number(sum.num1), symbol('cm'), equals],
        after: [symbol('m')]
      };
    // Wat is het gemiddelde? over 12, 17, 7 → ?, kept as 36 : 3
    case 'gemiddelde-3':
    case 'gemiddelde-4':
      return {
        before: [{ kind: 'caption', text: words.mean }, { kind: 'number', text: meanList(sum.num1, sum.num2).join(', ') }, operation('→')],
        after: []
      };
    // 10 × 5 × 4 = ? cm³, kept as 50 × 4: the length is in the form's name
    case 'inhoud-2':
    case 'inhoud-4':
    case 'inhoud-5':
    case 'inhoud-10': {
      // the unit in the heading, as the area's: three numbers, two signs, the box and cm³ are too wide for a 320px phone
      const length = lengthOf(sum.form);
      return {
        before: [{ kind: 'caption', text: words.volume }, number(length), operation('×'), number(sum.num1 / length), operation('×'),
                 number(sum.num2), equals],
        after: []
      };
    }
    // 2 m³ = ? l, kept as 2 × 1000
    case 'm3-l':
    case 'l-cm3': {
      const measure = VOLUME_MEASURES[sum.form];
      return { before: [number(sum.num1), symbol(measure.from), equals], after: [symbol(measure.to)] };
    }
    // Hoe laat is het? The clock is drawn above the box (question/clock-face.component.ts),
    // and the box is all the sum there is: the time typed into it, 3:45
    case 'klok':
    case 'klok-zet':
      return { before: [], after: [] };
    // Welk getal hoort bij de pijl? The line is drawn above the box (question/number-line.component.ts),
    // and the box is all the sum there is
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
    case 'getallenlijn-zet-negatief':
      return { before: [], after: [] };
    // Hoeveel minuten? over 9:45 → 11:20 ?, kept as 680 − 585. No "=": the heading asks, and
    // two times, an arrow, an = and the box are too wide for a 320px phone
    case 'tijdsduur':
      return {
        before: [{ kind: 'caption', text: words.minutesBetween }, { kind: 'number', text: clock(sum.num2) }, operation('→'),
                 { kind: 'number', text: clock(sum.num1) }],
        after: []
      };
    // 60 km per uur over 2,5 uur = ? km, kept as 5 × 30: half hours times the km in each
    case 'snelheid':
      return {
        before: [{ kind: 'caption', text: `${sum.num2 * 2} km ${words.perHour}` }, { kind: 'number', text: tenths(sum.num1 * 5, words.point) },
                 { kind: 'word', text: words.hours }, equals],
        after: [symbol('km')]
      };
    // Hoeveel graden verschil? over −3° → 5° = ?, kept as 5 + 3: num2 is the degrees below nought
    case 'temperatuur-op':
    case 'temperatuur-af': {
      const [from, to] = sum.form === 'temperatuur-op' ? [-sum.num2, sum.num1] : [sum.num1, -sum.num2];
      return {
        before: [{ kind: 'caption', text: words.degreesBetween }, { kind: 'number', text: degrees(from) }, operation('→'),
                 { kind: 'number', text: degrees(to) }, equals],
        after: []
      };
    }
    // Oppervlakte: 6 m × 4 m = ? m², kept as 6 × 4
    case 'oppervlakte':
      return {
        before: [{ kind: 'caption', text: words.area }, number(sum.num1), symbol('m'), operation('×'),
                 number(sum.num2), symbol('m'), equals],
        after: [symbol('m²')]
      };
    // 3 m = ? cm, kept as 3 × 100
    case 'm-cm':
    case 'km-m':
    case 'kg-g':
    case 'uur-min': {
      // hours and minutes are said as words (uur, minuten); m, cm, kg and g are written as symbols
      const unit = (written: string): SumPart => written === 'h' ? { kind: 'word', text: words.hours }
        : written === 'min' ? { kind: 'word', text: words.minutes } : symbol(written);
      const measure = MEASURES[sum.form];
      return {
        before: [number(sum.num1), unit(measure.from), equals],
        after: [unit(measure.to)]
      };
    }
    default:
      return { before: [number(sum.num1), operation(sum.sign), number(sum.num2), equals], after: [] };
  }
}

/** Klas 1's sums (sum-form.ts), whose forms carry a number in their name; undefined for any other. */
function klasLayout(sum: SumToShow, words: FormWords): SumLayout | undefined {
  const form = sum.form || '';
  const sign = (text: string): SumPart => ({ kind: 'operation', text });
  // −3 + 8 = ?, −24 : −3 = ?
  if (form === 'negatief') {
    return { before: [{ kind: 'number', text: signed(sum.num1) }, sign(sum.sign), { kind: 'number', text: signed(sum.num2) }, equals], after: [] };
  }
  // 3 + 4 × 5 = ?, kept as 3 + 20
  if (form.startsWith('voorrang-')) {
    const by = lastNumberOf(form);
    return { before: [number(sum.num1), sign(sum.sign), number(sum.num2 / by), sign('×'), number(by), equals], after: [] };
  }
  // (3 + 4) × 5 = ?, kept as 7 × 5. A bracket holds on to the number inside it, as the
  // workbook prints it: on its own it stood a gap away, "( 3 + 4 )", like a sign of its own
  if (form.startsWith('haakjes-')) {
    const first = lastNumberOf(form);
    return {
      before: [opens(number(first)), sign('+'), closes(number(sum.num1 - first)), sign('×'), number(sum.num2), equals],
      after: []
    };
  }
  // 1/2 + 1/3 = ?/6, kept as 3 + 2 sixths
  if (form.startsWith('ongelijk-')) {
    const [first, second, common] = denominatorsOf(form as UnlikeFractionForm);
    return {
      before: [{ kind: 'number', text: `${sum.num1 * first / common}/${first}` }, sign(sum.sign),
               { kind: 'number', text: `${sum.num2 * second / common}/${second}` }, equals],
      after: [sign('/'), number(common)]
    };
  }
  // ⅔ × 12 = ?, kept as 4 × 2
  if (form.startsWith('keer-')) {
    const parts = lastNumberOf(form);
    return { before: [{ kind: 'number', text: FRACTIONS[`${sum.num2}/${parts}`] }, sign('×'), number(sum.num1 * parts), equals], after: [] };
  }
  // a = 3 × b + 4 over b = 5 → a = ?, kept as 15 + 4
  if (form.startsWith('formule-')) {
    const times = lastNumberOf(form);
    return {
      before: [{ kind: 'given', text: `a = ${times} × b + ${sum.num2}` }, symbol('b ='), number(sum.num1 / times),
               sign('→'), symbol('a =')],
      after: []
    };
  }
  // De schuine zijde op 1 decimaal over a = 3 b = 5 ≈ ?, kept as 583 ≈ 10 in hundredths (√34 = 5,83)
  if (form === 'schuine-zijde') {
    const [a, b] = roundedSides(sum.num1);
    return {
      before: [{ kind: 'caption', text: words.hypotenuse }, symbol('a ='), number(a), symbol('b ='), number(b),
               sign('≈')],
      after: []
    };
  }
  // Rond af op 1 decimaal over 3,47 ≈ ?, kept as 347 ≈ 10 in hundredths
  if (form === 'afronden-decimaal') {
    return { before: [{ kind: 'caption', text: words.toOneDecimal }, { kind: 'number', text: decimal(sum.num1, 2, words.point) }, sign('≈')], after: [] };
  }
  return klas2Layout(sum, words);
}

/** Klas 2's sums (sum-form.ts); undefined for any other. */
function klas2Layout(sum: SumToShow, words: FormWords): SumLayout | undefined {
  const form = sum.form || '';
  const sign = (text: string): SumPart => ({ kind: 'operation', text });
  // 2³ = ?, kept as 4 × 2
  if (form.startsWith('macht-')) {
    return { before: [{ kind: 'number', text: `${sum.num2}${SUPERSCRIPTS[lastNumberOf(form)]}` }, equals], after: [] };
  }
  // √144 = ?, kept as 144 : 12
  if (form === 'wortel') {
    return { before: [{ kind: 'number', text: `√${sum.num1}` }, equals], after: [] };
  }
  // 3x + 5 = 20 over x = ?, kept as 15 : 3: the equation a line of its own, as it is written out on
  // paper before it is solved; with "x =" and the box beside it, it is too wide for a 320px phone
  if (form.startsWith('vergelijking-')) {
    const added = lastNumberOf(form);
    return {
      before: [{ kind: 'given', text: `${sum.num2 === 1 ? '' : sum.num2}x + ${added} = ${sum.num1 + added}` }, symbol('x'), equals],
      after: []
    };
  }
  // x = 2 over 3(x + 4) = ?, kept as 3 × 6
  if (form.startsWith('invullen-')) {
    const x = lastNumberOf(form);
    return {
      before: [{ kind: 'given', text: `x = ${x}` }, { kind: 'number', text: `${sum.num1}(x` }, sign('+'), closes(number(sum.num2 - x)), equals],
      after: []
    };
  }
  // €80 + 15% = €?, kept as 80 + 12
  if (form.startsWith('toename-') || form.startsWith('afname-')) {
    return {
      before: [symbol('€'), number(sum.num1), sign(form.startsWith('toename-') ? '+' : '\u2212'), { kind: 'number', text: `${lastNumberOf(form)}%` },
               equals, symbol('€')],
      after: []
    };
  }
  // Schuine zijde? over a = 6 b = 8 → ?, kept as 100 : 10
  if (form.startsWith('pythagoras-')) {
    const [a, b] = sidesOf(form as PythagorasForm, sum.num2);
    return {
      before: [{ kind: 'caption', text: words.hypotenuse }, symbol('a ='), number(a), symbol('b ='), number(b), sign('→')],
      after: []
    };
  }
  const klas34 = klas34Layout(sum, words);
  if (klas34) {
    return klas34;
  }
  // Oppervlakte driehoek over ½ × 10 × 6 = ?, kept as 5 × 6
  if (form === 'driehoek') {
    return {
      before: [{ kind: 'caption', text: words.triangleArea }, { kind: 'number', text: '½' }, sign('×'), number(sum.num1 * 2), sign('×'),
               number(sum.num2), equals],
      after: []
    };
  }
  return undefined;
}

/** Klas 3 and 4's sums (sum-form.ts); undefined for any other. */
function klas34Layout(sum: SumToShow, words: FormWords): SumLayout | undefined {
  const form = sum.form || '';
  const sign = (text: string): SumPart => ({ kind: 'operation', text });
  const word = (text: string): SumPart => ({ kind: 'word', text });
  const text = (value: string): SumPart => ({ kind: 'number', text: value });
  const caption = (value: string): SumPart => ({ kind: 'caption', text: value });
  const given = (value: string): SumPart => ({ kind: 'given', text: value });
  const solveX = (equation: string): SumLayout => ({ before: [given(equation), symbol('x'), equals], after: [] });
  // 3(x + 4) = 21 over x = ?, kept as 7 − 4
  if (form.startsWith('haakvgl-')) {
    const times = lastNumberOf(form);
    return solveX(`${times}(x + ${sum.num2}) = ${times * sum.num1}`);
  }
  // 5x = 3x + 12 over x = ?, kept as 12 : 2
  if (form.startsWith('beide-')) {
    const left = lastNumberOf(form);
    const right = left - sum.num2;
    return solveX(`${left}x = ${right === 1 ? '' : right}x + ${sum.num1}`);
  }
  // x² = 49 (x > 0) over x = ?, kept as 49 : 7
  if (form === 'kwadraat-vgl') {
    return solveX(`x² = ${sum.num1}  (x > 0)`);
  }
  // x² − 5x + 6 = 0 over grootste x = ?, kept as 5 − 2
  if (form === 'kwadratisch') {
    const larger = sum.num1 - sum.num2;
    return { before: [given(`x² \u2212 ${sum.num1}x + ${sum.num2 * larger} = 0`), word(words.largestX)], after: [] };
  }
  // (−2)³ = ?, kept as 4 × −2
  if (form.startsWith('negmacht-')) {
    return { before: [text(`(\u2212${-sum.num2})${SUPERSCRIPTS[lastNumberOf(form)]}`), equals], after: [] };
  }
  // −3² = ?, kept as 3 × −3
  if (form === 'minkwadraat') {
    return { before: [text(`\u2212${sum.num1}²`), equals], after: [] };
  }
  // 3,2 · 10³ = ?, kept as 32 × 1000 in tenths
  if (form === 'wetenschap') {
    return { before: [text(`${tenths(sum.num1, words.point)} · 10${SUPERSCRIPTS[tensIn(sum.num2)]}`), equals], after: [] };
  }
  // 4 · 10⁻² = ?, kept as 4000 : 100 in thousandths
  if (form === 'wetenschap-min') {
    return { before: [text(`${sum.num1 / 1000} · 10⁻${SUPERSCRIPTS[tensIn(sum.num2)]}`), equals], after: [] };
  }
  // 200 × 1,05 = ?, kept as 105 × 200 in hundredths
  if (form === 'groeifactor') {
    return { before: [number(sum.num2), sign('×'), text(decimal(sum.num1, 2, words.point)), equals], after: [] };
  }
  // 100 × 1,1² = ?, kept as 121 × 100 in hundredths
  if (form === 'groei-2') {
    return { before: [number(sum.num2), sign('×'), text(`${tenths(Math.sqrt(sum.num1), words.point)}²`), equals], after: [] };
  }
  // √50 = ?√2, kept as 10 : 2
  if (form === 'wortel-vereenvoudig') {
    const root = sum.num1 / sum.num2;
    return { before: [text(`√${root * root * sum.num2}`), equals], after: [text(`√${sum.num2}`)] };
  }
  // sin 30° × 10 = ?, kept as 50 × 10 in hundredths
  if (form === 'sin-30' || form === 'cos-60' || form === 'tan-45') {
    return { before: [text(TRIG_NAMES[form]), sign('×'), number(sum.num2), equals], after: [] };
  }
  // A = l × b, A = 36 over l = 9 → b = ?, kept as 36 : 9
  if (form === 'herleiden') {
    return { before: [given(`A = l × b, A = ${sum.num1}`), symbol('l ='), number(sum.num2), sign('→'), symbol('b =')], after: [] };
  }
  // De groeifactor in totaal? +10% → −10% over × ?, kept as 110 × 90 in ten-thousandths. The steps
  // in the heading: beside the box they are too wide for one line of a phone
  if (form === 'procent-stappen') {
    const percent = (factor: number) => factor > 100 ? `+${factor - 100}%` : `\u2212${100 - factor}%`;
    return { before: [caption(`${words.totalFactor} ${percent(sum.num1)} → ${percent(sum.num2)}`), symbol('×')], after: [] };
  }
  return undefined;
}

/** The worked line of klas 3 and 4's sums; undefined for any other form. */
function klas34WorkedStep(form: string, num1: number, num2: number, point: string): string | undefined {
  // 3(x + 4) = 21: share both sides by 3, then take off the 4
  if (form.startsWith('haakvgl-')) {
    const times = lastNumberOf(form);
    return `${times * num1} : ${times} = ${num1} → ${num1} \u2212 ${num2} = ${num1 - num2}`;
  }
  // 5x = 3x + 12: take the 3x off both sides, 2x = 12, then share by 2
  if (form.startsWith('beide-')) {
    const left = lastNumberOf(form);
    const right = left - num2;
    const taken = `${left}x \u2212 ${right === 1 ? '' : right}x = ${num2 === 1 ? '' : num2}x`;
    // 4x = 3x + 9: one x is left, so it is 9, not 9 : 1
    return num2 === 1 ? `${taken} → x = ${num1}` : `${taken} → ${num1} : ${num2} = ${num1 / num2}`;
  }
  if (form === 'kwadraat-vgl') {
    return `${num2} × ${num2} = ${num1} → x = ${num2}`;
  }
  // x² − 5x + 6 = 0: two numbers that times make 6 and add to 5, 2 and 3
  if (form === 'kwadratisch') {
    const larger = num1 - num2;
    return `${num2} × ${larger} = ${num2 * larger}, ${num2} + ${larger} = ${num1} → x = ${num2} of x = ${larger}`;
  }
  // (−2)³: three −2's multiplied
  if (form.startsWith('negmacht-')) {
    const power = lastNumberOf(form);
    return `${Array.from({ length: power }, () => `(${signed(num2)})`).join(' × ')} = ${signed(num1 * num2)}`;
  }
  // −3²: the square first, then the minus
  if (form === 'minkwadraat') {
    return `${num1}² = ${num1 * num1} → ${signed(-num1 * num1)}`;
  }
  if (form === 'wetenschap') {
    return `${tenths(num1, point)} × ${num2} = ${tenths(num1 * num2, point)}`;
  }
  if (form === 'wetenschap-min') {
    return `${num1 / 1000} : ${num2} = ${decimal(num1 / num2, 3, point)}`;
  }
  // 900 × 1,15: the factor is 100% and the part on top or off, worked as klas 2 works "€80 + 15%", and on 100
  // too; never through 1% (2026-12-08). It was "1% van 900 = 9 → 115 × 9 = 1035", the question again
  if (form === 'groeifactor') {
    const sign = num1 > 100 ? '+' : '\u2212';
    const percent = Math.abs(num1 - 100);
    const part = num2 * percent / 100;
    return `${decimal(num1, 2, point)} = 100% ${sign} ${percent}% → ${percent}% van ${num2} = ${part} → `
      + `${num2} ${sign} ${part} = ${decimal(num1 * num2, 2, point)}`;
  }
  // 800 × 1,2²: growth over two steps is worked as two klas 3 growth steps, the second part of the new amount,
  // as school works the table 800 → 960 → 1152 (2026-12-09). It was "1,2 × 1,2 = 1,44 → 800 × 1,44 = 1152", ending on 8 × 144
  if (form === 'groei-2') {
    const factor = Math.round(Math.sqrt(num1)) * 10;
    const sign = factor > 100 ? '+' : '−';
    const percent = Math.abs(factor - 100);
    const first = num2 * percent / 100;
    const middle = factor > 100 ? num2 + first : num2 - first;
    const second = middle * percent / 100;
    return `${tenths(Math.sqrt(num1), point)} = 100% ${sign} ${percent}% → ${percent}% van ${num2} = ${first} → ${num2} ${sign} ${first} = ${middle}`
      + ` → ${percent}% van ${middle} = ${second} → ${middle} ${sign} ${second} = ${decimal(num1 * num2, 2, point)}`;
  }
  // √50: 50 is 25 × 2, and √25 = 5
  if (form === 'wortel-vereenvoudig') {
    const root = num1 / num2;
    return `${root * root * num2} = ${root * root} × ${num2} → √${root * root} = ${root}`;
  }
  if (form === 'sin-30' || form === 'cos-60' || form === 'tan-45') {
    const ratio = decimal(TRIG_VALUES[form], 2, point);
    return `${TRIG_NAMES[form]} = ${ratio} → ${ratio} × ${num2} = ${decimal(num1 * num2, 2, point)}`;
  }
  if (form === 'herleiden') {
    return `b = A : l → ${num1} : ${num2} = ${num1 / num2}`;
  }
  // +10% is × 1,1 and −10% is × 0,9: the factors multiply
  if (form === 'procent-stappen') {
    return `${decimal(num1, 2, point)} × ${decimal(num2, 2, point)} = ${decimal(num1 * num2, 4, point)}`;
  }
  return undefined;
}

/** The worked line of klas 2's sums; undefined for any other form. */
function klas2WorkedStep(form: string, num1: number, num2: number): string | undefined {
  // 2⁵: five twos multiplied
  if (form.startsWith('macht-')) {
    return `${Array.from({ length: lastNumberOf(form) }, () => num2).join(' × ')} = ${num1 * num2}`;
  }
  // √144: the number that times itself makes 144
  if (form === 'wortel') {
    return `${num2} × ${num2} = ${num1}`;
  }
  // 3x + 5 = 20: take the 5 off both sides, then share by 3
  if (form.startsWith('vergelijking-')) {
    const added = lastNumberOf(form);
    const taken = `${num1 + added} \u2212 ${added} = ${num1}`;
    // x + 6 = 9 is done once 6 is taken away: sharing by 1 says nothing
    return num2 === 1 ? taken : `${taken} → ${num1} : ${num2} = ${num1 / num2}`;
  }
  // 3(x + 4) with x = 2: the brackets first, 2 + 4, then times 3
  if (form.startsWith('invullen-')) {
    const x = lastNumberOf(form);
    return `${x} + ${num2 - x} = ${num2} → ${num1} × ${num2} = ${num1 * num2}`;
  }
  // €80 + 15%: 15% of 80 is 12, then 80 + 12
  if (form.startsWith('toename-') || form.startsWith('afname-')) {
    const up = form.startsWith('toename-');
    return `${lastNumberOf(form)}% van ${num1} = ${num2} → ${num1} ${up ? '+' : '\u2212'} ${num2} = ${up ? num1 + num2 : num1 - num2}`;
  }
  // a² + b² = c², then the root
  if (form.startsWith('pythagoras-')) {
    const [a, b] = sidesOf(form as PythagorasForm, num2);
    return `${a}² + ${b}² = ${a * a} + ${b * b} = ${num1} → √${num1} = ${num2}`;
  }
  // a triangle is half a rectangle: half the base, times the height
  if (form === 'driehoek') {
    return `${num1 * 2} : 2 = ${num1} → ${num1} × ${num2} = ${num1 * num2}`;
  }
  return undefined;
}

/**
 * −3 + 8, 4 − 9, −4 × 6: the sum without its signs first, then the sign.
 * Plus with one below nought is the difference, with the sign of the bigger;
 * minus is plus the opposite; times and sharing follow − × − = +.
 */
function signedWorked(num1: number, num2: number, operation: string): string {
  const answer = operation === '+' ? num1 + num2 : operation === '-' ? num1 - num2 : operation === '*' ? num1 * num2 : num1 / num2;
  if (operation === '*' || operation === '/') {
    const by = operation === '*' ? '×' : ':';
    const signOf = (n: number) => (n < 0 ? '\u2212' : '+');
    return `${Math.abs(num1)} ${by} ${Math.abs(num2)} = ${Math.abs(answer)} → ${signOf(num1)} ${by} ${signOf(num2)} = ${signOf(answer)} → ${signed(answer)}`;
  }
  if (operation === '-') {
    return `${signed(num1)} \u2212 ${signed(num2)} = ${signed(num1)} + ${signed(-num2)} → ${signedWorked(num1, -num2, '+')}`;
  }
  if (num1 >= 0 && num2 >= 0) {
    return `${num1} + ${num2} = ${answer}`;
  }
  if (num1 < 0 && num2 < 0) {
    return `${Math.abs(num1)} + ${Math.abs(num2)} = ${Math.abs(answer)} → ${signed(answer)}`;
  }
  const [big, small] = Math.abs(num1) >= Math.abs(num2) ? [num1, num2] : [num2, num1];
  // −7 + 14: 14 − 7 = 7, and that is the answer. Below nought the last step gives the minus, −5;
  // above it, it would only say 7 again
  const taken = `${Math.abs(big)} \u2212 ${Math.abs(small)} = ${Math.abs(answer)}`;
  return answer < 0 ? `${taken} → ${signed(answer)}` : taken;
}

/** The worked line of klas 1's sums; undefined for any other form. */
function klasWorkedStep(form: string, num1: number, num2: number, operation: string, point: string): string | undefined {
  const sign = operation === '-' ? '\u2212' : '+';
  if (form === 'negatief') {
    return signedWorked(num1, num2, operation);
  }
  // × before +: 4 × 5 first, then 3 + 20
  if (form.startsWith('voorrang-')) {
    const by = lastNumberOf(form);
    const answer = operation === '-' ? num1 - num2 : num1 + num2;
    return `${num2 / by} × ${by} = ${num2} → ${num1} ${sign} ${num2} = ${answer}`;
  }
  // the brackets first: 3 + 4, then times 5
  if (form.startsWith('haakjes-')) {
    const first = lastNumberOf(form);
    return `${first} + ${num1 - first} = ${num1} → ${num1} × ${num2} = ${num1 * num2}`;
  }
  // both in sixths, then added: 1/2 = 3/6, 1/3 = 2/6, 3 + 2 = 5
  if (form.startsWith('ongelijk-')) {
    const [first, second, common] = denominatorsOf(form as UnlikeFractionForm);
    const answer = operation === '-' ? num1 - num2 : num1 + num2;
    return `${num1 * first / common}/${first} = ${num1}/${common} → ${num2 * second / common}/${second} = ${num2}/${common} → `
      + `${num1} ${sign} ${num2} = ${answer}`;
  }
  // ⅔ × 12: a third of 12 is 4, two thirds 2 × 4
  if (form.startsWith('keer-')) {
    const parts = lastNumberOf(form);
    return `${num1 * parts} : ${parts} = ${num1} → ${num2} × ${num1} = ${num1 * num2}`;
  }
  // a = 3 × b + 4 with b = 5: 3 × 5 first, then + 4
  if (form.startsWith('formule-')) {
    const times = lastNumberOf(form);
    return `${times} × ${num1 / times} = ${num1} → ${num1} + ${num2} = ${num1 + num2}`;
  }
  // a = 3, b = 5: 3² + 5² = 34, √34 = 5,83…, and that to one decimal is 5,8. The root with both its
  // figures and the answer with its one: √13 = 3,60… → 3,6, √145 = 12,04… → 12,0 (2026-12-04)
  if (form === 'schuine-zijde') {
    const [a, b] = roundedSides(num1);
    return `${a}² + ${b}² = ${a * a} + ${b * b} = ${a * a + b * b} → √${a * a + b * b} = ${twoDecimals(num1, point)}…`
      + ` → ${oneDecimal(roundTo(num1, num2), point)}`;
  }
  // 3,47 op 1 decimaal: the figure after the first decimal, 7; 5 or more goes up. A 9 that goes up
  // carries over the comma, written out as the teacher does, 24,9 + 0,1 = 25,0: the step a child
  // writes 24,10 for (2026-12-04)
  if (form === 'afronden-decimaal') {
    const figure = num1 % 10;
    const rounded = roundTo(num1, num2);
    const carried = num1 % 100 >= 95 ? `${oneDecimal(rounded - 10, point)} + 0${point}1 = ` : '';
    return `${decimal(num1, 2, point)}: ${figure} ${figure >= 5 ? '≥' : '<'} 5 → ${carried}${oneDecimal(rounded, point)}`;
  }
  return klas2WorkedStep(form, num1, num2) || klas34WorkedStep(form, num1, num2, point);
}

/**
 * One way to the answer of a written form, shown with the answer after two
 * tries (worked-step.ts says why only then). Each is the fact the form is
 * taught through: aanvullen and splitsen are taking away in disguise, a
 * double is the number twice, a half is the number that doubles back, and
 * a quarter of 20 is 20 shared out in four.
 * Undefined for a plain sum, which worked-step.ts handles.
 */
export function formWorkedStep(form: SumForm | undefined, num1: number, num2: number,
                               operation = '+', point = ',', words: StepWords = DUTCH_STEP_WORDS): string | undefined {
  // A clock is said before it is written, and said in the child's own language: half 9, half past 8,
  // las 8 y media, all 8:30. Never through the big hand's fives, a × before groep 4 has the tables (2026-12-03)
  if (form === 'klok' || form === 'klok-zet') {
    const { said, sum } = saidTime(num1 / 100, num2, words.language || 'nl');
    return [said, sum, clockTime(num1, num2)].filter(Boolean).join(' → ');
  }
  const line = dutchWorkedStep(form, num1, num2, operation, point);
  // The lines are written with the Dutch words; the card says its own, so the line does too
  return line && line.replace(/% van /g, `% ${words.of} `).replace(/ of x = /g, ` ${words.or} x = `);
}

/**
 * The handy percentages a percentage is made of, as groep 8 learns it: 65% is 50%, 10% and 5%; 95% is
 * all of it less 5%; 42% is 40% and 2%; 49% is 50% less 1%. Plus or minus each, from nothing or from
 * all (100). Only parts that come out whole for the amounts asked: 10% of a ten, 5% and 25% of a
 * twenty, any percentage of a hundred.
 */
const HANDY_PERCENTS: { [percent: number]: { from: 0 | 100; parts: number[] } } = {
  15: { from: 0, parts: [10, 5] }, 35: { from: 0, parts: [25, 10] }, 45: { from: 0, parts: [50, -5] },
  55: { from: 0, parts: [50, 5] }, 60: { from: 0, parts: [50, 10] }, 65: { from: 0, parts: [50, 10, 5] },
  70: { from: 0, parts: [50, 10, 10] }, 75: { from: 0, parts: [50, 25] }, 80: { from: 100, parts: [-10, -10] },
  85: { from: 100, parts: [-10, -5] }, 90: { from: 100, parts: [-10] }, 95: { from: 100, parts: [-5] }
};

function percentSteps(whole: number, percent: number): string {
  const of = (part: number) => whole * part / 100;
  const answer = of(percent);
  // 30% and 40% are three and four times 10%; 2% to 9% that many times 1%: a table fact
  if (percent < 10 || percent === 30 || percent === 40) {
    const unit = percent < 10 ? 1 : 10;
    return `${unit}% van ${whole} = ${of(unit)} → ${percent / unit} × ${of(unit)} = ${answer}`;
  }
  let handy = HANDY_PERCENTS[percent];
  if (!handy) {
    // 42%: the tens and the ones, 40% and 2%. 49%: the next ten less 1%; 98%: all of it less 2%
    const ones = percent % 10;
    handy = ones >= 8
      ? (percent > 90 ? { from: 100, parts: [ones - 10] } : { from: 0, parts: [percent + 10 - ones, ones - 10] })
      : { from: 0, parts: [percent - ones, ones] };
  }
  const shown = handy.parts.map(Math.abs).filter((part, i, all) => all.indexOf(part) === i);
  const steps = shown.map(part => `${part}% van ${whole} = ${of(part)}`);
  const terms = handy.parts.map((part, i) =>
    `${i || handy.from ? (part < 0 ? ' \u2212 ' : ' + ') : ''}${of(Math.abs(part))}`).join('');
  steps.push(`${handy.from ? whole : ''}${terms} = ${answer}`);
  return steps.join(' → ');
}

/** A number's figures that are not nought, each at its place: 691 is 600, 90 and 1. */
function placeValues(value: number): number[] {
  const figures = String(value);
  return figures.split('').map((figure, at) => Number(figure) * 10 ** (figures.length - 1 - at)).filter(part => part > 0);
}

/**
 * A comma number times a whole number, as groep 7 splits it (2026-12-01): every figure on its own,
 * then put together. 6,9 × 6 as 6 × 6 = 36, 0,9 × 6 = 5,4 and 36 + 5,4; 6,91 × 10 the same, a step
 * for each figure. A one in the ones is one group more, never 1 × 6: 1,1 × 6 is 0,1 × 6 and 6 + 0,6.
 * A quarter is known from money, four of them make 1: 4,25 × 4 as 4 × 4 and 0,25 × 4; ,75 is
 * nearly the next whole, 2,75 × 8 as 3 × 8 less 0,25 × 8. Never through 275 × 8 = 2200, a harder sum
 * with a hidden : 100. `value` is counted in the form's own unit (hundredths: 691 is 6,91).
 */
function commaTimesSteps(value: number, times: number, places: number, point: string): string {
  const one = 10 ** places;
  const shown = (counted: number) => decimal(counted, places, point);
  const quarter = one / 4;
  const answer = shown(value * times);
  if ((times === 4 || times === 8) && (value % one === quarter || value % one === 3 * quarter)) {
    // 0,25 × 8 is the quarter fact itself: ¼ of 8, as 25% van 60 is 60 : 4
    if (value === quarter) {
      return `${shown(quarter)} = ¼ → ${times} : 4 = ${answer}`;
    }
    const less = value % one === 3 * quarter;
    const wholes = Math.round((value + (less ? quarter : -quarter)) / one);
    const steps = wholes > 1 ? [`${wholes} × ${times} = ${wholes * times}`] : [];
    steps.push(`${shown(quarter)} × ${times} = ${shown(quarter * times)}`);
    steps.push(`${wholes * times} ${less ? '−' : '+'} ${shown(quarter * times)} = ${answer}`);
    return steps.join(' → ');
  }
  const parts = placeValues(value);
  const steps = parts.filter(part => part !== one).map(part => `${shown(part)} × ${times} = ${shown(part * times)}`);
  steps.push(`${parts.map(part => shown(part * times)).join(' + ')} = ${answer}`);
  return steps.join(' → ');
}

/**
 * A number shared by 10, as groep 7 splits it (2026-12-01): every figure a place along on its own,
 * then put together. 26 : 10 as 20 : 10 = 2, 6 : 10 = 0,6 and 2 + 0,6; 9,8 : 10 as 9 : 10 and 0,8 : 10.
 * Never read back from the answer (0,98 × 10 = 9,8). A single figure has nothing to split: a tenth is
 * one shared by ten, and 7 : 10 is seven of them. `value` is counted in the form's own unit.
 */
function commaShareSteps(value: number, by: number, places: number, point: string): string {
  const one = 10 ** places;
  const shown = (counted: number) => decimal(counted, places, point);
  const parts = placeValues(value);
  if (parts.length === 1) {
    return `1 : ${by} = ${shown(one / by)} → ${shown(value)} × ${shown(one / by)} = ${shown(value / by)}`;
  }
  const steps = parts.map(part => `${shown(part)} : ${by} = ${shown(part / by)}`);
  steps.push(`${parts.map(part => shown(part / by)).join(' + ')} = ${shown(value / by)}`);
  return steps.join(' → ');
}

/**
 * The words a worked line says, in the child's language: "van" in 10% van 460, "of" in x = 4 of x = 7,
 * and the language a clock is said in (2026-12-03), Dutch when not given: "half 9" is 8:30.
 */
export interface StepWords {
  of: string;
  or: string;
  language?: Language;
}

export const DUTCH_STEP_WORDS: StepWords = { of: 'van', or: 'of', language: 'nl' };

function dutchWorkedStep(form: SumForm | undefined, num1: number, num2: number,
                         operation: string, point: string): string | undefined {
  const klas = form ? klasWorkedStep(form, num1, num2, operation, point) : undefined;
  if (klas) {
    return klas;
  }
  switch (form) {
    case 'aanvullen':
    case 'splitsen':
      return `${num1} − ${num2} = ${num1 - num2}`;
    // Past 10, a double is split in tens and ones, as groep 4 and 5 do: dubbel 39 is dubbel 30 and
    // dubbel 9 (2026-11-24). A whole number of tens, and the doubles to 10, are the fact itself
    case 'dubbel': {
      const [tens, ones] = [num1 - num1 % 10, num1 % 10];
      if (num1 <= 10 || !ones) {
        return `${num1} + ${num1} = ${num1 * 2}`;
      }
      return `${tens} + ${tens} = ${tens * 2} → ${ones} + ${ones} = ${ones * 2} → ${tens * 2} + ${ones * 2} = ${num1 * 2}`;
    }
    // Past 20, a half is split where both parts halve: the most tens that come in twos, and the rest
    // under 20. 56 as 40 and 16; 30 as 20 and 10. To 20, and a whole number of tens that halves
    // (60), it is the double it undoes: 8 + 8 = 16
    case 'helft': {
      const even = num1 - num1 % 20;
      const rest = num1 - even;
      if (num1 <= 20 || !rest || !even) {
        return `${num1 / 2} + ${num1 / 2} = ${num1}`;
      }
      return `${even} : 2 = ${even / 2} → ${rest} : 2 = ${rest / 2} → ${even / 2} + ${rest / 2} = ${num1 / 2}`;
    }
    // ¼ van 20: share 20 out in 4
    case 'deel':
      return `${num1} : ${num2} = ${num1 / num2}`;
    // 23 : 4: four fives is 20, and 3 is left
    case 'rest': {
      const quotient = Math.floor(num1 / num2);
      return `${num2} × ${quotient} = ${num2 * quotient} → ${num1} − ${num2 * quotient} = ${num1 % num2}`;
    }
    // 347 op tientallen: look at the figure after the tens, 7; 5 or more goes up. 347: 7 ≥ 5 → 350
    case 'afronden': {
      const figure = Math.floor(num1 / (num2 / 10)) % 10;
      return `${grouped(num1)}: ${figure} ${figure >= 5 ? '≥' : '<'} 5 → ${grouped(roundTo(num1, num2))}`;
    }
    // ¾ van 20: a quarter is 20 : 4 = 5, three quarters three fives
    case 'van-3':
    case 'van-4':
    case 'van-5':
    case 'van-6':
    case 'van-8': {
      const parts = denominatorOf(form);
      return `${num1 * parts} : ${parts} = ${num1} → ${num2} × ${num1} = ${num1 * num2}`;
    }
    // ¾ = ?/12: the 4 became 12 by times 3, so the 3 does too
    case 'gelijk-2':
    case 'gelijk-3':
    case 'gelijk-4':
    case 'gelijk-5': {
      const under = denominatorOf(form);
      return `${under} × ${num2} = ${under * num2} → ${num1} × ${num2} = ${num1 * num2}`;
    }
    // On the number line, as groep 6 adds and takes away tenths (2026-12-05): the wholes jump first, then
    // the tenths, over the whole they pass as groep 4 went over the ten. 4,6 + 4,8 as 4,6 + 4 = 8,6 →
    // 8,6 + 0,4 = 9 → 9 + 0,4 = 9,4, never through 46 + 48 = 94, a × 10 it does not say. With no wholes to
    // jump, the tenths go first and the whole after (8,9 − 0,1: 0,9 − 0,1 = 0,8 → 8 + 0,8); 4,3 − 0,3 splits
    // 4,3 into 4 + 0,3; two numbers under one are still counted in tenths: 3 + 4 = 7 → 0,3 + 0,4 = 0,7
    case 'tienden': {
      const minus = operation === '-';
      const sign = minus ? '−' : '+';
      const answer = minus ? num1 - num2 : num1 + num2;
      const written = (value: number) => tenths(value, point);
      const jump = (from: number, to: number) => `${written(from)} ${sign} ${written(Math.abs(to - from))} = ${written(to)}`;
      const [wholes, tenthsToGo] = [num2 - num2 % 10, num2 % 10];
      const at = minus ? num1 - wholes : num1 + wholes;
      const [whole, tenthsAt] = [at - at % 10, at % 10];
      const steps = wholes ? [jump(num1, at)] : [];
      if (minus ? tenthsToGo > tenthsAt : tenthsAt + tenthsToGo > 10) {
        const bridge = minus ? whole : whole + 10;
        steps.push(jump(at, bridge), jump(bridge, answer));
      } else if (wholes) {
        steps.push(jump(at, answer));
      } else if (minus && tenthsToGo === tenthsAt) {
        steps.push(`${written(at)} = ${whole / 10} + ${written(tenthsAt)}`, jump(at, answer));
      } else if (whole) {
        const left = minus ? tenthsAt - tenthsToGo : tenthsAt + tenthsToGo;
        steps.push(jump(tenthsAt, left), `${whole / 10} + ${written(left)} = ${written(answer)}`);
      } else {
        steps.push(`${num1} + ${num2} = ${answer}`, jump(num1, answer));
      }
      return steps.join(' → ');
    }
    // 3,45 × 100 a ten at a time; 2,5 × 4, 6,91 × 10 and 9,8 : 10 split into their places
    case 'komma-2':
    case 'komma-3': {
      const places = placesOf(form);
      // Times or shared by 100 or 1000 (2026-11-27): a ten at a time, every figure a place along each
      // time, as groep 7 shifts it. 3,45 × 100 as 3,45 × 10 = 34,5 and 34,5 × 10 = 345, never through
      // 345 × 100
      if (num2 === 100 || num2 === 1000) {
        const sign = operation === '/' ? ':' : '×';
        const steps: string[] = [];
        let at = num1;
        for (let unit = 10; unit <= num2; unit *= 10) {
          const next = operation === '/' ? at / 10 : at * 10;
          steps.push(`${decimal(at, places, point)} ${sign} 10 = ${decimal(next, places, point)}`);
          at = next;
        }
        return steps.join(' → ');
      }
      return operation === '/' ? commaShareSteps(num1, num2, places, point) : commaTimesSteps(num1, num2, places, point);
    }
    // 2,5 km: one kilometre is 1000 m, so 2,5 is 2,5 thousands
    case 'komma-km-m':
    case 'komma-kg-g':
    case 'komma-l-dl':
    case 'komma-m-cm': {
      const measure = DECIMAL_MEASURES[form];
      return `1 ${measure.from} = ${measure.factor} ${measure.to} → ${tenths(num1, point)} × ${measure.factor} = ${tenths(num1 * num2, point)}`;
    }
    // 25% is a quarter, so 25% van 60 is 60 shared out in four
    case 'procent-50':
    case 'procent-25':
    case 'procent-10':
      return `${percentOf(form)}% = ${FRACTIONS[`1/${num2}`]} → ${num1} : ${num2} = ${num1 / num2}`;
    // 2/8 + 3/8: count in eighths, 2 + 3 = 5 eighths
    case 'gelijknamig-4':
    case 'gelijknamig-5':
    case 'gelijknamig-6':
    case 'gelijknamig-8':
    case 'gelijknamig-10':
    case 'gelijknamig-12': {
      const under = denominatorOf(form);
      const answer = operation === '-' ? num1 - num2 : num1 + num2;
      const sign = operation === '-' ? '−' : '+';
      return `${num1} ${sign} ${num2} = ${answer} → ${num1}/${under} ${sign} ${num2}/${under} = ${answer}/${under}`;
    }
    // ¾ is 75 hundredths: a quarter is 25 of them
    case 'breuk-komma':
      return `${FRACTIONS[`${num2}/${100 / num1}`]} = ${num1 * num2}/100 → ${decimal(num1 * num2, 2, point)}`;
    // 3 pakken €6: one pak is 6 : 3 = 2, so 7 pakken 7 × 2
    case 'verhouding-2':
    case 'verhouding-3':
    case 'verhouding-4':
    case 'verhouding-5': {
      const packs = packsOf(form);
      return `${packs * num2} : ${packs} = ${num2} → ${num1} × ${num2} = ${num1 * num2}`;
    }
    // 20% is a fifth: 45 : 5 = 9 off, so 45 − 9 is paid. Two steps, so the line fits a phone
    case 'korting-10':
    case 'korting-20':
    case 'korting-25':
    case 'korting-50': {
      const parts = 100 / percentOf(form);
      return `${num1} : ${parts} = ${num2} → ${num1} − ${num2} = ${num1 - num2}`;
    }
    // 15% van 60: 10% and 5% of it, added. Through the handy percentages school builds every other one
    // from (2026-11-29): it was "5% van 280 = 14 → 13 × 14 = 182", a sum harder than the question
    case 'procent-via-10':
    case 'procent-via-5':
    case 'procent-via-1':
      return percentSteps(num1 * 100 / stepOf(form), stepOf(form) * num2);
    // 57 van 190: through a handy part of the whole, the biggest of a quarter, a fifth, 10% and 5% that
    // the percentage is a whole number of. 10% of 190 is 19, and 57 is three of those: 30%. It was
    // "57 × 100 = 5700 → 5700 : 190 = 30", a sharing as hard as the question
    case 'welk-procent': {
      const [part, percent] = [num1 / 100, num1 / num2];
      const unit = [25, 20, 10, 5].find(each => percent % each === 0 && Number.isInteger(num2 * each / 100));
      if (!unit) {
        return `${part} × 100 = ${num1} → ${num1} : ${num2} = ${percent}`;
      }
      const amount = num2 * unit / 100;
      const times = percent / unit;
      // 18 van 72: the part is the handy part itself, 72 in four
      if (times === 1) {
        return `${num2} : ${100 / unit} = ${amount} → ${unit}%`;
      }
      // 3 van 20: 5% of 20 is 1, so the 3 is three of them as it stands; sharing by 1 says nothing
      const count = amount === 1 ? '' : `${part} : ${amount} = ${times} → `;
      return `${unit}% van ${num2} = ${amount} → ${count}${times} × ${unit}% = ${percent}%`;
    }
    // 1 : 500: one centimetre on the map is 500 cm, 5 m, in real life
    case 'schaal-100':
    case 'schaal-200':
    case 'schaal-500':
    case 'schaal-1000':
      // 1 : 100: a centimetre is a metre, so 12 cm is 12 m, not 12 × 1
      return num2 === 1 ? `1 cm = 1 m → ${num1} cm = ${num1} m` : `1 cm = ${num2} m → ${num1} × ${num2} = ${num1 * num2}`;
    // the mean: add them all up, then share the total by how many there are
    case 'gemiddelde-3':
    case 'gemiddelde-4':
      return `${meanList(num1, num2).join(' + ')} = ${num1} → ${num1} : ${num2} = ${num1 / num2}`;
    // a box: the bottom first, length times width, then that many times the height
    case 'inhoud-2':
    case 'inhoud-4':
    case 'inhoud-5':
    case 'inhoud-10': {
      const length = lengthOf(form);
      return `${length} × ${num1 / length} = ${num1} → ${num1} × ${num2} = ${num1 * num2}`;
    }
    // 2 m³: a cubic metre holds 1000 litres
    case 'm3-l':
    case 'l-cm3': {
      const measure = VOLUME_MEASURES[form];
      return `1 ${measure.from} = ${measure.factor} ${measure.to} → ${num1} × ${measure.factor} = ${num1 * num2}`;
    }
    // From the nearest mark with a number on it: 50 − 3 = 47 on a line of ones from 40 to 50. Past ones,
    // a jump a streepje, as the workbook draws the arcs (2026-12-02): 100 − 10 − 10 − 10 = 70, true read
    // left to right; "100 − 3 × 10" read so is 970, with a × groep 3 has not learnt. In the card's own
    // decimal sign: 4 − 0.1 − 0.1 − 0.1 = 3.7 in English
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
      const line = numberLine(form, num1, num2);
      const from = line.labelled.reduce((best, mark) => Math.abs(mark - line.arrow) < Math.abs(best - line.arrow) ? mark : best);
      const count = Math.abs(line.arrow - from);
      const jump = ` ${line.arrow > from ? '+' : '\u2212'} `;
      const stepText = line.places ? decimal(line.step, line.places, point) : grouped(line.step);
      const jumps = line.step === 1 && !line.places ? String(count) : Array(count).fill(stepText).join(jump);
      return `${lineValue(line, markValue(line, from), point)}${jump}${jumps} = ${lineValue(line, markValue(line, line.arrow), point)}`;
    }
    // 9:45 to 11:20 on the time line as groep 7 and 8 draw it: the stops, which are the start, each whole hour
    // and the end, then the jumps between them added, a whole hour a jump of 60. It was "9:45 → 10:00 = 15 →
    // 10:00 → 11:20 = 80 → 15 + 80 = 95" (2026-12-11): the card splits a line at every arrow, so its parts read
    // "→ 10:00 = 15", a time that "is" a number, and the 60 of each hour was hidden inside the 80
    case 'tijdsduur': {
      const stops = [num2];
      for (let hour = Math.floor(num2 / 60) * 60 + 60; hour < num1; hour += 60) {
        stops.push(hour);
      }
      stops.push(num1);
      const jumps = stops.slice(1).map((stop, i) => stop - stops[i]);
      return `${stops.map(clock).join(' → ')} → ${jumps.join(' + ')} = ${num1 - num2}`;
    }
    // 60 km per uur for 2,5 uur: two whole hours, 2 × 60, and half an hour more, half of 60
    case 'snelheid': {
      const [hours, speed] = [Math.floor(num1 / 2), num2 * 2];
      if (num1 % 2 === 0) {
        return `${hours} × ${speed} = ${num1 * num2}`;
      }
      if (!hours) {
        return `${speed} : 2 = ${num2}`;
      }
      // an hour and a half: one hour is the speed itself, so the step is the half, not 1 × 60
      const whole = hours === 1 ? `${speed} : 2 = ${num2}` : `${hours} × ${speed} = ${hours * speed}`;
      return `${whole} → ${hours * speed} + ${num2} = ${num1 * num2}`;
    }
    // −3° to 5° on the thermometer: the stops, from, nought and to, then the two jumps added. It was "−3° → 0° = 3 →
    // 0° → 5° = 5 → 3 + 5 = 8" (2026-12-11), whose parts on the card read "→ 5° = 5"
    case 'temperatuur-op':
    case 'temperatuur-af': {
      const [from, to] = form === 'temperatuur-op' ? [-num2, num1] : [num1, -num2];
      return `${degrees(from)} → 0° → ${degrees(to)} → ${Math.abs(from)} + ${Math.abs(to)} = ${num1 + num2}`;
    }
    // a rectangle's area is its length times its width
    case 'oppervlakte':
      return `${num1} × ${num2} = ${num1 * num2}`;
    // 3 m: one metre is 100 cm, so three is three hundreds
    case 'm-cm':
    case 'km-m':
    case 'kg-g':
    case 'uur-min': {
      const measure = MEASURES[form];
      return `1 ${measure.from} = ${measure.factor} ${measure.to} → ${num1} × ${measure.factor} = ${num1 * num2}`;
    }
    default:
      return undefined;
  }
}
