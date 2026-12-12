import { CURRICULUM, TOPICS, schoolSum } from './school/groep';
import { workedStep } from './worked-step';

/**
 * Reads a printed step back as arithmetic. A worked example that is wrong is
 * worse than none at all, so the tests check the sums rather than the wording.
 * Each step has one "=": on its right the number it comes to, or the sum it is
 * swapped for, "2 + 5 = 5 + 2", which must then come to the same (2026-12-10).
 * `right` is that side as a number, so a line that ends on a sum is no answer.
 */
function equations(step: string): { left: string; right: number; said: string }[] {
  return step.split('→').map(part => {
    const sides = part.split('=');
    if (sides.length !== 2) {
      throw new Error(`not one "=" in ${part}`);
    }
    const [left, said] = sides.map(side => side.trim());
    return { left, right: Number(said), said };
  });
}

/**
 * A sum read left to right, however long: "5 + 1 + 1" is 7, a lone number is
 * itself. Only + and - or only × and ÷ in one sum, so left to right is the
 * order it is worked in; a chain that mixed them is refused, not guessed at
 * (it read only "a op b" before the counted jumps of 2026-12-10).
 */
function evaluate(expression: string): number {
  const [first, ...rest] = expression.split(' ');
  const number = (text: string): number => {
    if (text === undefined || text === '' || !Number.isFinite(Number(text))) {
      throw new Error(`not a number: "${text}" in ${expression}`);
    }
    return Number(text);
  };
  const signs = rest.filter((_, i) => i % 2 === 0);
  if (rest.length % 2 || (signs.some(sign => '+-'.includes(sign)) && signs.some(sign => '×÷'.includes(sign)))) {
    throw new Error(`cannot read ${expression}`);
  }
  let value = number(first);
  for (let i = 0; i < rest.length; i += 2) {
    const next = number(rest[i + 1]);
    switch (rest[i]) {
      case '+': value += next; break;
      case '-': value -= next; break;
      case '×': value *= next; break;
      case '÷': value /= next; break;
      default: throw new Error(`unknown operator ${rest[i]}`);
    }
  }
  return value;
}

function answerFor(num1: number, num2: number, operation: string): number {
  switch (operation) {
    case '+': return num1 + num2;
    case '-': return num1 - num2;
    case '*': return num1 * num2;
    case '/': return num1 / num2;
    default: throw new Error(operation);
  }
}

describe('every step it prints is true', () => {
  const operations = ['+', '-', '*', '/'];

  it('never prints a sum that does not hold', () => {
    let checked = 0;

    for (const operation of operations) {
      for (let num1 = 0; num1 <= 40; num1++) {
        for (let num2 = 0; num2 <= 12; num2++) {
          if (operation === '/' && (num2 === 0 || num1 % num2 !== 0)) {
            continue;
          }
          if (operation === '-' && num1 < num2) {
            continue;
          }

          const step = workedStep(num1, num2, operation);
          if (!step) {
            continue;
          }

          checked++;
          equations(step).forEach(({ left, said }) => {
            expect(evaluate(left)).withContext(step).toBe(evaluate(said));
          });
        }
      }
    }

    // A guard against the whole sweep silently checking nothing
    expect(checked).toBeGreaterThan(200);
  });

  it('always lands on the real answer', () => {
    for (const operation of operations) {
      for (let num1 = 0; num1 <= 40; num1++) {
        for (let num2 = 1; num2 <= 12; num2++) {
          if (operation === '/' && num1 % num2 !== 0) {
            continue;
          }
          if (operation === '-' && num1 < num2) {
            continue;
          }

          const step = workedStep(num1, num2, operation);
          if (!step) {
            continue;
          }

          const printed = equations(step);
          expect(printed[printed.length - 1].right).toBe(answerFor(num1, num2, operation));
        }
      }
    }
  });

  it('never walks a child below zero', () => {
    for (let num1 = 0; num1 <= 40; num1++) {
      for (let num2 = 0; num2 <= 12; num2++) {
        const step = workedStep(num1, num2, '-');
        if (!step) {
          continue;
        }

        // Only the results are checked: a minus sign is the operator here,
        // so a negative one can only appear on the right of an equals
        equations(step).forEach(({ right }) => expect(right).toBeGreaterThanOrEqual(0));
      }
    }
  });
});

