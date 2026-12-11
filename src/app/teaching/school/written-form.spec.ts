import { Language } from '../../services/language.service';
import { SUM_FORMS, SumForm, UnlikeFractionForm, denominatorsOf, placesOf, readForm } from '../../question/sum-form';
import { CURRICULUM, Moment, Random, SchoolSum, TOPICS, schoolSum } from './groep';
import {
  FormWords, ROUNDED_SIDES, StepWords, SumLayout, clock, clockTime, decimal, degrees, formWorkedStep, grouped, meanList, oneDecimal, roundTo,
  roundsToOneDecimal, signed, sumLayout, tenths, twoDecimals, typedDecimal, typedTenths
} from './written-form';

const WORDS: FormWords = { double: 'dubbel', half: 'de helft van', of: 'van', remainder: 'rest', hours: 'uur', minutes: 'minuten',
  toTens: 'Rond af op tientallen', toHundreds: 'Rond af op honderdtallen', area: 'Oppervlakte van de rechthoek', point: ',',
  toThousands: 'Rond af op duizendtallen', packs: 'pakken', cost: 'kosten', discount: 'korting: wat betaal je?',
  scale: 'Schaal', mean: 'Wat is het gemiddelde?', minutesBetween: 'Hoeveel minuten?',
  degreesBetween: 'Hoeveel graden verschil?', perHour: 'per uur', volume: 'Inhoud in cm³',
  toOneDecimal: 'Rond af op 1 decimaal', hypotenuse: 'Rechthoekige driehoek: de schuine zijde?',
  triangleArea: 'Oppervlakte van de driehoek', largestX: 'grootste x =', totalFactor: 'De groeifactor in totaal?' };

/** A number as written in Dutch, 3,45 or 72, read in thousandths: 3450, 72000. NaN past three figures after the comma. */
function thousandths(text: string): number {
  const [whole, part = ''] = text.split(',');
  return part.length > 3 ? NaN : Number(whole) * 1000 + Number(part.padEnd(3, '0'));
}


/** A fraction character read as its numerator and denominator, as a child reads ¾ as 3 over 4. */
const GLYPHS: { [glyph: string]: [number, number] } = {
  '½': [1, 2], '⅓': [1, 3], '⅔': [2, 3], '¼': [1, 4], '¾': [3, 4], '⅕': [1, 5], '⅖': [2, 5], '⅗': [3, 5], '⅘': [4, 5],
  '⅙': [1, 6], '⅚': [5, 6], '⅛': [1, 8], '⅜': [3, 8], '⅝': [5, 8], '⅞': [7, 8], '⅒': [1, 10]
};
const GLYPH = `(${Object.keys(GLYPHS).join('|')})`;

