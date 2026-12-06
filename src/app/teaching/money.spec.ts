import {
  MONEY_PIECES,
  MoneyQuestion,
  MoneyShape,
  MoneyWords,
  bandFor,
  formatCents,
  moneyAnswerMatches,
  moneyQuestion,
  pieceKind,
  teachesMoney,
  typedValue,
  unitFor,
  unitPrefix,
  unitSuffix
} from './money';

/** Every grade the game offers. */
const GRADES = Array.from({ length: 10 }, (_, i) => i + 1);

/**
 * A seeded generator, so the sweep below covers the whole unit range rather
 * than a handful of fixed draws, and still fails the same way twice.
 */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

/** Many questions from one grade, built across a spread of draws. */
function sample(grade: number, count = 250, words?: MoneyWords): MoneyQuestion[] {
  const random = seeded(grade * 7919 + 11);
  const built: MoneyQuestion[] = [];
  for (let i = 0; i < count; i++) {
    const question = moneyQuestion(grade, random, words);
    if (question) {
      built.push(question);
    }
  }
  return built;
}

/** Reads a printed amount back as cents, whichever way the band wrote it. */
function centsOf(text: string): number {
  const decimal = text.match(/^-?€(\d+)\.(\d{2})$/);
  if (decimal) {
    return Number(decimal[1]) * 100 + Number(decimal[2]);
  }
  const both = text.match(/^-?€(\d+) \w+ (\d+)c$/);
  if (both) {
    return Number(both[1]) * 100 + Number(both[2]);
  }
  const euros = text.match(/^-?€(\d+)$/);
  if (euros) {
    return Number(euros[1]) * 100;
  }
  const cents = text.match(/^-?(\d+)c$/);
  return cents ? Number(cents[1]) : NaN;
}

describe('money: which years it is taught in (docs/CURRICULUM-NL.md)', () => {
  it('is a strand of its own in groep 3 to 6, and not from groep 7 on, where money is the setting of a sum', () => {
    [1, 2, 3, 4].forEach(grade => expect(teachesMoney(grade)).withContext(`grade ${grade}`).toBeTrue());
    [5, 6, 7, 8, 9, 10].forEach(grade => expect(teachesMoney(grade)).withContext(`grade ${grade}`).toBeFalse());
    expect(teachesMoney(0)).toBeFalse();
  });
});

describe('money: how an amount is written', () => {
  it('writes an amount under a euro in cents alone', () => {
    expect(formatCents(5)).toBe('5c');
    expect(formatCents(75)).toBe('75c');
    expect(formatCents(99)).toBe('99c');
  });

  it('writes the decimal sign the child\'s school writes: €3,40 in Dutch and Spanish, €3.40 in English (2026-11-06)', () => {
    expect(formatCents(340, true, { and: 'en', point: ',' })).toBe('€3,40');
    expect(formatCents(1205, true, { and: 'y', point: ',' })).toBe('€12,05');
    expect(formatCents(340, true, { and: 'and', point: '.' })).toBe('€3.40');
    expect(formatCents(340, true)).toBe('€3.40');
    // and every amount a Dutch round writes, the question, its answer and its worked line
    const dutch = { and: 'en', point: ',' };
    const written: string[] = [];
    [4, 5, 6].forEach(grade => sample(grade, 300, dutch).forEach(question => written.push(
      question.answerText, question.worked, ...Object.keys(question.values).map(name => question.values[name]))));
    expect(written.filter(text => /€\d+\.\d/.test(text)).slice(0, 3)).toEqual([]);
    expect(written.some(text => /€\d+,\d\d/.test(text))).toBeTrue();
  });

  it('writes a whole number of euros without any cents', () => {
    expect(formatCents(100)).toBe('€1');
    expect(formatCents(500)).toBe('€5');
  });

  it('keeps the euros and the cents apart before decimals are taught', () => {
    // The curriculum is explicit: £2 and 30 pence, not £2.30, until Year 4
    expect(formatCents(230, false)).toBe('€2 and 30c');
    expect(formatCents(305, false)).toBe('€3 and 5c');
  });

  it('writes the same amount with a point once they are', () => {
    expect(formatCents(230, true)).toBe('€2.30');
    expect(formatCents(305, true)).toBe('€3.05');
  });

  it('pads the cents, so €3.05 is never written €3.5', () => {
    expect(formatCents(305, true)).toBe('€3.05');
    expect(formatCents(301, true)).toBe('€3.01');
  });

  it('says "and" in the language the child is playing in', () => {
    expect(formatCents(230, false, { and: 'en' })).toBe('€2 en 30c');
    expect(formatCents(230, false, { and: 'y' })).toBe('€2 y 30c');
  });

  it('reads every amount it writes back to the same number', () => {
    for (let cents = 1; cents <= 2000; cents++) {
      expect(centsOf(formatCents(cents, false))).toBe(cents);
      expect(centsOf(formatCents(cents, true))).toBe(cents);
    }
  });
});