describe('the method it chooses', () => {
  it('bridges ten for single digits that cross it', () => {
    expect(workedStep(8, 7, '+')).toBe('8 + 2 = 10 → 10 + 5 = 15');
    expect(workedStep(9, 4, '+')).toBe('9 + 1 = 10 → 10 + 3 = 13');
  });

  it('bridges back down for subtraction across ten', () => {
    expect(workedStep(15, 8, '-')).toBe('15 - 5 = 10 → 10 - 3 = 7');
  });

  it('bridges the next ten for a two-figure number and a one that cross it, as groep 4 is taught (2026-11-09)', () => {
    // 59 + 5 had no worked line at all: only single digits were bridged
    expect(workedStep(59, 5, '+')).toBe('59 + 1 = 60 → 60 + 4 = 64');
    expect(workedStep(37, 7, '+')).toBe('37 + 3 = 40 → 40 + 4 = 44');
    expect(workedStep(43, 7, '-')).toBe('43 - 3 = 40 → 40 - 4 = 36');
    // from a whole ten: ten take seven, and the tens left
    expect(workedStep(40, 7, '-')).toBe('10 - 7 = 3 → 30 + 3 = 33');
  });

  it('works a sum that does not cross the ten out from its ones, the tens left as they are (2026-11-23)', () => {
    // 34 + 2, 19 − 2 and 37 + 3 had no worked line: "not crossing the ten needs no step". But a child who
    // missed one twice is shown what school shows: only the ones change
    expect(workedStep(34, 2, '+')).toBe('4 + 2 = 6 → 30 + 6 = 36');
    expect(workedStep(13, 4, '+')).toBe('3 + 4 = 7 → 10 + 7 = 17');
    expect(workedStep(37, 3, '+')).toBe('7 + 3 = 10 → 30 + 10 = 40');
    expect(workedStep(19, 2, '-')).toBe('9 - 2 = 7 → 10 + 7 = 17');
    expect(workedStep(28, 7, '-')).toBe('8 - 7 = 1 → 20 + 1 = 21');
    // landing on the ten going down, 17 − 7, is the ten itself: no step
    expect(workedStep(17, 7, '-')).toBeUndefined();
    // a whole ten and ones is written as it is said: 30 + 4
    expect(workedStep(30, 4, '+')).toBeUndefined();
  });

  it('works a jump of whole tens from the tens, the ones carried along (2026-11-23)', () => {
    // 67 + 10 and 77 − 10 (sprong van 10), 45 + 30 (TE + T) had no worked line
    expect(workedStep(67, 10, '+')).toBe('60 + 10 = 70 → 70 + 7 = 77');
    expect(workedStep(45, 30, '+')).toBe('40 + 30 = 70 → 70 + 5 = 75');
    expect(workedStep(95, 10, '+')).toBe('90 + 10 = 100 → 100 + 5 = 105');
    expect(workedStep(77, 10, '-')).toBe('70 - 10 = 60 → 60 + 7 = 67');
    expect(workedStep(83, 50, '-')).toBe('80 - 50 = 30 → 30 + 3 = 33');
    // nothing but the ones left (37 − 30, 13 − 10): the line would be the answer again
    expect(workedStep(37, 30, '-')).toBeUndefined();
    expect(workedStep(13, 10, '-')).toBeUndefined();
  });

  it('gives groep 3 and 4 a true worked line on its answer for nearly every sum that does not cross the ten (2026-11-23)', () => {
    const random = (() => { let seed = 11; return () => (seed = (seed * 16807) % 2147483647) / 2147483647; })();
    ['plus-tot-20-zonder', 'min-tot-20-zonder', 'sprong-van-10', 'te-e-zonder', 'te-t'].forEach(topic => {
      let quiet = 0;
      for (let i = 0; i < 300; i++) {
        const sum = TOPICS[topic](random);
        const context = `${topic}: ${sum.num1} ${sum.operation} ${sum.num2}`;
        const step = workedStep(sum.num1, sum.num2, sum.operation);
        if (!step) {
          // only a sum that ends on a whole ten or on its ones (17 − 7, 37 − 30), or from a whole ten (20 + 10 is worked as 2 + 1)
          expect(sum.operation === '-' && (answerFor(sum.num1, sum.num2, sum.operation) % 10 === 0
            || answerFor(sum.num1, sum.num2, sum.operation) < 10)).withContext(context).toBeTrue();
          quiet++;
          continue;
        }
        const lines = equations(step);
        lines.forEach(({ left, right }) => expect(evaluate(left)).withContext(step).toBe(right));
        expect(lines[lines.length - 1].right).withContext(step).toBe(answerFor(sum.num1, sum.num2, sum.operation));
        // two steps, the first of single figures or of whole tens
        expect(lines.length).withContext(step).toBe(2);
        expect(lines[0].left).withContext(step).toMatch(/^(\d [+-] \d|\d0 [+-] \d0)$/);
      }
      expect(quiet).withContext(topic).toBeLessThan(300 * 0.2);
    });
  });

  it('works every crossing sum groep 4 is asked out through the ten (2026-11-09)', () => {
    const random = (() => { let seed = 7; return () => (seed = (seed * 16807) % 2147483647) / 2147483647; })();
    for (let i = 0; i < 300; i++) {
      const sum = TOPICS['te-e-over'](random);
      expect(workedStep(sum.num1, sum.num2, sum.operation)).withContext(`${sum.num1} ${sum.operation} ${sum.num2}`).toBeDefined();
    }
  });

  it('splits tens from ones when the numbers are bigger', () => {
    expect(workedStep(23, 45, '+')).toBe('23 + 40 = 63 → 63 + 5 = 68');
    expect(workedStep(56, 23, '-')).toBe('56 - 20 = 36 → 36 - 3 = 33');
  });

  it('leans on the five times table, which children learn first', () => {
    expect(workedStep(7, 6, '*')).toBe('7 × 5 = 35 → 35 + 7 = 42');
    expect(workedStep(4, 8, '*')).toBe('4 × 5 = 20 → 4 × 3 = 12 → 20 + 12 = 32');
  });

  it('says every fact a table of 6 to 9 is worked through, and the nines from the tens (2026-11-30)', () => {
    // "8 × 9" was "8 × 5 = 40 → 40 + 32 = 72": the 32 was 8 × 4, a second times sum hidden in the adding.
    // And 10 × 7 went through the fives, where ten times is a nought
    expect(workedStep(8, 9, '*')).toBe('8 × 10 = 80 → 80 - 8 = 72');
    expect(workedStep(4, 9, '*')).toBe('4 × 10 = 40 → 40 - 4 = 36');
    expect(workedStep(9, 8, '*')).toBe('10 × 8 = 80 → 80 - 8 = 72');
    expect(workedStep(9, 9, '*')).toBe('9 × 10 = 90 → 90 - 9 = 81');
    expect(workedStep(7, 8, '*')).toBe('7 × 5 = 35 → 7 × 3 = 21 → 35 + 21 = 56');
    expect(workedStep(6, 7, '*')).toBe('6 × 5 = 30 → 6 × 2 = 12 → 30 + 12 = 42');
    expect(workedStep(10, 7, '*')).toBeUndefined();

    // Every fact of the tables of 6 to 9 groep 5 is asked: each step a fact of a table already known (2, 3,
    // 5 or 10), true, ending on the answer; nothing added or taken away that is not said
    const misses: string[] = [];
    for (let a = 1; a <= 10; a++) {
      for (let b = 6; b <= 9; b++) {
        const line = workedStep(a, b, '*');
        if (a === 1 || a === 10) {
          if (line !== undefined) { misses.push(`${a} × ${b}: ${line}`); }
          continue;
        }
        const steps = (line || '').split(' → ');
        const said = new Set<number>([a, b]);
        const ok = steps.every(step => {
          const m = step.match(/^(\d+) ([×÷+-]) (\d+) = (\d+)$/);
          if (!m) { return false; }
          const [x, sign, y, is] = [+m[1], m[2], +m[3], +m[4]];
          const right = sign === '×' ? x * y : sign === '÷' ? x / y : sign === '+' ? x + y : x - y;
          const known = sign !== '×' || [2, 3, 5, 10].some(t => x === t || y === t);
          // a number said before, or the table it leans on (× 5, × 10, × 2, × 3; the fives as ten times halved)
          const fromSaid = [x, y].every(n => said.has(n) || (sign !== '+' && sign !== '-' && [2, 3, 5, 10].includes(n)));
          said.add(is);
          return right === is && known && fromSaid;
        });
        if (!line || !ok || !line.endsWith(`= ${a * b}`)) {
          misses.push(`${a} × ${b}: ${line}`);
        }
      }
    }
    expect(misses).toEqual([]);
  });

  it('works the tables of 3 and 4 out from the table of 2: one more, and twice it (2026-11-10)', () => {
    // 7 × 3 and 6 × 4 had no worked line at all: only the tables of 6 to 9 were worked, through the fives
    expect(workedStep(7, 3, '*')).toBe('7 × 2 = 14 → 14 + 7 = 21');
    expect(workedStep(6, 4, '*')).toBe('6 × 2 = 12 → 12 + 12 = 24');
    expect(workedStep(9, 3, '*')).toBe('9 × 2 = 18 → 18 + 9 = 27');
    // ten times is a nought, and one or two times needs no working
    expect(workedStep(10, 3, '*')).toBeUndefined();
    expect(workedStep(1, 4, '*')).toBeUndefined();
  });

  it('gives every fact of the tables of 3 and 4 that groep 4 and 5 are asked a worked line (2026-11-10)', () => {
    const random = (() => { let seed = 11; return () => (seed = (seed * 16807) % 2147483647) / 2147483647; })();
    for (let i = 0; i < 400; i++) {
      const sum = TOPICS['tafels-1-5-10'](random);
      if ((sum.num2 === 3 || sum.num2 === 4) && sum.num1 > 1 && sum.num1 < 10) {
        expect(workedStep(sum.num1, sum.num2, sum.operation)).withContext(`${sum.num1} × ${sum.num2}`).toBeDefined();
      }
    }
  });

  it('works a sum of whole tens or hundreds out from the small sum inside it (2026-11-11)', () => {
    // 20 + 60, 800 − 400 and 4 × 70 had no worked line at all: "round numbers need no step". But a child who
    // missed one twice is shown the sum it hides, as school teaches it: 2 tens and 6 tens, 4 × 7 and a nought
    expect(workedStep(20, 60, '+')).toBe('2 + 6 = 8 → 20 + 60 = 80');
    expect(workedStep(60, 70, '+')).toBe('6 + 7 = 13 → 60 + 70 = 130');
    expect(workedStep(50, 20, '-')).toBe('5 - 2 = 3 → 50 - 20 = 30');
    expect(workedStep(300, 200, '+')).toBe('3 + 2 = 5 → 300 + 200 = 500');
    expect(workedStep(800, 400, '-')).toBe('8 - 4 = 4 → 800 - 400 = 400');
    expect(workedStep(4, 70, '*')).toBe('4 × 7 = 28 → 4 × 70 = 280');
    expect(workedStep(30, 4, '*')).toBe('3 × 4 = 12 → 30 × 4 = 120');
    expect(workedStep(6, 300, '*')).toBe('6 × 3 = 18 → 6 × 300 = 1800');
  });

  it('gives every sum of whole tens and hundreds that groep 4 and 5 are asked a worked line, true and on its answer (2026-11-11)', () => {
    const random = (() => { let seed = 23; return () => (seed = (seed * 16807) % 2147483647) / 2147483647; })();
    ['tientallen', 'honderdtallen', 'keer-tiental'].forEach(topic => {
      for (let i = 0; i < 300; i++) {
        const sum = TOPICS[topic](random);
        const step = workedStep(sum.num1, sum.num2, sum.operation);
        expect(step).withContext(`${topic}: ${sum.num1} ${sum.operation} ${sum.num2}`).toBeDefined();
        const lines = equations(step || '0 + 0 = 0');
        lines.forEach(({ left, right }) => expect(evaluate(left)).withContext(step || '').toBe(right));
        expect(lines[lines.length - 1].right).toBe(answerFor(sum.num1, sum.num2, sum.operation));
        // the small sum is one of single figures: a fact known by heart
        expect(lines[0].left).toMatch(/^\d [+\-×] \d$/);
      }
    });
  });

  it('takes a bigger number a place at a time, as it is strung on the number line: hundreds, tens, ones (2026-11-12)', () => {
    // 829 + 140 had no worked line: its second number has no ones, and only tens-and-ones were split
    expect(workedStep(829, 140, '+')).toBe('829 + 100 = 929 → 929 + 40 = 969');
    expect(workedStep(594, 290, '-')).toBe('594 - 200 = 394 → 394 - 90 = 304');
    expect(workedStep(7025, 4770, '-')).toBe('7025 - 4000 = 3025 → 3025 - 700 = 2325 → 2325 - 70 = 2255');
    // 725 − 534 was "725 − 530 = 195 → 195 − 4 = 191": a first step as hard as the sum
    expect(workedStep(725, 534, '-')).toBe('725 - 500 = 225 → 225 - 30 = 195 → 195 - 4 = 191');
    expect(workedStep(756, 186, '+')).toBe('756 + 100 = 856 → 856 + 80 = 936 → 936 + 6 = 942');
    expect(workedStep(402, 105, '+')).toBe('402 + 100 = 502 → 502 + 5 = 507');
    // two figures are tens and ones, as they were
    expect(workedStep(38, 45, '+')).toBe('38 + 40 = 78 → 78 + 5 = 83');
    expect(workedStep(76, 25, '-')).toBe('76 - 20 = 56 → 56 - 5 = 51');
    // a number of one place is one step, which says nothing
    expect(workedStep(148, 600, '+')).toBeUndefined();
    expect(workedStep(563, 30, '-')).toBeUndefined();
  });

  it('gives every sum within 1000 and 10 000 that groep 5 and 6 are asked a line of single places, true and on its answer (2026-11-12)', () => {
    const random = (() => { let seed = 31; return () => (seed = (seed * 16807) % 2147483647) / 2147483647; })();
    let worked = 0;
    ['tot-1000-zonder', 'tot-1000-over', 'tot-10000'].forEach(topic => {
      for (let i = 0; i < 300; i++) {
        const sum = TOPICS[topic](random);
        const context = `${topic}: ${sum.num1} ${sum.operation} ${sum.num2}`;
        const step = workedStep(sum.num1, sum.num2, sum.operation);
        // only a second number of one place (148 + 600) is left as it is
        const onePlace = /^\d0*$/.test(String(sum.num2));
        expect(step === undefined).withContext(context).toBe(onePlace);
        if (!step) {
          continue;
        }
        worked++;
        const lines = equations(step);
        lines.forEach(({ left, right }) => {
          expect(evaluate(left)).withContext(step).toBe(right);
          // each step adds or takes one place: 500, 30 or 4
          expect(left.split(' ')[2]).withContext(step).toMatch(/^\d0*$/);
        });
        expect(lines[0].left.split(' ')[0]).withContext(context).toBe(String(sum.num1));
        expect(lines[lines.length - 1].right).withContext(context).toBe(answerFor(sum.num1, sum.num2, sum.operation));
      }
    });
    expect(worked).toBeGreaterThan(600);
  });

  it('adds one more group for a 1 in the ones, and never multiplies by 1 (2026-11-15)', () => {
    // 6 × 11 was "6 × 10 = 60 → 6 × 1 = 6 → 60 + 6 = 66": a step that says nothing
    expect(workedStep(6, 11, '*')).toBe('6 × 10 = 60 → 60 + 6 = 66');
    expect(workedStep(51, 7, '*')).toBe('50 × 7 = 350 → 350 + 7 = 357');
    expect(workedStep(34, 11, '*')).toBe('34 × 10 = 340 → 340 + 34 = 374');
    expect(workedStep(291, 31, '*')).toBe('291 × 30 = 8730 → 8730 + 291 = 9021');
    // another figure in the ones keeps its own step
    expect(workedStep(6, 17, '*')).toBe('6 × 10 = 60 → 6 × 7 = 42 → 60 + 42 = 102');
    expect(workedStep(23, 14, '*')).toBe('23 × 10 = 230 → 23 × 4 = 92 → 230 + 92 = 322');
  });

  it('holds every split times sum groep 5 to 7 are asked to steps that never multiply by 1, true and on the answer (2026-11-15)', () => {
    const random = (() => { let seed = 41; return () => (seed = (seed * 16807) % 2147483647) / 2147483647; })();
    let ones = 0;
    ['te-keer-e', 'keer-groter', 'te-keer-te', 'cijferend-keer'].forEach(topic => {
      for (let i = 0; i < 600; i++) {
        const sum = TOPICS[topic](random);
        const step = workedStep(sum.num1, sum.num2, sum.operation)!;
        const at = `${topic}: ${sum.num1} × ${sum.num2} => ${step}`;
        const lines = equations(step);
        lines.forEach(({ left, right }) => {
          expect(evaluate(left)).withContext(at).toBe(right);
          expect(left).withContext(at).not.toMatch(/(^| )1 × |× 1$/);
        });
        expect(lines[lines.length - 1].right).withContext(at).toBe(sum.num1 * sum.num2);
        if (sum.num1 % 10 === 1 || sum.num2 % 10 === 1) {
          ones++;
        }
      }
    });
    // the sweep met sums with a 1 in the ones, the ones the old line multiplied by 1
    expect(ones).toBeGreaterThan(50);
  });

  it('reads division back as the multiplication behind it', () => {
    expect(workedStep(42, 6, '/')).toBe('6 × 7 = 42 → 42 ÷ 6 = 7');
  });

  it('splits a two-figure number in its tens and its ones, as 4 × 23, 25 × 8 and 23 × 14 are taught', () => {
    expect(workedStep(4, 23, '*')).toBe('4 × 20 = 80 → 4 × 3 = 12 → 80 + 12 = 92');
    expect(workedStep(25, 8, '*')).toBe('20 × 8 = 160 → 5 × 8 = 40 → 160 + 40 = 200');
    expect(workedStep(23, 14, '*')).toBe('23 × 10 = 230 → 23 × 4 = 92 → 230 + 92 = 322');
  });

  it('shares out past the tables in a handy part and the rest: 96 : 4 as 80 : 4 and 16 : 4', () => {
    expect(workedStep(96, 4, '/')).toBe('80 ÷ 4 = 20 → 16 ÷ 4 = 4 → 20 + 4 = 24');
    expect(workedStep(150, 6, '/')).toBe('120 ÷ 6 = 20 → 30 ÷ 6 = 5 → 20 + 5 = 25');
    // a round answer is a table times ten: read back as before
    expect(workedStep(120, 6, '/')).toBe('6 × 20 = 120 → 120 ÷ 6 = 20');
  });

  it('keeps every division but the staartdeling as it was: 252 : 6, a round answer 480 : 24, and 30 : 10 (2026-12-12)', () => {
    expect(workedStep(252, 6, '/')).toBe('240 ÷ 6 = 40 → 12 ÷ 6 = 2 → 40 + 2 = 42');
    expect(workedStep(480, 24, '/')).toBe('24 × 20 = 480 → 480 ÷ 24 = 20');
    expect(workedStep(30, 10, '/')).toBe('10 × 3 = 30 → 30 ÷ 10 = 3');
    // a divisor of 10 or 11 with an answer past 10 is a staartdeling: pins the edge of `num2 >= 10`
    expect(workedStep(143, 11, '/')).toBe('10 × 11 = 110 → 143 - 110 = 33 → 3 × 11 = 33 → 10 + 3 = 13');
    expect(workedStep(130, 10, '/')).toBe('10 × 10 = 100 → 130 - 100 = 30 → 3 × 10 = 30 → 10 + 3 = 13');
  });
});