function seeded(seed: number): Random {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The answer the kept sum gives: what the child is marked against. */
function answer(sum: { num1: number; num2: number; operation: string }): number {
  switch (sum.operation) {
    case '+': return sum.num1 + sum.num2;
    case '-': return sum.num1 - sum.num2;
    case '*': return sum.num1 * sum.num2;
    case '%': return sum.num1 % sum.num2;
    // the multiple of num2 nearest by distance, halfway going up
    case '≈': {
      const down = sum.num1 - sum.num1 % sum.num2;
      return sum.num1 - down < down + sum.num2 - sum.num1 ? down : down + sum.num2;
    }
    default: return sum.num1 / sum.num2;
  }
}

/** The sum as a child reads it off the card, with the box shown as "?". */
function read(layout: SumLayout): string {
  return [...layout.before.map(part => part.text), '?', ...layout.after.map(part => part.text)].join(' ');
}

/** The sum with a number in its box: the last "?", since a heading can ask a question of its own (wat betaal je?). */
function fill(written: string, value: number | string): string {
  const at = written.lastIndexOf('?');
  return written.slice(0, at) + String(value) + written.slice(at + 1);
}

/**
 * Is the written sum true with this number in the box? Read the way a child
 * would check it: "dubbel 7 = 14", "7 + 3 = 10", "8 = 5 + 3".
 */
function holds(written: string, filled: number | string): boolean {
  const text = written.includes('?') ? fill(written, filled) : written;  // a worked step comes filled in
  // Klas 3 and 4, read as their own sums before anything more general
  const klas = klasHolds(text);
  if (klas !== undefined) {
    return klas;
  }
  const double = text.match(/^dubbel (\d+) = (\d+)$/);
  if (double) {
    return 2 * +double[1] === +double[2];
  }
  const half = text.match(/^de helft van (\d+) = (\d+)$/);
  if (half) {
    return +half[1] === 2 * +half[2];
  }
  const rest = text.match(/^(\d+) : (\d+) = (\d+) rest (\d+)$/);
  if (rest) {
    const [whole, parts, times, left] = rest.slice(1).map(Number);
    return whole === parts * times + left && left < parts;
  }
  const measure = text.match(/^(\d+(?:,\d)?) (m|km|kg|l|m³|uur|h) = (\d+) (cm|m|g|dl|l|cm³|minuten|min)$/);
  if (measure) {
    const per: { [unit: string]: number } = {
      'm cm': 100, 'km m': 1000, 'kg g': 1000, 'l dl': 10, 'uur minuten': 60, 'h min': 60, 'm³ l': 1000, 'l cm³': 1000
    };
    return per[`${measure[2]} ${measure[4]}`] * thousandths(measure[1]) === 1000 * +measure[3];
  }
  // Rond af op tientallen: 347 ≈ 350. A ten, and no ten nearer; halfway (345) goes up
  const rounded = text.match(/^Rond af op (tientallen|honderdtallen|duizendtallen) ([\d\u202f]+) ≈ (\d+)$/);
  if (rounded) {
    const to = ({ tientallen: 10, honderdtallen: 100, duizendtallen: 1000 } as { [place: string]: number })[rounded[1]];
    const [n, filled] = [+rounded[2].replace(/\u202f/g, ''), +rounded[3]];
    const distance = Math.abs(n - filled);
    return filled % to === 0 && (distance < to / 2 || (distance === to / 2 && filled > n));
  }
  // ¾ van 20 = 15: three of the four equal parts of 20
  const fractionOf = text.match(new RegExp(`^${GLYPH} van (\\d+) = (\\d+)$`));
  if (fractionOf) {
    const [top, bottom] = GLYPHS[fractionOf[1]];
    return +fractionOf[2] % bottom === 0 && +fractionOf[2] / bottom * top === +fractionOf[3];
  }
  // ¾ = 9 / 12: the same part of a whole
  const equal = text.match(new RegExp(`^${GLYPH} = (\\d+) / (\\d+)$`));
  if (equal) {
    const [top, bottom] = GLYPHS[equal[1]];
    return top * +equal[3] === +equal[2] * bottom;
  }
  // 60 + 9 + 0,1 = 69,1: the places of a comma number put back together, read in thousandths
  const places = text.match(/^([\d,]+(?: [+−] [\d,]+){2,}) = ([\d,]+)$/);
  if (places && /,/.test(text)) {
    const terms = places[1].split(' ');
    let total = thousandths(terms[0]);
    for (let i = 1; i < terms.length; i += 2) {
      total += terms[i] === '+' ? thousandths(terms[i + 1]) : -thousandths(terms[i + 1]);
    }
    return total === thousandths(places[2]);
  }
  // 1,5 + 2,7 = 4,2, 3,45 × 100 = 345, 72 : 100 = 0,72: read in thousandths; the number after × or : is whole
  const decimal = text.match(/^([\d,]+) ([+−×:]) ([\d,]+) = ([\d,]+)$/);
  if (decimal && /,/.test(text)) {
    const [a, result] = [decimal[1], decimal[4]].map(thousandths);
    const sign = decimal[2];
    if (sign === '+' || sign === '−') {
      return (sign === '+' ? a + thousandths(decimal[3]) : a - thousandths(decimal[3])) === result;
    }
    const by = /,/.test(decimal[3]) ? NaN : +decimal[3];
    return sign === '×' ? a * by === result : a === result * by;
  }
  // 2/8 + 3/8 = 5 / 8: the parts added, each part the same size; 1/2 + 1/4 would be 3/4
  const fractions = text.match(/^(\d+)\/(\d+) ([+−]) (\d+)\/(\d+) = (\d+) ?\/ ?(\d+)$/);
  if (fractions) {
    const [a, n, b, m, c, under] = [1, 2, 4, 5, 6, 7].map(i => +fractions[i]);
    return (fractions[3] === '+' ? a * m + b * n : a * m - b * n) * under === c * n * m;
  }
  // 0,25 = ¼, read the other way round as ¾ = 0,75 is below
  const asGlyph = text.match(new RegExp(`^([\\d,]+) = ${GLYPH}$`));
  if (asGlyph) {
    const [top, bottom] = GLYPHS[asGlyph[2]];
    return top * 1000 === thousandths(asGlyph[1]) * bottom;
  }
  // ¾ = 0,75: the same part of a whole, read in thousandths
  const asDecimal = text.match(new RegExp(`^${GLYPH} = ([\\d,]+)$`));
  if (asDecimal) {
    const [top, bottom] = GLYPHS[asDecimal[1]];
    return top * 1000 === thousandths(asDecimal[2]) * bottom;
  }
  // 3 pakken kosten €6, 7 pakken = € 14: every pak costs the same
  const ratio = text.match(/^(\d+) pakken kosten €(\d+) (\d+) pakken = € (\d+)$/);
  if (ratio) {
    const [packs, price, asked, paid] = ratio.slice(1).map(Number);
    return price * asked === paid * packs;
  }
  // 20% korting: € 45 → € 36: the price less a fifth of it
  const discount = text.match(/^(\d+)% korting: wat betaal je\? € (\d+) → € (\d+)$/);
  if (discount) {
    const [off, price, paid] = discount.slice(1).map(Number);
    return 100 * paid === price * (100 - off);
  }
  // −3 + 8 = 5, −24 : −3 = 8: numbers below nought, with a real minus or a typed one
  const negative = text.match(/^([−-]?\d+) ([+−×:]) ([−-]?\d+) = ([−-]?\d+)$/);
  if (negative && /[−-]\d/.test(text)) {
    const [a, b, c] = [negative[1], negative[3], negative[4]].map(n => Number(n.replace('−', '-')));
    const sign = negative[2];
    return (sign === '+' ? a + b : sign === '−' ? a - b : sign === '×' ? a * b : a / b) === c;
  }
  // 3 + 4 × 5 = 23: times first
  const precedence = text.match(/^(\d+) ([+−]) (\d+) × (\d+) = (\d+)$/);
  if (precedence) {
    const [a, b, c, d] = [1, 3, 4, 5].map(i => +precedence[i]);
    return (precedence[2] === '+' ? a + b * c : a - b * c) === d;
  }
  // (3 + 4) × 5 = 35: the brackets first
  const brackets = text.match(/^\((\d+) \+ (\d+)\) × (\d+) = (\d+)$/);
  if (brackets) {
    return (+brackets[1] + +brackets[2]) * +brackets[3] === +brackets[4];
  }
  // ⅔ × 12 = 8
  const timesFraction = text.match(new RegExp(`^${GLYPH} × (\\d+) = (\\d+)$`));
  if (timesFraction) {
    const [top, bottom] = GLYPHS[timesFraction[1]];
    return +timesFraction[2] * top === +timesFraction[3] * bottom;
  }
  // a = 3 × b + 4 b = 5 → a = 19
  const formula = text.match(/^a = (\d+) × b \+ (\d+) b = (\d+) → a = (\d+)$/);
  if (formula) {
    return +formula[1] * +formula[3] + +formula[2] === +formula[4];
  }
  // Rond af op 1 decimaal 3,47 ≈ 3,5: a tenth, and no tenth nearer; halfway goes up. Written with its one
  // decimal, the nought too: 24,98 ≈ 25,0 (2026-12-04)
  const toOneDecimal = text.match(/^Rond af op 1 decimaal ([\d,]+) ≈ (\d+,\d)$/);
  if (toOneDecimal) {
    const [n, filled] = [thousandths(toOneDecimal[1]), thousandths(toOneDecimal[2])];
    const distance = Math.abs(n - filled);
    return filled % 100 === 0 && (distance < 50 || (distance === 50 && filled > n));
  }
  // 2³ = 8: the number that many times
  const power = text.match(/^(\d+)([²³⁴⁵]) = (\d+)$/);
  if (power) {
    return (+power[1]) ** ('²³⁴⁵'.indexOf(power[2]) + 2) === +power[3];
  }
  // √144 = 12: the number that times itself is 144
  const root = text.match(/^√(\d+) = (\d+)$/);
  if (root) {
    return +root[2] * +root[2] === +root[1];
  }
  // 3x + 5 = 20 → x = 5: put back in, it is true
  const equation = text.match(/^(\d*)x \+ (\d+) = (\d+) x = (\d+)$/);
  if (equation) {
    return (+(equation[1] || 1)) * +equation[4] + +equation[2] === +equation[3];
  }
  // x = 2 3(x + 4) = 18
  const fillIn = text.match(/^x = (\d+) (\d+)\(x \+ (\d+)\) = (\d+)$/);
  if (fillIn) {
    return +fillIn[2] * (+fillIn[1] + +fillIn[3]) === +fillIn[4];
  }
  // € 80 + 15% = € 92
  const change = text.match(/^€ (\d+) ([+−]) (\d+)% = € (\d+)$/);
  if (change) {
    const [price, percent, paid] = [+change[1], +change[3], +change[4]];
    return 100 * paid === price * (change[2] === '+' ? 100 + percent : 100 - percent);
  }
  // Rechthoekige driehoek: de schuine zijde? a = 3 b = 5 ≈ 5,8: √34 is 5,83, to one decimal, and no other
  const side = text.match(/^Rechthoekige driehoek: de schuine zijde\? a = (\d+) b = (\d+) ≈ (\d+),(\d)$/);
  if (side) {
    // written with its one decimal, the nought too: √145 = 12,04… is 12,0, never 12 (2026-12-04)
    const tenths = 10 * +side[3] + +side[4];
    return Math.abs(10 * Math.sqrt((+side[1]) ** 2 + (+side[2]) ** 2) - tenths) <= 0.5;
  }
  if (/schuine zijde\? a = \d+ b = \d+ ≈/.test(text)) {
    return false;
  }
  // Rechthoekige driehoek: de schuine zijde? a = 6 b = 8 → c = 10
  const pythagoras = text.match(/^Rechthoekige driehoek: de schuine zijde\? a = (\d+) b = (\d+) → (\d+)$/);
  if (pythagoras) {
    return (+pythagoras[1]) ** 2 + (+pythagoras[2]) ** 2 === (+pythagoras[3]) ** 2;
  }
  // Oppervlakte van de driehoek ½ × 10 × 6 = 30
  const triangle = text.match(/^Oppervlakte van de driehoek ½ × (\d+) × (\d+) = (\d+)$/);
  if (triangle) {
    return +triangle[1] * +triangle[2] === 2 * +triangle[3];
  }
  // 10 × 5 × 4 = 200 cm³: a box's volume
  const volume = text.match(/^(?:Inhoud in cm³ )?(\d+) × (\d+) × (\d+) = (\d+)$/);
  if (volume) {
    return +volume[1] * +volume[2] * +volume[3] === +volume[4];
  }
  // Hoeveel minuten? 9:45 → 11:20 = 95: as a clock counts them
  const span = text.match(/^Hoeveel minuten\? (\d+):(\d\d) → (\d+):(\d\d) (\d+)$/);
  if (span) {
    const [h1, m1, h2, m2, minutes] = span.slice(1).map(Number);
    return m1 < 60 && m2 < 60 && (h2 * 60 + m2) - (h1 * 60 + m1) === minutes;
  }
  // 60 km per uur 2,5 uur = 150 km: that far every hour, for that many hours
  const speed = text.match(/^(\d+) km per uur (\d+(?:,\d)?) uur = (\d+) km$/);
  if (speed) {
    return +speed[1] * thousandths(speed[2]) === 1000 * +speed[3];
  }
  // Hoeveel graden verschil? −3° → 5° = 8: the steps on a thermometer between them
  const temperature = text.match(/^Hoeveel graden verschil\? (−?)(\d+)° → (−?)(\d+)° = (\d+)$/);
  if (temperature) {
    const from = (temperature[1] ? -1 : 1) * +temperature[2];
    const to = (temperature[3] ? -1 : 1) * +temperature[4];
    return Math.abs(to - from) === +temperature[5];
  }
  // 18 van 72 = 25 %: 18 is a quarter of 72
  const whichPercent = text.match(/^(\d+) van (\d+) = (\d+) %$/);
  if (whichPercent) {
    return 100 * +whichPercent[1] === +whichPercent[3] * +whichPercent[2];
  }
  // Schaal 1 : 500 4 cm = 20 m: every centimetre on the map is 500 in real life
  const scale = text.match(/^Schaal 1 : (\d+) (\d+) cm = (\d+) m$/);
  if (scale) {
    return +scale[1] * +scale[2] === 100 * +scale[3];
  }
  // Wat is het gemiddelde? 11, 15, 10 → 12: what each would be if they were all the same
  const mean = text.match(/^Wat is het gemiddelde\? ([\d, ]+) → (\d+)$/);
  if (mean) {
    const values = mean[1].split(', ').map(Number);
    return values.reduce((sum, value) => sum + value, 0) === values.length * +mean[2];
  }
  // 25% van 60 = 15: a quarter of 60
  const percent = text.match(/^(\d+)% van (\d+) = (\d+)$/);
  if (percent) {
    return +percent[1] * +percent[2] === 100 * +percent[3];
  }
  const area = text.match(/^Oppervlakte van de rechthoek (\d+) m × (\d+) m = (\d+) m²$/);
  if (area) {
    return +area[1] * +area[2] === +area[3];
  }
  const part = text.match(/^(½|⅓|¼|⅕) van (\d+) = (\d+)$/);
  if (part) {
    return +part[2] === ({ '½': 2, '⅓': 3, '¼': 4, '⅕': 5 } as { [glyph: string]: number })[part[1]] * +part[3];
  }
  // 140 + 28 + 14 = 182, 460 − 46 − 46 = 368: the handy parts of a percentage put together
  const chain = text.match(/^(\d+(?: [+−] \d+){2,}) = (\d+)$/);
  if (chain) {
    const terms = chain[1].split(' ');
    let total = +terms[0];
    for (let i = 1; i < terms.length; i += 2) {
      total += terms[i] === '+' ? +terms[i + 1] : -terms[i + 1];
    }
    return total === +chain[2];
  }
  const sides = text.split(' = ');
  if (sides.length !== 2) {
    return false;
  }
  const value = (side: string) => {
    const [a, sign, b] = side.split(' ');
    if (sign === undefined) {
      return +a;
    }
    return sign === '+' ? +a + +b : sign === '−' ? +a - +b : sign === '×' ? +a * +b : +a / +b;  // : is sharing out
  };
  return value(sides[0]) === value(sides[1]);
}

/** A number as written, with a comma and a real or typed minus: −8, 0,04, 210. */
function value(text: string): number {
  return Number(text.replace('\u2212', '-').replace(',', '.'));
}

/** Klas 3 and 4's sums, checked as a teacher would; undefined for anything else. */
function klasHolds(text: string): boolean | undefined {
  let m: RegExpMatchArray | null;
  if ((m = text.match(/^(\d+)\(x \+ (\d+)\) = (\d+) x = (\d+)$/))) {
    return +m[1] * (+m[4] + +m[2]) === +m[3];
  }
  if ((m = text.match(/^(\d+)x = (\d*)x \+ (\d+) x = (\d+)$/))) {
    return +m[1] * +m[4] === +(m[2] || 1) * +m[4] + +m[3];
  }
  if ((m = text.match(/^x² = (\d+) {2}\(x > 0\) x = (\d+)$/))) {
    return +m[2] * +m[2] === +m[1];
  }
  if ((m = text.match(/^x² − (\d+)x \+ (\d+) = 0 grootste x = (\d+)$/))) {
    const [b, c, x] = [+m[1], +m[2], +m[3]];
    // a solution, and the larger of the two: the other is b − x, and it must be smaller
    return x * x - b * x + c === 0 && b - x < x;
  }
  if ((m = text.match(/^\(−(\d+)\)([²³⁴]) = ([−-]?\d+)$/))) {
    return (-m[1]) ** ('²³⁴'.indexOf(m[2]) + 2) === value(m[3]);
  }
  if ((m = text.match(/^−(\d+)² = ([−-]?\d+)$/))) {
    return -(+m[1] * +m[1]) === value(m[2]);
  }
  if ((m = text.match(/^([\d,]+) · 10(⁻?)([¹²³⁴⁵⁶]) = ([\d,]+)$/))) {
    const power = '¹²³⁴⁵⁶'.indexOf(m[3]) + 1;
    const exact = m[2] ? thousandths(m[1]) / 10 ** power : thousandths(m[1]) * 10 ** power;
    return exact === thousandths(m[4]);
  }
  if ((m = text.match(/^(\d+) × (\d+,\d+)(²?) = ([\d,]+)$/))) {
    const factor = thousandths(m[2]) / 1000;
    return Math.abs(+m[1] * factor ** (m[3] ? 2 : 1) - value(m[4])) < 1e-9;
  }
  if ((m = text.match(/^√(\d+) = (\d+) √(\d+)$/))) {
    return +m[2] * +m[2] * +m[3] === +m[1];
  }
  if ((m = text.match(/^(sin 30°|cos 60°|tan 45°) × (\d+) = ([\d,]+)$/))) {
    return Math.abs((m[1] === 'tan 45°' ? 1 : 0.5) * +m[2] - value(m[3])) < 1e-9;
  }
  if ((m = text.match(/^A = l × b, A = (\d+) l = (\d+) → b = (\d+)$/))) {
    return +m[2] * +m[3] === +m[1];
  }
  if ((m = text.match(/^De groeifactor in totaal\? \+(\d+)% → −(\d+)% × ([\d,]+)$/))) {
    return Math.abs((100 + +m[1]) * (100 - +m[2]) / 10000 - value(m[3])) < 1e-9;
  }
  return undefined;
}

/** Every sum of a topic, many times over. */
function made(topic: string, count = 300): SchoolSum[] {
  const random = seeded(topic.length * 31);
  return Array.from({ length: count }, () => ({ ...TOPICS[topic](random), topic }));
}

/** A clock time read back into the minutes since midnight: 9:45 is 585, and anything else is NaN. */
function minutesAt(time: string): number {
  const read = time.match(/^(\d{1,2}):(\d\d)$/);
  return read ? 60 * +read[1] + +read[2] : NaN;
}

/**
 * What a time span's line gets wrong, read as the tijdlijn a teacher draws (2026-12-11): the stops, which
 * are the start, each whole hour between and the end, then the jumps between them added in that order.
 * '' when nothing.
 */
function timeLineMiss(line: string, end: number, start: number): string {
  const parts = line.split(' → ');
  const stops = parts.slice(0, -1).map(minutesAt);
  const hours = stops.slice(1, -1);
  if (stops.some(isNaN) || stops[0] !== start || stops[stops.length - 1] !== end) {
    return 'the stops are not the start, the whole hours and the end';
  }
  if (hours.length < 1 || hours.length > 3 || hours.some(hour => hour % 60) || hours[0] <= start || hours[0] - start >= 60
      || hours.some((hour, i) => i > 0 && hour - hours[i - 1] !== 60)) {
    return 'the stops between are not each whole hour';
  }
  if (end - hours[hours.length - 1] < 5 || end - hours[hours.length - 1] > 55) {
    return 'the last stop is not 5 to 55 past the hour before it';
  }
  const added = parts[parts.length - 1].match(/^(\d+(?: \+ \d+)+) = (\d+)$/);
  const terms = added ? added[1].split(' + ').map(Number) : [];
  const middle = terms.slice(1, -1);
  if (!added || terms.length !== stops.length - 1 || terms.some((term, i) => term !== stops[i + 1] - stops[i])
      || middle.some(term => term !== 60) || terms.some(term => term < 5 || term > 60)) {
    return 'the jumps are not the gaps between the stops';
  }
  return terms.reduce((sum, term) => sum + term, 0) === +added[2] && +added[2] === end - start ? '' : 'the jumps do not add up to the answer';
}

/** What a temperature's line gets wrong, read as the thermometer (2026-12-11): from, nought, to, then the two jumps added. */
function thermometerMiss(line: string, form: string, num1: number, num2: number): string {
  const [from, to] = form === 'temperatuur-op' ? [-num2, num1] : [num1, -num2];
  const parts = line.split(' → ');
  if (parts.length !== 4 || parts[0] !== degrees(from) || parts[1] !== '0°' || parts[2] !== degrees(to)) {
    return 'the stops are not from, nought and to';
  }
  // the real minus, never a hyphen
  if (line.includes('-') || parts[from < 0 ? 0 : 2].charCodeAt(0) !== 0x2212) {
    return 'not the real minus';
  }
  const added = parts[3].match(/^(\d+) \+ (\d+) = (\d+)$/);
  if (!added || +added[1] !== Math.abs(from) || +added[2] !== Math.abs(to) || [+added[1], +added[2]].some(term => term < 1 || term > 15)) {
    return 'the jumps are not to nought and on from it';
  }
  return +added[1] + +added[2] === +added[3] && +added[3] === num1 + num2 ? '' : 'the jumps do not add up to the answer';
}

/**
 * What would read wrong on the card, which splits a line at each arrow (2026-12-11): a time or a
 * temperature "=" a number, an "=" with anything but a true sum of whole numbers on its left, a part
 * longer than 23 characters. '' when nothing.
 */
function reads(line: string): string {
  const parts = line.split(' → ');
  const sums = parts.filter(part => part.includes('='));
  if (parts.some(part => /(\d:\d\d|°) = /.test(part))) {
    return 'a time or a temperature "=" a number';
  }
  if (!sums.every(part => /^\d+( \+ \d+)+ = \d+$/.test(part) && holds(part, 0))) {
    return 'an "=" without a true sum of whole numbers before it';
  }
  return parts.some(part => part.length > 23) ? 'a part longer than 23 characters' : '';
}

const FORM_TOPICS = Object.keys(TOPICS).filter(topic => made(topic, 1)[0].form);
/** Every form any topic makes, over many draws: one topic (maten) makes four. */
const FORMS_MADE = new Set(FORM_TOPICS.map(topic => made(topic, 200).map(sum => sum.form)).reduce((all, list) => all.concat(list), [] as (SumForm | undefined)[]));

describe('the written forms of groep 3 to 5 (question/sum-form.ts)', () => {
  it('has a topic for every form', () => {
    SUM_FORMS.forEach(form => expect(FORMS_MADE.has(form)).withContext(form).toBeTrue());
  });

  it('reads back every form the topics make, so a round put down halfway comes back in the form it was asked', () => {
    FORM_TOPICS.forEach(topic => made(topic, 20).forEach(sum => expect(readForm(sum.form)).withContext(topic).toBe(sum.form)));
  });

  it('writes each one as the workbook does, the box where the "?" is', () => {
    const shown = (form: SumForm, num1: number, num2: number, operation: string) =>
      read(sumLayout({ num1, num2, sign: operation === '/' || operation === '%' ? ':' : operation, form }, WORDS));
    expect(shown('aanvullen', 10, 7, '-')).toBe('7 + ? = 10');
    expect(shown('splitsen', 8, 5, '-')).toBe('8 = 5 + ?');
    expect(shown('dubbel', 7, 7, '+')).toBe('dubbel 7 = ?');
    expect(shown('helft', 16, 2, '/')).toBe('de helft van 16 = ?');
    expect(shown('deel', 20, 4, '/')).toBe('¼ van 20 = ?');
    expect(shown('rest', 23, 4, '%')).toBe('23 : 4 = 5 rest ?');
    expect(shown('m-cm', 3, 100, '*')).toBe('3 m = ? cm');
    expect(shown('uur-min', 2, 60, '*')).toBe('2 uur = ? minuten');
    expect(shown('afronden', 347, 10, '≈')).toBe('Rond af op tientallen 347 ≈ ?');
    expect(shown('afronden', 2468, 100, '≈')).toBe('Rond af op honderdtallen 2468 ≈ ?');
    expect(shown('van-4', 5, 3, '*')).toBe('¾ van 20 = ?');
    expect(shown('procent-25', 60, 4, '/')).toBe('25% van 60 = ?');
    expect(shown('procent-10', 350, 10, '/')).toBe('10% van 350 = ?');
    expect(shown('afronden', 345678, 1000, '≈')).toBe('Rond af op duizendtallen 345\u202f678 ≈ ?');
    expect(shown('van-5', 7, 2, '*')).toBe('⅖ van 35 = ?');
    expect(shown('gelijk-2', 1, 4, '*')).toBe('½ = ? / 8');
    expect(shown('gelijk-4', 3, 3, '*')).toBe('¾ = ? / 12');
    expect(shown('oppervlakte', 6, 4, '*')).toBe('Oppervlakte van de rechthoek 6 m × 4 m = ? m²');
    expect(read(sumLayout({ num1: 3, num2: 4, sign: '+', form: 'tienden' }, WORDS))).toBe('0,3 + 0,4 = ?');
    expect(read(sumLayout({ num1: 24, num2: 8, sign: '−', form: 'tienden' }, WORDS))).toBe('2,4 − 0,8 = ?');
    expect(read(sumLayout({ num1: 15, num2: 27, sign: '+', form: 'tienden' }, { ...WORDS, point: '.' }))).toBe('1.5 + 2.7 = ?');
    expect(shown('komma-2', 345, 100, '×')).toBe('3,45 × 100 = ?');
    expect(shown('komma-2', 250, 4, '×')).toBe('2,5 × 4 = ?');
    expect(shown('komma-3', 72000, 100, '/')).toBe('72 : 100 = ?');
    expect(shown('komma-3', 4500, 10, '/')).toBe('4,5 : 10 = ?');
    expect(shown('komma-km-m', 25, 1000, '*')).toBe('2,5 km = ? m');
    expect(shown('komma-l-dl', 15, 10, '*')).toBe('1,5 l = ? dl');
    expect(shown('gelijknamig-8', 2, 3, '+')).toBe('2/8 + 3/8 = ? / 8');
    expect(shown('gelijknamig-6', 5, 4, '−')).toBe('5/6 − 4/6 = ? / 6');
    expect(shown('breuk-komma', 25, 3, '*')).toBe('¾ = ?');
    expect(shown('breuk-komma', 20, 2, '*')).toBe('⅖ = ?');
    expect(shown('verhouding-3', 7, 2, '*')).toBe('3 pakken kosten €6 7 pakken = € ?');
    expect(shown('korting-20', 45, 9, '-')).toBe('20% korting: wat betaal je? € 45 → € ?');
    expect(shown('procent-via-5', 3, 3, '*')).toBe('15% van 60 = ?');
    expect(shown('procent-via-10', 7, 3, '*')).toBe('30% van 70 = ?');
    expect(shown('procent-via-1', 3, 12, '*')).toBe('12% van 300 = ?');
    expect(shown('welk-procent', 1800, 72, '/')).toBe('18 van 72 = ? %');
    expect(shown('schaal-500', 4, 5, '*')).toBe('Schaal 1 : 500 4 cm = ? m');
    expect(shown('schaal-1000', 7, 10, '*')).toBe('Schaal 1 : 1000 7 cm = ? m');
    expect(shown('gemiddelde-3', 36, 3, '/')).toBe('Wat is het gemiddelde? 11, 15, 10 → ?');
    expect(shown('inhoud-10', 50, 4, '*')).toBe('Inhoud in cm³ 10 × 5 × 4 = ?');
    expect(shown('m3-l', 2, 1000, '*')).toBe('2 m³ = ? l');
    expect(shown('l-cm3', 3, 1000, '*')).toBe('3 l = ? cm³');
    expect(shown('tijdsduur', 680, 585, '−')).toBe('Hoeveel minuten? 9:45 → 11:20 ?');
    expect(shown('snelheid', 5, 30, '*')).toBe('60 km per uur 2,5 uur = ? km');
    expect(shown('temperatuur-op', 5, 3, '+')).toBe('Hoeveel graden verschil? \u22123° → 5° = ?');
    expect(shown('temperatuur-af', 5, 3, '+')).toBe('Hoeveel graden verschil? 5° → \u22123° = ?');
    expect(shown('negatief', -3, 8, '+')).toBe('\u22123 + 8 = ?');
    expect(shown('negatief', -24, -3, ':')).toBe('\u221224 : \u22123 = ?');
    expect(shown('voorrang-5', 3, 20, '+')).toBe('3 + 4 × 5 = ?');
    // The brackets on their numbers, as printed: not "( 3 + 4 )"
    expect(shown('haakjes-3', 7, 5, '*')).toBe('(3 + 4) × 5 = ?');
    expect(shown('ongelijk-2-3', 3, 2, '+')).toBe('1/2 + 1/3 = ? / 6');
    expect(shown('ongelijk-4-8', 6, 3, '−')).toBe('3/4 − 3/8 = ? / 8');
    expect(shown('keer-3', 4, 2, '*')).toBe('⅔ × 12 = ?');
    expect(shown('formule-3', 15, 4, '+')).toBe('a = 3 × b + 4 b = 5 → a = ?');
    expect(shown('afronden-decimaal', 347, 10, '≈')).toBe('Rond af op 1 decimaal 3,47 ≈ ?');
    expect(shown('macht-3', 4, 2, '*')).toBe('2³ = ?');
    expect(shown('wortel', 144, 12, '/')).toBe('√144 = ?');
    expect(shown('vergelijking-5', 15, 3, '/')).toBe('3x + 5 = 20 x = ?');
    expect(shown('vergelijking-7', 8, 1, '/')).toBe('x + 7 = 15 x = ?');
    expect(shown('invullen-2', 3, 6, '*')).toBe('x = 2 3(x + 4) = ?');
    expect(shown('toename-15', 80, 12, '+')).toBe('€ 80 + 15% = € ?');
    expect(shown('afname-20', 80, 16, '−')).toBe('€ 80 \u2212 20% = € ?'.replace('\u2212', '−'));
    expect(shown('pythagoras-1', 100, 10, '/')).toBe('Rechthoekige driehoek: de schuine zijde? a = 6 b = 8 → ?');
    expect(shown('driehoek', 5, 6, '*')).toBe('Oppervlakte van de driehoek ½ × 10 × 6 = ?');
    expect(shown('haakvgl-3', 7, 4, '−')).toBe('3(x + 4) = 21 x = ?');
    expect(shown('beide-5', 12, 2, ':')).toBe('5x = 3x + 12 x = ?');
    expect(shown('negmacht-3', 4, -2, '×')).toBe('(\u22122)³ = ?');
    expect(shown('minkwadraat', 3, -3, '×')).toBe('\u22123² = ?');
    expect(shown('wetenschap', 32, 1000, '×')).toBe('3,2 · 10³ = ?');
    expect(shown('wetenschap-min', 4000, 100, ':')).toBe('4 · 10⁻² = ?');
    expect(shown('groeifactor', 105, 200, '×')).toBe('200 × 1,05 = ?');
    expect(shown('kwadraat-vgl', 49, 7, ':')).toBe('x² = 49  (x > 0) x = ?');
    expect(shown('kwadratisch', 5, 2, '−')).toBe('x² \u2212 5x + 6 = 0 grootste x = ?');
    expect(shown('groei-2', 121, 100, '×')).toBe('100 × 1,1² = ?');
    expect(shown('wortel-vereenvoudig', 10, 2, ':')).toBe('√50 = ? √2');
    expect(shown('sin-30', 50, 10, '×')).toBe('sin 30° × 10 = ?');
    expect(shown('herleiden', 36, 9, ':')).toBe('A = l × b, A = 36 l = 9 → b = ?');
    expect(shown('procent-stappen', 110, 90, '×')).toBe('De groeifactor in totaal? +10% → \u221210% × ?');
    // and a plain sum is still a plain sum, the box at the end
    expect(read(sumLayout({ num1: 7, num2: 5, sign: '+' }, WORDS))).toBe('7 + 5 = ?');
    // Only ¾ = ?/12 has its box as a numerator, drawn over the 12
    expect(sumLayout({ num1: 3, num2: 3, sign: '×', form: 'gelijk-4' }, WORDS).over).toBeTrue();
    expect(sumLayout({ num1: 5, num2: 3, sign: '×', form: 'van-4' }, WORDS).over).toBeFalsy();
    expect(sumLayout({ num1: 7, num2: 5, sign: '+' }, WORDS).over).toBeFalsy();
  });

  it('is true, as written, with the answer the child is marked against in the box: every sum of every form', () => {
    const misses: string[] = [];
    FORM_TOPICS.forEach(topic => made(topic).forEach(sum => {
      const sign = ({ '%': ':', '-': '−', '*': '×', '/': ':' } as { [op: string]: string })[sum.operation] || sum.operation;
      const written = read(sumLayout({ num1: sum.num1, num2: sum.num2, sign, form: sum.form }, WORDS));
      const right = answer(sum);
      // A clock (read or set) and a number line are drawn, not written: clock-face.spec.ts and number-line.spec.ts hold them to what they show
      if (/^(klok|getallenlijn)/.test(sum.form || '')) {
        return;
      }
      // a sum with a comma is answered with one: 7 tenths is written 0,7; one rounded to one decimal with
      // exactly one, 25,0, and the next answer it could be wrong with is a tenth away (2026-12-04)
      const filled = (value: number) => roundsToOneDecimal(sum.form) ? oneDecimal(value)
        : placesOf(sum.form) ? decimal(value, placesOf(sum.form)) : value;
      if (!holds(written, filled(right)) || holds(written, filled(right + (roundsToOneDecimal(sum.form) ? 10 : 1)))) {
        misses.push(`${topic}: ${written} with ${right}`);
      }
    }));
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('works each one out by the fact it is taught through, and every step it prints is true', () => {
    expect(formWorkedStep('aanvullen', 10, 7)).toBe('10 − 7 = 3');
    expect(formWorkedStep('splitsen', 8, 5)).toBe('8 − 5 = 3');
    expect(formWorkedStep('dubbel', 7, 7)).toBe('7 + 7 = 14');
    expect(formWorkedStep('helft', 16, 2)).toBe('8 + 8 = 16');
    expect(formWorkedStep('deel', 20, 4)).toBe('20 : 4 = 5');
    expect(formWorkedStep('rest', 23, 4)).toBe('4 × 5 = 20 → 23 − 20 = 3');
    expect(formWorkedStep('m-cm', 3, 100)).toBe('1 m = 100 cm → 3 × 100 = 300');
    expect(formWorkedStep('uur-min', 2, 60)).toBe('1 h = 60 min → 2 × 60 = 120');
    expect(formWorkedStep('van-4', 5, 3)).toBe('20 : 4 = 5 → 3 × 5 = 15');
    expect(formWorkedStep('gelijk-4', 3, 3)).toBe('4 × 3 = 12 → 3 × 3 = 9');
    expect(formWorkedStep('oppervlakte', 6, 4)).toBe('6 × 4 = 24');
    expect(formWorkedStep('procent-25', 60, 4)).toBe('25% = ¼ → 60 : 4 = 15');
    expect(formWorkedStep('procent-10', 350, 10)).toBe('10% = ⅒ → 350 : 10 = 35');
    expect(formWorkedStep('procent-50', 36, 2)).toBe('50% = ½ → 36 : 2 = 18');
    // On the number line, the wholes first and a bridge over the whole; under one, counted in tenths (2026-12-05)
    expect(formWorkedStep('tienden', 15, 27, '+')).toBe('1,5 + 2 = 3,5 → 3,5 + 0,5 = 4 → 4 + 0,2 = 4,2');
    expect(formWorkedStep('tienden', 24, 8, '-')).toBe('2,4 − 0,4 = 2 → 2 − 0,4 = 1,6');
    expect(formWorkedStep('tienden', 3, 7, '+', '.')).toBe('3 + 7 = 10 → 0.3 + 0.7 = 1');
    // Times 100 is times 10 twice: every figure a place along each time (2026-11-27)
    expect(formWorkedStep('komma-2', 345, 100, '*')).toBe('3,45 × 10 = 34,5 → 34,5 × 10 = 345');
    expect(formWorkedStep('komma-2', 250, 4, '*')).toBe('2 × 4 = 8 → 0,5 × 4 = 2 → 8 + 2 = 10');
    expect(formWorkedStep('komma-3', 72000, 100, '/')).toBe('72 : 10 = 7,2 → 7,2 : 10 = 0,72');
    expect(formWorkedStep('komma-km-m', 25, 1000, '*')).toBe('1 km = 1000 m → 2,5 × 1000 = 2500');
    expect(formWorkedStep('gelijknamig-8', 2, 3, '+')).toBe('2 + 3 = 5 → 2/8 + 3/8 = 5/8');
    expect(formWorkedStep('gelijknamig-6', 5, 4, '-')).toBe('5 − 4 = 1 → 5/6 − 4/6 = 1/6');
    expect(formWorkedStep('breuk-komma', 25, 3, '*')).toBe('¾ = 75/100 → 0,75');
    expect(formWorkedStep('breuk-komma', 50, 1, '*', '.')).toBe('½ = 50/100 → 0.5');
    expect(formWorkedStep('verhouding-3', 7, 2, '*')).toBe('6 : 3 = 2 → 7 × 2 = 14');
    expect(formWorkedStep('korting-20', 45, 9, '-')).toBe('45 : 5 = 9 → 45 − 9 = 36');
    expect(formWorkedStep('korting-25', 92, 23, '-')).toBe('92 : 4 = 23 → 92 − 23 = 69');
    expect(formWorkedStep('procent-via-5', 3, 3, '*')).toBe('10% van 60 = 6 → 5% van 60 = 3 → 6 + 3 = 9');
    expect(formWorkedStep('procent-via-1', 3, 12, '*')).toBe('10% van 300 = 30 → 2% van 300 = 6 → 30 + 6 = 36');
    // 18 van 72 was "18 × 100 = 1800 → 1800 : 72 = 25": a sharing as hard as the question. 72 in four is 18
    expect(formWorkedStep('welk-procent', 1800, 72, '/')).toBe('72 : 4 = 18 → 25%');
    expect(formWorkedStep('schaal-500', 4, 5, '*')).toBe('1 cm = 5 m → 4 × 5 = 20');
    expect(formWorkedStep('gemiddelde-4', 48, 4, '/')).toBe('13 + 10 + 11 + 14 = 48 → 48 : 4 = 12');
    expect(formWorkedStep('inhoud-10', 50, 4, '*')).toBe('10 × 5 = 50 → 50 × 4 = 200');
    expect(formWorkedStep('m3-l', 2, 1000, '*')).toBe('1 m³ = 1000 l → 2 × 1000 = 2000');
    // A time span on the time line, the stops and then the jumps added, each whole hour a jump of 60 (2026-12-11; was
    // 9:45 → 10:00 = 15 → 10:00 → 11:20 = 80 → 15 + 80 = 95, which the card split into "→ 10:00 = 15" and "→ 11:20 = 80")
    expect(formWorkedStep('tijdsduur', 680, 585, '-')).toBe('9:45 → 10:00 → 11:00 → 11:20 → 15 + 60 + 20 = 95');
    expect(formWorkedStep('tijdsduur', 735, 595, '-')).toBe('9:55 → 10:00 → 11:00 → 12:00 → 12:15 → 5 + 60 + 60 + 15 = 140');
    expect(formWorkedStep('tijdsduur', 575, 520, '-')).toBe('8:40 → 9:00 → 9:35 → 20 + 35 = 55');
    expect(formWorkedStep('tijdsduur', 485, 425, '-')).toBe('7:05 → 8:00 → 8:05 → 55 + 5 = 60');
    expect(formWorkedStep('tijdsduur', 775, 545, '-')).toBe('9:05 → 10:00 → 11:00 → 12:00 → 12:55 → 55 + 60 + 60 + 55 = 230');
    expect(formWorkedStep('snelheid', 5, 30, '*')).toBe('2 × 60 = 120 → 120 + 30 = 150');
    expect(formWorkedStep('snelheid', 6, 40, '*')).toBe('3 × 80 = 240');
    // A temperature on the thermometer, through nought, then the two jumps added (2026-12-11; were
    // −3° → 0° = 3 → 0° → 5° = 5 → 3 + 5 = 8 and 5° → 0° = 5 → 0° → −3° = 3 → 5 + 3 = 8: "→ 5° = 5" on the card)
    expect(formWorkedStep('temperatuur-op', 5, 3, '+')).toBe('\u22123° → 0° → 5° → 3 + 5 = 8');
    expect(formWorkedStep('temperatuur-af', 5, 3, '+')).toBe('5° → 0° → \u22123° → 5 + 3 = 8');
    expect(formWorkedStep('temperatuur-af', 15, 12, '+')).toBe('15° → 0° → \u221212° → 15 + 12 = 27');
    expect(formWorkedStep('temperatuur-op', 11, 8, '+')).toBe('\u22128° → 0° → 11° → 8 + 11 = 19');
    // −3 + 8: 8 − 3 = 5 is the answer, said once; below nought the last step brings the minus
    expect(formWorkedStep('negatief', -3, 8, '+')).toBe('8 \u2212 3 = 5');
    expect(formWorkedStep('negatief', -8, 3, '+')).toBe('8 \u2212 3 = 5 → \u22125');
    expect(formWorkedStep('negatief', -3, -5, '-')).toBe('\u22123 \u2212 \u22125 = \u22123 + 5 → 5 \u2212 3 = 2');
    expect(formWorkedStep('negatief', 4, 9, '-')).toBe('4 \u2212 9 = 4 + \u22129 → 9 \u2212 4 = 5 → \u22125');
    expect(formWorkedStep('negatief', -24, -3, '/')).toBe('24 : 3 = 8 → \u2212 : \u2212 = + → 8');
    expect(formWorkedStep('negatief', -4, 6, '*')).toBe('4 × 6 = 24 → \u2212 × + = \u2212 → \u221224');
    expect(formWorkedStep('negatief', 5, -6, '-')).toBe('5 \u2212 \u22126 = 5 + 6 → 5 + 6 = 11');
    expect(formWorkedStep('voorrang-5', 3, 20, '+')).toBe('4 × 5 = 20 → 3 + 20 = 23');
    expect(formWorkedStep('haakjes-3', 7, 5, '*')).toBe('3 + 4 = 7 → 7 × 5 = 35');
    expect(formWorkedStep('ongelijk-2-3', 3, 2, '+')).toBe('1/2 = 3/6 → 1/3 = 2/6 → 3 + 2 = 5');
    expect(formWorkedStep('keer-3', 4, 2, '*')).toBe('12 : 3 = 4 → 2 × 4 = 8');
    expect(formWorkedStep('formule-3', 15, 4, '+')).toBe('3 × 5 = 15 → 15 + 4 = 19');
    expect(formWorkedStep('afronden-decimaal', 347, 10, '≈')).toBe('3,47: 7 ≥ 5 → 3,5');
    expect(formWorkedStep('afronden-decimaal', 342, 10, '≈')).toBe('3,42: 2 < 5 → 3,4');
    expect(formWorkedStep('macht-5', 16, 2, '*')).toBe('2 × 2 × 2 × 2 × 2 = 32');
    expect(formWorkedStep('wortel', 144, 12, '/')).toBe('12 × 12 = 144');
    expect(formWorkedStep('vergelijking-5', 15, 3, '/')).toBe('20 \u2212 5 = 15 → 15 : 3 = 5');
    // x + 6 = 9 and 4x = 3x + 9: one x, so no sharing by 1 after it
    expect(formWorkedStep('vergelijking-6', 3, 1, '/')).toBe('9 \u2212 6 = 3');
    expect(formWorkedStep('beide-4', 9, 1, '/')).toBe('4x \u2212 3x = x → x = 9');
    expect(formWorkedStep('invullen-2', 3, 6, '*')).toBe('2 + 4 = 6 → 3 × 6 = 18');
    expect(formWorkedStep('toename-15', 80, 12, '+')).toBe('15% van 80 = 12 → 80 + 12 = 92');
    expect(formWorkedStep('afname-20', 80, 16, '-')).toBe('20% van 80 = 16 → 80 \u2212 16 = 64');
    expect(formWorkedStep('pythagoras-1', 100, 10, '/')).toBe('6² + 8² = 36 + 64 = 100 → √100 = 10');
    expect(formWorkedStep('driehoek', 5, 6, '*')).toBe('10 : 2 = 5 → 5 × 6 = 30');
    expect(formWorkedStep('haakvgl-3', 7, 4, '-')).toBe('21 : 3 = 7 → 7 \u2212 4 = 3');
    expect(formWorkedStep('beide-5', 12, 2, '/')).toBe('5x \u2212 3x = 2x → 12 : 2 = 6');
    expect(formWorkedStep('negmacht-3', 4, -2, '*')).toBe('(\u22122) × (\u22122) × (\u22122) = \u22128');
    expect(formWorkedStep('minkwadraat', 3, -3, '*')).toBe('3² = 9 → \u22129');
    expect(formWorkedStep('wetenschap', 32, 1000, '*')).toBe('3,2 × 1000 = 3200');
    expect(formWorkedStep('wetenschap-min', 4000, 100, '/')).toBe('4 : 100 = 0,04');
    // The growth factor as 100% and the part on top, as klas 2 works €80 + 15% (2026-12-08; was 1% van 200 = 2 → 105 × 2 = 210)
    expect(formWorkedStep('groeifactor', 105, 200, '*')).toBe('1,05 = 100% + 5% → 5% van 200 = 10 → 200 + 10 = 210');
    expect(formWorkedStep('kwadratisch', 5, 2, '-')).toBe('2 × 3 = 6, 2 + 3 = 5 → x = 2 of x = 3');
    // Growth over two steps as two growth steps, the second part of the new amount (2026-12-09; was 1,1 × 1,1 = 1,21 → 100 × 1,21 = 121)
    expect(formWorkedStep('groei-2', 121, 100, '*'))
      .toBe('1,1 = 100% + 10% → 10% van 100 = 10 → 100 + 10 = 110 → 10% van 110 = 11 → 110 + 11 = 121');
    expect(formWorkedStep('wortel-vereenvoudig', 10, 2, '/')).toBe('50 = 25 × 2 → √25 = 5');
    expect(formWorkedStep('sin-30', 50, 10, '*')).toBe('sin 30° = 0,5 → 0,5 × 10 = 5');
    expect(formWorkedStep('herleiden', 36, 9, '/')).toBe('b = A : l → 36 : 9 = 4');
    expect(formWorkedStep('procent-stappen', 110, 90, '*')).toBe('1,1 × 0,9 = 0,99');
    // The time as the child says it, then the digital clock (2026-12-03; were 9 × 5 = 45, 7 × 5 + 2 = 37 and 12 → 12:00)
    expect(formWorkedStep('klok', 300, 45)).toBe('kwart voor 4 → 60 − 15 = 45 → 3:45');
    expect(formWorkedStep('klok', 300, 37)).toBe('7 over half 4 → 30 + 7 = 37 → 3:37');
    expect(formWorkedStep('klok', 1200, 0)).toBe('12 uur → 12:00');
    expect(formWorkedStep(undefined, 7, 5)).toBeUndefined();
    const misses: string[] = [];
    FORM_TOPICS.forEach(topic => made(topic).forEach(sum => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation)!;
      if (sum.form === 'afronden' || placesOf(sum.form) || /^(procent-\d|welk-procent|korting|gelijknamig|schaal|gemiddelde|tijdsduur|temperatuur|negatief|ongelijk|macht|pythagoras|beide|kwadratisch|kwadraat-vgl|negmacht|minkwadraat|wortel-vereenvoudig|herleiden|klok|getallenlijn)/.test(sum.form!)) {
        // read as rounding, as decimals, as percentages, as fractions, as scales and as means below; a clock in clock-face.spec.ts,
        // a number line in number-line.spec.ts; a time span and a temperature on their line, every one of them, below (2026-12-11)
        return;
      }
      // Every step is true, and the answer is in it (last for most; a half is worked as 8 + 8 = 16)
      const steps = line.split(' → ');
      const trueSteps = steps.every(step => {
        const result = step.match(/= (\d+)( \S+)?$/)!;
        return holds(step.replace(/= \d+( \S+)?$/, '= ?' + (result[2] || '')), +result[1]);
      });
      if (!trueSteps || !new RegExp(`(^|\\D)${answer(sum)}(\\D|$)`).test(line)) {
        misses.push(`${topic}: ${line}`);
      }
    }));
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('writes a unit, €, %, × and a letter as maths, not as a small word beside it (2026-11-25)', () => {
    // "9,1 l = ? dl" had its l and dl small and pale, as dim as "de helft van": they are what the sum asks
    const SYMBOLS = ['m', 'cm', 'km', 'kg', 'g', 'l', 'dl', 'm²', 'm³', 'cm³', '€', '%', '×', 'x', 'a =', 'b =', 'l ='];
    const parts = (form: string, num1: number, num2: number) => {
      const layout = sumLayout({ num1, num2, sign: '+', form: form as SumForm }, WORDS);
      return [...layout.before, ...layout.after];
    };
    const kindOf = (form: string, num1: number, num2: number, text: string) => parts(form, num1, num2).find(part => part.text === text)!.kind;
    expect(kindOf('komma-l-dl', 91, 10, 'l')).toBe('symbol');
    expect(kindOf('komma-l-dl', 91, 10, 'dl')).toBe('symbol');
    expect(kindOf('m-cm', 3, 100, 'cm')).toBe('symbol');
    // hours and minutes are said as words: uur, minuten
    expect(kindOf('uur-min', 2, 60, 'uur')).toBe('word');
    // "dubbel" and "de helft van" are words, and stay as small as they were
    expect(kindOf('dubbel', 7, 7, 'dubbel')).toBe('word');
    expect(kindOf('helft', 16, 2, 'de helft van')).toBe('word');
    const misses: string[] = [];
    let symbols = 0;
    FORM_TOPICS.forEach(topic => made(topic, 60).forEach(sum => {
      const sign = ({ '%': ':', '-': '−', '*': '×', '/': ':' } as { [op: string]: string })[sum.operation] || sum.operation;
      const layout = sumLayout({ num1: sum.num1, num2: sum.num2, sign, form: sum.form }, WORDS);
      [...layout.before, ...layout.after].forEach(part => {
        if (part.kind === 'word' && SYMBOLS.includes(part.text)) {
          misses.push(`${topic}: "${part.text}" in ${read(layout)}`);
        }
        symbols += part.kind === 'symbol' ? 1 : 0;
      });
    }));
    expect(misses.slice(0, 5)).toEqual([]);
    expect(symbols).toBeGreaterThan(100);
  });

  it('works times and shared by 100 or 1000 a ten at a time, never through a bigger sum (2026-11-27)', () => {
    // 3,45 × 100 was worked as "345 × 100 = 34500 → 3,45 × 100 = 345": a sum harder than the one asked
    expect(formWorkedStep('komma-2', 240, 1000, '*')).toBe('2,4 × 10 = 24 → 24 × 10 = 240 → 240 × 10 = 2400');
    expect(formWorkedStep('komma-3', 4500, 100, '/')).toBe('4,5 : 10 = 0,45 → 0,45 : 10 = 0,045');
    expect(formWorkedStep('komma-2', 345, 100, '*', '.')).toBe('3.45 × 10 = 34.5 → 34.5 × 10 = 345');
    // times 10 and a comma number times a table are split into their places instead (the spec below)
    expect(formWorkedStep('komma-2', 345, 10, '*')).toBe('3 × 10 = 30 → 0,4 × 10 = 4 → 0,05 × 10 = 0,5 → 30 + 4 + 0,5 = 34,5');
    expect(formWorkedStep('komma-2', 250, 4, '*')).toBe('2 × 4 = 8 → 0,5 × 4 = 2 → 8 + 2 = 10');
    // every one groep 7 is asked: a step for each nought, each times or shared by 10, true, ending on the answer
    const misses: string[] = [];
    made('komma-maal-10', 400).filter(sum => sum.num2 >= 100).forEach(sum => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation)!;
      const places = placesOf(sum.form);
      const steps = line.split(' → ').map(step => step.match(/^([\d,]+) ([×:]) 10 = ([\d,]+)$/));
      const value = (text: string) => Number(text.replace(',', '.'));
      const answer = sum.operation === '*' ? sum.num1 * sum.num2 : sum.num1 / sum.num2;
      const ok = steps.length === String(sum.num2).length - 1
        && steps.every(step => step && Math.abs((step[2] === '×' ? value(step[1]) * 10 : value(step[1]) / 10) - value(step[3])) < 1e-9)
        && Math.abs(value(steps[steps.length - 1]![3]) - answer / 10 ** places) < 1e-9;
      if (!ok) {
        misses.push(`${sum.num1} ${sum.operation} ${sum.num2}: ${line}`);
      }
    });
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('works a comma number times a table, and times or shared by 10, place by place as groep 7 splits it (2026-12-01)', () => {
    // 2,75 × 8 was worked as "275 × 8 = 2200 → 2,75 × 8 = 22", through a harder sum with a hidden : 100,
    // and 9,8 : 10 as "0,98 × 10 = 9,8 → 9,8 : 10 = 0,98", starting from the answer
    const worked: [SumForm, number, number, string, string, string][] = [
      ['komma-2', 250, 4, '*', ',', '2 × 4 = 8 → 0,5 × 4 = 2 → 8 + 2 = 10'],
      ['komma-2', 690, 6, '*', ',', '6 × 6 = 36 → 0,9 × 6 = 5,4 → 36 + 5,4 = 41,4'],
      ['komma-2', 110, 6, '*', ',', '0,1 × 6 = 0,6 → 6 + 0,6 = 6,6'],
      ['komma-2', 275, 8, '*', ',', '3 × 8 = 24 → 0,25 × 8 = 2 → 24 − 2 = 22'],
      ['komma-2', 125, 8, '*', ',', '0,25 × 8 = 2 → 8 + 2 = 10'],
      ['komma-2', 75, 8, '*', ',', '0,25 × 8 = 2 → 8 − 2 = 6'],
      ['komma-2', 25, 4, '*', ',', '0,25 = ¼ → 4 : 4 = 1'],
      ['komma-2', 425, 4, '*', ',', '4 × 4 = 16 → 0,25 × 4 = 1 → 16 + 1 = 17'],
      ['komma-2', 691, 10, '*', ',', '6 × 10 = 60 → 0,9 × 10 = 9 → 0,01 × 10 = 0,1 → 60 + 9 + 0,1 = 69,1'],
      ['komma-2', 730, 10, '*', ',', '7 × 10 = 70 → 0,3 × 10 = 3 → 70 + 3 = 73'],
      ['komma-2', 305, 10, '*', ',', '3 × 10 = 30 → 0,05 × 10 = 0,5 → 30 + 0,5 = 30,5'],
      ['komma-2', 145, 10, '*', ',', '0,4 × 10 = 4 → 0,05 × 10 = 0,5 → 10 + 4 + 0,5 = 14,5'],
      ['komma-3', 9800, 10, '/', ',', '9 : 10 = 0,9 → 0,8 : 10 = 0,08 → 0,9 + 0,08 = 0,98'],
      ['komma-3', 26000, 10, '/', ',', '20 : 10 = 2 → 6 : 10 = 0,6 → 2 + 0,6 = 2,6'],
      ['komma-3', 7000, 10, '/', ',', '1 : 10 = 0,1 → 7 × 0,1 = 0,7'],
      ['komma-2', 690, 6, '*', '.', '6 × 6 = 36 → 0.9 × 6 = 5.4 → 36 + 5.4 = 41.4'],
      // times or shared by 100 and 1000 keep run 22's line
      ['komma-2', 345, 100, '*', ',', '3,45 × 10 = 34,5 → 34,5 × 10 = 345'],
      ['komma-3', 72000, 100, '/', ',', '72 : 10 = 7,2 → 7,2 : 10 = 0,72']
    ];
    worked.forEach(([form, num1, num2, op, point, line]) =>
      expect(formWorkedStep(form, num1, num2, op, point)).withContext(`${form} ${num1} ${op} ${num2}`).toBe(line));

    // every one groep 7 is asked, with a comma and with a point
    const sums = [...made('komma-maal-10', 800).filter(sum => sum.num2 === 10), ...made('kommagetal-keer', 800)];
    expect(sums.length).toBeGreaterThan(1000);
    const NUMBER = /\d+(?:,\d+)?/g;
    const misses: string[] = [];
    sums.forEach(sum => [',', '.'].forEach(point => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation, point);
      const places = placesOf(sum.form);
      const asked = `${decimal(sum.num1, places)} ${sum.operation} ${sum.num2} (${point})`;
      const miss = (why: string) => misses.push(`${asked}: ${why}: ${line}`);
      // 1. never empty: an empty line falls through to a whole-number line in the kept units
      if (!line) {
        miss('empty');
        return;
      }
      // read with the comma; the point line is the comma line with a point, and no comma left in it
      if (point === '.' && line.includes(',')) {
        miss('a comma in English');
      }
      const read = point === '.' ? line.replace(/\./g, ',') : line;
      const steps = read.split(' → ');
      const result = (step: string) => step.split(' = ').pop()!;
      const written = decimal(answer(sum), places);
      // 2. every step true
      steps.filter(step => !holds(step, 0)).forEach(step => miss(`"${step}" is not true`));
      // 3. ending on the answer as the card writes it
      if (!line.endsWith(` = ${decimal(answer(sum), places, point)}`)) {
        miss('does not end on the answer');
      }
      // 4. every times or shared step a single figure (with its noughts) by 2 to 10; but the quarter facts and 7 × 0,1
      steps.forEach(step => {
        const fact = step.match(/^([\d,]+) ([×:]) ([\d,]+) = [\d,]+$/);
        const single = fact && /^(0,0*[1-9]|[1-9]0*)$/.test(fact[1]) && /^([2-9]|10)$/.test(fact[3]);
        const exception = /^0,25 × [48] = [12]$/.test(step) || /^[2-9] × 0,1 = 0,[2-9]$/.test(step);
        if (/[×:]/.test(step) && !single && !exception) {
          miss(`"${step}" is not a single figure by 2 to 10`);
        }
        // 5. nothing times 1, each factor read whole: 0,1 × 6 is allowed
        if (fact && fact[2] === '×' && (fact[1] === '1' || fact[3] === '1')) {
          miss(`"${step}" is times 1`);
        }
      });
      // 6. never starting from the answer
      const numbers = read.match(NUMBER)!;
      if (numbers[0] === written) {
        miss('starts from the answer');
      }
      // 7. not the comma number without its comma (275 for 2,75), unless that is the answer (2,5 × 10 = 25),
      // and nothing past ten times the answer
      const asked1 = decimal(sum.num1, places);
      const bare = asked1.includes(',') ? String(Number(asked1.replace(',', ''))) : undefined;
      if (numbers.some(n => n === bare && n !== written)) {
        miss(`${bare} is the question without its comma`);
      }
      if (numbers.some(n => thousandths(n) > 10 * thousandths(written) + 10000)) {
        miss('a number past ten times the answer');
      }
      // 8. the last step puts together what the steps before it gave (or n, one group more or one whole less),
      // at most three terms. Or it is 7 × 0,1 after 1 : 10 = 0,1, or n : 4 after 0,25 = ¼
      const last = steps[steps.length - 1];
      const before = steps.slice(0, -1).map(result);
      const sumOf = last.match(/^([\d,]+(?: [+−] [\d,]+)+) = [\d,]+$/);
      if (sumOf) {
        const terms = sumOf[1].split(/ [+−] /);
        if (terms.length > 3 || terms.some(term => !before.includes(term) && term !== String(sum.num2))) {
          miss('the last step adds what no step gave');
        }
      } else if (!(steps.length === 2 && (/^[2-9] × 0,1 = /.test(last) && before[0] === '0,1'
                   || last.startsWith(`${sum.num2} : 4 = `) && steps[0] === '0,25 = ¼'))) {
        miss('the last step is not a sum of the steps');
      }
      // 9. at most four steps
      if (steps.length > 4) {
        miss('more than four steps');
      }
    }));
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('works a double or a half to 100 out in tens and ones, as groep 4 and 5 split it (2026-11-24)', () => {
    // "39 + 39 = 78" and "28 + 28 = 56" only checked the answer: a child who missed it twice saw no way to it
    expect(formWorkedStep('dubbel', 39, 39)).toBe('30 + 30 = 60 → 9 + 9 = 18 → 60 + 18 = 78');
    expect(formWorkedStep('dubbel', 14, 14)).toBe('10 + 10 = 20 → 4 + 4 = 8 → 20 + 8 = 28');
    expect(formWorkedStep('helft', 56, 2)).toBe('40 : 2 = 20 → 16 : 2 = 8 → 20 + 8 = 28');
    expect(formWorkedStep('helft', 48, 2)).toBe('40 : 2 = 20 → 8 : 2 = 4 → 20 + 4 = 24');
    expect(formWorkedStep('helft', 30, 2)).toBe('20 : 2 = 10 → 10 : 2 = 5 → 10 + 5 = 15');
    expect(formWorkedStep('helft', 26, 2)).toBe('20 : 2 = 10 → 6 : 2 = 3 → 10 + 3 = 13');
    // a whole number of tens, and groep 3's doubles and halves to 20, are the fact itself
    expect(formWorkedStep('dubbel', 40, 40)).toBe('40 + 40 = 80');
    expect(formWorkedStep('dubbel', 7, 7)).toBe('7 + 7 = 14');
    expect(formWorkedStep('dubbel', 10, 10)).toBe('10 + 10 = 20');
    expect(formWorkedStep('helft', 60, 2)).toBe('30 + 30 = 60');
    expect(formWorkedStep('helft', 100, 2)).toBe('50 + 50 = 100');
    expect(formWorkedStep('helft', 18, 2)).toBe('9 + 9 = 18');
    // every double and half groep 4 and 5 are asked: true steps, each of a ten-split and a small fact, ending on the answer
    const misses: string[] = [];
    made('dubbel-van-tot-100').concat(made('helft-van-tot-100')).forEach(sum => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2)!;
      const steps = line.split(' → ').map(step => step.match(/^(\d+) ([+:]) (\d+) = (\d+)$/));
      const right = sum.form === 'dubbel' ? sum.num1 * 2 : sum.num1 / 2;
      const ok = steps.every(step => step && (step[2] === '+' ? +step[1] + +step[3] : +step[1] / +step[3]) === +step[4])
        // the answer last; a half that is the fact itself is the double it undoes, 40 + 40 = 80
        && (steps.length === 1 && sum.form === 'helft' ? +steps[0]![1] === right : +steps[steps.length - 1]![4] === right)
        // a split line: the tens part a whole number of tens, the rest under 20
        && (steps.length === 1 ? sum.num1 % 10 === 0 : +steps[0]![1] % 10 === 0 && +steps[1]![1] < 20);
      if (!ok) {
        misses.push(`${sum.form} ${sum.num1}: ${line}`);
      }
    });
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('rounds by the figure after the place it rounds to, a 5 or more going up: 347 → 350, 341 → 340, 2468 → 2500', () => {
    expect(formWorkedStep('afronden', 347, 10)).toBe('347: 7 ≥ 5 → 350');
    expect(formWorkedStep('afronden', 341, 10)).toBe('341: 1 < 5 → 340');
    expect(formWorkedStep('afronden', 345, 10)).toBe('345: 5 ≥ 5 → 350');
    expect(formWorkedStep('afronden', 2468, 100)).toBe('2468: 6 ≥ 5 → 2500');
    expect(formWorkedStep('afronden', 2438, 100)).toBe('2438: 3 < 5 → 2400');
    // six figures as the card prints them, the thousands set apart
    expect(formWorkedStep('afronden', 345678, 1000)).toBe('345\u202f678: 6 ≥ 5 → 346\u202f000');
    expect(formWorkedStep('afronden', 345478, 1000)).toBe('345\u202f478: 4 < 5 → 345\u202f000');
    const misses: string[] = [];
    made('afronden').concat(made('afronden-duizendtallen')).forEach(sum => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2)!;
      const step = line.replace(/\u202f/g, '').match(/^(\d+): (\d) (≥|<) 5 → (\d+)$/);
      // the figure looked at is the one just right of the tens (or the hundreds)
      const figure = +String(sum.num1).slice(-String(sum.num2).length + 1)[0];
      if (!step || +step[1] !== sum.num1 || +step[2] !== figure || (step[3] === '≥') !== (figure >= 5) || +step[4] !== answer(sum)) {
        misses.push(line);
      }
    });
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('works a percentage out as the part it is: 25% is a quarter, so 60 shared in four', () => {
    const misses: string[] = [];
    made('procenten').forEach(sum => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2)!;
      const [part, share] = line.split(' → ');
      const percent = Number(sum.form!.split('-')[1]);
      const glyph = part.split(' = ')[1];
      if (!GLYPHS[glyph] || GLYPHS[glyph][0] * 100 !== percent * GLYPHS[glyph][1] || !holds(share, 0) || !share.endsWith(`= ${answer(sum)}`)) {
        misses.push(line);
      }
    });
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('works fractions with the same denominator out in parts: 2 + 3 = 5, so 2/8 + 3/8 = 5/8, both true', () => {
    const misses: string[] = [];
    made('gelijknamige-breuken').forEach(sum => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation)!;
      const steps = line.split(' → ');
      const under = Number(sum.form!.split('-')[1]);
      if (steps.length !== 2 || !steps.every(step => holds(step, 0)) || !line.endsWith(`= ${answer(sum)}/${under}`)) {
        misses.push(line);
      }
    });
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('works a fraction into a decimal through hundredths: ¾ = 75/100, which is 0,75', () => {
    const misses: string[] = [];
    made('breuk-naar-komma').forEach(sum => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation)!;
      const [glyph, rest] = line.split(' = ');
      const [hundredths, written] = rest.split(' → ');
      const [top, bottom] = GLYPHS[glyph] || [NaN, NaN];
      if (!hundredths.endsWith('/100') || top * 100 !== parseInt(hundredths, 10) * bottom
          || !holds(`${glyph} = ${written}`, 0) || written !== decimal(answer(sum), 2)) {
        misses.push(line);
      }
    });
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('works a discount out as the part it is, taken off: 20% is a fifth, 45 : 5 = 9, 45 − 9 = 36', () => {
    const misses: string[] = [];
    made('korting').forEach(sum => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation)!;
      const [share, paid, ...more] = line.split(' → ');
      const percent = Number(sum.form!.split('-')[1]);
      // 20% is one part in five: the price shared in as many parts as the percentage goes into 100
      if (more.length || !holds(share, 0) || !holds(paid, 0) || !share.startsWith(`${sum.num1} : ${100 / percent} =`)
          || !paid.startsWith(`${sum.num1} − ${share.split(' = ')[1]}`) || !paid.endsWith(`= ${answer(sum)}`)) {
        misses.push(line);
      }
    });
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('works a scale out through what one centimetre stands for: 1 : 500, 1 cm = 5 m, so 4 cm is 4 × 5', () => {
    const misses: string[] = [];
    made('schaal').forEach(sum => {
      const [one, times] = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation)!.split(' → ');
      const scale = Number(sum.form!.split('-')[1]);
      // 1 cm on the map is `scale` cm in real life: that many metres over a hundred. At 1 : 100
      // a centimetre is a metre, and 12 cm is 12 m (2026-11-02)
      const step = scale === 100 ? times === `${sum.num1} cm = ${answer(sum)} m` : holds(times, 0);
      if (one !== `1 cm = ${scale / 100} m` || !step || !times.endsWith(`= ${answer(sum)}${scale === 100 ? ' m' : ''}`)) {
        misses.push(`${one} → ${times}`);
      }
    });
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('works a mean out as school does: all of them added, then shared by how many there are', () => {
    const misses: string[] = [];
    made('gemiddelde').forEach(sum => {
      const [added, shared] = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation)!.split(' → ');
      const values = meanList(sum.num1, sum.num2);
      if (added !== `${values.join(' + ')} = ${sum.num1}` || !holds(shared, 0) || !shared.endsWith(`= ${answer(sum)}`)) {
        misses.push(`${added} → ${shared}`);
      }
    });
    expect(misses.slice(0, 5)).toEqual([]);
  });

  // Both were read as "up to the whole hour (or nought), on from it, the two added" (2026-12-11): a line
  // "9:45 → 10:00 = 15 → 10:00 → 11:20 = 80 → 15 + 80 = 95", whose parts on the card read "10:00 = 15"
  it('works a time span out on the time line: the start, each whole hour, the end, then the jumps between them added', () => {
    const misses: string[] = [];
    made('tijdsduur').forEach(sum => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation)!;
      const miss = timeLineMiss(line, sum.num1, sum.num2);
      if (miss || answer(sum) !== sum.num1 - sum.num2) {
        misses.push(`${miss}: ${line}`);
      }
    });
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('works a temperature out on the thermometer: from, nought, to, then the two jumps added', () => {
    const misses: string[] = [];
    made('temperatuur').forEach(sum => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation)!;
      const miss = thermometerMiss(line, sum.form!, sum.num1, sum.num2);
      if (miss || answer(sum) !== sum.num1 + sum.num2) {
        misses.push(`${miss}: ${line}`);
      }
    });
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('reads every time span and temperature the generator can make, in nl, en and es, as true steps short enough for a phone (2026-12-11)', () => {
    // groep.ts: a start 5 to 55 past 7, 8 or 9; an end 5 to 55 past the next whole hour or one or two after it.
    // question.component.spec.ts enumerates the same sums for the story card: keep the two in step
    const spans: [number, number][] = [];
    for (let start = 7 * 60 + 5; start < 10 * 60; start += 5) {
      for (let end = Math.ceil(start / 60) * 60 + 5; end < Math.ceil(start / 60) * 60 + 180; end += 5) {
        if (start % 60 && end % 60) {
          spans.push([end, start]);
        }
      }
    }
    const temperatures: [string, number, number][] = [];
    ['temperatuur-op', 'temperatuur-af'].forEach(form => {
      for (let num1 = 1; num1 <= 15; num1++) {
        for (let num2 = 1; num2 <= 12; num2++) {
          temperatures.push([form, num1, num2]);
        }
      }
    });
    expect(spans.length).toBe(1089);
    expect(temperatures.length).toBe(360);
    // every span the generator makes is among them
    const made800 = made('tijdsduur', 800).filter(sum => !spans.some(([end, start]) => end === sum.num1 && start === sum.num2));
    expect(made800.map(sum => `${clock(sum.num2)} → ${clock(sum.num1)}`)).toEqual([]);

    const LANGUAGES: [string, StepWords | undefined][] = [
      [',', undefined], ['.', { of: 'of', or: 'or', language: 'en' }], [',', { of: 'de', or: 'o', language: 'es' }]
    ];
    const misses: string[] = [];
    const lengths = new Set<number>();
    const lines = (form: SumForm, num1: number, num2: number, operation: string) =>
      LANGUAGES.map(([point, words]) => formWorkedStep(form, num1, num2, operation, point, words)!);
    spans.forEach(([end, start]) => {
      const [nl, ...others] = lines('tijdsduur', end, start, '-');
      const miss = reads(nl) || timeLineMiss(nl, end, start) || (others.some(line => line !== nl) ? 'not the same in en and es' : '');
      lengths.add(nl.split(' → ').length);
      if (miss) {
        misses.push(`${miss}: ${nl}`);
      }
    });
    temperatures.forEach(([form, num1, num2]) => {
      const [nl, ...others] = lines(form as SumForm, num1, num2, '+');
      const miss = reads(nl) || thermometerMiss(nl, form, num1, num2) || (others.some(line => line !== nl) ? 'not the same in en and es' : '');
      if (miss) {
        misses.push(`${miss}: ${nl}`);
      }
    });
    expect(misses.slice(0, 5)).withContext(`${misses.length} of 1449`).toEqual([]);
    expect(Array.from(lengths).sort()).toEqual([4, 5, 6]);
  });

  it('works numbers below nought out without their signs first, then the sign, ending on the answer', () => {
    const misses: string[] = [];
    made('negatief-plus-min').concat(made('negatief-keer-deel')).forEach(sum => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation)!;
      const steps = line.split(' → ');
      // the sums without signs are true, and the last step is the answer, with a real minus
      const plain = steps.filter(step => /^\d+ [×:−+] \d+ = \d+$/.test(step.replace(/\u2212/g, '−')));
      const last = steps[steps.length - 1];
      if (!plain.length || !plain.every(step => holds(step.replace(/\u2212/g, '−'), 0))
          || (last !== signed(answer(sum)) && !last.endsWith(`= ${signed(answer(sum))}`))) {
        misses.push(`${sum.num1} ${sum.operation} ${sum.num2}: ${line} [${plain.join(' | ')}]`);
      }
    });
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('works fractions with different denominators out by writing both over the common one, then adding', () => {
    const misses: string[] = [];
    made('ongelijknamige-breuken').forEach(sum => {
      const [first, second, last] = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation)!.split(' → ');
      const same = (step: string) => {
        const [a, b, c, d] = step.split(/ = |\//).map(Number);
        return a * d === b * c;
      };
      if (!same(first) || !same(second) || !holds(last, 0) || !last.endsWith(`= ${answer(sum)}`)) {
        misses.push(`${first} → ${second} → ${last}`);
      }
    });
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('rounds to one decimal by the figure after it, a 5 or more going up, and says so, ending on the answer with one decimal', () => {
    const misses: string[] = [];
    made('afronden-decimaal').forEach(sum => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation)!;
      // 24,98: 8 ≥ 5 → 24,9 + 0,1 = 25,0, the carry over the comma a step of its own (2026-12-04)
      const end = sum.num1 % 100 >= 95 ? `→ ${oneDecimal(answer(sum) - 10)} + 0,1 = ` : '→ ';
      if (!line.startsWith(`${decimal(sum.num1, 2)}: ${sum.num1 % 10} `) || !line.endsWith(`${end}${oneDecimal(answer(sum))}`)) {
        misses.push(line);
      }
    });
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('works a power out as the number that many times, and Pythagoras as a² + b² then the root', () => {
    const misses: string[] = [];
    made('machten').forEach(sum => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation)!;
      const factors = line.split(' = ')[0].split(' × ').map(Number);
      if (factors.length !== Number(sum.form!.split('-')[1]) || factors.some(f => f !== sum.num2) || !line.endsWith(`= ${answer(sum)}`)) {
        misses.push(line);
      }
    });
    made('pythagoras').forEach(sum => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation)!;
      const [squares, root] = line.split(' → ');
      const [a, b] = squares.match(/^(\d+)² \+ (\d+)²/)!.slice(1).map(Number);
      if (a * a + b * b !== sum.num1 || root !== `√${sum.num1} = ${answer(sum)}`) {
        misses.push(line);
      }
    });
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('works klas 3 and 4 out so that each line ends on the answer, as the child types it', () => {
    const topics = ['haakjes-vergelijking', 'x-beide-kanten', 'negatieve-machten', 'wetenschappelijk', 'groeifactor', 'kwadraat-vergelijking',
      'ontbinden', 'groei-twee-stappen', 'wortels-vereenvoudigen', 'goniometrie', 'formule-herleiden', 'procent-stappen'];
    const misses: string[] = [];
    topics.forEach(topic => made(topic).forEach(sum => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation)!;
      const places = placesOf(sum.form);
      const shown = places ? decimal(answer(sum), places) : signed(answer(sum));
      if (!line || !line.endsWith(shown)) {
        misses.push(`${topic}: ${line} (wanted ${shown})`);
      }
    }));
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('sets the thousands apart from 10 000 up, as a workbook prints them, and leaves four figures together', () => {
    expect(grouped(2345)).toBe('2345');
    expect(grouped(9999)).toBe('9999');
    expect(grouped(10000)).toBe('10\u202f000');
    expect(grouped(345678)).toBe('345\u202f678');
    expect(read(sumLayout({ num1: 34567, num2: 1234, sign: '+' }, WORDS))).toBe('34\u202f567 + 1234 = ?');
  });

  it('reads a typed answer in tenths, with a comma or a point, and nothing else', () => {
    expect(typedTenths('0,7')).toBe(7);
    expect(typedTenths('0.7')).toBe(7);
    expect(typedTenths('.7')).toBe(7);
    expect(typedTenths('4,2')).toBe(42);
    expect(typedTenths('4')).toBe(40);
    expect(typedTenths('4,0')).toBe(40);
    expect(typedTenths('0,70')).toBe(7);
    // 0,75 is not 0,8, and not a number of tenths at all
    expect(typedTenths('0,75')).toBeNaN();
    expect(typedTenths('')).toBeNaN();
    expect(typedTenths(',')).toBeNaN();
    expect(typedTenths('4,')).toBeNaN();
    expect(typedTenths('1,2,3')).toBeNaN();
    expect(typedTenths('-0,7')).toBeNaN();
  });

  it('writes hundredths and thousandths as school does, with no noughts at the end: 3,45, 0,72, 0,072, 345', () => {
    expect(decimal(345, 2)).toBe('3,45');
    expect(decimal(34500, 2)).toBe('345');
    expect(decimal(720, 3)).toBe('0,72');
    expect(decimal(72, 3)).toBe('0,072');
    expect(decimal(4500, 3)).toBe('4,5');
    expect(decimal(345, 2, '.')).toBe('3.45');
  });

  it('reads a typed answer in hundredths or thousandths, and nothing finer than the sum counts in', () => {
    expect(typedDecimal('0,72', 3)).toBe(720);
    expect(typedDecimal('0.072', 3)).toBe(72);
    expect(typedDecimal('345', 2)).toBe(34500);
    expect(typedDecimal('3,45', 2)).toBe(345);
    expect(typedDecimal('3,450', 2)).toBe(345);
    expect(typedDecimal('3,451', 2)).toBeNaN();
    expect(typedDecimal('34,5', 2)).toBe(3450);
  });

  it('works a measure with a comma out from its unit and as written, both true, ending on the answer', () => {
    const misses: string[] = [];
    // a comma number times or shared by 10, 100 or 1000, or times a table, is split or goes a ten at a time (the specs above)
    made('metriek').forEach(sum => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation)!;
      const steps = line.split(' → ');
      if (steps.length !== 2 || !steps.every(step => holds(step, 0)) || !line.endsWith(decimal(answer(sum), placesOf(sum.form)))) {
        misses.push(`metriek: ${line}`);
      }
    });
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('writes tenths as school does: 0,7 with a nought in front, 4 for a whole number', () => {
    expect(tenths(7)).toBe('0,7');
    expect(tenths(42)).toBe('4,2');
    expect(tenths(40)).toBe('4');
    expect(tenths(7, '.')).toBe('0.7');
  });

  describe('as school sets them', () => {
    it('makes 10 in groep 3: 1 + ? = 10 to 9 + ? = 10, never 0 + 10 or 10 + 0', () => {
      const seen = new Set(made('aanvullen-tot-10').map(sum => sum.num2));
      expect(seen).toEqual(new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]));
      made('aanvullen-tot-10').forEach(sum => expect(sum.num1).toBe(10));
    });

    it('splits a number up to 10 into two parts, neither of them nothing', () => {
      made('splitsen-tot-10').forEach(sum => {
        expect(sum.num1).toBeLessThanOrEqual(10);
        expect(sum.num2).toBeGreaterThanOrEqual(1);
        expect(answer(sum)).toBeGreaterThanOrEqual(1);
      });
    });

    it('doubles and halves within 20 in groep 3, within 100 in groep 4', () => {
      made('dubbel-van-tot-20').forEach(sum => expect(answer(sum)).toBeLessThanOrEqual(20));
      made('helft-van-tot-20').forEach(sum => expect(sum.num1).toBeLessThanOrEqual(20));
      made('dubbel-van-tot-100').forEach(sum => {
        expect(answer(sum)).toBeGreaterThan(20);
        expect(answer(sum)).toBeLessThanOrEqual(100);
      });
      made('helft-van-tot-100').forEach(sum => {
        expect(sum.num1).toBeGreaterThan(20);
        expect(sum.num1).toBeLessThanOrEqual(100);
      });
      // A half that comes out whole: de helft van 15 is groep 6's, with a comma
      FORM_TOPICS.filter(topic => /^helft/.test(topic)).forEach(topic =>
        made(topic).forEach(sum => expect(sum.num1 % 2).withContext(`${topic} ${sum.num1}`).toBe(0)));
    });

    it('takes a third, a quarter or a fifth of an amount that shares out whole, in groep 5', () => {
      made('deel-van').forEach(sum => {
        expect([3, 4, 5]).toContain(sum.num2);
        expect(sum.num1 % sum.num2).withContext(`${sum.num1} : ${sum.num2}`).toBe(0);
        expect(answer(sum)).toBeGreaterThanOrEqual(2);
        expect(answer(sum)).toBeLessThanOrEqual(10);
      });
    });

    it('brings each form in at its moment: aanvullen in the middle of groep 3, the rest at its end, to 100 at the end of groep 4', () => {
      // The biggest number in the sum as written: 14 in dubbel 7 = 14, 16 in de helft van 16
      const size = (sum: SchoolSum) => Math.max(sum.num1, answer(sum));
      const firstSeen = (form: SumForm, within: '20' | '100') => {
        for (const groep of [3, 4, 5, 6]) {
          for (const moment of ['B', 'M', 'E'] as Moment[]) {
            const random = seeded(groep * 7 + moment.charCodeAt(0));
            for (let i = 0; i < 400; i++) {
              const sum = schoolSum(groep, moment, random)!;
              if (sum.form === form && (within === '20' ? size(sum) <= 20 : size(sum) > 20)) {
                return `${groep}${moment}`;
              }
            }
          }
        }
        return 'never';
      };
      expect(firstSeen('aanvullen', '20')).toBe('3M');
      expect(firstSeen('splitsen', '20')).toBe('3E');
      expect(firstSeen('dubbel', '20')).toBe('3E');
      expect(firstSeen('helft', '20')).toBe('3E');
      expect(firstSeen('dubbel', '100')).toBe('4E');
      expect(firstSeen('helft', '100')).toBe('4E');
      expect(firstSeen('deel', '100')).toBe('5M');
      expect(firstSeen('rest', '100')).toBe('5E');
      expect(firstSeen('m-cm', '100')).toBe('5E');
      expect(firstSeen('afronden', '100')).toBe('6E');
    });

    it('takes more than one part of an amount in groep 6: a fraction in its simplest form, of an amount that shares out whole', () => {
      const gcd = (a: number, b: number): number => b ? gcd(b, a % b) : a;
      const denominators = new Set<number>();
      made('breuk-van').forEach(sum => {
        const written = read(sumLayout({ num1: sum.num1, num2: sum.num2, sign: '×', form: sum.form }, WORDS));
        const [glyph, , amount] = written.split(' ');
        const [top, bottom] = GLYPHS[glyph];
        denominators.add(bottom);
        expect(top).withContext(written).toBeGreaterThan(1);
        expect(top).withContext(written).toBeLessThan(bottom);
        expect(gcd(top, bottom)).withContext(written).toBe(1);
        expect(+amount % bottom).withContext(written).toBe(0);
        // a part more than one: ¾ van 4 asks nothing a child needs to share out
        expect(+amount / bottom).withContext(written).toBeGreaterThanOrEqual(2);
        expect(+amount).withContext(written).toBeLessThanOrEqual(80);
      });
      expect(denominators).toEqual(new Set([3, 4, 5, 6, 8]));
    });

    it('writes a fraction over a bigger denominator in groep 6, up to 20: ½ = ?/8, never the same denominator again', () => {
      const seen = new Set<string>();
      made('gelijke-breuken').forEach(sum => {
        const written = read(sumLayout({ num1: sum.num1, num2: sum.num2, sign: '×', form: sum.form }, WORDS));
        seen.add(written);
        const [glyph, , , , under] = written.split(' ');
        const [top, bottom] = GLYPHS[glyph];
        expect(top).withContext(written).toBeLessThan(bottom);
        expect(+under).withContext(written).toBeGreaterThan(bottom);
        expect(+under).withContext(written).toBeLessThanOrEqual(20);
      });
      expect(seen.has('½ = ? / 8')).toBeTrue();
    });

    it('measures a rectangle in whole metres in groep 6, longer than it is wide', () => {
      made('oppervlakte').forEach(sum => {
        expect(sum.num2).toBeGreaterThanOrEqual(2);
        expect(sum.num1).toBeGreaterThan(sum.num2);
        expect(sum.num1).toBeLessThanOrEqual(12);
      });
    });

    it('adds and takes away tenths at the end of groep 6: below 10, never a whole number in the sum, never below nought', () => {
      const sums = made('tienden', 600);
      sums.forEach(sum => {
        const written = read(sumLayout({ num1: sum.num1, num2: sum.num2, sign: sum.operation === '-' ? '−' : '+', form: sum.form }, WORDS));
        expect(sum.num1 % 10).withContext(written).not.toBe(0);
        expect(sum.num2 % 10).withContext(written).not.toBe(0);
        expect(answer(sum)).withContext(written).toBeGreaterThan(0);
        expect(answer(sum)).withContext(written).toBeLessThan(100);
      });
      expect(new Set(sums.map(sum => sum.operation))).toEqual(new Set(['+', '-']));
      // both 0,3 + 0,4 and sums past one whole: 1,5 + 2,7
      expect(sums.some(sum => sum.num1 < 10 && sum.num2 < 10)).toBeTrue();
      expect(sums.some(sum => sum.operation === '+' && sum.num1 > 10 && sum.num2 > 10)).toBeTrue();
      // the tenths carry over a whole: 0,8 + 0,5 = 1,3
      expect(sums.some(sum => sum.operation === '+' && sum.num1 % 10 + sum.num2 % 10 > 10)).toBeTrue();
      // How each one is worked out after two tries is held over every sum the topic makes, at the end of this file
    });

    it('multiplies and shares by 10, 100 and 1000 in groep 7, never more than three figures after the comma', () => {
      const sums = made('komma-maal-10', 800);
      sums.forEach(sum => {
        const at = `${decimal(sum.num1, placesOf(sum.form))} ${sum.operation} ${sum.num2}`;
        expect([10, 100, 1000]).toContain(sum.num2);
        if (sum.operation === '*') {
          // 4,5 or 3,45: a comma number, not a whole one
          expect(decimal(sum.num1, placesOf(sum.form))).withContext(at).toContain(',');
        } else {
          expect(sum.num1 % sum.num2).withContext(at).toBe(0);
          expect(placesOf(sum.form)).toBeLessThanOrEqual(3);
        }
      });
      expect(new Set(sums.map(sum => sum.operation))).toEqual(new Set(['*', '/']));
      ['*', '/'].forEach(op => expect(new Set(sums.filter(sum => sum.operation === op).map(sum => sum.num2))).withContext(op).toEqual(new Set([10, 100, 1000])));
      // 72 : 100 from a whole number, 4,5 : 10 from a comma number with one figure after the comma
      expect(sums.some(sum => sum.operation === '/' && !decimal(sum.num1, 3).includes(','))).toBeTrue();
      expect(sums.some(sum => sum.operation === '/' && decimal(sum.num1, 3).includes(','))).toBeTrue();
      sums.filter(sum => sum.operation === '/').forEach(sum =>
        expect((decimal(sum.num1, 3).split(',')[1] || '').length).withContext(decimal(sum.num1, 3)).toBeLessThanOrEqual(1));
      // 4,5 × 10 and 3,45 × 100: one and two figures after the comma
      const figuresAfter = (sum: SchoolSum) => decimal(sum.num1, 2).split(',')[1].length;
      expect(new Set(sums.filter(sum => sum.operation === '*').map(figuresAfter))).toEqual(new Set([1, 2]));
    });

    it('multiplies a comma number by a whole one at the end of groep 7: 2,5 × 4, 1,25 × 8, some coming out whole', () => {
      const sums = made('kommagetal-keer', 800);
      sums.forEach(sum => {
        expect(decimal(sum.num1, 2)).toContain(',');
        expect(sum.num2).toBeGreaterThanOrEqual(2);
        expect(sum.num2).toBeLessThanOrEqual(9);
      });
      expect(sums.some(sum => !decimal(answer(sum), 2).includes(','))).toBeTrue();
      // two figures after the comma only for a quarter or three quarters (1,25, 2,75), times 4 or 8: they come out whole
      const quarters = sums.filter(sum => decimal(sum.num1, 2).split(',')[1].length === 2);
      expect(new Set(quarters.map(sum => sum.num1 % 100))).toEqual(new Set([25, 75]));
      quarters.forEach(sum => expect(answer(sum) % 100).withContext(`${decimal(sum.num1, 2)} × ${sum.num2}`).toBe(0));
    });

    it('changes a measure with a comma into a smaller unit at the end of groep 7: 1000 m in a km and g in a kg, 10 dl in a litre, 100 cm in a metre', () => {
      const factor: { [form: string]: number } = { 'komma-km-m': 1000, 'komma-kg-g': 1000, 'komma-l-dl': 10, 'komma-m-cm': 100 };
      const seen = new Set<string>();
      made('metriek', 600).forEach(sum => {
        seen.add(sum.form!);
        expect(sum.num2).withContext(sum.form!).toBe(factor[sum.form!]);
        expect(tenths(sum.num1)).withContext(sum.form!).toContain(',');
        expect(sum.num1).toBeLessThan(100);
      });
      expect(seen).toEqual(new Set(Object.keys(factor)));
    });

    it('adds and takes away fractions with the same denominator in groep 7, the answer a part of a whole: never nothing, never a whole', () => {
      const sums = made('gelijknamige-breuken', 800);
      sums.forEach(sum => {
        const under = Number(sum.form!.split('-')[1]);
        const at = `${sum.num1}/${under} ${sum.operation} ${sum.num2}/${under}`;
        expect(Math.min(sum.num1, sum.num2)).withContext(at).toBeGreaterThanOrEqual(1);
        expect(Math.max(sum.num1, sum.num2)).withContext(at).toBeLessThan(under);
        expect(answer(sum)).withContext(at).toBeGreaterThanOrEqual(1);
        expect(answer(sum)).withContext(at).toBeLessThan(under);
      });
      expect(new Set(sums.map(sum => sum.operation))).toEqual(new Set(['+', '-']));
      // tenths and twelfths too, the box then standing over the 10 or 12 so the sum fits a 320px phone
      expect(new Set(sums.map(sum => Number(sum.form!.split('-')[1])))).toEqual(new Set([4, 5, 6, 8, 10, 12]));
      sums.filter(sum => /-1[02]$/.test(sum.form!)).forEach(sum =>
        expect(sumLayout({ num1: sum.num1, num2: sum.num2, sign: '+', form: sum.form }, WORDS).over).toBeTrue());
    });

    it('writes the fractions school knows as decimals in groep 7: halves, quarters, fifths and a tenth, in hundredths', () => {
      const seen = new Set<string>();
      made('breuk-naar-komma', 800).forEach(sum => {
        const glyph = read(sumLayout({ num1: sum.num1, num2: sum.num2, sign: '×', form: sum.form }, WORDS)).split(' ')[0];
        seen.add(glyph);
        const [top, bottom] = GLYPHS[glyph];
        // ¼ is 25 hundredths: below a whole, and never finer than hundredths (⅛ = 0,125 is groep 8)
        expect(answer(sum) * bottom).withContext(glyph).toBe(100 * top);
        expect(answer(sum)).toBeLessThan(100);
      });
      expect(seen).toEqual(new Set(['½', '¼', '¾', '⅕', '⅖', '⅗', '⅘', '⅒']));
    });

    it('prices packs through the price of one in groep 7: whole euros, a different number of packs asked, fewer and more', () => {
      const sums = made('verhoudingen', 800);
      sums.forEach(sum => {
        const packs = Number(sum.form!.split('-')[1]);
        const at = `${packs} → ${packs * sum.num2}, ${sum.num1} → ?`;
        expect(sum.num1).withContext(at).not.toBe(packs);
        expect(sum.num1).withContext(at).toBeGreaterThanOrEqual(2);
        // one pak costs a whole number of euros, 2 to 9: the step through 1 is a table sum
        expect(sum.num2).withContext(at).toBeGreaterThanOrEqual(2);
        expect(sum.num2).withContext(at).toBeLessThanOrEqual(9);
      });
      expect(sums.some(sum => sum.num1 < Number(sum.form!.split('-')[1]))).toBeTrue();
      expect(sums.some(sum => sum.num1 > Number(sum.form!.split('-')[1]))).toBeTrue();
    });

    it('takes 10%, 20%, 25% or 50% off a price in groep 7, the discount and what is paid both whole euros', () => {
      const sums = made('korting', 800);
      sums.forEach(sum => {
        const percent = Number(sum.form!.split('-')[1]);
        const at = `${percent}% korting op €${sum.num1}`;
        expect(100 * sum.num2).withContext(at).toBe(percent * sum.num1);
        expect(sum.num1).withContext(at).toBeGreaterThanOrEqual(20);
        expect(sum.num1).withContext(at).toBeLessThanOrEqual(200);
      });
      expect(new Set(sums.map(sum => Number(sum.form!.split('-')[1])))).toEqual(new Set([10, 20, 25, 50]));
      // prices as a shop has them, €45 as well as €120: many, and not only round tens
      expect(new Set(sums.map(sum => sum.num1)).size).toBeGreaterThan(40);
      ['korting-20', 'korting-25', 'korting-50'].forEach(form =>
        expect(sums.some(sum => sum.form === form && sum.num1 % 10 !== 0)).withContext(form).toBeTrue());
    });

    it('takes any percentage of an amount in groep 8, through 10%, 5% or 1%, never only the 10%, 25% and 50% of groep 7', () => {
      const sums = made('procent-van', 900);
      const seen = new Set<string>();
      sums.forEach(sum => {
        const step = Number(sum.form!.split('-')[2]);
        const percent = step * sum.num2;
        const amount = sum.num1 * 100 / step;
        const at = `${percent}% van ${amount}`;
        seen.add(sum.form!);
        expect([10, 25, 50]).withContext(at).not.toContain(percent);
        expect(percent).withContext(at).toBeLessThan(100);
        // through 1% only what 5% and 10% cannot do: 12%, 36%
        if (step === 1) {
          expect(percent % 5).withContext(at).not.toBe(0);
        }
        expect(Number.isInteger(amount)).withContext(at).toBeTrue();
        expect(amount).withContext(at).toBeLessThanOrEqual(1000);
      });
      expect(seen).toEqual(new Set(['procent-via-10', 'procent-via-5', 'procent-via-1']));
      // 15% van 60, the doc's own example, is one of them
      expect(sums.some(sum => sum.form === 'procent-via-5' && sum.num1 === 3 && sum.num2 === 3)).toBeTrue();
    });

    it('works a percentage out through the handy ones, 50%, 25%, 10%, 5% and 1%, never a sum harder than it (2026-11-29)', () => {
      // "5% van 280 = 14 → 13 × 14 = 182" and "1% van 700 = 7 → 42 × 7 = 294": harder than the question
      expect(formWorkedStep('procent-via-5', 14, 13, '*')).toBe('50% van 280 = 140 → 10% van 280 = 28 → 5% van 280 = 14 → 140 + 28 + 14 = 182');
      expect(formWorkedStep('procent-via-1', 7, 42, '*')).toBe('40% van 700 = 280 → 2% van 700 = 14 → 280 + 14 = 294');
      expect(formWorkedStep('procent-via-5', 14, 9, '*')).toBe('50% van 280 = 140 → 5% van 280 = 14 → 140 − 14 = 126');
      expect(formWorkedStep('procent-via-5', 14, 19, '*')).toBe('5% van 280 = 14 → 280 − 14 = 266');
      expect(formWorkedStep('procent-via-1', 7, 49, '*')).toBe('50% van 700 = 350 → 1% van 700 = 7 → 350 − 7 = 343');
      expect(formWorkedStep('procent-via-10', 46, 3, '*')).toBe('10% van 460 = 46 → 3 × 46 = 138');
      expect(formWorkedStep('procent-via-1', 7, 4, '*')).toBe('1% van 700 = 7 → 4 × 7 = 28');

      const sums = made('procent-van', 1500);
      const handy = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 25, 30, 40, 50, 60, 70, 80, 90];
      sums.forEach(sum => {
        const step = Number(sum.form!.split('-')[2]);
        const [whole, percent] = [sum.num1 * 100 / step, step * sum.num2];
        const at = `${percent}% van ${whole}`;
        const steps = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation)!.split(' → ');
        const parts: { [percent: number]: number } = {};
        steps.slice(0, -1).forEach(each => {
          const part = each.match(/^(\d+)% van (\d+) = (\d+)$/);
          if (part) {
            const [p, of, is] = part.slice(1).map(Number);
            expect([of, is * 100]).withContext(at).toEqual([whole, of * p]);
            expect(handy).withContext(at).toContain(p);
            parts[is] = p;
          }
        });
        const last = steps[steps.length - 1];
        const times = last.match(/^(\d+) × (\d+) = (\d+)$/);
        if (times) {
          // a table fact: 3 × 46, 4 × 7
          const [k, of, is] = times.slice(1).map(Number);
          expect(k).withContext(at).toBeLessThan(10);
          expect(k * of).withContext(at).toBe(is);
          expect(k * parts[of]).withContext(at).toBe(percent);
        } else {
          // the parts added or taken away, from nothing or from all of it, make the percentage asked
          const [terms, is] = last.split(' = ');
          let [sum100, total] = [0, 0];
          terms.split(/ (?=[+−])/).forEach((term, i) => {
            const sign = term.startsWith('−') ? -1 : 1;
            const value = Number(term.replace(/^[+−] /, ''));
            const p = i === 0 && value === whole && steps.length > 1 && !parts[value] ? 100 : parts[value];
            expect(p).withContext(`${at}: ${term}`).toBeDefined();
            sum100 += sign * p;
            total += sign * value;
          });
          expect(sum100).withContext(at).toBe(percent);
          expect(total).withContext(at).toBe(Number(is));
          expect(steps.length).withContext(at).toBeLessThanOrEqual(4);
        }
        expect(Number(last.split(' = ').pop())).withContext(at).toBe(sum.num1 * sum.num2);
        // never two numbers of two figures or more times each other
        expect(steps.some(each => /\d{2,} × \d{2,}/.test(each))).withContext(at).toBeFalse();
      });
    });

    it('asks what percentage one amount is of another in groep 8: a whole percentage, a whole part, never out of 100', () => {
      const sums = made('welk-procent', 800);
      sums.forEach(sum => {
        const part = sum.num1 / 100;
        const at = `${part} van ${sum.num2}`;
        expect(Number.isInteger(part)).withContext(at).toBeTrue();
        expect(part).withContext(at).toBeGreaterThanOrEqual(1);
        expect(Number.isInteger(answer(sum))).withContext(at).toBeTrue();
        expect(answer(sum)).withContext(at).toBeLessThan(100);
        expect(sum.num2).withContext(at).not.toBe(100);
      });
      expect(new Set(sums.map(sum => answer(sum))).size).toBeGreaterThan(8);
    });

    it('works out which percentage through a handy part of the whole: a quarter, a fifth, 10% or 5% (2026-11-13)', () => {
      expect(formWorkedStep('welk-procent', 5700, 190, '/')).toBe('10% van 190 = 19 → 57 : 19 = 3 → 3 × 10% = 30%');
      expect(formWorkedStep('welk-procent', 7200, 96, '/')).toBe('25% van 96 = 24 → 72 : 24 = 3 → 3 × 25% = 75%');
      expect(formWorkedStep('welk-procent', 2100, 35, '/')).toBe('20% van 35 = 7 → 21 : 7 = 3 → 3 × 20% = 60%');
      expect(formWorkedStep('welk-procent', 900, 60, '/')).toBe('5% van 60 = 3 → 9 : 3 = 3 → 3 × 5% = 15%');
      // the part is the handy part itself: the whole shared out says so
      expect(formWorkedStep('welk-procent', 1900, 190, '/')).toBe('190 : 10 = 19 → 10%');
      expect(formWorkedStep('welk-procent', 700, 35, '/')).toBe('35 : 5 = 7 → 20%');
      expect(formWorkedStep('welk-procent', 300, 60, '/')).toBe('60 : 20 = 3 → 5%');
      // 3 van 20: 5% of 20 is 1, and nothing is shared by 1
      expect(formWorkedStep('welk-procent', 300, 20, '/')).toBe('5% van 20 = 1 → 3 × 5% = 15%');
      // in the child's own words
      expect(formWorkedStep('welk-procent', 5700, 190, '/', '.', { of: 'of', or: 'or' }))
        .toBe('10% of 190 = 19 → 57 : 19 = 3 → 3 × 10% = 30%');
    });

    it('holds every welk-procent groep 8 asks to a line of whole numbers no bigger than the whole, true and on its answer (2026-11-13)', () => {
      made('welk-procent', 800).forEach(sum => {
        const [part, whole, percent] = [sum.num1 / 100, sum.num2, answer(sum)];
        const line = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation)!;
        const at = `${part} van ${whole}: ${line}`;
        expect(line.endsWith(`${percent}%`)).withContext(at).toBeTrue();
        // the old line shared 5700 by 190: nothing here is past the whole (or a percentage, under 100)
        (line.match(/\d+/g) || []).map(Number).forEach(value => expect(value).withContext(at).toBeLessThanOrEqual(Math.max(whole, 100)));
        expect(line).withContext(at).not.toMatch(/\d[.,]\d/);
        const steps = line.split(' → ');
        const whole4 = steps[0].match(/^(\d+) : (\d+) = (\d+)$/);
        if (whole4) {
          // 72 : 4 = 18 → 25%: the whole in so many parts is the part
          const [, shared, by, is] = whole4.map(Number);
          expect([shared, shared / by, is, 100 / by]).withContext(at).toEqual([whole, part, part, percent]);
          expect(steps.length).withContext(at).toBe(2);
          return;
        }
        // 10% van 190 = 19 → 57 : 19 = 3 → 3 × 10% = 30%
        const [, unit, of, amount] = steps[0].match(/^(\d+)% van (\d+) = (\d+)$/)!.map(Number);
        expect([of, of * unit / 100]).withContext(at).toEqual([whole, amount]);
        const times = part / amount;
        expect(times).withContext(at).toBeGreaterThan(1);
        expect(times * unit).withContext(at).toBe(percent);
        expect(steps[steps.length - 1]).withContext(at).toBe(`${times} × ${unit}% = ${percent}%`);
        // 3 van 20: 5% of 20 is 1, so the 3 is three of them as it stands, with no sharing by 1
        expect(steps.slice(1, -1)).withContext(at).toEqual(amount === 1 ? [] : [`${part} : ${amount} = ${times}`]);
      });
    });

    it('takes parts of bigger amounts in groep 8: ⅔ van 45, past what groep 6 asked', () => {
      const sums = made('breuk-van-groot', 800);
      sums.forEach(sum => expect(sum.num2).toBeGreaterThanOrEqual(2));
      expect(sums.some(sum => sum.num1 * Number(sum.form!.split('-')[1]) > 100)).toBeTrue();
      expect(sums.some(sum => sum.form === 'van-3' && sum.num1 === 15 && sum.num2 === 2)).toBeTrue();
    });

    it('reads a map at 1 : 100, 1 : 200, 1 : 500 and 1 : 1000 in groep 8, in whole metres', () => {
      const sums = made('schaal', 600);
      sums.forEach(sum => expect(sum.num2 * 100).toBe(Number(sum.form!.split('-')[1])));
      expect(new Set(sums.map(sum => sum.form))).toEqual(new Set(['schaal-100', 'schaal-200', 'schaal-500', 'schaal-1000']));
    });

    it('asks the mean of three or four different numbers in groep 8, every one above nothing, the mean a whole number', () => {
      const sums = made('gemiddelde', 800);
      sums.forEach(sum => {
        const values = meanList(sum.num1, sum.num2);
        const at = values.join(', ');
        expect(values.length).withContext(at).toBe(sum.num2);
        expect(new Set(values).size).withContext(at).toBe(values.length);
        values.forEach(value => expect(value).withContext(at).toBeGreaterThan(0));
        expect(values.reduce((total, value) => total + value, 0)).withContext(at).toBe(sum.num1);
        expect(Number.isInteger(answer(sum))).withContext(at).toBeTrue();
        // the mean is somewhere in the middle, not one of the numbers given
        expect(values).withContext(at).not.toContain(answer(sum));
      });
      expect(new Set(sums.map(sum => sum.num2))).toEqual(new Set([3, 4]));
      // four of two figures each and the box do not fit one line of a 320px phone: four are small
      sums.filter(sum => sum.num2 === 4).forEach(sum =>
        expect(meanList(sum.num1, sum.num2).join(', ').replace(/\D/g, '').length).withContext(meanList(sum.num1, 4).join(', ')).toBeLessThanOrEqual(6));
      // the same sum is always the same list: a missed one comes back as it was
      expect(meanList(36, 3)).toEqual(meanList(36, 3));
    });

    it('asks the volume of a box at the end of groep 8, three whole numbers of cm, and litres in m³ and cm³', () => {
      made('inhoud', 600).forEach(sum => {
        const length = Number(sum.form!.split('-')[1]);
        expect(sum.num1 % length).toBe(0);
        expect(answer(sum)).toBeLessThanOrEqual(1000);
        expect(Math.min(length, sum.num1 / length, sum.num2)).toBeGreaterThanOrEqual(2);
      });
      expect(new Set(made('liters', 200).map(sum => sum.form))).toEqual(new Set(['m3-l', 'l-cm3']));
    });

    it('asks how long from one time to another in groep 8: never on the hour, always past one, at most four hours', () => {
      const sums = made('tijdsduur', 800);
      sums.forEach(sum => {
        const at = `${clock(sum.num2)} → ${clock(sum.num1)}`;
        expect(sum.num1 % 60).withContext(at).not.toBe(0);
        expect(sum.num2 % 60).withContext(at).not.toBe(0);
        expect(Math.floor(sum.num1 / 60)).withContext(at).toBeGreaterThan(Math.floor(sum.num2 / 60));
        expect(answer(sum)).withContext(at).toBeLessThan(240);
        expect(sum.num1 % 5 + sum.num2 % 5).withContext(at).toBe(0);
        // a school morning, starting before 10:00, so both times fit one line of a 320px phone
        expect(sum.num2).withContext(at).toBeLessThan(600);
      });
      expect(sums.some(sum => answer(sum) < 60)).toBeTrue();
      expect(sums.some(sum => answer(sum) > 120)).toBeTrue();
    });

    it('asks how far at a speed in groep 8: whole and half hours, whole kilometres', () => {
      const sums = made('snelheid', 600);
      sums.forEach(sum => {
        expect(sum.num1).toBeGreaterThanOrEqual(3);
        expect(Number.isInteger(answer(sum))).toBeTrue();
      });
      expect(sums.some(sum => sum.num1 % 2 === 1)).toBeTrue();
      expect(sums.some(sum => sum.num1 % 2 === 0)).toBeTrue();
    });

    it('asks how many degrees between a temperature below nought and one above it in groep 8, up and down', () => {
      const sums = made('temperatuur', 600);
      sums.forEach(sum => {
        // num2 is how far below nought the cold one is: −3° is kept as 3
        expect(sum.num2).toBeGreaterThan(0);
        expect(sum.num1).toBeGreaterThan(0);
        expect(sum.operation).toBe('+');
      });
      expect(new Set(sums.map(sum => sum.form))).toEqual(new Set(['temperatuur-op', 'temperatuur-af']));
    });

    it('keeps something below nought in every klas 1 negative-number sum, never an answer of nought', () => {
      made('negatief-plus-min', 800).forEach(sum => {
        expect(sum.num1 < 0 || sum.num2 < 0 || answer(sum) < 0).withContext(`${sum.num1} ${sum.operation} ${sum.num2}`).toBeTrue();
        expect(answer(sum)).not.toBe(0);
      });
      const timesAndShare = made('negatief-keer-deel', 800);
      timesAndShare.forEach(sum => {
        expect(sum.num1 < 0 || sum.num2 < 0).toBeTrue();
        expect(Number.isInteger(answer(sum))).toBeTrue();
      });
      expect(new Set(timesAndShare.map(sum => sum.operation))).toEqual(new Set(['*', '/']));
      expect(timesAndShare.some(sum => answer(sum) > 0)).withContext('− × − = +').toBeTrue();
    });

    it('asks the order of operations so that reading left to right gives a different answer', () => {
      made('voorrang', 600).forEach(sum => {
        const by = Number(sum.form!.split('-')[1]);
        const leftToRight = sum.operation === '+' ? (sum.num1 + sum.num2 / by) * by : (sum.num1 - sum.num2 / by) * by;
        expect(answer(sum)).toBeGreaterThan(0);
        expect(leftToRight).not.toBe(answer(sum));
      });
      made('haakjes', 600).forEach(sum => {
        const first = Number(sum.form!.split('-')[1]);
        // without the brackets: first + second × num2
        expect(first + (sum.num1 - first) * sum.num2).not.toBe(answer(sum));
      });
    });

    it('adds and takes away fractions with different denominators in klas 1, the answer a part of a whole', () => {
      const sums = made('ongelijknamige-breuken', 800);
      sums.forEach(sum => {
        const common = denominatorsOf(sum.form as UnlikeFractionForm)[2];
        expect(answer(sum)).toBeGreaterThan(0);
        expect(answer(sum)).toBeLessThan(common);
      });
      expect(new Set(sums.map(sum => sum.operation))).toEqual(new Set(['+', '-']));
      // each fraction in its simplest form, as it is written: 1/3, never 2/6
      sums.forEach(sum => {
        const [first, second, common] = denominatorsOf(sum.form as UnlikeFractionForm);
        const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
        expect(gcd(sum.num1 * first / common, first)).toBe(1);
        expect(gcd(sum.num2 * second / common, second)).toBe(1);
      });
      // the common denominator one figure, so the sum fits one line of a 320px phone
      sums.forEach(sum => expect(denominatorsOf(sum.form as UnlikeFractionForm)[2]).toBeLessThan(10));
    });

    it('asks powers a head can work out, roots of the squares to 15², and equations with a whole x above nought', () => {
      made('machten', 600).forEach(sum => expect(answer(sum)).toBeLessThanOrEqual(256));
      made('wortels', 600).forEach(sum => expect(Number.isInteger(answer(sum))).toBeTrue());
      const equations = made('vergelijkingen', 600);
      equations.forEach(sum => {
        expect(Number.isInteger(answer(sum))).toBeTrue();
        expect(answer(sum)).toBeGreaterThan(0);
      });
      expect(equations.some(sum => sum.num2 === 1)).withContext('x + 7 = 15, one step').toBeTrue();
      expect(equations.some(sum => sum.num2 > 1)).withContext('3x + 5 = 20, two steps').toBeTrue();
    });

    it('puts a percentage on a price or takes it off in whole euros, and Pythagoras always has a whole long side', () => {
      const changes = made('procent-erbij-eraf', 800);
      changes.forEach(sum => {
        const percent = Number(sum.form!.split('-')[1]);
        expect(100 * sum.num2).toBe(percent * sum.num1);
        // under €100, so the card fits one line of a 320px phone
        expect(sum.num1).toBeLessThan(100);
      });
      expect(new Set(changes.map(sum => sum.operation))).toEqual(new Set(['+', '-']));
      made('pythagoras', 600).forEach(sum => expect(answer(sum) * answer(sum)).toBe(sum.num1));
    });

    it('keeps every klas 3 and 4 answer whole where it must be: x above nought, the largest solution, a whole side', () => {
      made('haakjes-vergelijking', 600).forEach(sum => expect(answer(sum)).toBeGreaterThan(0));
      made('x-beide-kanten', 600).forEach(sum => expect(Number.isInteger(answer(sum)) && answer(sum) > 0).toBeTrue());
      made('ontbinden', 600).forEach(sum => expect(answer(sum)).toBeGreaterThan(sum.num2));
      made('goniometrie', 600).forEach(sum => expect((sum.num1 * sum.num2) % 100).toBe(0));
      made('groeifactor', 600).forEach(sum => expect((sum.num1 * sum.num2) % 100).toBe(0));
      const powers = made('negatieve-machten', 600);
      expect(powers.some(sum => sum.form === 'minkwadraat')).toBeTrue();
      expect(powers.some(sum => answer(sum) > 0) && powers.some(sum => answer(sum) < 0)).toBeTrue();
    });

    it('never asks to round a number that is already a tenth', () => {
      made('afronden-decimaal', 800).forEach(sum => expect(sum.num1 % 10).not.toBe(0));
    });

    it('brings fractions in at the middle of groep 6 and the area at its end', () => {
      const first: { [kind: string]: string } = {};
      const kind = (form: string) => form.replace(/-\d+$/, '');
      for (const groep of [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
        for (const moment of ['B', 'M', 'E'] as Moment[]) {
          const random = seeded(groep * 7 + moment.charCodeAt(0));
          for (let i = 0; i < 400 && schoolSum(groep, moment); i++) {
            const form = schoolSum(groep, moment, random)!.form;
            if (form && !first[kind(form)]) {
              first[kind(form)] = `${groep}${moment}`;
            }
          }
        }
      }
      expect(first['van']).toBe('6M');
      expect(first['gelijk']).toBe('6M');
      expect(first['oppervlakte']).toBe('6E');
      expect(first['tienden']).toBe('6E');
      expect(first['komma']).toBe('7M');
      expect(first['komma-km-m']).toBe('7E');
      expect(first['gelijknamig']).toBe('7M');
      expect(first['breuk-komma']).toBe('7M');
      expect(first['verhouding']).toBe('7E');
      expect(first['korting']).toBe('7E');
      expect(first['procent-via']).toBe('8M');
      expect(first['welk-procent']).toBe('8M');
      expect(first['schaal']).toBe('8M');
      expect(first['gemiddelde']).toBe('8M');
      expect(first['inhoud']).toBe('8E');
      expect(first['m3-l']).toBe('8E');
      expect(first['tijdsduur']).toBe('8E');
      expect(first['snelheid']).toBe('8E');
      expect(first['temperatuur-op']).toBe('8E');
      expect(first['negatief']).toBe('9B');
      expect(first['voorrang']).toBe('9M');
      expect(first['haakjes']).toBe('9M');
      // groep 8's end, written as klas 1 has them: 1/2 + 1/3 = ?/6
      expect(first['ongelijk-2']).toBe('8E');
      expect(first['keer']).toBe('9E');
      expect(first['formule']).toBe('9E');
      expect(first['afronden-decimaal']).toBe('9E');
      expect(first['macht']).toBe('10M');
      expect(first['wortel']).toBe('10M');
      expect(first['vergelijking']).toBe('10M');
      expect(first['invullen']).toBe('10M');
      expect(first['toename']).toBe('10E');
      expect(first['pythagoras']).toBe('10E');
      expect(first['driehoek']).toBe('10E');
      expect(first['haakvgl']).toBe('11M');
      expect(first['beide']).toBe('11M');
      expect(first['wetenschap']).toBe('11M');
      expect(first['groeifactor']).toBe('11E');
      expect(first['kwadraat-vgl']).toBe('11E');
      expect(first['kwadratisch']).toBe('12M');
      expect(first['groei']).toBe('12M');
      expect(first['sin']).toBe('12E');
      expect(first['herleiden']).toBe('12E');
      expect(first['procent-stappen']).toBe('12E');
    });

    it('asks the start of groep 3 only plain sums: the forms come once the sums under them are known', () => {
      Object.keys(CURRICULUM[3].B).forEach(topic => expect(FORM_TOPICS).withContext(topic).not.toContain(topic));
    });
  });
});