describe('money: which number a child types', () => {
  const plain = bandFor(1);
  const decimal = bandFor(5);

  it('takes anything under a euro in cents', () => {
    expect(unitFor(75, plain)).toBe('cents');
    expect(typedValue(75, 'cents')).toBe(75);
  });

  it('takes a whole number of euros in euros', () => {
    expect(unitFor(300, plain)).toBe('euros');
    expect(typedValue(300, 'euros')).toBe(3);
  });

  it('refuses a mixed amount where the child cannot write one', () => {
    // €3 and 40c has no single number behind it, and there is no decimal
    // point on that band's keypad either
    expect(unitFor(340, plain)).toBeNull();
  });

  it('takes the same amount once the decimal point exists', () => {
    expect(unitFor(340, decimal)).toBe('decimal');
    expect(typedValue(340, 'decimal')).toBe(3.4);
  });

  it('puts the euro sign in front and the c after, never both', () => {
    expect(unitPrefix('euros') + unitSuffix('euros')).toBe('€');
    expect(unitPrefix('decimal') + unitSuffix('decimal')).toBe('€');
    expect(unitPrefix('cents') + unitSuffix('cents')).toBe('c');
    expect(unitPrefix('count') + unitSuffix('count')).toBe('');
  });
});

describe('money: marking the answer', () => {
  const question = (over: Partial<MoneyQuestion>): MoneyQuestion => ({
    shape: 'count', prompt: 'money-count', values: {}, pile: [],
    answer: 75, unit: 'cents', answerCents: 75, worked: '',
    answerText: '75c', summary: '75c', ...over
  });

  it('marks the exact number right', () => {
    expect(moneyAnswerMatches('75', question({}))).toBe(true);
  });

  it('marks €3,40 typed with a comma right, as €3.40 with a point (2026-11-06)', () => {
    const decimal = question({ answer: 3.4, unit: 'decimal', answerCents: 340, answerText: '€3,40' });
    expect(moneyAnswerMatches('3,40', decimal)).toBe(true);
    expect(moneyAnswerMatches('3,4', decimal)).toBe(true);
    expect(moneyAnswerMatches('3.40', decimal)).toBe(true);
    expect(moneyAnswerMatches('3,50', decimal)).toBe(false);
  });

  it('marks anything else wrong', () => {
    expect(moneyAnswerMatches('74', question({}))).toBe(false);
    expect(moneyAnswerMatches('750', question({}))).toBe(false);
  });

  it('marks an empty box wrong rather than throwing', () => {
    expect(moneyAnswerMatches('', question({}))).toBe(false);
    expect(moneyAnswerMatches(null as any, question({}))).toBe(false);
    expect(moneyAnswerMatches('abc', question({}))).toBe(false);
  });

  it('accepts 3.4 for 3.40, because a child typing it is not wrong', () => {
    const decimal = question({ unit: 'decimal', answer: 3.4, answerCents: 340 });

    expect(moneyAnswerMatches('3.4', decimal)).toBe(true);
    expect(moneyAnswerMatches('3.40', decimal)).toBe(true);
    expect(moneyAnswerMatches('3.41', decimal)).toBe(false);
    expect(moneyAnswerMatches('340', decimal)).toBe(false);
  });

  it('never lets a float decide whether a child was right', () => {
    // 0.1 + 0.2 arithmetic must not creep into marking
    for (let cents = 1; cents < 1000; cents++) {
      const decimal = question({
        unit: 'decimal', answer: Math.round(cents) / 100, answerCents: cents
      });
      expect(moneyAnswerMatches(String(cents / 100), decimal)).toBe(true);
    }
  });
});