describe('a staartdeling worked in haps, as groep 7 shares out in columns (2026-12-12)', () => {
  // 864 : 24 was "720 ÷ 24 = 30 → 144 ÷ 24 = 6 → 30 + 6 = 36": two divisions by 24, the very thing the child
  // could not do, and the 144 (864 − 720) never shown. Kolomsgewijs delen takes haps the child can multiply
  const STEP = /^(\d+) ([×+-]) (\d+) = (\d+)$/;

  /** What is wrong with the line for n : d by the brief's rules 1 to 6; none when it is right. */
  function faults(n: number, d: number, line: string | undefined): string[] {
    const at = `${n} : ${d}`;
    if (!line) {
      return [`${at}: no line`];
    }
    const answer = n / d;
    const [tens, ones] = [answer - answer % 10, answer % 10];
    const found: string[] = [];
    const steps = line.split(' → ');
    if (/[÷:]/.test(line)) {
      found.push(`${at}: divides in ${line}`);
    }
    // the sweep's own readers: every step true
    equations(line).forEach(({ left, right }) => {
      if (evaluate(left) !== right) {
        found.push(`${at}: false step "${left} = ${right}" in ${line}`);
      }
    });
    const read = steps.map(step => step.match(STEP));
    if (read.some(each => !each)) {
      return [...found, `${at}: a step that is not "a op b = c" in ${line}`];
    }
    const signs = read.map(each => each![2]).join('');
    if (signs !== (ones === 1 ? '×-+' : '×-×+')) {
      found.push(`${at}: not a tens hap, what is left, ${ones === 1 ? '' : 'a ones hap, '}the haps added: ${line}`);
    }
    const said = new Set<number>([n, d]);
    const counts: number[] = [];
    let [tensHap, left] = [NaN, NaN];
    read.forEach(each => {
      const [x, sign, y, is] = [+each![1], each![2], +each![3], +each![4]];
      if (sign === '×') {
        const round = x % 10 === 0 && x >= 10 && x <= 50;
        if (y !== d || !(round || (x >= 2 && x <= 9)) || (!round && is > 600)) {
          found.push(`${at}: a hap that is not a ten or a figure times ${d}, at most 600: ${line}`);
        }
        if (round) {
          tensHap = is;
        } else if (is !== left) {
          found.push(`${at}: a ones hap that is not what is left: ${line}`);
        }
        counts.push(x);
      } else if (sign === '-') {
        if (x !== n || y !== tensHap || is >= 10 * d) {
          found.push(`${at}: what is left is not ${n} less the biggest tens hap: ${line}`);
        }
        left = is;
      } else if (x !== tens || y !== ones || is !== answer) {
        found.push(`${at}: not the haps' ${tens} and ${ones} added to ${answer}: ${line}`);
      }
      // a hap's count, or the one group more that what is left is
      const count = (number: number) => counts.includes(number) || (number === 1 && left === d);
      if (sign !== '×' && ![x, y].every(number => (sign === '-' ? said.has(number) : count(number)))) {
        found.push(`${at}: a number from nowhere in ${line}`);
      }
      said.add(is);
    });
    if (ones === 1 && left !== d) {
      found.push(`${at}: one more group, but what is left is not ${d}: ${line}`);
    }
    if (steps.length !== (ones === 1 ? 3 : 4) || steps.some(step => step.length > 17)) {
      found.push(`${at}: not ${ones === 1 ? 3 : 4} steps of at most 17 characters: ${line}`);
    }
    return found;
  }

  it('works a division by two figures in haps, as groep 7 shares out in columns: 864 : 24 as 30 × 24 and 6 × 24 (2026-12-12)', () => {
    expect(workedStep(864, 24, '/')).toBe('30 × 24 = 720 → 864 - 720 = 144 → 6 × 24 = 144 → 30 + 6 = 36');
    expect(workedStep(637, 13, '/')).toBe('40 × 13 = 520 → 637 - 520 = 117 → 9 × 13 = 117 → 40 + 9 = 49');
    expect(workedStep(288, 24, '/')).toBe('10 × 24 = 240 → 288 - 240 = 48 → 2 × 24 = 48 → 10 + 2 = 12');
    // a 1 in the ones is one group more: what is left is the divisor itself, and no "1 × 24"
    expect(workedStep(504, 24, '/')).toBe('20 × 24 = 480 → 504 - 480 = 24 → 20 + 1 = 21');
    expect(workedStep(1107, 41, '/')).toBe('20 × 41 = 820 → 1107 - 820 = 287 → 7 × 41 = 287 → 20 + 7 = 27');
    expect(workedStep(2891, 49, '/')).toBe('50 × 49 = 2450 → 2891 - 2450 = 441 → 9 × 49 = 441 → 50 + 9 = 59');
  });

  it('works every staartdeling the generator can make in haps: true, from the sum and the haps said, ending on the answer (2026-12-12)', () => {
    const found: string[] = [];
    let [sums, short, longest] = [0, 0, 0];
    for (let d = 12; d <= 49; d++) {
      for (let answer = 12; answer <= 59; answer++) {
        if (d % 10 === 0 || answer % 10 === 0) {
          continue;
        }
        const line = workedStep(d * answer, d, '/');
        sums++;
        found.push(...faults(d * answer, d, line));
        short += (line || '').split(' → ').length === 3 ? 1 : 0;
        longest = Math.max(longest, ...(line || '').split(' → ').map(step => step.length));
      }
    }
    expect(found.slice(0, 5)).withContext(`${found.length} faults`).toEqual([]);
    // 35 divisors by 44 answers, 140 of them with a 1 in the ones; "2891 - 2450 = 441" the longest step
    expect([sums, short, longest]).toEqual([1540, 140, 17]);
  });

  it('holds the staartdeling as groep 7 M, 7 E and 8 B draw it to the same rules (2026-12-12)', () => {
    let seed = 37;
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const found: string[] = [];
    const drawn: { [where: string]: number } = {};
    ([[7, 'M'], [7, 'E'], [8, 'B']] as const).forEach(([groep, moment]) => {
      const where = `${groep}${moment}`;
      drawn[where] = 0;
      for (let i = 0; i < 2000; i++) {
        const sum = schoolSum(groep, moment, random)!;
        if (sum.topic === 'staartdeling') {
          drawn[where]++;
          found.push(...faults(sum.num1, sum.num2, workedStep(sum.num1, sum.num2, sum.operation)).map(fault => `${where} ${fault}`));
        }
      }
      expect(drawn[where]).withContext(where).toBeGreaterThan(50);
    });
    for (let i = 0; i < 300; i++) {
      const sum = TOPICS['staartdeling'](random);
      found.push(...faults(sum.num1, sum.num2, workedStep(sum.num1, sum.num2, sum.operation)).map(fault => `topic ${fault}`));
    }
    expect(found.slice(0, 5)).withContext(`${found.length} faults`).toEqual([]);
  });
});

