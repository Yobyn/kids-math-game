/**
 * One line showing how a fact is worked out, kept free of the DOM so it can
 * be tested directly — including that every step it prints is actually true.
 *
 * Two research findings shape when this appears. Worked examples cut
 * cognitive load and teach more than an answer alone, especially early in
 * learning a skill. But they also invite overreliance: a child who can always
 * see the method stops reaching for it themselves, and the help stops being
 * read at all.
 *
 * So this is never available on demand and never shown before a child has
 * tried. It appears only after two honest attempts at the same question, at
 * the moment the answer was going to be given away regardless — the choice is
 * not between working it out and being shown, it is between being shown how
 * and being shown only what.
 *
 * The lines are arithmetic and an arrow, so they read the same in every
 * language the game speaks.
 */

/** Written between the halves of a worked step. */
const THEN = ' → ';

/**
 * The most jumps of one a sum within 10 is counted in. Past that groep 3 knows the sum by its shape
 * (4 + 4, 4 + 5, 4 + 6, 5 + 5) and does not count it; that is so only at 3, as at 2 the sums with a 3
 * (3 + 3, 3 + 4, 3 + 7) would go quiet too, and taking away 3 would be counted up rather than back.
 */
const MOST_JUMPS = 3;

/**
 * How the fact is reached, or undefined when there is no step worth showing —
 * a fact whose "method" is just the answer again teaches nothing.
 */
export function workedStep(num1: number, num2: number, operation: string): string | undefined {
  if (![num1, num2].every(value => Number.isFinite(value) && value >= 0)) {
    return undefined;
  }

  switch (operation) {
    case '+':
      return addition(num1, num2);
    case '-':
      return subtraction(num1, num2);
    case '*':
      return multiplication(num1, num2);
    case '/':
      return division(num1, num2);
    default:
      return undefined;
  }
}

/**
 * The small sum inside one of whole tens, hundreds or thousands: 20 + 60 is 2 tens and 6 tens, 800 − 300
 * is 8 hundreds less 3. Both numbers a single figure of the same unit, or there is no small sum to show.
 */
function smallSum(num1: number, num2: number): { a: number; b: number } | undefined {
  const unit = [1000, 100, 10].find(each => num1 % each === 0 && num2 % each === 0);
  if (!unit || !num1 || !num2 || num1 / unit > 9 || num2 / unit > 9) {
    return undefined;
  }
  return { a: num1 / unit, b: num2 / unit };
}

/** Jumps of one on the number line, as groep 3 counts: 5 + 1 + 1 = 7, 8 - 1 - 1 - 1 = 5. */
function jumps(from: number, sign: '+' | '-', count: number): string {
  return `${from}${` ${sign} 1`.repeat(count)} = ${sign === '+' ? from + count : from - count}`;
}

/** A whole number in its places, the biggest first: 534 as 500, 30 and 4; 4770 as 4000, 700 and 70. */
function places(value: number): number[] {
  const parts: number[] = [];
  for (let unit = 1; Number.isInteger(value) && unit <= value; unit *= 10) {
    const part = Math.floor(value / unit) % 10 * unit;
    if (part) {
      parts.unshift(part);
    }
  }
  return parts;
}

/** The ten or hundred a number is 2 to 9 of: 10 for 70, 100 for 300, none for 10, 100 or 110. */
function roundUnit(value: number): number | undefined {
  return [100, 10].find(each => value % each === 0 && value / each >= 2 && value / each <= 9);
}

/**
 * Single digits that cross ten get the bridge — 8 + 7 as 8 + 2 then 10 + 5 —
 * which is the method these facts are actually taught with. Bigger numbers
 * are taken a place at a time instead: the hundreds, the tens, the ones.
 */