describe('money: the bands follow the taught progression', () => {
  it('gives a grade 1 child one denomination to count, and nothing else', () => {
    const band = bandFor(1);

    expect(band.shapes).toEqual(['count']);
    expect(band.kinds).toBe(1);
    expect(band.decimal).toBe(false);
  });

  it('adds a second denomination and making an amount at grade 2', () => {
    const band = bandFor(2);

    expect(band.kinds).toBe(2);
    expect(band.shapes).toContain('make');
    expect(band.decimal).toBe(false);
  });

  it('brings in totals and change at grade 3, still without a point', () => {
    const band = bandFor(3);

    expect(band.shapes).toContain('total');
    expect(band.shapes).toContain('change');
    expect(band.decimal).toBe(false);
  });

  it('introduces the decimal form at grade 4, where the curriculum does', () => {
    expect(bandFor(3).decimal).toBe(false);
    expect(bandFor(4).decimal).toBe(true);
  });

  it('never goes backwards as a child moves up', () => {
    let shapes = 0;
    let decimal = false;
    GRADES.forEach(grade => {
      const band = bandFor(grade);
      expect(band.shapes.length).toBeGreaterThanOrEqual(shapes);
      expect(band.decimal || !decimal).toBe(true);
      shapes = band.shapes.length;
      decimal = band.decimal;
    });
  });

  it('only ever puts real euro pieces on the table', () => {
    GRADES.forEach(grade => {
      bandFor(grade).pieces.forEach(piece => {
        expect(MONEY_PIECES).toContain(piece);
      });
    });
  });

  it('draws each piece the way that piece really looks', () => {
    expect(pieceKind(1)).toBe('copper');
    expect(pieceKind(5)).toBe('copper');
    expect(pieceKind(10)).toBe('gold');
    expect(pieceKind(50)).toBe('gold');
    expect(pieceKind(100)).toBe('silverCentre');
    expect(pieceKind(200)).toBe('goldCentre');
    expect(pieceKind(500)).toBe('note');
  });
});