describe('the sums groep 5 and 6 are set', () => {
  it('prints only true steps for them, ending on the answer, and has a line for every × and : past the tables', () => {
    const misses: string[] = [];
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    [5, 6].forEach(groep => (['B', 'M', 'E'] as const).forEach(moment => Object.keys(CURRICULUM[groep][moment]).forEach(topic => {
      for (let i = 0; i < 100; i++) {
        const sum = TOPICS[topic](random);
        if (sum.form || !['*', '/'].includes(sum.operation)) {
          continue;
        }
        const step = workedStep(sum.num1, sum.num2, sum.operation);
        const big = sum.operation === '*' ? Math.max(sum.num1, sum.num2) > 10 && Math.max(sum.num1, sum.num2) % 10 !== 0
                                          : sum.num1 / sum.num2 > 10;
        if (!step) {
          if (big) {
            misses.push(`${topic}: nothing for ${sum.num1} ${sum.operation} ${sum.num2}`);
          }
          continue;
        }
        const parts = equations(step);
        if (!parts.every(({ left, right }) => evaluate(left) === right) ||
            parts[parts.length - 1].right !== answerFor(sum.num1, sum.num2, sum.operation)) {
          misses.push(`${topic}: ${step}`);
        }
      }
    })));
    expect(misses.slice(0, 5)).toEqual([]);
  });
});