function addition(num1: number, num2: number): string | undefined {
  const total = num1 + num2;

  if (num1 < 10 && num2 < 10) {
    // Groep 3, within 10: counted on from the bigger number in jumps of one, 2 + 5 as 5 + 2 and then
    // 5 + 1 + 1. Every sum within 10 was quiet, "the method would just be the answer again"; that is
    // true only of one more (6 + 1 is the next number), which stays quiet (2026-12-10)
    const smaller = Math.min(num1, num2);
    if (Number.isInteger(num1) && Number.isInteger(num2) && smaller >= 1 && total <= 10) {
      if (smaller > MOST_JUMPS) {
        return undefined;
      }
      if (num1 < num2) {
        return `${num1} + ${num2} = ${num2} + ${num1}${THEN}${jumps(num2, '+', num1)}`;
      }
      return smaller === 1 ? undefined : jumps(num1, '+', num2);
    }
    const bridge = 10 - num1;
    const rest = num2 - bridge;
    if (total <= 10 || bridge <= 0 || rest <= 0) {
      return undefined;
    }
    return `${num1} + ${bridge} = 10${THEN}10 + ${rest} = ${total}`;
  }

  // Groep 4: a two-figure number and a one crossing the next ten, the same bridge. 59 + 5 as 59 + 1
  // then 60 + 4
  if (num1 > 10 && num2 < 10 && num1 % 10 + num2 > 10) {
    const bridge = 10 - num1 % 10;
    return `${num1} + ${bridge} = ${num1 + bridge}${THEN}${num1 + bridge} + ${num2 - bridge} = ${total}`;
  }

  // Groep 3 and 4, not crossing the ten: only the ones change, the tens stay. 34 + 2 as 4 + 2 = 6, and
  // the 30 with it; landing on the ten, 37 + 3 as 7 + 3 = 10 and the 30 (2026-11-23)
  const [tens, ones] = [num1 - num1 % 10, num1 % 10];
  if (num1 > 10 && num1 < 100 && ones && num2 > 0 && num2 < 10) {
    return `${ones} + ${num2} = ${ones + num2}${THEN}${tens} + ${ones + num2} = ${total}`;
  }

  // A jump of whole tens (sprong van 10, TE + T): the tens first, the ones carried along. 67 + 10 as
  // 60 + 10 = 70, and the 7
  if (num1 > 10 && num1 < 100 && ones && num2 % 10 === 0 && num2 > 0 && num2 < 100) {
    return `${tens} + ${num2} = ${tens + num2}${THEN}${tens + num2} + ${ones} = ${total}`;
  }

  // Groep 4 and 5: whole tens and hundreds, from the small sum they hide. 20 + 60 as 2 + 6 = 8, so 80
  const small = smallSum(num1, num2);
  if (small) {
    return `${small.a} + ${small.b} = ${small.a + small.b}${THEN}${num1} + ${num2} = ${total}`;
  }

  // The second number a place at a time, as it is strung on the number line (rijgen): 38 + 45 as
  // + 40 and + 5, 829 + 140 as + 100 and + 40. A number of one place (148 + 600) is one step: no line
  const parts = places(num2);
  if (parts.length < 2) {
    return undefined;
  }
  let at = num1;
  return parts.map(part => `${at} + ${part} = ${at += part}`).join(THEN);
}

/** The same bridge, downward: 15 - 8 as 15 - 5 then 10 - 3. */
function subtraction(num1: number, num2: number): string | undefined {
  const answer = num1 - num2;

  // The generator never asks one, but a step that walks a child below zero
  // would be worse than saying nothing
  if (answer < 0) {
    return undefined;
  }

  // Groep 3, within 10: a little is counted back, 8 - 3 as 8 - 1 - 1 - 1; more, or close to the first
  // number, is counted up from what is taken (aanvullen), 7 - 5 as 5 + 2 = 7. One less is the number
  // before, and stays quiet as every sum within 10 was (2026-12-10)
  if (Number.isInteger(num1) && Number.isInteger(num2) && num1 <= 10 && num2 >= 1 && num2 < num1) {
    if (num2 === 1) {
      return undefined;
    }
    if (num2 <= MOST_JUMPS && num2 <= answer) {
      return jumps(num1, '-', num2);
    }
    return `${num2} + ${answer} = ${num1}${THEN}${num1} - ${num2} = ${answer}`;
  }

  if (num1 > 10 && num1 < 20 && num2 < 10 && answer < 10 && answer >= 0) {
    const toTen = num1 - 10;
    const rest = num2 - toTen;
    if (toTen <= 0 || rest <= 0) {
      return undefined;
    }
    return `${num1} - ${toTen} = 10${THEN}10 - ${rest} = ${answer}`;
  }

  // Groep 4, downward: 43 - 7 as 43 - 3 then 40 - 4. From a whole ten, 40 - 7, the ten is broken:
  // 10 - 7 = 3, and the 30 left
  if (num1 >= 20 && num2 < 10 && num1 % 10 < num2) {
    const down = num1 % 10;
    if (!down) {
      return `10 - ${num2} = ${10 - num2}${THEN}${num1 - 10} + ${10 - num2} = ${answer}`;
    }
    return `${num1} - ${down} = ${num1 - down}${THEN}${num1 - down} - ${num2 - down} = ${answer}`;
  }

  // Not crossing the ten, downward: only the ones change. 19 - 2 as 9 - 2 = 7, and the 10 with it.
  // Taking all the ones (17 - 7) leaves the ten itself: no step (2026-11-23)
  const [tens, ones] = [num1 - num1 % 10, num1 % 10];
  if (num1 > 10 && num1 < 100 && num2 > 0 && num2 < ones) {
    return `${ones} - ${num2} = ${ones - num2}${THEN}${tens} + ${ones - num2} = ${answer}`;
  }

  // A jump of whole tens down: 77 - 10 as 70 - 10 = 60, and the 7. Taking all the tens (37 - 30)
  // leaves the ones: no step
  if (num1 > 10 && num1 < 100 && ones && num2 % 10 === 0 && num2 > 0 && num2 < tens) {
    return `${tens} - ${num2} = ${tens - num2}${THEN}${tens - num2} + ${ones} = ${answer}`;
  }

  // Whole tens and hundreds, downward: 800 - 300 as 8 - 3 = 5, so 500
  const small = smallSum(num1, num2);
  if (small && answer > 0) {
    return `${small.a} - ${small.b} = ${small.a - small.b}${THEN}${num1} - ${num2} = ${answer}`;
  }

  // A place at a time, downward: 725 - 534 as - 500, - 30 and - 4
  const parts = places(num2);
  if (parts.length < 2) {
    return undefined;
  }
  let at = num1;
  return parts.map(part => `${at} - ${part} = ${at -= part}`).join(THEN);
}