describe('money: every question a child can be asked', () => {
  it('builds something for every grade', () => {
    GRADES.forEach(grade => {
      expect(sample(grade, 20).length).toBeGreaterThan(0);
    });
  });

  it('only asks shapes its own band allows', () => {
    GRADES.forEach(grade => {
      const allowed = bandFor(grade).shapes;
      sample(grade).forEach(question => {
        expect(allowed).toContain(question.shape as MoneyShape);
      });
    });
  });

  it('never asks for an amount its band cannot write', () => {
    GRADES.forEach(grade => {
      const band = bandFor(grade);
      sample(grade).forEach(question => {
        // The separation rule is about what a child TYPES. Nothing is typed
        // on a picking question, so "€1 and 25c" is available to it below
        // the decimal band — which is exactly the mixed-unit recording Year
        // 3 does, and the one thing the answer box could never ask for.
        if (question.unit === 'pieces') {
          expect(question.answerText).toBeTruthy();
          return;
        }
        expect(unitFor(question.answerCents, band)).not.toBeNull();
      });
    });
  });

  it('asks a picking question for amounts the box could not have asked for', () => {
    // Without this the new shape would only be a new way to enter answers
    // the old one already accepted, which would not have been worth a screen
    const mixed: MoneyQuestion[] = [];
    GRADES.forEach(grade => {
      const band = bandFor(grade);
      if (band.decimal || band.maxCents <= 100) {
        return;
      }
      sample(grade, 400).forEach(question => {
        if (question.unit === 'pieces' && unitFor(question.answerCents, band) === null) {
          mixed.push(question);
        }
      });
    });

    expect(mixed.length).toBeGreaterThan(0);
    mixed.forEach(question => expect(question.answerText).toContain('and'));
  });

  it('never asks how many coins make an amount when the answer is written in the amount (2026-11-04)', () => {
    // "How many 1c coins make 7c?" is 7 and "How many €1 coins make €5?" is 5, read off the question
    const made: MoneyQuestion[] = [];
    GRADES.forEach(grade => sample(grade, 400).filter(question => question.shape === 'make').forEach(question => made.push(question)));
    expect(made.length).toBeGreaterThan(0);
    made.forEach(question => {
      const written = Number(question.values.target.replace(/[^\d.,]/g, '').replace(',', '.'));
      expect(question.answer).withContext(question.summary).not.toBe(written);
    });
    expect(made.some(question => question.values.coin === '1c' || question.values.coin === '€1')).toBeFalse();
  });

  it('never asks a child for a number they cannot type', () => {
    GRADES.forEach(grade => {
      const band = bandFor(grade);
      sample(grade).forEach(question => {
        expect(Number.isFinite(question.answer)).toBe(true);
        expect(question.answer).toBeGreaterThan(0);
        if (!band.decimal) {
          // No point on this keypad, so no answer may need one
          expect(Number.isInteger(question.answer)).toBe(true);
        }
      });
    });
  });

  it('writes no decimal point anywhere before grade 4', () => {
    [1, 2, 3].forEach(grade => {
      sample(grade).forEach(question => {
        const shown = [question.answerText, question.summary, question.worked]
          .concat(Object.keys(question.values).map(name => question.values[name]))
          .join(' ');
        expect(shown).not.toMatch(/\d\.\d/);
      });
    });
  });

  it('does reach the decimal form from grade 4', () => {
    const decimals = [4, 5, 6, 8, 10].map(
      grade => sample(grade, 300).filter(question => question.unit === 'decimal').length
    );

    decimals.forEach(count => expect(count).toBeGreaterThan(0));
  });

  it('only shows pieces its band has', () => {
    GRADES.forEach(grade => {
      const allowed = bandFor(grade).pieces;
      sample(grade).forEach(question => {
        question.pile.forEach(piece => expect(allowed).toContain(piece));
      });
    });
  });

  it('keeps a pile to the number of denominations the band allows', () => {
    GRADES.forEach(grade => {
      const kinds = bandFor(grade).kinds;
      sample(grade).forEach(question => {
        expect(new Set(question.pile).size).toBeLessThanOrEqual(kinds);
      });
    });
  });

  it('never puts a pile on the screen that is not the answer', () => {
    GRADES.forEach(grade => {
      sample(grade).forEach(question => {
        if (question.shape === 'count') {
          const total = question.pile.reduce((sum, piece) => sum + piece, 0);
          expect(total).toBe(question.answerCents);
        }
      });
    });
  });

  it('shows more than one piece to count, or it is not counting', () => {
    GRADES.forEach(grade => {
      sample(grade).forEach(question => {
        if (question.shape === 'count') {
          expect(question.pile.length).toBeGreaterThan(1);
        }
      });
    });
  });

  it('stays inside the amount its band asks about', () => {
    GRADES.forEach(grade => {
      const band = bandFor(grade);
      sample(grade).forEach(question => {
        if (question.shape === 'count' || question.shape === 'total') {
          expect(question.answerCents).toBeLessThanOrEqual(band.maxCents);
        }
      });
    });
  });

  it('fills every placeholder the wording will need', () => {
    const needed: { [prompt: string]: string[] } = {
      'money-count': [],
      'money-make': ['coin', 'target'],
      'money-pick': ['target'],
      'money-total': ['first', 'second'],
      'money-change': ['price', 'paid']
    };

    GRADES.forEach(grade => {
      sample(grade).forEach(question => {
        needed[question.prompt].forEach(name => {
          expect(question.values[name]).toBeTruthy();
        });
      });
    });
  });

  it('writes the answer out the way its band would', () => {
    GRADES.forEach(grade => {
      sample(grade).forEach(question => {
        if (question.unit === 'count') {
          expect(question.answerText).toBe(String(question.answer));
        } else {
          expect(centsOf(question.answerText)).toBe(question.answerCents);
        }
      });
    });
  });

  it('never asks for change bigger than what was handed over', () => {
    GRADES.forEach(grade => {
      sample(grade).forEach(question => {
        if (question.shape === 'change') {
          expect(centsOf(question.values['paid'])).toBeGreaterThan(centsOf(question.values['price']));
          expect(question.answerCents)
            .toBe(centsOf(question.values['paid']) - centsOf(question.values['price']));
        }
      });
    });
  });

  it('asks for a whole number of coins when it asks how many', () => {
    GRADES.forEach(grade => {
      sample(grade).forEach(question => {
        if (question.shape === 'make') {
          expect(Number.isInteger(question.answer)).toBe(true);
          expect(question.answer).toBeGreaterThanOrEqual(2);
          expect(centsOf(question.values['coin']) * question.answer)
            .toBe(centsOf(question.values['target']));
        }
      });
    });
  });

  it('adds up to the total it asks for', () => {
    GRADES.forEach(grade => {
      sample(grade).forEach(question => {
        if (question.shape === 'total') {
          expect(centsOf(question.values['first']) + centsOf(question.values['second']))
            .toBe(question.answerCents);
        }
      });
    });
  });

  it('returns null rather than looping when it cannot build one', () => {
    // A generator with no randomness at all is the worst case it can meet
    expect(() => moneyQuestion(1, () => 0)).not.toThrow();
    expect(() => moneyQuestion(10, () => 0.999999)).not.toThrow();
  });

  it('is deterministic given the same draws', () => {
    const first = moneyQuestion(5, seeded(42));
    const second = moneyQuestion(5, seeded(42));

    expect(first).toEqual(second);
  });

  it('reaches every shape its band allows, rather than one of them', () => {
    // A generator that only ever builds the first shape would pass every
    // other test in this file
    GRADES.forEach(grade => {
      const seen = new Set(sample(grade, 400).map(question => question.shape));
      bandFor(grade).shapes.forEach(shape => expect(Array.from(seen)).toContain(shape));
    });
  });

  it('builds a question almost every time it is asked', () => {
    // Falling back constantly would quietly turn every band into counting
    GRADES.forEach(grade => {
      expect(sample(grade, 200).length).toBeGreaterThan(190);
    });
  });
});