describe('what a klas sum starts from (2026-10-26)', () => {
  const kinds = (form: SumForm, num1: number, num2: number) =>
    sumLayout({ num1, num2, sign: ':', form }, WORDS).before.map(part => `${part.kind}:${part.text}`);

  it('is a given, read as maths and written large, not a small grey instruction', () => {
    expect(kinds('vergelijking-5', 15, 3)).toContain('given:3x + 5 = 20');
    expect(kinds('invullen-2', 3, 6)).toContain('given:x = 2');
    expect(kinds('haakvgl-3', 7, 4)).toContain('given:3(x + 4) = 21');
    expect(kinds('beide-5', 12, 2)).toContain('given:5x = 3x + 12');
    expect(kinds('kwadraat-vgl', 49, 7)).toContain('given:x² = 49  (x > 0)');
    expect(kinds('kwadratisch', 5, 2)).toContain('given:x² − 5x + 6 = 0');
    expect(kinds('herleiden', 36, 9)).toContain('given:A = l × b, A = 36');
    expect(kinds('formule-3', 15, 4)).toContain('given:a = 3 × b + 4');
    ['vergelijking-5', 'invullen-2', 'haakvgl-3', 'beide-5', 'kwadraat-vgl', 'kwadratisch', 'herleiden', 'formule-3']
      .forEach(form => expect(kinds(form as SumForm, 15, 3).some(kind => kind.startsWith('caption:'))).withContext(form).toBeFalse());
  });

  it('leaves an instruction in words a caption: "Rond af op tientallen", "Oppervlakte"', () => {
    expect(kinds('afronden', 347, 10)).toContain('caption:Rond af op tientallen');
    expect(kinds('oppervlakte', 6, 4)).toContain('caption:Oppervlakte van de rechthoek');
    expect(kinds('afronden', 347, 10).some(kind => kind.startsWith('given:'))).toBeFalse();
  });
});