/**
 * Leans on the five times table, which children know first: 7 x 6 as
 * 7 x 5 and one more 7. The table of 2 is a double and the table of 5 half
 * of the table of 10, as groep 4 learns them; one time and ten times need no
 * working out. A table fact times ten is shown as the fact and its nought.
 */
function multiplication(num1: number, num2: number): string | undefined {
  const product = num1 * num2;

  // Groep 5: a table fact times ten or a hundred. 4 × 70 as 4 × 7 = 28 and a nought, so 280.
  // Ten times itself (7 × 10) stays "a nought", with no step
  const [unit1, unit2] = [roundUnit(num1), roundUnit(num2)];
  if (unit2 && num1 >= 2 && num1 <= 9) {
    return `${num1} × ${num2 / unit2} = ${product / unit2}${THEN}${num1} × ${num2} = ${product}`;
  }
  if (unit1 && num2 >= 2 && num2 <= 9) {
    return `${num1 / unit1} × ${num2} = ${product / unit1}${THEN}${num1} × ${num2} = ${product}`;
  }

  // Groep 5 and 6: a two-figure number is split in tens and ones, the way
  // 4 × 23 and 23 × 14 are taught. 4 × 20 = 80 → 4 × 3 = 12 → 80 + 12 = 92
  if (num2 > 10 && num2 % 10 && num1 > 1) {
    const [tens, ones] = [num2 - num2 % 10, num2 % 10];
    // A 1 in the ones is one group more, not a step times 1: 6 × 11 as 6 × 10 = 60 and 6 more
    if (ones === 1) {
      return `${num1} × ${tens} = ${num1 * tens}${THEN}${num1 * tens} + ${num1} = ${product}`;
    }
    return `${num1} × ${tens} = ${num1 * tens}${THEN}${num1} × ${ones} = ${num1 * ones}` +
      `${THEN}${num1 * tens} + ${num1 * ones} = ${product}`;
  }
  // 25 × 8 = 20 × 8 + 5 × 8
  if (num1 > 10 && num1 % 10 && num2 > 1) {
    const [tens, ones] = [num1 - num1 % 10, num1 % 10];
    // 51 × 7 as 50 × 7 = 350 and one 7 more
    if (ones === 1) {
      return `${tens} × ${num2} = ${tens * num2}${THEN}${tens * num2} + ${num2} = ${product}`;
    }
    return `${tens} × ${num2} = ${tens * num2}${THEN}${ones} × ${num2} = ${ones * num2}` +
      `${THEN}${tens * num2} + ${ones * num2} = ${product}`;
  }

  // Groep 4's tables of 2 and 5, as it learns them (2026-11-25): twice is a double, 6 × 2 as 6 + 6;
  // five times is half of ten times, 6 × 5 as 6 × 10 = 60 and its half. One time and ten times stay quiet
  if (num1 >= 2 && num2 >= 2 && num1 < 10 && num2 < 10) {
    if (num1 === 2 || num2 === 2) {
      const other = num2 === 2 ? num1 : num2;
      return `${other} + ${other} = ${product}`;
    }
    if (num2 === 5) {
      return `${num1} × 10 = ${num1 * 10}${THEN}${num1 * 10} ÷ 2 = ${product}`;
    }
    if (num1 === 5) {
      return `10 × ${num2} = ${10 * num2}${THEN}${10 * num2} ÷ 2 = ${product}`;
    }
  }

  // The tables of 3 and 4 (groep 4's end) from the table of 2: three times is twice and one more,
  // four times is twice doubled. 7 × 3 as 7 × 2 = 14 and 7 more; 6 × 4 as 6 × 2 = 12 and 12 more
  if ((num2 === 3 || num2 === 4) && num1 > 1 && num1 < 10) {
    const twice = num1 * 2;
    return `${num1} × 2 = ${twice}${THEN}${twice} + ${num2 === 3 ? num1 : twice} = ${product}`;
  }

  // Only six through nine: below that the fives anchor is no shortcut, and
  // the ten times table is "add a nought", which needs no working out (10 × 7 too)
  if (num2 < 6 || num2 > 9 || num1 < 2 || num1 > 9) {
    return undefined;
  }

  // The table of 9 from the table of 10, one less, as groep 5 learns it: 4 × 9 as 4 × 10 = 40 and
  // one 4 less; 9 × 8 as 10 × 8 = 80 and one 8 less. It was "8 × 5 = 40 → 40 + 32 = 72": the 32 a
  // second times sum, 8 × 4, hidden inside the adding (2026-11-30)
  if (num2 === 9) {
    return `${num1} × 10 = ${num1 * 10}${THEN}${num1 * 10} - ${num1} = ${product}`;
  }
  if (num1 === 9) {
    return `10 × ${num2} = ${10 * num2}${THEN}${10 * num2} - ${num2} = ${product}`;
  }

  // Six to eight from the fives: 7 × 6 as 7 × 5 = 35 and one 7 more. Past one more, the rest is said
  // as the fact it is, from the tables already known: 7 × 8 as 7 × 5 = 35, 7 × 3 = 21, 35 + 21 = 56
  const fives = num1 * 5;
  const extra = num2 - 5;
  const rest = num1 * extra;
  if (extra === 1) {
    return `${num1} × 5 = ${fives}${THEN}${fives} + ${num1} = ${product}`;
  }
  return `${num1} × 5 = ${fives}${THEN}${num1} × ${extra} = ${rest}${THEN}${fives} + ${rest} = ${product}`;
}