describe('money: the line that shows how', () => {
  /** Reads `a + b = c` back as arithmetic and checks it is true. */
  function stepIsTrue(step: string): boolean {
    const parts = step.split('=');
    if (parts.length !== 2) {
      return false;
    }
    const left = parts[0].split('+').map(part => centsOf(part.trim()));
    const right = centsOf(parts[1].trim());
    if (left.some(value => !Number.isFinite(value)) || !Number.isFinite(right)) {
      return false;
    }
    return left.reduce((sum, value) => sum + value, 0) === right;
  }

  it('prints nothing but true arithmetic, at every grade', () => {
    GRADES.forEach(grade => {
      sample(grade).forEach(question => {
        if (!question.worked || question.shape === 'make') {
          return;
        }
        question.worked.split(' → ').forEach(step => {
          expect(stepIsTrue(step)).toBe(true, `${grade}: ${question.worked}`);
        });
      });
    });
  });

  it('checks the multiplication a "how many coins" line claims', () => {
    GRADES.forEach(grade => {
      sample(grade).forEach(question => {
        if (question.shape !== 'make' || !question.worked) {
          return;
        }
        const match = question.worked.match(/^(.+) × (\d+) = (.+)$/);
        expect(match).toBeTruthy();
        expect(centsOf(match![1]) * Number(match![2])).toBe(centsOf(match![3]));
      });
    });
  });

  it('ends every line on the answer it is explaining', () => {
    GRADES.forEach(grade => {
      sample(grade).forEach(question => {
        if (!question.worked || question.shape === 'make') {
          return;
        }
        const steps = question.worked.split(' → ');
        const [added, result] = steps[steps.length - 1].split('=');
        // Change too, counted up to what was paid and then the jumps added (2026-12-06). Counted up in one
        // jump, the jump is the answer: €3,35 + 65c = €4
        const oneJump = question.shape === 'change' && steps.length === 1;
        expect(centsOf((oneJump ? added.split('+')[1] : result).trim())).withContext(question.worked).toBe(question.answerCents);
      });
    });
  });

  it('says nothing when the method would just be the answer again', () => {
    // Two coins added is the question restated, and teaches nothing
    const twoCoins = sample(1).filter(question => question.pile.length === 2);

    expect(twoCoins.length).toBeGreaterThan(0);
    twoCoins.forEach(question => expect(question.worked).toBe(''));
  });

  it('never runs longer than three steps, whatever the pile', () => {
    GRADES.forEach(grade => {
      sample(grade).forEach(question => {
        expect(question.worked.split(' → ').length).toBeLessThanOrEqual(3);
      });
    });
  });

  it('writes the line in the same notation as the rest of the band', () => {
    [1, 2, 3].forEach(grade => {
      sample(grade).forEach(question => expect(question.worked).not.toMatch(/\d\.\d/));
    });
  });
});