describe('the tables of 2 and 5, as groep 4 learns them (2026-11-25)', () => {
  // 6 × 2 and 6 × 5 had no worked line: "tables a child does not need talking through". But these are
  // the tables groep 4 is learning, by two ways it is taught: twice is a double, five times half of ten times
  it('works the table of 2 as a double', () => {
    expect(workedStep(6, 2, '*')).toBe('6 + 6 = 12');
    expect(workedStep(2, 9, '*')).toBe('9 + 9 = 18');
    expect(workedStep(2, 5, '*')).toBe('5 + 5 = 10');
    expect(workedStep(2, 2, '*')).toBe('2 + 2 = 4');
  });

  it('works the table of 5 as half of the table of 10', () => {
    expect(workedStep(6, 5, '*')).toBe('6 × 10 = 60 → 60 ÷ 2 = 30');
    expect(workedStep(5, 7, '*')).toBe('10 × 7 = 70 → 70 ÷ 2 = 35');
    expect(workedStep(5, 5, '*')).toBe('5 × 10 = 50 → 50 ÷ 2 = 25');
    expect(workedStep(3, 5, '*')).toBe('3 × 10 = 30 → 30 ÷ 2 = 15');
  });

  it('gives every fact of the tables of 2 and 5 groep 4 is asked a true line on its answer, and none to 10 × or 1 ×', () => {
    const random = (() => { let seed = 5; return () => (seed = (seed * 16807) % 2147483647) / 2147483647; })();
    ['tafels-1-2-5-10', 'tafels-1-5-10'].forEach(topic => {
      for (let i = 0; i < 400; i++) {
        const sum = TOPICS[topic](random);
        const step = workedStep(sum.num1, sum.num2, sum.operation);
        const context = `${topic}: ${sum.num1} × ${sum.num2}`;
        const trivial = [sum.num1, sum.num2].some(n => n === 1 || n === 10);
        if (trivial) {
          expect(step).withContext(context).toBeUndefined();
          continue;
        }
        if ([2, 5].includes(sum.num1) || [2, 5].includes(sum.num2)) {
          expect(step).withContext(context).toBeDefined();
          const lines = equations(step!);
          lines.forEach(({ left, right }) => expect(evaluate(left)).withContext(step!).toBe(right));
          expect(lines[lines.length - 1].right).withContext(step!).toBe(sum.num1 * sum.num2);
        }
      }
    });
  });
});