describe('a worked line that says something at every step (2026-10-29)', () => {
  it('never says the answer twice running at the end: 14 − 7 = 7, not 14 − 7 = 7 → 7 (2026-11-01)', () => {
    const misses: string[] = [];
    Object.keys(TOPICS).forEach(topic => made(topic, 300).forEach(sum => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation) || '';
      if (/= (\d+) → \1$/.test(line)) {
        misses.push(`${topic}: ${line}`);
      }
    }));
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('never shares by 1, in any topic of any year: x + 6 = 9 is 9 − 6 = 3, and that is all', () => {
    const misses: string[] = [];
    Object.keys(TOPICS).forEach(topic => made(topic, 300).forEach(sum => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation) || '';
      if (/(^|\D)(\d+) : 1 = \2(\D|$)/.test(line)) {
        misses.push(`${topic}: ${line}`);
      }
    }));
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('never multiplies by 1, in any topic of any year: 1 cm = 1 m → 12 cm = 12 m (2026-11-02)', () => {
    const misses: string[] = [];
    Object.keys(TOPICS).forEach(topic => made(topic, 300).forEach(sum => {
      const line = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation) || '';
      if (/(^|[^\d,])(\d+(,\d+)?) × 1 = \2(\D|$)/.test(line)) {
        misses.push(`${topic}: ${line}`);
      }
    }));
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('works schaal 1 : 100, a growth factor on 100 and an hour and a half as steps that say something (2026-11-02)', () => {
    // were 1 cm = 1 m → 12 × 1 = 12, 1% van 100 = 1 → 103 × 1 = 103 and 1 × 60 = 60 → 60 + 30 = 90
    expect(formWorkedStep('schaal-100', 12, 1, '*')).toBe('1 cm = 1 m → 12 cm = 12 m');
    // and the growth factor on 100 as on any amount, 100% and the part on top or off (2026-12-08; were 1,03 = 103% → 103% van 100 = 103 and 0.95 = 95% → 95% van 100 = 95)
    expect(formWorkedStep('groeifactor', 103, 100, '*')).toBe('1,03 = 100% + 3% → 3% van 100 = 3 → 100 + 3 = 103');
    expect(formWorkedStep('groeifactor', 95, 100, '*', '.')).toBe('0.95 = 100% − 5% → 5% van 100 = 5 → 100 − 5 = 95');
    expect(formWorkedStep('snelheid', 3, 30, '*')).toBe('60 : 2 = 30 → 60 + 30 = 90');
    // the others keep their steps; the growth factor's took the same route as on 100 (2026-12-08)
    expect(formWorkedStep('schaal-500', 4, 5, '*')).toBe('1 cm = 5 m → 4 × 5 = 20');
    expect(formWorkedStep('groeifactor', 105, 200, '*')).toBe('1,05 = 100% + 5% → 5% van 200 = 10 → 200 + 10 = 210');
    expect(formWorkedStep('snelheid', 5, 30, '*')).toBe('2 × 60 = 120 → 120 + 30 = 150');
  });

  it('says its words in the child\'s language: 10% of 460, x = 4 or x = 7 (2026-11-03)', () => {
    // were "10% van 460" and "x = 4 of x = 7" in every language, and in English that "of" says the wrong thing
    const english = { of: 'of', or: 'or' };
    const spanish = { of: 'de', or: 'o' };
    expect(formWorkedStep('procent-via-10', 46, 9, '*', '.', english)).toBe('10% of 460 = 46 → 460 − 46 = 414');
    expect(formWorkedStep('procent-via-10', 46, 9, '*', ',', spanish)).toBe('10% de 460 = 46 → 460 − 46 = 414');
    expect(formWorkedStep('kwadratisch', 11, 4, '*', '.', english)).toBe('4 × 7 = 28, 4 + 7 = 11 → x = 4 or x = 7');
    expect(formWorkedStep('kwadratisch', 11, 4, '*', ',', spanish)).toBe('4 × 7 = 28, 4 + 7 = 11 → x = 4 o x = 7');
    // the growth factor as 100% and the part on top (2026-12-08; were 1% of 200 = 2 → 105 × 2 = 210 and 1,03 = 103% → 103% de 100 = 103)
    expect(formWorkedStep('groeifactor', 105, 200, '*', '.', english)).toBe('1.05 = 100% + 5% → 5% of 200 = 10 → 200 + 10 = 210');
    expect(formWorkedStep('groeifactor', 103, 100, '*', ',', spanish)).toBe('1,03 = 100% + 3% → 3% de 100 = 3 → 100 + 3 = 103');
    expect(formWorkedStep('toename-15', 80, 12, '+', '.', english)).toBe('15% of 80 = 12 → 80 + 12 = 92');
    // and in Dutch as it was
    expect(formWorkedStep('kwadratisch', 11, 4, '*')).toBe('4 × 7 = 28, 4 + 7 = 11 → x = 4 of x = 7');
  });

  it('leaves no Dutch word in an English or Spanish worked line, in any topic of any year (2026-11-03)', () => {
    const misses: string[] = [];
    Object.keys(TOPICS).forEach(topic => made(topic, 300).forEach(sum => {
      [{ of: 'of', or: 'or', language: 'en' as const }, { of: 'de', or: 'o', language: 'es' as const }].forEach(words => {
        const line = formWorkedStep(sum.form, sum.num1, sum.num2, sum.operation, ',', words) || '';
        if (/\b(van|rest|keer|uur)\b|x = -?\d+ of /.test(line)) {
          misses.push(`${topic}: ${line}`);
        }
      });
    }));
    expect(misses.slice(0, 5)).toEqual([]);
  });
});

describe('the clock worked as the child says the time, then as a digital clock writes it (2026-12-03)', () => {
  // Every time the four clock topics ask (groep.ts), at every hour on the face
  const fives = Array.from({ length: 11 }, (_, i) => 5 * (i + 1));
  const MINUTES: { [topic: string]: number[] } = {
    'klok-uren': [0, 30], 'klok-kwartier': [0, 15, 30, 45], 'klok-5-minuten': fives,
    'klok-minuten': Array.from({ length: 59 }, (_, i) => i + 1).filter(minutes => minutes % 5)
  };
  const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
  const WORDS: { [language in Language]: StepWords } = {
    nl: { of: 'van', or: 'of', language: 'nl' }, en: { of: 'of', or: 'or', language: 'en' }, es: { of: 'de', or: 'o', language: 'es' }
  };
  const LANGUAGES: Language[] = ['nl', 'en', 'es'];
  const line = (hours: number, minutes: number, language: Language, form: 'klok' | 'klok-zet' = 'klok', point = ',') =>
    formWorkedStep(form, 100 * hours, minutes, '+', point, WORDS[language])!;

  /**
   * The time said, read back as a child hears it: the hour said, whether it is the next hour (half 9 is 8:30, quarter to 4
   * is 3:45), and the number of minutes said (15 for a kwart, 30 for a half, the hour itself none).
   */
  interface Heard { hour: number; next: boolean; said: number; minutes: number }
  const READ: { [language in Language]: [RegExp, (said: number) => { next: boolean; minutes: number }, number?][] } = {
    nl: [
      [/^(\d+) uur$/, () => ({ next: false, minutes: 0 }), 0],
      [/^kwart over (\d+)$/, () => ({ next: false, minutes: 15 }), 15],
      [/^half (\d+)$/, () => ({ next: true, minutes: 30 }), 30],
      [/^kwart voor (\d+)$/, () => ({ next: true, minutes: 45 }), 15],
      [/^(\d+) voor half (\d+)$/, said => ({ next: true, minutes: 30 - said })],
      [/^(\d+) over half (\d+)$/, said => ({ next: true, minutes: 30 + said })],
      [/^(\d+) voor (\d+)$/, said => ({ next: true, minutes: 60 - said })],
      [/^(\d+) over (\d+)$/, said => ({ next: false, minutes: said })]
    ],
    en: [
      [/^(\d+) o'clock$/, () => ({ next: false, minutes: 0 }), 0],
      [/^quarter past (\d+)$/, () => ({ next: false, minutes: 15 }), 15],
      [/^half past (\d+)$/, () => ({ next: false, minutes: 30 }), 30],
      [/^quarter to (\d+)$/, () => ({ next: true, minutes: 45 }), 15],
      [/^(\d+)(?: minutes?)? past (\d+)$/, said => ({ next: false, minutes: said })],
      [/^(\d+)(?: minutes?)? to (\d+)$/, said => ({ next: true, minutes: 60 - said })]
    ],
    es: [
      [/^las? (\d+)$/, () => ({ next: false, minutes: 0 }), 0],
      [/^las? (\d+) y cuarto$/, () => ({ next: false, minutes: 15 }), 15],
      [/^las? (\d+) y media$/, () => ({ next: false, minutes: 30 }), 30],
      [/^las? (\d+) menos cuarto$/, () => ({ next: true, minutes: 45 }), 15],
      [/^las? (\d+) y (\d+)$/, said => ({ next: false, minutes: said })],
      [/^las? (\d+) menos (\d+)$/, said => ({ next: true, minutes: 60 - said })]
    ]
  };
  function heard(said: string, language: Language): Heard | undefined {
    for (const [pattern, read, fixed] of READ[language]) {
      const found = said.match(pattern);
      if (found) {
        // "10 voor half 4": the number first, the hour last; "las 4 menos 10": the hour first
        const numbers = found.slice(1).filter(Boolean).map(Number);
        const hour = language === 'es' || numbers.length === 1 ? numbers[0] : numbers[1];
        const number = fixed !== undefined ? fixed : language === 'es' ? numbers[1] : numbers[0];
        return { hour, said: number, ...read(number) };
      }
    }
    return undefined;
  }

  it('asks no time the spec below does not hold: every hour, and the minutes each topic makes', () => {
    Object.keys(MINUTES).forEach(topic => made(topic, 400).forEach(sum => {
      expect(HOURS).withContext(`${topic} ${sum.num1}`).toContain(sum.num1 / 100);
      expect(MINUTES[topic]).withContext(`${topic} ${sum.num2}`).toContain(sum.num2);
    }));
  });

  it('says the time, gives the sum to the minutes when the number said is not them, and ends on the digital time', () => {
    const misses: string[] = [];
    const miss = (text: string, worked: string) => misses.push(`${text}: ${worked}`);
    Object.keys(MINUTES).forEach(topic => MINUTES[topic].forEach(minutes => HOURS.forEach(hours => LANGUAGES.forEach(language =>
      [',', '.'].forEach(point => {
        const worked = line(hours, minutes, language, 'klok', point);
        const time = clockTime(100 * hours, minutes);
        // 9: set or read, the same line
        if (line(hours, minutes, language, 'klok-zet', point) !== worked) {
          miss('klok-zet differs', worked);
        }
        // 1: it ends on the time the card gives as the answer
        if (!worked.endsWith(` → ${time}`)) {
          miss(`not ending on ${time}`, worked);
        }
        const steps = worked.split(' → ');
        // 10: two lines at most on a 320px phone
        if (worked.length > 42 || steps.some(step => step.length > 20)) {
          miss('too long', worked);
        }
        // 3: no ×, no : and no ÷ but the digital time's, no bare number
        const before = steps.slice(0, -1);
        if (/[×:÷]/.test(before.join(' ')) || before.some(step => /^\d+$/.test(step))) {
          miss('×, :, ÷ or a bare number', worked);
        }
        // 4: two or three steps
        if (steps.length < 2 || steps.length > 3) {
          miss('steps', worked);
          return;
        }
        // 2 and 6: read back, the time asked; the hour said is this one or, said towards it, the next (12 → 1)
        const told = heard(steps[0], language);
        if (!told) {
          miss(`not a time said in ${language}`, worked);
          return;
        }
        const hourHeard = told.next ? (told.hour - 1 || 12) : told.hour;
        if (hourHeard !== hours || told.minutes !== minutes) {
          miss(`heard as ${hourHeard}:${told.minutes}`, worked);
        }
        // 5: a middle step exactly when the number said is not the minutes; in Dutch from 16 on but 30, else from 31
        const middle = language === 'nl' ? minutes > 15 && minutes !== 30 : minutes > 30;
        if ((steps.length === 3) !== middle || (told.said !== minutes) !== middle) {
          miss('middle step', worked);
        }
        // 4: the middle step is 30 + a, 30 − a or 60 − a, true and whole, a the number said and the answer the minutes
        if (steps.length === 3) {
          const sum = steps[1].match(/^(30|60) ([+−]) (\d+) = (\d+)$/);
          if (!sum) {
            miss('middle step not 30 + a, 30 − a or 60 − a', worked);
            return;
          }
          const [from, sign, by, result] = [Number(sum[1]), sum[2], Number(sum[3]), Number(sum[4])];
          if ((sign === '+' ? from + by : from - by) !== result || result !== minutes || by !== told.said || by < 1 || by > 29) {
            miss('middle step', worked);
          }
        }
        // 7 and 8: each language's own words; la 1, 1 minute, "minutes" only for a minute that is not a five
        const words = steps[0];
        if (language === 'en' && (/\b(uur|over|voor|kwart|van)\b/.test(words)
            || / minutes?\b/.test(words) !== (told.said % 5 !== 0) || /\bminute\b/.test(words) !== (told.said === 1))) {
          miss('English words', worked);
        }
        if (language === 'es' && (/\b(uur|over|voor|half|kwart|past|to)\b|o'clock/.test(words)
            || /\blas 1\b/.test(words) || /\bla \d/.test(words) !== (told.hour === 1))) {
          miss('Spanish words', worked);
        }
        if (language === 'nl' && /\b(past|to|quarter|minutes?|las?|y|menos)\b|o'clock/.test(words)) {
          miss('Dutch words', worked);
        }
      })))));
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('says the times of the four topics as a teacher does, in Dutch and in English', () => {
    const TIMES: [number, number, string, string][] = [
      [8, 0, '8 uur → 8:00', '8 o\'clock → 8:00'],
      [8, 30, 'half 9 → 8:30', 'half past 8 → 8:30'],
      [12, 30, 'half 1 → 12:30', 'half past 12 → 12:30'],
      [3, 15, 'kwart over 3 → 3:15', 'quarter past 3 → 3:15'],
      [3, 45, 'kwart voor 4 → 60 − 15 = 45 → 3:45', 'quarter to 4 → 60 − 15 = 45 → 3:45'],
      [12, 45, 'kwart voor 1 → 60 − 15 = 45 → 12:45', 'quarter to 1 → 60 − 15 = 45 → 12:45'],
      [10, 5, '5 over 10 → 10:05', '5 past 10 → 10:05'],
      [3, 20, '10 voor half 4 → 30 − 10 = 20 → 3:20', '20 past 3 → 3:20'],
      [3, 40, '10 over half 4 → 30 + 10 = 40 → 3:40', '20 to 4 → 60 − 20 = 40 → 3:40'],
      [6, 55, '5 voor 7 → 60 − 5 = 55 → 6:55', '5 to 7 → 60 − 5 = 55 → 6:55'],
      [4, 3, '3 over 4 → 4:03', '3 minutes past 4 → 4:03'],
      [3, 37, '7 over half 4 → 30 + 7 = 37 → 3:37', '23 minutes to 4 → 60 − 23 = 37 → 3:37'],
      [3, 18, '12 voor half 4 → 30 − 12 = 18 → 3:18', '18 minutes past 3 → 3:18'],
      [3, 48, '12 voor 4 → 60 − 12 = 48 → 3:48', '12 minutes to 4 → 60 − 12 = 48 → 3:48']
    ];
    TIMES.forEach(([hours, minutes, dutch, english]) => {
      expect(line(hours, minutes, 'nl')).toBe(dutch);
      expect(line(hours, minutes, 'en', 'klok', '.')).toBe(english);
      expect(line(hours, minutes, 'en', 'klok-zet', '.')).toBe(english);
    });
    // one minute is a minute; the longest lines still fit two rows of a 320px phone
    expect(line(1, 1, 'en')).toBe('1 minute past 1 → 1:01');
    expect(line(10, 16, 'nl')).toBe('14 voor half 11 → 30 − 14 = 16 → 10:16');
    expect(line(10, 31, 'en')).toBe('29 minutes to 11 → 60 − 29 = 31 → 10:31');
    // with no language, the Dutch line, as the grown-ups' plan has it
    expect(formWorkedStep('klok', 800, 30)).toBe('half 9 → 8:30');
    expect(formWorkedStep('klok-zet', 300, 45, '+', ',', { of: 'van', or: 'of' })).toBe('kwart voor 4 → 60 − 15 = 45 → 3:45');
  });

  it('says it in Spanish as a Spanish class does: las 8 y media, la 1 menos cuarto', () => {
    const TIMES: [number, number, string][] = [
      [8, 0, 'las 8 → 8:00'], [1, 0, 'la 1 → 1:00'], [8, 30, 'las 8 y media → 8:30'], [12, 30, 'las 12 y media → 12:30'],
      [1, 30, 'la 1 y media → 1:30'], [3, 15, 'las 3 y cuarto → 3:15'], [3, 45, 'las 4 menos cuarto → 60 − 15 = 45 → 3:45'],
      [12, 45, 'la 1 menos cuarto → 60 − 15 = 45 → 12:45'], [10, 5, 'las 10 y 5 → 10:05'], [3, 20, 'las 3 y 20 → 3:20'],
      [3, 40, 'las 4 menos 20 → 60 − 20 = 40 → 3:40'], [12, 55, 'la 1 menos 5 → 60 − 5 = 55 → 12:55'],
      [4, 3, 'las 4 y 3 → 4:03'], [3, 37, 'las 4 menos 23 → 60 − 23 = 37 → 3:37'], [3, 18, 'las 3 y 18 → 3:18'],
      [10, 45, 'las 11 menos cuarto → 60 − 15 = 45 → 10:45']
    ];
    TIMES.forEach(([hours, minutes, spanish]) => expect(line(hours, minutes, 'es')).toBe(spanish));
  });
});

describe('rounded to one decimal, written with one decimal: 25,0 and 12,0 (2026-12-04)', () => {
  // Every sum the two topics make: 1,01 to 29,99 never already a tenth (groep.ts, afronden-decimaal), and each pair of short sides
  const ROUNDINGS = Array.from({ length: 2899 }, (_, at) => 101 + at).filter(num1 => num1 % 10 !== 0);
  const SIDES = ROUNDED_SIDES.map(([a, b]) => Math.floor(100 * Math.sqrt(a * a + b * b)));
  const POINTS = [',', '.'];
  /** A number written with the card's sign, read back in hundredths: "24,9" is 2490; NaN for any other sign. */
  const hundredthsOf = (text: string, point: string) => {
    const [whole, part = ''] = text.split(point);
    return /^\d+$/.test(whole) && /^\d{0,2}$/.test(part) ? Number(whole) * 100 + Number(part.padEnd(2, '0')) : NaN;
  };
  const oneFigure = (text: string, point: string) => new RegExp(`^\\d+\\${point}\\d$`).test(text);

  it('has every sum of both topics to go through', () => {
    expect(ROUNDINGS.length).toBe(2610);
    expect(SIDES.length).toBe(32);
  });

  it('writes an answer rounded to one decimal with exactly one figure after the sign, a nought too', () => {
    expect(oneDecimal(2500)).toBe('25,0');
    expect(oneDecimal(350)).toBe('3,5');
    expect(oneDecimal(1000)).toBe('10,0');
    expect(oneDecimal(200)).toBe('2,0');
    expect(oneDecimal(2500, '.')).toBe('25.0');
    POINTS.forEach(point => [...ROUNDINGS, ...SIDES].forEach(num1 => {
      const written = oneDecimal(roundTo(num1, 10), point);
      expect(oneFigure(written, point)).withContext(`${num1} ${point} ${written}`).toBeTrue();
      expect(hundredthsOf(written, point)).withContext(`${num1} ${point}`).toBe(roundTo(num1, 10));
    }));
  });

  it('writes a root cut off at the hundredths with both figures, a nought too', () => {
    expect(twoDecimals(360)).toBe('3,60');
    expect(twoDecimals(1204)).toBe('12,04');
    expect(twoDecimals(583)).toBe('5,83');
    expect(twoDecimals(360, '.')).toBe('3.60');
  });

  it('leaves decimal() as it was: the noughts at the end dropped, as every comma sum and amount writes them', () => {
    expect(decimal(900, 2)).toBe('9');
    expect(decimal(250, 2)).toBe('2,5');
    expect(decimal(2500, 2)).toBe('25');
    expect(decimal(2498, 2)).toBe('24,98');
    expect(decimal(7, 1)).toBe('0,7');
    expect(decimal(40, 1)).toBe('4');
    expect(decimal(720, 3, '.')).toBe('0.72');
  });

  it('only for these two forms', () => {
    expect(roundsToOneDecimal('afronden-decimaal')).toBeTrue();
    expect(roundsToOneDecimal('schuine-zijde')).toBeTrue();
    ['afronden', 'komma-2', 'tienden', 'groeifactor', 'pythagoras-1', 'klok'].forEach(form =>
      expect(roundsToOneDecimal(form as SumForm)).withContext(form).toBeFalse());
    expect(roundsToOneDecimal(undefined)).toBeFalse();
  });

  it('works every rounding out by the second figure after the sign, the carry over the sign a step of its own, every step true', () => {
    const misses: string[] = [];
    POINTS.forEach(point => ROUNDINGS.forEach(num1 => {
      const line = formWorkedStep('afronden-decimaal', num1, 10, '≈', point)!;
      const other = point === ',' ? '.' : ',';
      const rounded = roundTo(num1, 10);
      const parts = line.match(new RegExp(`^(\\S+): (\\d) (≥|<) 5 → (?:(\\S+) \\+ 0\\${point}1 = )?(\\S+)$`));
      const ok = !!parts
        && parts[1] === decimal(num1, 2, point) && +parts[2] === num1 % 10 && (parts[3] === '≥') === (num1 % 10 >= 5)
        && parts[5] === oneDecimal(rounded, point) && oneFigure(parts[5], point) && hundredthsOf(parts[5], point) === rounded
        // 24,9 + 0,1 = 25,0: exactly when the first decimal is a 9 that goes up, the number cut to one decimal plus a tenth
        && (parts[4] !== undefined) === (num1 % 100 >= 95)
        && (parts[4] === undefined || (oneFigure(parts[4], point) && parts[4].endsWith('9')
          && hundredthsOf(parts[4], point) === num1 - num1 % 10 && hundredthsOf(parts[4], point) + 10 === rounded))
        && !line.includes(other) && line.length <= 32;
      if (!ok) {
        misses.push(`${num1} ${point}: ${line}`);
      }
    }));
    expect(misses.slice(0, 5)).toEqual([]);
    expect(formWorkedStep('afronden-decimaal', 2999, 10, '≈')).toBe('29,99: 9 ≥ 5 → 29,9 + 0,1 = 30,0');
    expect(formWorkedStep('afronden-decimaal', 2999, 10, '≈')!.length).toBe(32);
  });

  it('works every Pythagoras to one decimal out with the root to both figures, then the answer with one', () => {
    const misses: string[] = [];
    POINTS.forEach(point => SIDES.forEach(num1 => {
      const line = formWorkedStep('schuine-zijde', num1, 10, '≈', point)!;
      const parts = line.match(new RegExp(`^(\\d+)² \\+ (\\d+)² = (\\d+) \\+ (\\d+) = (\\d+) → √(\\d+) = (\\d+\\${point}\\d\\d)… → (\\S+)$`));
      const ok = !!parts
        && (+parts[1]) ** 2 === +parts[3] && (+parts[2]) ** 2 === +parts[4] && +parts[3] + +parts[4] === +parts[5] && parts[5] === parts[6]
        // cut off at the hundredths, never rounded to them, so it is the sum as kept
        && hundredthsOf(parts[7], point) === Math.floor(100 * Math.sqrt(+parts[5])) && hundredthsOf(parts[7], point) === num1
        && parts[8] === oneDecimal(roundTo(num1, 10), point) && oneFigure(parts[8], point)
        && !line.includes(' + 0') && line.length <= 46;
      if (!ok) {
        misses.push(`${num1} ${point}: ${line}`);
      }
    }));
    expect(misses.slice(0, 5)).toEqual([]);
  });

  it('writes the brief\'s worked examples, in Dutch and in English', () => {
    const EXAMPLES: [string, number, string][] = [
      ['afronden-decimaal', 347, '3,47: 7 ≥ 5 → 3,5'],
      ['afronden-decimaal', 1494, '14,94: 4 < 5 → 14,9'],
      ['afronden-decimaal', 2503, '25,03: 3 < 5 → 25,0'],
      ['afronden-decimaal', 2498, '24,98: 8 ≥ 5 → 24,9 + 0,1 = 25,0'],
      ['afronden-decimaal', 996, '9,96: 6 ≥ 5 → 9,9 + 0,1 = 10,0'],
      ['afronden-decimaal', 195, '1,95: 5 ≥ 5 → 1,9 + 0,1 = 2,0'],
      ['afronden-decimaal', 2999, '29,99: 9 ≥ 5 → 29,9 + 0,1 = 30,0'],
      ['schuine-zijde', 1204, '8² + 9² = 64 + 81 = 145 → √145 = 12,04… → 12,0'],
      ['schuine-zijde', 360, '2² + 3² = 4 + 9 = 13 → √13 = 3,60… → 3,6'],
      ['schuine-zijde', 583, '3² + 5² = 9 + 25 = 34 → √34 = 5,83… → 5,8']
    ];
    EXAMPLES.forEach(([form, num1, dutch]) => {
      expect(formWorkedStep(form as SumForm, num1, 10, '≈', ',')).toBe(dutch);
      expect(formWorkedStep(form as SumForm, num1, 10, '≈', '.')).toBe(dutch.replace(/,/g, '.'));
    });
  });
});

describe('tenths added and taken away on the number line after two tries: the wholes first, a bridge over a whole (2026-12-05)', () => {
  // Every sum the topic makes (groep.ts, tienden), never a round number: plus 0,1 to 4,9 twice; minus from 1,2 to 9,9 less a smaller one
  const NOT_ROUND = Array.from({ length: 99 }, (_, at) => at + 1).filter(n => n % 10 !== 0);
  const SUMS = [
    ...NOT_ROUND.filter(num1 => num1 <= 49).map(num1 => NOT_ROUND.filter(num2 => num2 <= 49).map(num2 => ({ num1, num2, operation: '+' }))),
    ...NOT_ROUND.filter(num1 => num1 >= 12).map(num1 => NOT_ROUND.filter(num2 => num2 < num1).map(num2 => ({ num1, num2, operation: '-' })))
  ].reduce((all, list) => all.concat(list), [] as { num1: number; num2: number; operation: string }[]);
  // nl and es write a comma, en a point
  const POINTS = [',', '.'];
  const signOf = (operation: string) => operation === '-' ? '−' : '+';
  /** A count of tenths as a child writes it, worked out here and not by the code: 46 is 4,6, 90 is 9, 7 is 0,7. */
  const written = (value: number, point: string) => `${Math.floor(value / 10)}${value % 10 ? point + value % 10 : ''}`;
  /** A number in the line read back in tenths: "4,6" is 46, "9" is 90, "0.7" is 7. NaN for the other sign, a float, or "4,0". */
  const tenthsOf = (text: string, point: string) => {
    const parts = text.match(new RegExp(`^(0|[1-9]\\d*)(?:\\${point}([1-9]))?$`));
    return parts ? Number(parts[1]) * 10 + Number(parts[2] || 0) : NaN;
  };
  interface Jump { from: number; sign: string; by: number; to: number; }
  interface Split { number: number; whole: number; part: number; }
  /**
   * A step read as a child checks it, in tenths: "8,6 + 0,4 = 9" is a jump from 86 by 4 to 90, and
   * "4,3 = 4 + 0,3" a number split into its whole and its tenths. Anything else is not a step.
   */
  const stepOf = (text: string, point: string): Jump | Split | undefined => {
    const jump = text.match(/^(\S+) ([+−]) (\S+) = (\S+)$/);
    if (jump) {
      const [from, by, to] = [1, 3, 4].map(at => tenthsOf(jump[at], point));
      return { from, sign: jump[2], by, to };
    }
    const split = text.match(/^(\S+) = (\S+) \+ (\S+)$/);
    if (split) {
      const [number, whole, part] = [1, 2, 3].map(at => tenthsOf(split[at], point));
      return { number, whole, part };
    }
    return undefined;
  };
  const isJump = (step: Jump | Split | undefined): step is Jump => !!step && 'by' in step;
  const isSplit = (step: Jump | Split | undefined): step is Split => !!step && 'part' in step;
  const holdsInTenths = (step: Jump | Split | undefined) => isJump(step)
    ? [step.from, step.by, step.to].every(Number.isInteger) && (step.sign === '+' ? step.from + step.by : step.from - step.by) === step.to
    : isSplit(step) && [step.number, step.whole, step.part].every(Number.isInteger)
      && step.whole % 10 === 0 && step.part >= 1 && step.part <= 9 && step.whole + step.part === step.number;
  const answerOf = (sum: { num1: number; num2: number; operation: string }) => sum.operation === '-' ? sum.num1 - sum.num2 : sum.num1 + sum.num2;
  /** Every sum in both signs, with its line, its steps and what they read. */
  const LINES = POINTS.map(point => SUMS.map(sum => {
    const line = formWorkedStep('tienden', sum.num1, sum.num2, sum.operation, point) || '';
    const texts = line.split(' → ');
    return { ...sum, point, line, texts, steps: texts.map(text => stepOf(text, point)) };
  })).reduce((all, list) => all.concat(list), []);
  const checked = (rule: (worked: typeof LINES[0]) => boolean) =>
    LINES.filter(worked => !rule(worked)).map(worked => `${worked.num1} ${worked.operation} ${worked.num2} (${worked.point}): ${worked.line}`);

  it('has every sum the topic makes to go through', () => {
    expect(SUMS.length).toBe(5985);
    const every = new Set(SUMS.map(sum => `${sum.num1} ${sum.operation} ${sum.num2}`));
    made('tienden', 600).forEach(sum => expect(every.has(`${sum.num1} ${sum.operation} ${sum.num2}`)).withContext(`${sum.num1} ${sum.operation} ${sum.num2}`).toBeTrue());
  });

  it('works every sum out in true steps, in tenths and the split too, ending on the answer, never the question alone', () => {
    expect(checked(worked => worked.steps.every(holdsInTenths)).slice(0, 5)).toEqual([]);
    expect(checked(worked => {
      const last = worked.steps[worked.steps.length - 1];
      return isJump(last) && last.to === answerOf(worked) && worked.line.endsWith(` = ${written(answerOf(worked), worked.point)}`);
    }).slice(0, 5)).toEqual([]);
    expect(checked(worked => worked.line !== ''
      && worked.line !== `${written(worked.num1, worked.point)} ${signOf(worked.operation)} ${written(worked.num2, worked.point)} = ${written(answerOf(worked), worked.point)}`
    ).slice(0, 5)).toEqual([]);
  });

  it('writes only the card\'s own decimal sign and a real minus, in 2 or 3 steps, short enough for a phone', () => {
    expect(checked(worked => !worked.line.includes(worked.point === ',' ? '.' : ',') && !worked.line.includes('-')
      && worked.texts.length >= 2 && worked.texts.length <= 3 && worked.line.length <= 46).slice(0, 5)).toEqual([]);
    // 3 steps when a wholes jump and a bridge come together
    const threeSteps = (operation: string) => LINES.filter(worked => worked.point === ',' && worked.operation === operation && worked.texts.length === 3).length;
    expect([threeSteps('+'), threeSteps('-')]).toEqual([720, 1296]);
  });

  it('jumps the wholes first exactly when the second number has any: 4,6 + 4 = 8,6, the tenths carried along', () => {
    expect(checked(worked => {
      const first = worked.steps[0];
      const wholesFirst = isJump(first) && first.from === worked.num1 && first.by >= 10 && first.by % 10 === 0;
      if (wholesFirst !== worked.num2 >= 10) {
        return false;
      }
      return !wholesFirst || (worked.texts[0].startsWith(
        `${written(worked.num1, worked.point)} ${signOf(worked.operation)} ${Math.floor(worked.num2 / 10)} = `)
        && isJump(first) && first.to % 10 === worked.num1 % 10);
    }).slice(0, 5)).toEqual([]);
  });

  it('never adds or takes away a number with both a whole and a tenth; the question with its answer only closes 0,3 + 0,4 and 4,3 − 0,3', () => {
    expect(checked(worked => worked.steps.every(step => !isJump(step) || step.by % 10 === 0 || step.by < 10)).slice(0, 5)).toEqual([]);
    expect(checked(worked => {
      const asked = `${written(worked.num1, worked.point)} ${signOf(worked.operation)} ${written(worked.num2, worked.point)} = ${written(answerOf(worked), worked.point)}`;
      // two numbers under one, counted in tenths first; or 4,3 split into 4 + 0,3 first
      const underOne = worked.operation === '+' && worked.num1 < 10 && worked.num2 < 10 && worked.num1 + worked.num2 <= 10;
      const sameTenthsAway = worked.operation === '-' && worked.num2 < 10 && worked.num1 % 10 === worked.num2;
      return worked.texts.includes(asked) === (underOne || sameTenthsAway)
        && (!worked.texts.includes(asked) || (worked.texts.length === 2 && worked.texts[1] === asked));
    }).slice(0, 5)).toEqual([]);
  });

  it('bridges a whole exactly when the tenths pass one, and the next step goes on from that whole: 8,6 + 0,4 = 9 → 9 + 0,4', () => {
    expect(checked(worked => {
      const [tenthsOfFirst, tenthsOfSecond] = [worked.num1 % 10, worked.num2 % 10];
      const passes = worked.operation === '+' ? tenthsOfFirst + tenthsOfSecond > 10 : tenthsOfSecond > tenthsOfFirst;
      // a jump of tenths on from where the line has got to, onto a whole, and on from that whole; so not
      // 1,1 + 0,9 as 0,1 + 0,9 = 1 → 1 + 1 = 2, where the tenths are added by themselves first
      const bridges = worked.steps.filter((step, at) => {
        const [before, next] = [at ? worked.steps[at - 1] : undefined, worked.steps[at + 1]];
        const reached = at === 0 ? worked.num1 : isJump(before) ? before.to : NaN;
        return isJump(step) && isJump(next) && step.from === reached && step.from % 10 !== 0 && step.by < 10
          && step.to % 10 === 0 && next.from === step.to;
      }) as Jump[];
      // the whole it goes over lies between where the tenths jump starts and the answer
      return (bridges.length > 0) === passes && bridges.length <= 1 && bridges.every(bridge =>
        worked.operation === '+' ? bridge.from < bridge.to && bridge.to < answerOf(worked) : bridge.from > bridge.to && bridge.to > answerOf(worked));
    }).slice(0, 5)).toEqual([]);
  });

  it('keeps every number at most 9,9, never 46 or 94 again; only 3 + 7 = 10 counts past it, in tenths', () => {
    const numbers = (worked: typeof LINES[0]) => worked.texts.map(text => text.split(' ').filter(word => !/^[+−=]$/.test(word)))
      .reduce((all, list) => all.concat(list), [] as string[]);
    expect(checked(worked => numbers(worked).every(number => !isNaN(tenthsOf(number, worked.point)))).slice(0, 5)).toEqual([]);
    const pastTen = LINES.filter(worked => numbers(worked).some(number => tenthsOf(number, worked.point) > 99));
    expect(pastTen.length).toBe(2 * 9);
    pastTen.forEach(worked => {
      expect(worked.operation).toBe('+');
      expect(worked.num1 + worked.num2).toBe(10);
      expect(worked.texts[0]).toBe(`${worked.num1} + ${worked.num2} = 10`);
      expect(numbers(worked).filter(number => tenthsOf(number, worked.point) > 99)).toEqual(['10']);
    });
  });

  it('splits a number into its whole and its tenths when exactly those tenths go: 4,3 = 4 + 0,3 → 4,3 − 0,3 = 4', () => {
    const splitting = LINES.filter(worked => worked.steps.some(isSplit));
    expect(splitting.length).toBe(2 * 80);
    expect(checked(worked => worked.steps.some(isSplit) === (worked.operation === '-' && worked.num2 < 10 && worked.num1 % 10 === worked.num2)).slice(0, 5)).toEqual([]);
    splitting.forEach(worked => {
      const [whole, part] = [Math.floor(worked.num1 / 10), worked.num1 % 10];
      expect(worked.texts[0]).toBe(`${written(worked.num1, worked.point)} = ${whole} + 0${worked.point}${part}`);
      expect(worked.steps[0]).toEqual({ number: worked.num1, whole: 10 * whole, part });
      expect(worked.texts.length).toBe(2);
      expect(worked.steps[1]).toEqual({ from: worked.num1, sign: '−', by: worked.num2, to: 10 * whole });
    });
  });

  it('writes the brief\'s worked examples, with a comma in Dutch and Spanish and a point in English', () => {
    const EXAMPLES: [number, number, string, string][] = [
      [46, 48, '+', '4,6 + 4 = 8,6 → 8,6 + 0,4 = 9 → 9 + 0,4 = 9,4'],
      [48, 9, '+', '4,8 + 0,2 = 5 → 5 + 0,7 = 5,7'],
      [15, 27, '+', '1,5 + 2 = 3,5 → 3,5 + 0,5 = 4 → 4 + 0,2 = 4,2'],
      [42, 11, '+', '4,2 + 1 = 5,2 → 5,2 + 0,1 = 5,3'],
      [46, 24, '+', '4,6 + 2 = 6,6 → 6,6 + 0,4 = 7'],
      [8, 5, '+', '0,8 + 0,2 = 1 → 1 + 0,3 = 1,3'],
      [3, 4, '+', '3 + 4 = 7 → 0,3 + 0,4 = 0,7'],
      [82, 49, '-', '8,2 − 4 = 4,2 → 4,2 − 0,2 = 4 → 4 − 0,7 = 3,3'],
      [24, 8, '-', '2,4 − 0,4 = 2 → 2 − 0,4 = 1,6'],
      [94, 64, '-', '9,4 − 6 = 3,4 → 3,4 − 0,4 = 3'],
      [89, 1, '-', '0,9 − 0,1 = 0,8 → 8 + 0,8 = 8,8'],
      [43, 3, '-', '4,3 = 4 + 0,3 → 4,3 − 0,3 = 4'],
      // the longest line, 45 characters
      [2, 19, '+', '0,2 + 1 = 1,2 → 1,2 + 0,8 = 2 → 2 + 0,1 = 2,1']
    ];
    EXAMPLES.forEach(([num1, num2, operation, dutch]) => {
      expect(formWorkedStep('tienden', num1, num2, operation, ',')).toBe(dutch);
      expect(formWorkedStep('tienden', num1, num2, operation, '.')).toBe(dutch.replace(/,/g, '.'));
    });
    expect(Math.max(...LINES.map(worked => worked.line.length))).toBe(45);
  });
});

describe('a growth factor worked as 100% and the part on top or off, as klas 2 works €80 + 15% (2026-12-08)', () => {
  // Every sum the topic makes (groep.ts, groeifactor): eleven factors in hundredths, on 100 to 1000 in hundreds
  const FACTORS = [102, 103, 104, 105, 110, 115, 120, 125, 95, 90, 80];
  const SUMS = FACTORS.map(num1 => Array.from({ length: 10 }, (_, at) => ({ num1, num2: 100 * (at + 1) })))
    .reduce((all, list) => all.concat(list), [] as { num1: number; num2: number }[]);
  // nl and es write a comma, en a point, and each says its own "of"
  const LANGUAGES: { point: string; words: StepWords }[] = [
    { point: ',', words: { of: 'van', or: 'of', language: 'nl' } },
    { point: '.', words: { of: 'of', or: 'or', language: 'en' } },
    { point: ',', words: { of: 'de', or: 'o', language: 'es' } }
  ];
  /** A factor read back in hundredths as the card writes it: "1,15" is 115, "0.8" is 80, "1" is 100. NaN for "1,10" or the other sign. */
  const hundredthsOf = (text: string, point: string) => {
    const parts = text.match(new RegExp(`^(0|[1-9]\\d*)(?:\\${point}(\\d?[1-9]))?$`));
    return parts ? Number(parts[1]) * 100 + Number((parts[2] || '').padEnd(2, '0')) : NaN;
  };
  const by = (sign: string, from: number, part: number) => sign === '+' ? from + part : sign === '−' ? from - part : NaN;
  /** Every sum in every language, with its line read back step by step. */
  const LINES = LANGUAGES.map(({ point, words }) => SUMS.map(sum => {
    const line = formWorkedStep('groeifactor', sum.num1, sum.num2, '*', point, words) || '';
    const steps = line.split(' → ');
    // 1,15 = 100% + 15%
    const factor = (steps[0] || '').match(/^(\S+) = 100% ([+−]) ([1-9]\d*)%$/);
    // 15% van 900 = 135
    const part = (steps[1] || '').match(/^([1-9]\d*)% (\S+) ([1-9]\d*) = ([1-9]\d*)$/);
    // 900 + 135 = 1035
    const total = (steps[2] || '').match(/^([1-9]\d*) ([+−]) ([1-9]\d*) = (\S+)$/);
    return { ...sum, point, words, line, steps, factor, part, total, answer: sum.num1 * sum.num2 / 100 };
  })).reduce((all, list) => all.concat(list), []);
  const checked = (rule: (worked: typeof LINES[0]) => boolean) =>
    LINES.filter(worked => !rule(worked)).map(worked => `${worked.num2} × ${worked.num1} (${worked.words.language}): ${worked.line}`);

  it('has every sum the topic makes to go through', () => {
    expect(SUMS.length).toBe(110);
    const every = new Set(SUMS.map(sum => `${sum.num1} ${sum.num2}`));
    made('groeifactor', 600).forEach(sum => expect(every.has(`${sum.num1} ${sum.num2}`)).withContext(`${sum.num1} ${sum.num2}`).toBeTrue());
  });

  it('works a growth factor as 100% and the part on top or off, as klas 2 works €80 + 15%, never through 1% (2026-12-08)', () => {
    // 1. three steps, short enough for a phone, no × and no :, and no 1% unless the part is 1%
    expect(checked(worked => worked.steps.length === 3 && worked.steps.every(step => step.length <= 18)
      && !/[×:]/.test(worked.line) && (!/(^|\D)1%/.test(worked.line) || Math.abs(worked.num1 - 100) === 1)).slice(0, 5)).toEqual([]);
    // 2. the factor as the card writes it is 100% and p% on top (+) or off (−), read back: 100 + 15 is 115
    expect(checked(worked => !!worked.factor && worked.factor[1] === decimal(worked.num1, 2, worked.point)
      && hundredthsOf(worked.factor[1], worked.point) === worked.num1
      && worked.factor[2] === (worked.num1 > 100 ? '+' : '−')
      && by(worked.factor[2], 100, Number(worked.factor[3])) === worked.num1).slice(0, 5)).toEqual([]);
    // 3. that p% of the amount, in the child's own word, a whole number: 15% van 900 = 135, 135 × 100 = 900 × 15
    expect(checked(worked => !!worked.factor && !!worked.part && worked.part[1] === worked.factor[3]
      && worked.part[2] === worked.words.of && Number(worked.part[3]) === worked.num2
      && Number(worked.part[4]) * 100 === worked.num2 * Number(worked.part[1])).slice(0, 5)).toEqual([]);
    // 4. the amount with that part on or off, true, ending on the answer as the card marks it
    expect(checked(worked => !!worked.factor && !!worked.part && !!worked.total
      && Number(worked.total[1]) === worked.num2 && worked.total[2] === worked.factor[2] && worked.total[3] === worked.part[4]
      && by(worked.total[2], worked.num2, Number(worked.total[3])) === worked.answer
      && worked.total[4] === decimal(worked.num1 * worked.num2, 2, worked.point) && Number(worked.total[4]) === worked.answer
      && worked.line.endsWith(` = ${worked.answer}`)).slice(0, 5)).toEqual([]);
    // 5. no step harder than the question: no number past the amount or the answer, a percentage of a whole hundred,
    // and one sign each side of it, the same, never a ×
    expect(checked(worked => (worked.line.match(/\d+([.,]\d+)?/g) || [])
      .every(number => Number(number.replace(',', '.')) <= Math.max(worked.num2, worked.answer))
      && !!worked.part && Number(worked.part[3]) % 100 === 0 && (worked.line.match(/[+−]/g) || []).length === 2
      && !/[×:÷·√²-]/.test(worked.line)).slice(0, 5)).toEqual([]);
  });

  it('writes the brief\'s worked examples word for word, in Dutch, English and Spanish', () => {
    const [dutch, english, spanish] = LANGUAGES;
    const EXAMPLES: [number, number, { point: string; words: StepWords }, string][] = [
      [115, 900, dutch, '1,15 = 100% + 15% → 15% van 900 = 135 → 900 + 135 = 1035'],
      [105, 200, dutch, '1,05 = 100% + 5% → 5% van 200 = 10 → 200 + 10 = 210'],
      [103, 700, dutch, '1,03 = 100% + 3% → 3% van 700 = 21 → 700 + 21 = 721'],
      [110, 300, dutch, '1,1 = 100% + 10% → 10% van 300 = 30 → 300 + 30 = 330'],
      [125, 700, dutch, '1,25 = 100% + 25% → 25% van 700 = 175 → 700 + 175 = 875'],
      [80, 500, dutch, '0,8 = 100% − 20% → 20% van 500 = 100 → 500 − 100 = 400'],
      [95, 1000, dutch, '0,95 = 100% − 5% → 5% van 1000 = 50 → 1000 − 50 = 950'],
      [90, 600, dutch, '0,9 = 100% − 10% → 10% van 600 = 60 → 600 − 60 = 540'],
      [103, 100, dutch, '1,03 = 100% + 3% → 3% van 100 = 3 → 100 + 3 = 103'],
      [115, 1000, english, '1.15 = 100% + 15% → 15% of 1000 = 150 → 1000 + 150 = 1150'],
      [95, 100, english, '0.95 = 100% − 5% → 5% of 100 = 5 → 100 − 5 = 95'],
      [125, 1000, spanish, '1,25 = 100% + 25% → 25% de 1000 = 250 → 1000 + 250 = 1250'],
      [80, 100, spanish, '0,8 = 100% − 20% → 20% de 100 = 20 → 100 − 20 = 80']
    ];
    EXAMPLES.forEach(([num1, num2, { point, words }, line]) =>
      expect(formWorkedStep('groeifactor', num1, num2, '*', point, words)).withContext(`${num2} × ${num1}`).toBe(line));
    // as the code is called: the plan's Dutch defaults, and English with its own words
    expect(formWorkedStep('groeifactor', 115, 900, '*')).toBe('1,15 = 100% + 15% → 15% van 900 = 135 → 900 + 135 = 1035');
    expect(formWorkedStep('groeifactor', 80, 500, '*', '.', { of: 'of', or: 'or', language: 'en' }))
      .toBe('0.8 = 100% − 20% → 20% of 500 = 100 → 500 − 100 = 400');
  });
});

describe('growth over two steps worked as two growth steps, each the klas 3 way, the second part of the new amount (2026-12-09)', () => {
  // Every sum the topic makes (groep.ts, groei-twee-stappen): five factors squared, in hundredths, on 100 to 900 in hundreds
  const FACTORS = [121, 144, 225, 81, 64];
  const SUMS = FACTORS.map(num1 => Array.from({ length: 9 }, (_, at) => ({ num1, num2: 100 * (at + 1) })))
    .reduce((all, list) => all.concat(list), [] as { num1: number; num2: number }[]);
  // nl and es write a comma, en a point, and each says its own "of"
  const LANGUAGES: { point: string; words: StepWords }[] = [
    { point: ',', words: { of: 'van', or: 'of', language: 'nl' } },
    { point: '.', words: { of: 'of', or: 'or', language: 'en' } },
    { point: ',', words: { of: 'de', or: 'o', language: 'es' } }
  ];
  /** A factor read back in hundredths as the card writes it: "1,2" is 120, "0.8" is 80. NaN for "1,20" or the other sign. */
  const hundredthsOf = (text: string, point: string) => {
    const parts = text.match(new RegExp(`^(0|[1-9]\\d*)(?:\\${point}(\\d?[1-9]))?$`));
    return parts ? Number(parts[1]) * 100 + Number((parts[2] || '').padEnd(2, '0')) : NaN;
  };
  const by = (sign: string, from: number, part: number) => sign === '+' ? from + part : sign === '−' ? from - part : NaN;
  /** Every sum in every language, with its line read back step by step. */
  const LINES = LANGUAGES.map(({ point, words }) => SUMS.map(sum => {
    const line = formWorkedStep('groei-2', sum.num1, sum.num2, '*', point, words) || '';
    const steps = line.split(' → ');
    // 1,2 = 100% + 20%
    const factor = (steps[0] || '').match(/^(\S+) = 100% ([+−]) (\d+)%$/);
    // 20% van 800 = 160
    const first = (steps[1] || '').match(/^([1-9]\d*)% (\S+) ([1-9]\d*) = ([1-9]\d*)$/);
    // 800 + 160 = 960
    const year1 = (steps[2] || '').match(/^([1-9]\d*) ([+−]) ([1-9]\d*) = ([1-9]\d*)$/);
    // 20% van 960 = 192
    const second = (steps[3] || '').match(/^([1-9]\d*)% (\S+) ([1-9]\d*) = ([1-9]\d*)$/);
    // 960 + 192 = 1152
    const year2 = (steps[4] || '').match(/^([1-9]\d*) ([+−]) ([1-9]\d*) = (\S+)$/);
    return { ...sum, point, words, line, steps, factor, first, year1, second, year2, answer: sum.num1 * sum.num2 / 100 };
  })).reduce((all, list) => all.concat(list), []);
  const checked = (rule: (worked: typeof LINES[0]) => boolean) =>
    LINES.filter(worked => !rule(worked)).map(worked => `${worked.num2} × ${worked.num1} (${worked.words.language}): ${worked.line}`);

  it('has every sum the topic makes to go through', () => {
    expect(SUMS.length).toBe(45);
    const every = new Set(SUMS.map(sum => `${sum.num1} ${sum.num2}`));
    made('groei-twee-stappen', 600).forEach(sum => expect(every.has(`${sum.num1} ${sum.num2}`)).withContext(`${sum.num1} ${sum.num2}`).toBeTrue());
  });

  it('works growth over two steps as two growth steps, the second part of the new amount (2026-12-09)', () => {
    // 2. five steps, short enough for a phone; no ×, :, ÷, ², √ or ASCII minus; no 1% and no 20% twice as 40%:
    // the only percentages are the 100% of the factor and p, three times
    expect(checked(worked => worked.steps.length === 5 && worked.steps.every(step => step.length <= 18)
      && !/[×:÷²√-]/.test(worked.line) && !/(^|\D)(1|40)%/.test(worked.line) && !!worked.factor
      && (worked.line.match(/\d+%/g) || []).join(' ') === `100% ${worked.factor[3]}% ${worked.factor[3]}% ${worked.factor[3]}%`).slice(0, 5)).toEqual([]);
    // 3. the factor as the card writes it, in the child's sign, is 100% and p% on top (+) or off (−), read back:
    // 1,2 is 120, 120 × 120 = 14400 = 144 × 100, and 100 + 20 is 120
    expect(checked(worked => !!worked.factor && worked.factor[1] === tenths(Math.sqrt(worked.num1), worked.point)
      && hundredthsOf(worked.factor[1], worked.point) ** 2 === worked.num1 * 100
      && worked.factor[2] === (worked.num1 > 100 ? '+' : '−')
      && by(worked.factor[2], 100, Number(worked.factor[3])) === hundredthsOf(worked.factor[1], worked.point)
      && [10, 20, 50].includes(Number(worked.factor[3]))).slice(0, 5)).toEqual([]);
    // 4. p% of the amount in the child's own word, a whole number: 20% van 800 = 160, 160 × 100 = 800 × 20
    expect(checked(worked => !!worked.factor && !!worked.first && worked.first[1] === worked.factor[3]
      && worked.first[2] === worked.words.of && Number(worked.first[3]) === worked.num2
      && Number(worked.first[4]) * 100 === worked.num2 * Number(worked.first[1])).slice(0, 5)).toEqual([]);
    // 5. the first year: the amount with that part on or off, the factor's sign, true
    expect(checked(worked => !!worked.factor && !!worked.first && !!worked.year1
      && Number(worked.year1[1]) === worked.num2 && worked.year1[2] === worked.factor[2] && worked.year1[3] === worked.first[4]
      && by(worked.year1[2], worked.num2, Number(worked.year1[3])) === Number(worked.year1[4])).slice(0, 5)).toEqual([]);
    // 6. the second part is of the new amount, never the first again: 20% van 960 = 192, not 160 (800 + 40% = 1120)
    expect(checked(worked => !!worked.factor && !!worked.first && !!worked.year1 && !!worked.second
      && worked.second[1] === worked.factor[3] && worked.second[2] === worked.words.of
      && worked.second[3] === worked.year1[4] && Number(worked.second[3]) !== worked.num2
      && Number(worked.second[4]) * 100 === Number(worked.second[3]) * Number(worked.second[1])
      && worked.second[4] !== worked.first[4]).slice(0, 5)).toEqual([]);
    // 7. the second year, the factor's sign and true, ends on the answer as the card writes it and marks it right
    expect(checked(worked => !!worked.factor && !!worked.second && !!worked.year2
      && worked.year2[1] === worked.second[3] && worked.year2[2] === worked.factor[2] && worked.year2[3] === worked.second[4]
      && by(worked.year2[2], Number(worked.year2[1]), Number(worked.year2[3])) === worked.answer
      && worked.year2[4] === decimal(worked.num1 * worked.num2, 2, worked.point)
      && typedDecimal(worked.year2[4], 2) === worked.num1 * worked.num2
      && worked.line.endsWith(` = ${worked.answer}`)).slice(0, 5)).toEqual([]);
    // 8. no step harder than the question: no number past the amount or the answer, a percentage of a whole ten each time,
    // and every number after the factor whole
    expect(checked(worked => (worked.line.match(/\d+([.,]\d+)?/g) || [])
      .every(number => Number(number.replace(',', '.')) <= Math.max(worked.num2, worked.answer))
      && !!worked.first && !!worked.second && Number(worked.first[3]) % 10 === 0 && Number(worked.second[3]) % 10 === 0
      && worked.steps.slice(1).every(step => !/\d[.,]\d/.test(step))).slice(0, 5)).toEqual([]);
  });

  it('writes the brief\'s worked examples word for word, in Dutch, English and Spanish', () => {
    const [dutch, english, spanish] = LANGUAGES;
    const EXAMPLES: [number, number, { point: string; words: StepWords }, string][] = [
      [144, 800, dutch, '1,2 = 100% + 20% → 20% van 800 = 160 → 800 + 160 = 960 → 20% van 960 = 192 → 960 + 192 = 1152'],
      [225, 900, dutch, '1,5 = 100% + 50% → 50% van 900 = 450 → 900 + 450 = 1350 → 50% van 1350 = 675 → 1350 + 675 = 2025'],
      [121, 100, dutch, '1,1 = 100% + 10% → 10% van 100 = 10 → 100 + 10 = 110 → 10% van 110 = 11 → 110 + 11 = 121'],
      [81, 300, dutch, '0,9 = 100% − 10% → 10% van 300 = 30 → 300 − 30 = 270 → 10% van 270 = 27 → 270 − 27 = 243'],
      [64, 900, dutch, '0,8 = 100% − 20% → 20% van 900 = 180 → 900 − 180 = 720 → 20% van 720 = 144 → 720 − 144 = 576'],
      [121, 600, dutch, '1,1 = 100% + 10% → 10% van 600 = 60 → 600 + 60 = 660 → 10% van 660 = 66 → 660 + 66 = 726'],
      [64, 400, dutch, '0,8 = 100% − 20% → 20% van 400 = 80 → 400 − 80 = 320 → 20% van 320 = 64 → 320 − 64 = 256'],
      [144, 500, english, '1.2 = 100% + 20% → 20% of 500 = 100 → 500 + 100 = 600 → 20% of 600 = 120 → 600 + 120 = 720'],
      [144, 900, english, '1.2 = 100% + 20% → 20% of 900 = 180 → 900 + 180 = 1080 → 20% of 1080 = 216 → 1080 + 216 = 1296'],
      [81, 100, english, '0.9 = 100% − 10% → 10% of 100 = 10 → 100 − 10 = 90 → 10% of 90 = 9 → 90 − 9 = 81'],
      [144, 900, spanish, '1,2 = 100% + 20% → 20% de 900 = 180 → 900 + 180 = 1080 → 20% de 1080 = 216 → 1080 + 216 = 1296'],
      [64, 900, spanish, '0,8 = 100% − 20% → 20% de 900 = 180 → 900 − 180 = 720 → 20% de 720 = 144 → 720 − 144 = 576'],
      [225, 800, spanish, '1,5 = 100% + 50% → 50% de 800 = 400 → 800 + 400 = 1200 → 50% de 1200 = 600 → 1200 + 600 = 1800']
    ];
    EXAMPLES.forEach(([num1, num2, { point, words }, line]) =>
      expect(formWorkedStep('groei-2', num1, num2, '*', point, words)).withContext(`${num2} × ${num1}`).toBe(line));
    // as the grown-ups' plan calls it, with the Dutch defaults
    expect(formWorkedStep('groei-2', 144, 800, '*'))
      .toBe('1,2 = 100% + 20% → 20% van 800 = 160 → 800 + 160 = 960 → 20% van 960 = 192 → 960 + 192 = 1152');
  });
});