/** Division read backwards, as the multiplication a child already knows. */
function division(num1: number, num2: number): string | undefined {
  if (num2 <= 1 || num1 % num2 !== 0) {
    return undefined;
  }

  const answer = num1 / num2;
  if (answer <= 1) {
    return undefined;
  }

  // Groep 6: past the tables, shared out in a handy part and the rest.
  // 96 : 4 as 80 : 4 = 20 and 16 : 4 = 4, so 24
  const tens = Math.floor(answer / 10) * 10;
  if (answer > 10 && answer !== tens) {
    const handy = num2 * tens;
    // Groep 7: a staartdeling, by two figures, in haps (kolomsgewijs delen). 864 : 24 as 30 × 24 = 720, 144
    // left, 6 × 24 = 144, so 30 + 6; a 1 in the ones leaves the divisor itself, one group more. It was
    // "720 : 24 = 30 → 144 : 24 = 6 → 30 + 6 = 36": two divisions by 24 and the 144 never shown (2026-12-12)
    if (num2 >= 10) {
      const ones = answer - tens;
      return `${tens} × ${num2} = ${handy}${THEN}${num1} - ${handy} = ${num1 - handy}` +
        (ones === 1 ? '' : `${THEN}${ones} × ${num2} = ${num1 - handy}`) + `${THEN}${tens} + ${ones} = ${answer}`;
    }
    return `${handy} ÷ ${num2} = ${tens}${THEN}${num1 - handy} ÷ ${num2} = ${answer - tens}` +
      `${THEN}${tens} + ${answer - tens} = ${answer}`;
  }

  return `${num2} × ${answer} = ${num1}${THEN}${num1} ÷ ${num2} = ${answer}`;
}