describe('a sum within 10, counted in jumps of one as groep 3 counts it on the number line (2026-12-10)', () => {
  // Every sum within 10 was quiet: "the method would just be the answer again" (2026-10 and 2026-11).
  // That holds for one more and one less, which stay quiet, but not for 2 + 5: groep 3 starts at the 5
  // and counts on, 6, 7, and writes the jumps as the game's number line lines already do
  it('counts on from the bigger number', () => {
    expect(workedStep(2, 5, '+')).toBe('2 + 5 = 5 + 2 → 5 + 1 + 1 = 7');
    expect(workedStep(3, 4, '+')).toBe('3 + 4 = 4 + 3 → 4 + 1 + 1 + 1 = 7');
    expect(workedStep(1, 4, '+')).toBe('1 + 4 = 4 + 1 → 4 + 1 = 5');
    expect(workedStep(6, 3, '+')).toBe('6 + 1 + 1 + 1 = 9');
    expect(workedStep(2, 2, '+')).toBe('2 + 1 + 1 = 4');
    expect(workedStep(7, 3, '+')).toBe('7 + 1 + 1 + 1 = 10');
  });

  it('counts back a little, and up from the smaller number when the two are close', () => {
    expect(workedStep(8, 3, '-')).toBe('8 - 1 - 1 - 1 = 5');
    expect(workedStep(10, 2, '-')).toBe('10 - 1 - 1 = 8');
    expect(workedStep(5, 3, '-')).toBe('3 + 2 = 5 → 5 - 3 = 2');
    expect(workedStep(7, 5, '-')).toBe('5 + 2 = 7 → 7 - 5 = 2');
    expect(workedStep(10, 4, '-')).toBe('4 + 6 = 10 → 10 - 4 = 6');
    expect(workedStep(9, 8, '-')).toBe('8 + 1 = 9 → 9 - 8 = 1');
  });

  /** What is wrong with the line for a op b, by the rules groep 3 counts with; none when it is right. */
  function faults(a: number, b: number, operation: string, line: string | undefined): string[] {
    const card = `${a} ${operation} ${b}`;
    const answer = answerFor(a, b, operation);
    const [big, small] = [Math.max(a, b), Math.min(a, b)];
    const quiet = operation === '+' ? (small === 1 && a >= b) || small >= 4 : b === 1;
    if (!line) {
      return quiet ? [] : [`${card}: no line`];
    }
    if (quiet) {
      return [`${card}: should be quiet, is ${line}`];
    }
    const found: string[] = [];
    const steps = line.split(' → ');
    const counting = (step: string, start: number, sign: string, jumps: number) =>
      step === `${start}${` ${sign} 1`.repeat(jumps)} = ${operation === '+' ? a + b : a - b}`;
    equations(line).forEach(({ left, said }) => {
      if (evaluate(left) !== evaluate(said)) {
        found.push(`${card}: false step in ${line}`);
      }
    });
    if (!line.split(/ [+=\-→] /).every(figure => /^([1-9]|10)$/.test(figure))) {
      found.push(`${card}: a number that is not 1 to 10 in ${line}`);
    }
    if (equations(line)[steps.length - 1].said !== String(answer)) {
      found.push(`${card}: does not end on ${answer}: ${line}`);
    }
    if (operation === '+') {
      const swapped = a < b;
      const expected = swapped ? [`${a} + ${b} = ${b} + ${a}`, 'count'] : ['count'];
      const jumps = small;
      if (steps.length !== expected.length || (swapped && steps[0] !== expected[0])
          || !counting(steps[steps.length - 1], big, '+', jumps) || jumps > 3 || (!swapped && jumps < 2)) {
        found.push(`${card}: not counted on from ${big} in ones: ${line}`);
      }
    } else {
      const rest = a - b;
      if (b <= 3 && b <= rest) {
        if (steps.length !== 1 || !counting(steps[0], a, '-', b)) {
          found.push(`${card}: not counted back from ${a} in ones: ${line}`);
        }
      } else {
        const known = Math.min(b, rest) <= 3 || [[4, 4], [4, 5], [4, 6], [5, 5]]
          .some(([x, y]) => Math.min(b, rest) === x && Math.max(b, rest) === y);
        if (steps.length !== 2 || steps[0] !== `${b} + ${rest} = ${a}` || steps[1] !== `${a} - ${b} = ${rest}` || !known) {
          found.push(`${card}: not counted up from ${b}: ${line}`);
        }
      }
    }
    if (line === `${card} = ${answer}`) {
      found.push(`${card}: the card again`);
    }
    if (steps.length > 2 || steps.some(step => step.length > 18)) {
      found.push(`${card}: too long: ${line}`);
    }
    return found;
  }

  it('works every one of the 90 sums within 10 by those rules, and leaves only one more, one less and the shape facts quiet', () => {
    const found: string[] = [];
    let [lines, quiet] = [0, 0];
    for (let a = 1; a <= 10; a++) {
      for (let b = 1; b <= 10; b++) {
        (['+', '-'] as const).filter(operation => operation === '+' ? a + b <= 10 : b < a).forEach(operation => {
          const line = workedStep(a, b, operation);
          line ? lines++ : quiet++;
          found.push(...faults(a, b, operation, line));
        });
      }
    }
    expect(found).toEqual([]);
    expect([lines, quiet]).toEqual([66, 24]);
  });

  it('holds those rules over every groep 3 topic within 10, as they are drawn', () => {
    const random = (() => { let seed = 35; return () => (seed = (seed * 16807) % 2147483647) / 2147483647; })();
    const found: string[] = [];
    ['plus-tot-10-klein', 'min-tot-10-klein', 'plus-tot-10', 'min-tot-10', 'dubbel-tot-10'].forEach(topic => {
      for (let i = 0; i < 300; i++) {
        const sum = TOPICS[topic](random);
        found.push(...faults(sum.num1, sum.num2, sum.operation, workedStep(sum.num1, sum.num2, sum.operation)).map(fault => `${topic}: ${fault}`));
      }
    });
    expect(found.slice(0, 5)).toEqual([]);
  });

  it('still says nothing for nought or less', () => {
    expect(workedStep(0, 5, '+')).toBeUndefined();
    expect(workedStep(5, 0, '+')).toBeUndefined();
    expect(workedStep(5, 0, '-')).toBeUndefined();
    expect(workedStep(5, 5, '-')).toBeUndefined();
    expect(workedStep(-2, 5, '+')).toBeUndefined();
    expect(workedStep(5, -2, '-')).toBeUndefined();
  });

  // The jumps are written as whole ones, so a number that is not whole would print a false line
  // ("2.5 + 1 = 4"); it stays quiet, as it was before this run (review, 2026-12-10)
  it('stays quiet for numbers that are not whole: a jump of one is not counted in halves', () => {
    expect(workedStep(2.5, 1.5, '+')).toBeUndefined();
    expect(workedStep(5, 2.5, '-')).toBeUndefined();
    expect(workedStep(3.5, 1.5, '-')).toBeUndefined();
    expect(workedStep(1.2, 3, '+')).toBeUndefined();
    expect(workedStep(7.5, 5, '-')).toBeUndefined();
    expect(workedStep(3, 1.5, '+')).toBeUndefined();
  });
});