describe('money: change counted up from the price, to the euro and then in euros, the jumps added (2026-12-06)', () => {
  // The words the card is written with: question.component.ts gives `money-and` and the school's decimal sign
  const LANGUAGES: [string, MoneyWords][] = [['nl', { and: 'en', point: ',' }], ['en', { and: 'and', point: '.' }], ['es', { and: 'y', point: ',' }]];

  /**
   * An amount read back in cents only when it is written as its band writes it in that language: "65c",
   * "€4", "€3 en 35c" in groep 5, "€3,35" (nl, es) or "€3.35" (en) in groep 6. NaN for anything else,
   * a bare number or the other sign among them. Read here, not by the code under test.
   */
  function amountOf(text: string, decimal: boolean, words: MoneyWords): number {
    const cents = text.match(/^([1-9]\d?)c$/);
    if (cents) {
      return Number(cents[1]);
    }
    const euros = text.match(/^€([1-9]\d*)$/);
    if (euros) {
      return Number(euros[1]) * 100;
    }
    const both = decimal
      ? text.match(new RegExp(`^€([1-9]\\d*)\\${words.point}(\\d\\d)$`))
      : text.match(new RegExp(`^€([1-9]\\d*) ${words.and} ([1-9]\\d?)c$`));
    return both && Number(both[2]) > 0 ? Number(both[1]) * 100 + Number(both[2]) : NaN;
  }

  /** Draws that walk the generator to one price and one amount paid: the shape first, then the price, then the note. */
  function scripted(draws: number[]): () => number {
    let at = 0;
    return () => at < draws.length ? draws[at++] : 0.5;
  }

  /** Every change sum a grade can make, found by stepping the generator through every price and every amount paid. */
  function everyChange(grade: number, words: MoneyWords): MoneyQuestion[] {
    const shapes = bandFor(grade).shapes;
    const toChange = (shapes.indexOf('change') + 0.5) / shapes.length;
    const found = new Map<string, MoneyQuestion>();
    for (let price = 0; price < 1000; price++) {
      for (let paid = 0; paid < 4; paid++) {
        const question = moneyQuestion(grade, scripted([toChange, (price + 0.5) / 1000, (paid + 0.5) / 4]), words);
        if (question && question.shape === 'change') {
          found.set(question.summary, question);
        }
      }
    }
    return Array.from(found.values());
  }

  interface Jump { texts: string[]; cents: number[]; }
  interface Change {
    grade: number; language: string; words: MoneyWords; question: MoneyQuestion;
    price: number; paid: number; steps: string[]; jumps: (Jump | undefined)[];
  }

  /** A step as `a + b = c`, each amount read back; undefined for anything else. */
  function jumpOf(step: string, decimal: boolean, words: MoneyWords): Jump | undefined {
    const parts = step.match(/^(.+) \+ (.+) = (.+)$/);
    return parts ? { texts: parts.slice(1, 4), cents: parts.slice(1, 4).map(text => amountOf(text, decimal, words)) } : undefined;
  }

  const CHANGES: Change[] = [];
  beforeAll(() => LANGUAGES.forEach(([language, words]) => [3, 4].forEach(grade => everyChange(grade, words).forEach(question => {
    const decimal = bandFor(grade).decimal;
    const steps = question.worked.split(' → ');
    CHANGES.push({
      grade, language, words, question, steps,
      price: amountOf(question.values.price, decimal, words),
      paid: amountOf(question.values.paid, decimal, words),
      jumps: steps.map(step => jumpOf(step, decimal, words))
    });
  }))));
  const checked = (rule: (change: Change) => boolean) => CHANGES.filter(change => !rule(change)).map(
    change => `${change.language} ${change.grade}: ${change.question.summary} = ${change.question.answerText}: ${change.question.worked}`);
  /** The next whole euro above a price with cents, or the price itself in whole euros. */
  const euroAbove = (price: number) => Math.ceil(price / 100) * 100;

  it('has every change sum groep 5 and 6 can make to go through, in nl, en and es', () => {
    LANGUAGES.forEach(([language, words]) => {
      expect([3, 4].map(grade => CHANGES.filter(change => change.language === language && change.grade === grade).length))
        .withContext(language).toEqual([109, 356]);
      [3, 4].forEach(grade => sample(grade, 2000, words).filter(question => question.shape === 'change').forEach(question =>
        expect(CHANGES.some(change => change.language === language && change.question.summary === question.summary))
          .withContext(`${language} ${grade}: ${question.summary}`).toBeTrue()));
    });
    expect(checked(change => Number.isInteger(change.price) && Number.isInteger(change.paid) && change.paid > change.price).slice(0, 5)).toEqual([]);
  });

  it('gives every one a line, each step a true a + b = c in amounts written as the card writes them', () => {
    expect(checked(change => change.question.worked !== '').slice(0, 5)).toEqual([]);
    expect(checked(change => change.jumps.every(jump => !!jump && jump.cents.every(Number.isInteger)
      && jump.cents[0] + jump.cents[1] === jump.cents[2])).slice(0, 5)).toEqual([]);
    expect(checked(change => !/[×:−-]/.test(change.question.worked)).slice(0, 5)).toEqual([]);
  });

  it('starts on the price, written as the card writes it', () => {
    expect(checked(change => change.steps[0].startsWith(`${change.question.values.price} + `)
      && change.jumps[0]!.cents[0] === change.price).slice(0, 5)).toEqual([]);
  });

  it('counts up as the shop assistant does: a whole-euro price in one jump, else to the next euro, then whole euros to what was paid', () => {
    expect(checked(change => {
      const [first, second] = change.jumps;
      if (!first) {
        return false;
      }
      if (change.price % 100 === 0) {
        return change.steps.length === 1 && first.cents[1] === change.paid - change.price && first.cents[2] === change.paid;
      }
      if (first.cents[2] !== euroAbove(change.price)) {
        return false;
      }
      return change.paid === euroAbove(change.price) || (!!second && second.texts[0] === first.texts[2] && second.texts[2] === change.question.values.paid
        && second.cents[1] % 100 === 0 && second.cents[2] === change.paid);
    }).slice(0, 5)).toEqual([]);
  });

  it('ends on the change: one jump is the change, and two jumps are added in order to give it', () => {
    expect(checked(change => {
      const jumps = change.jumps as Jump[];
      const answer = change.question.answerText;
      if (change.price % 100 === 0 || change.paid === euroAbove(change.price)) {
        return change.steps.length === 1 && change.steps[0] === `${change.question.values.price} + ${answer} = ${change.question.values.paid}`;
      }
      return change.steps.length === 3 && change.steps[2] === `${jumps[0].texts[1]} + ${jumps[1].texts[1]} = ${answer}`
        && jumps[2].cents[2] === change.question.answerCents;
    }).slice(0, 5)).toEqual([]);
    // so a line of more than one step never stops on what was paid
    expect(checked(change => change.steps.length === 1 || !change.question.worked.endsWith(` = ${change.question.values.paid}`)).slice(0, 5)).toEqual([]);
  });

  it('stays short enough for one row of a 320px card a step: at most 3 steps, none longer than 21 characters', () => {
    expect(checked(change => change.steps.length <= 3 && change.steps.every(step => step.length <= 21)).slice(0, 5)).toEqual([]);
    const longest = CHANGES.map(change => change.steps).reduce((all, steps) => all.concat(steps), [] as string[])
      .reduce((most, step) => step.length > most.length ? step : most, '');
    expect(longest).toBe('€1 and 10c + 90c = €2');
  });

  it('writes the brief\'s examples word for word', () => {
    const EXAMPLES: [number, string, string, string, string][] = [
      [3, 'nl', '€3 en 35c', '€4', '€3 en 35c + 65c = €4'],
      [3, 'en', '€3 and 35c', '€4', '€3 and 35c + 65c = €4'],
      [3, 'es', '€3 y 35c', '€4', '€3 y 35c + 65c = €4'],
      [3, 'nl', '85c', '€1', '85c + 15c = €1'],
      [3, 'nl', '€4', '€10', '€4 + €6 = €10'],
      [4, 'nl', '€3,35', '€4', '€3,35 + 65c = €4'],
      [4, 'nl', '€2', '€5', '€2 + €3 = €5'],
      [4, 'nl', '€3,75', '€5', '€3,75 + 25c = €4 → €4 + €1 = €5 → 25c + €1 = €1,25'],
      [4, 'en', '€3.75', '€5', '€3.75 + 25c = €4 → €4 + €1 = €5 → 25c + €1 = €1.25'],
      [4, 'es', '€3,75', '€5', '€3,75 + 25c = €4 → €4 + €1 = €5 → 25c + €1 = €1,25'],
      [4, 'nl', '10c', '€5', '10c + 90c = €1 → €1 + €4 = €5 → 90c + €4 = €4,90'],
      [4, 'nl', '€4,95', '€10', '€4,95 + 5c = €5 → €5 + €5 = €10 → 5c + €5 = €5,05']
    ];
    EXAMPLES.forEach(([grade, language, price, paid, line]) => {
      const found = CHANGES.find(change => change.grade === grade && change.language === language
        && change.question.values.price === price && change.question.values.paid === paid);
      expect(found ? found.question.worked : `no ${price} → ${paid}`).withContext(`${language} ${grade}`).toBe(line);
    });
  });

  it('moves nothing else: every other money question, and every change question but its line, as before', () => {
    /** FNV-1a: a short fingerprint of many questions, so this spec can say they are byte for byte as they were. */
    const fingerprint = (texts: string[]) => {
      let hash = 0x811c9dc5;
      const text = texts.join('\n');
      for (let at = 0; at < text.length; at++) {
        hash = Math.imul(hash ^ text.charCodeAt(at), 0x01000193) >>> 0;
      }
      return `${texts.length} ${hash.toString(16)}`;
    };
    const asBefore = (question: MoneyQuestion) => JSON.stringify(question.shape === 'change' ? { ...question, worked: '' } : question);
    // The same seeded draws at every grade, and every change sum, taken from the code before this run (2026-12-06).
    // Only a deliberate change to a money question should move these. To take them again, log `fingerprint(...)`
    // of these same expressions on the intended code and paste the new values here.
    expect(LANGUAGES.map(([, words]) => fingerprint(GRADES.map(grade => sample(grade, 400, words).map(asBefore))
      .reduce((all, list) => all.concat(list), [] as string[])))).toEqual(['4000 a508c2c', '4000 b489e5aa', '4000 e3fdab8e']);
    expect(fingerprint(CHANGES.map(change => asBefore(change.question)))).toBe('1395 9873ccad');
  });
});

describe('money: the one-line summary an adult sees', () => {
  it('gives every question one', () => {
    GRADES.forEach(grade => {
      sample(grade).forEach(question => {
        expect(question.summary.length).toBeGreaterThan(0);
        expect(question.summary).not.toContain('{');
      });
    });
  });

  it('shows a counted pile as the pile', () => {
    const counts = sample(2).filter(question => question.shape === 'count');

    expect(counts.length).toBeGreaterThan(0);
    counts.forEach(question => {
      const pieces = question.summary.split(' + ').map(centsOf);
      expect(pieces.reduce((sum, value) => sum + value, 0)).toBe(question.answerCents);
    });
  });
});