describe('when it says nothing', () => {
  it('stays quiet when the method would just be the answer again', () => {
    // One more and one less are the next number and the one before: counted, they are the card again.
    // 4 + 5 and 5 + 5 are known by their shape, not counted. These were 3 + 4 and 8 - 3, quiet as every
    // sum within ten was; they are now counted on and back (2026-12-10)
    expect(workedStep(9, 1, '+')).toBeUndefined();
    expect(workedStep(6, 1, '+')).toBeUndefined();
    expect(workedStep(7, 1, '-')).toBeUndefined();
    expect(workedStep(4, 5, '+')).toBeUndefined();
    expect(workedStep(5, 5, '+')).toBeUndefined();
  });

  it('stays quiet about round numbers that hide no small sum', () => {
    // hundreds and tens are said as they are written, and nothing is left of a number taken from itself
    expect(workedStep(200, 30, '+')).toBeUndefined();
    expect(workedStep(250, 20, '-')).toBeUndefined();
    expect(workedStep(40, 40, '-')).toBeUndefined();
  });

  it('stays quiet about tables a child does not need talking through', () => {
    // ten times is a nought more, and one time is the number itself
    expect(workedStep(7, 10, '*')).toBeUndefined();
    expect(workedStep(1, 5, '*')).toBeUndefined();
    expect(workedStep(6, 1, '*')).toBeUndefined();
    // ten or a hundred times is noughts and no more, and tens times tens is no table
    expect(workedStep(4, 100, '*')).toBeUndefined();
    expect(workedStep(20, 30, '*')).toBeUndefined();
  });

  it('stays quiet about division that explains nothing', () => {
    expect(workedStep(8, 1, '/')).toBeUndefined();
    expect(workedStep(6, 6, '/')).toBeUndefined();
  });

  it('refuses an operation it does not know', () => {
    expect(workedStep(8, 7, '^')).toBeUndefined();
    expect(workedStep(8, 7, '')).toBeUndefined();
  });

  it('refuses nonsense rather than printing it', () => {
    expect(workedStep(NaN, 7, '+')).toBeUndefined();
    expect(workedStep(-4, 7, '+')).toBeUndefined();
    expect(workedStep(8, Infinity, '+')).toBeUndefined();
  });
});
