import { CURRICULUM, Moment, Random, SchoolSum, TABLES_FIRST, TABLES_GROEP_4, TOPICS, carries, momentFor, schoolSum } from './groep';
import { placesOf } from '../../question/sum-form';
import { ROUNDED_SIDES, decimal, formWorkedStep, roundedSides, sumLayout } from './written-form';
import { isGradeReady } from '../../levels/school-year';

/** A repeatable source of numbers, so a failure can be found again. */
function seeded(seed: number): Random {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function answer(sum: SchoolSum): number {
  switch (sum.operation) {
    case '+': return sum.num1 + sum.num2;
    case '-': return sum.num1 - sum.num2;
    case '*': return sum.num1 * sum.num2;
    case '%': return sum.num1 % sum.num2;
    case '≈': return nearest(sum.num1, sum.num2);
    default: return sum.num1 / sum.num2;
  }
}

/** The multiple of `to` nearest to n, by distance; halfway (345 to tens) goes up, as taught. */
function nearest(n: number, to: number): number {
  const down = n - n % to;
  return n - down < down + to - n ? down : down + to;
}

/** Many sums of one topic. */
function made(topic: string, count = 400, seed = 7): SchoolSum[] {
  const random = seeded(seed);
  return Array.from({ length: count }, () => ({ ...TOPICS[topic](random), topic }));
}

const ones = (n: number) => n % 10;
const isWhole = (n: number) => Number.isInteger(n);

/** Does this + or − sum go through a ten (8 + 5, 14 − 6), not just up to one (7 + 3)? */
function crossesTen(sum: SchoolSum): boolean {
  return sum.operation === '+' ? ones(sum.num1) + ones(sum.num2) > 10 : ones(sum.num2) > ones(sum.num1);
}

/** Does it stay clear of the ten: 13 + 4, not 13 + 7 = 20, which is aanvullen to the ten, a topic of its own? */
function staysInsideTen(sum: SchoolSum): boolean {
  return sum.operation === '+' ? ones(sum.num1) + ones(sum.num2) < 10 : ones(sum.num2) <= ones(sum.num1);
}

describe('school sums (docs/CURRICULUM-NL.md)', () => {
  it('asks only what a child can type: whole numbers, never below nought, a division that comes out', () => {
    const misses: string[] = [];
    Object.keys(TOPICS).forEach(topic => made(topic).forEach(sum => {
      const result = answer(sum);
      // klas 1's negative numbers are the one kind kept below nought (sum-form.ts, negatief): typed with the minus key
      const below = /^(negatief|negmacht|minkwadraat)/.test(sum.form || '');
      // a clock at the whole hour is kept as 300 + 0
      const clock = /^klok/.test(sum.form || '');
      // a number line is kept as its left end + how far along the arrow is: from 0, or from −10 for klas 1's line below nought
      if (/^getallenlijn/.test(sum.form || '')) {
        const lowest = /negatief$/.test(sum.form || '') ? -10 : 0;
        if (!isWhole(sum.num1) || !isWhole(sum.num2) || sum.num1 < lowest || sum.num2 <= 0) {
          misses.push(`${topic}: ${sum.num1} ${sum.operation} ${sum.num2}`);
        }
        return;
      }
      if (!isWhole(sum.num1) || !isWhole(sum.num2) || !isWhole(result) || (!below && (result < 0 || sum.num1 <= 0 || (sum.num2 <= 0 && !clock)))
          || (below && (sum.num1 === 0 || sum.num2 === 0))) {
        misses.push(`${topic}: ${sum.num1} ${sum.operation} ${sum.num2}`);
      }
    }));
    expect(misses.slice(0, 5)).toEqual([]);
  });

  describe('groep 3', () => {
    it('starts within 10 with small numbers, then all of within 10', () => {
      made('plus-tot-10-klein').concat(made('min-tot-10-klein')).forEach(sum => {
        expect(Math.max(sum.num1, answer(sum))).toBeLessThanOrEqual(10);
        expect(sum.num2).toBeLessThanOrEqual(5);
      });
      made('plus-tot-10').concat(made('min-tot-10')).forEach(sum =>
        expect(Math.max(sum.num1, sum.num2, answer(sum))).toBeLessThanOrEqual(10));
    });

    it('adds and takes away in the teens without going through the ten in the middle of the year, through it at the end', () => {
      made('plus-tot-20-zonder').concat(made('min-tot-20-zonder')).forEach(sum => {
        expect(staysInsideTen(sum)).withContext(`${sum.num1} ${sum.operation} ${sum.num2}`).toBeTrue();
        expect(Math.max(sum.num1, answer(sum))).toBeLessThanOrEqual(20);
        expect(Math.min(sum.num1, answer(sum))).toBeGreaterThanOrEqual(10);
      });
      made('plus-tot-20-over').concat(made('min-tot-20-over')).forEach(sum => {
        expect(crossesTen(sum)).withContext(`${sum.num1} ${sum.operation} ${sum.num2}`).toBeTrue();
        expect(Math.max(sum.num1, answer(sum))).toBeLessThanOrEqual(20);
        // One side of the ten and the other: 8 + 5 = 13, 14 − 6 = 8
        expect(Math.min(sum.num1, answer(sum))).toBeLessThan(10);
      });
    });

    it('doubles a number with itself, within 10 and then within 20', () => {
      made('dubbel-tot-10').forEach(sum => {
        expect(sum.num1).toBe(sum.num2);
        expect(answer(sum)).toBeLessThanOrEqual(10);
      });
      made('dubbel-tot-20').forEach(sum => {
        expect(sum.num1).toBe(sum.num2);
        expect(answer(sum)).toBeGreaterThan(10);
        expect(answer(sum)).toBeLessThanOrEqual(20);
      });
    });

    it('jumps by tens within 100', () => {
      made('sprong-van-10').forEach(sum => {
        expect(sum.num2).toBe(10);
        expect(Math.max(sum.num1, answer(sum))).toBeLessThan(100);
      });
    });

    it('never asks a times or share sum, and never goes past 100', () => {
      (['B', 'M', 'E'] as Moment[]).forEach(moment => Object.keys(CURRICULUM[3][moment]).forEach(topic => made(topic, 100).forEach(sum => {
        // A clock is read, and kept as 300 + 30 for half 4: a time, not a sum past 100 (clock-face.spec.ts)
        if (/^klok/.test(sum.form || '')) {
          return;
        }
        // A half is kept as a share by 2, but asked as "de helft van": never written with :
        expect(sum.form === 'helft' ? '-' : sum.operation).withContext(topic).toMatch(/^[+-]$/);
        expect(Math.max(sum.num1, sum.num2, answer(sum))).withContext(topic).toBeLessThanOrEqual(100);
      })));
    });
  });

  describe('groep 4', () => {
    it('adds and takes away tens, a ten-and-ones and ones, a ten-and-ones and tens, within 100', () => {
      made('tientallen').forEach(sum => {
        expect(sum.num1 % 10 + sum.num2 % 10).toBe(0);
        expect(Math.max(sum.num1, answer(sum))).toBeLessThan(100);
      });
      made('te-e-zonder').concat(made('te-e-over')).forEach(sum => {
        expect(sum.num1).toBeGreaterThanOrEqual(10);
        expect(sum.num2).toBeLessThan(10);
        expect(Math.max(sum.num1, answer(sum))).toBeLessThan(100);
      });
      made('te-e-zonder').forEach(sum => expect(staysInsideTen(sum)).withContext(`${sum.num1} ${sum.operation} ${sum.num2}`).toBeTrue());
      made('te-e-over').forEach(sum => expect(crossesTen(sum)).withContext(`${sum.num1} ${sum.operation} ${sum.num2}`).toBeTrue());
      made('te-t').forEach(sum => {
        expect(sum.num1 % 10).not.toBe(0);
        expect(sum.num2 % 10).toBe(0);
        expect(Math.max(sum.num1, answer(sum))).toBeLessThan(100);
      });
    });

    it('adds and takes away two two-digit numbers, without and with going through a ten, within 100', () => {
      const twoDigit = (n: number) => n >= 10 && n < 100 && n % 10 !== 0;
      made('te-te-zonder').concat(made('te-te-over')).forEach(sum => {
        expect(twoDigit(sum.num1) && twoDigit(sum.num2)).withContext(`${sum.num1} ${sum.operation} ${sum.num2}`).toBeTrue();
        expect(Math.max(sum.num1, answer(sum))).toBeLessThan(100);
      });
      made('te-te-zonder').forEach(sum => expect(staysInsideTen(sum)).withContext(`${sum.num1} ${sum.operation} ${sum.num2}`).toBeTrue());
      made('te-te-over').forEach(sum => expect(crossesTen(sum)).withContext(`${sum.num1} ${sum.operation} ${sum.num2}`).toBeTrue());
    });

    it('adds and takes away hundreds within 1000', () => {
      made('honderdtallen').forEach(sum => {
        expect(sum.num1 % 100 + sum.num2 % 100).toBe(0);
        expect(Math.max(sum.num1, answer(sum))).toBeLessThan(1000);
      });
    });

    it('learns the tables of 1, 2, 5 and 10 first, then 3 and 4: never 6 to 9, which come in groep 5', () => {
      const tablesOf = (moment: Moment) => Object.keys(CURRICULUM[4][moment])
        .filter(topic => /^tafels|^deeltafels/.test(topic))
        .map(topic => made(topic, 600).map(sum => sum.num2))
        .reduce((all, list) => all.concat(list), [] as number[]);
      expect(new Set(tablesOf('M'))).toEqual(new Set([1, 2, 5, 10]));
      expect(new Set(tablesOf('E'))).toEqual(new Set([1, 2, 3, 4, 5, 10]));
      expect(TABLES_FIRST.every(table => TABLES_GROEP_4.includes(table))).toBeTrue();
      // A keersom is up to ten times the table; a deelsom comes out at one to ten
      made('tafels-1-5-10').forEach(sum => expect(sum.num1).toBeLessThanOrEqual(10));
      // Sharing out by 1 teaches nothing a child does not already know
      made('deeltafels-2-5-10').concat(made('deeltafels-1-5-10')).forEach(sum => expect(sum.num2).toBeGreaterThan(1));
      made('deeltafels-1-5-10').forEach(sum => {
        expect(answer(sum)).toBeGreaterThanOrEqual(1);
        expect(answer(sum)).toBeLessThanOrEqual(10);
      });
    });

    it('starts the year where groep 3 ended: crossing the ten within 20', () => {
      Object.keys(CURRICULUM[4].B).forEach(topic => expect(Object.keys(CURRICULUM[3].E)).withContext(topic).toContain(topic));
    });
  });

  describe('groep 5', () => {
    it('starts the year where groep 4 ended', () => {
      Object.keys(CURRICULUM[5].B).forEach(topic => expect(Object.keys(CURRICULUM[4].E)).withContext(topic).toContain(topic));
    });

    it('learns the tables of 6, 7, 8 and 9 in the middle of the year, so every table to 10 is known: never one past 10', () => {
      const tables = new Set<number>();
      (['M', 'E'] as Moment[]).forEach(moment => Object.keys(CURRICULUM[5][moment])
        .filter(topic => /^(deel)?tafels/.test(topic))
        .forEach(topic => made(topic, 600).forEach(sum => tables.add(sum.num2))));
      expect(tables).toEqual(new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]));
      made('tafels-6-7-8-9').forEach(sum => expect(sum.num1).toBeLessThanOrEqual(10));
      made('deeltafels-6-7-8-9').forEach(sum => expect(answer(sum)).toBeLessThanOrEqual(10));
    });

    it('adds and takes away to 1000 without going through a ten or a hundred in the middle of the year, through them at its end', () => {
      const columns = (sum: SchoolSum) => {
        const d = (n: number) => [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10];
        const [a, b] = [d(sum.num1), d(sum.num2)];
        return a.some((digit, i) => sum.operation === '+' ? digit + b[i] > 9 : digit < b[i]);
      };
      made('tot-1000-zonder', 600).forEach(sum => {
        expect(columns(sum)).withContext(`${sum.num1} ${sum.operation} ${sum.num2}`).toBeFalse();
        expect(Math.max(sum.num1, answer(sum))).toBeLessThan(1000);
        // more than a tens sum: a hundreds number in it
        expect(Math.max(sum.num1, answer(sum))).toBeGreaterThanOrEqual(100);
      });
      made('tot-1000-over', 600).forEach(sum => {
        expect(columns(sum)).withContext(`${sum.num1} ${sum.operation} ${sum.num2}`).toBeTrue();
        expect(Math.max(sum.num1, answer(sum))).toBeLessThan(1000);
        // Two numbers of three digits, as in a kolomsgewijs sum: 367 + 258
        expect(Math.min(sum.num1, sum.num2)).withContext(`${sum.num1} ${sum.operation} ${sum.num2}`).toBeGreaterThanOrEqual(100);
      });
      // Both + and − come up
      ['tot-1000-zonder', 'tot-1000-over'].forEach(topic =>
        expect(new Set(made(topic).map(sum => sum.operation))).toEqual(new Set(['+', '-'])));
    });

    it('shares out with something left over at the end of the year: inside the tables, the rest more than nothing and less than the share', () => {
      made('delen-met-rest', 600).forEach(sum => {
        const at = `${sum.num1} : ${sum.num2}`;
        expect(sum.operation).toBe('%');
        expect(sum.num2).withContext(at).toBeGreaterThanOrEqual(2);
        expect(sum.num2).withContext(at).toBeLessThanOrEqual(9);
        expect(answer(sum)).withContext(at).toBeGreaterThanOrEqual(1);
        expect(answer(sum)).withContext(at).toBeLessThan(sum.num2);
        // the whole part is a table fact
        expect(Math.floor(sum.num1 / sum.num2)).withContext(at).toBeLessThanOrEqual(9);
      });
    });

    it('changes a measure into a smaller unit by what the unit is: 100 cm in a metre, 1000 m in a kilometre and g in a kilogram, 60 minutes in an hour', () => {
      const seen = new Set<string>();
      made('maten', 600).forEach(sum => {
        seen.add(sum.form!);
        expect(sum.operation).toBe('*');
        expect(sum.num2).withContext(sum.form!).toBe(({ 'm-cm': 100, 'km-m': 1000, 'kg-g': 1000, 'uur-min': 60 } as any)[sum.form!]);
        expect(sum.num1).toBeGreaterThanOrEqual(2);
        expect(sum.num1).toBeLessThanOrEqual(9);
      });
      expect(seen).toEqual(new Set(['m-cm', 'km-m', 'kg-g', 'uur-min']));
    });

    it('multiplies by a ten (4 × 30) in the middle of the year and a ten-and-ones by one digit (4 × 23) at its end', () => {
      made('keer-tiental').forEach(sum => {
        expect(sum.num1).toBeLessThan(10);
        expect(sum.num2 % 10).toBe(0);
        expect(sum.num2).toBeGreaterThanOrEqual(20);
        expect(sum.num2).toBeLessThan(100);
      });
      made('te-keer-e').forEach(sum => {
        expect(sum.num1).toBeGreaterThanOrEqual(2);
        expect(sum.num1).toBeLessThan(10);
        expect(sum.num2).toBeGreaterThan(10);
        expect(sum.num2 % 10).not.toBe(0);
        expect(answer(sum)).toBeLessThanOrEqual(200);
      });
    });
  });

  describe('groep 6', () => {
    const at = (sum: SchoolSum) => `${sum.num1} ${sum.operation} ${sum.num2}`;
    const figures = (n: number) => String(n).length;

    it('starts the year where groep 5 ended', () => {
      Object.keys(CURRICULUM[6].B).forEach(topic => expect(Object.keys(CURRICULUM[5].E)).withContext(topic).toContain(topic));
      // and its sums are built: groep 6 no longer gets the old questions
      (['B', 'M', 'E'] as Moment[]).forEach(moment => expect(schoolSum(6, moment)).withContext(moment).not.toBeNull());
    });

    it('adds and takes away to 10 000 in columns in the middle of the year: two numbers of four figures, something carried or borrowed', () => {
      const sums = made('tot-10000', 800);
      sums.forEach(sum => {
        expect(figures(sum.num1)).withContext(at(sum)).toBe(4);
        expect(figures(sum.num2)).withContext(at(sum)).toBe(4);
        expect(answer(sum)).withContext(at(sum)).toBeGreaterThan(0);
        expect(answer(sum)).withContext(at(sum)).toBeLessThan(10000);
        // some column, read off the written figures, carries or borrows
        const [a, b] = [String(sum.num1), String(sum.num2).padStart(4, '0')].map(n => n.split('').map(Number));
        expect(a.some((figure, i) => sum.operation === '+' ? figure + b[i] > 9 : figure < b[i])).withContext(at(sum)).toBeTrue();
      });
      expect(new Set(sums.map(sum => sum.operation))).toEqual(new Set(['+', '-']));
      // Past the thousand: answers in the thousands, not only just over one
      expect(sums.some(sum => answer(sum) >= 5000)).toBeTrue();
    });

    it('carries and borrows in the thousands column too: 5003 − 2468 borrows, 2000 + 1000 does not', () => {
      expect(carries(5003, 2468, '-')).toBeTrue();
      expect(carries(2400, 1600, '+')).toBeTrue();
      expect(carries(2000, 1000, '+')).toBeFalse();
      expect(carries(5000, 1000, '-')).toBeFalse();
      expect(carries(9000, 1000, '+')).toBeTrue();
    });

    it('multiplies two figures by a table past groep 5\'s 200 in the middle of the year: 25 × 8, never a round ten', () => {
      const sums = made('keer-groter', 800);
      sums.forEach(sum => {
        expect(figures(sum.num1)).withContext(at(sum)).toBe(2);
        expect(sum.num1 % 10).withContext(at(sum)).not.toBe(0);
        expect(sum.num2).withContext(at(sum)).toBeGreaterThanOrEqual(3);
        expect(sum.num2).withContext(at(sum)).toBeLessThanOrEqual(9);
        expect(answer(sum)).withContext(at(sum)).toBeLessThanOrEqual(600);
      });
      expect(sums.some(sum => answer(sum) > 200)).toBeTrue();
      expect(sums.some(sum => sum.num1 > 50)).toBeTrue();
    });

    it('shares out past the tables in the middle of the year: 96 : 4, 150 : 6, coming out whole between 10 and 50', () => {
      const sums = made('delen-groter', 800);
      sums.forEach(sum => {
        expect(sum.operation).toBe('/');
        expect(isWhole(answer(sum))).withContext(at(sum)).toBeTrue();
        expect(answer(sum)).withContext(at(sum)).toBeGreaterThan(10);
        expect(answer(sum)).withContext(at(sum)).toBeLessThan(50);
        expect(answer(sum) % 10).withContext(at(sum)).not.toBe(0);
        expect(sum.num2).withContext(at(sum)).toBeGreaterThanOrEqual(2);
        expect(sum.num2).withContext(at(sum)).toBeLessThanOrEqual(9);
      });
      expect(sums.some(sum => sum.num1 > 100)).toBeTrue();
      expect(new Set(sums.map(sum => sum.num2))).toEqual(new Set([2, 3, 4, 5, 6, 7, 8, 9]));
    });

    it('multiplies two figures by two figures at the end of the year: 23 × 14, neither a round ten', () => {
      made('te-keer-te', 800).forEach(sum => {
        expect(sum.operation).toBe('*');
        [sum.num1, sum.num2].forEach(n => {
          expect(n).withContext(at(sum)).toBeGreaterThan(10);
          expect(n).withContext(at(sum)).toBeLessThan(40);
          expect(n % 10).withContext(at(sum)).not.toBe(0);
        });
      });
    });

    it('rounds to tens and to hundreds at the end of the year: a number that is not one already, a 5 going up', () => {
      const sums = made('afronden', 800);
      sums.forEach(sum => {
        expect(sum.operation).toBe('≈');
        expect(sum.form).toBe('afronden');
        expect([10, 100]).toContain(sum.num2);
        // 340 to tens is nothing to round
        expect(sum.num1 % sum.num2).withContext(at(sum)).not.toBe(0);
        expect(figures(sum.num1)).withContext(at(sum)).toBeGreaterThanOrEqual(3);
        expect(answer(sum)).withContext(at(sum)).toBeLessThanOrEqual(10000);
        if (sum.num2 === 10) {
          expect(figures(sum.num1)).withContext(at(sum)).toBe(3);
        }
      });
      expect(new Set(sums.map(sum => sum.num2))).toEqual(new Set([10, 100]));
      expect(sums.some(sum => sum.num2 === 100 && sum.num1 >= 1000)).toBeTrue();
      // the halfway case comes up: 345, which rounds up
      expect(sums.some(sum => sum.num2 === 10 && sum.num1 % 10 === 5)).toBeTrue();
    });

    it('keeps practising at the end of the year everything that was new in its middle, in groep 6, 7 and 8', () => {
      [6, 7, 8].forEach(groep => {
        const end = Object.keys(CURRICULUM[groep].E);
        Object.keys(CURRICULUM[groep].M).filter(topic => !Object.keys(CURRICULUM[groep].B).includes(topic))
          .forEach(topic => expect(end).withContext(`groep ${groep}: ${topic}`).toContain(topic));
      });
    });

    it('asks nothing a child cannot type in the keypad\'s six figures', () => {
      (['B', 'M', 'E'] as Moment[]).forEach(moment => Object.keys(CURRICULUM[6][moment]).forEach(topic =>
        made(topic).forEach(sum => expect(figures(answer(sum))).withContext(`${topic} ${at(sum)}`).toBeLessThanOrEqual(6))));
    });
  });

  describe('klas 3 and 4 (grades 9 and 10, kept as groep 11 and 12)', () => {
    it('starts each year where the last one ended', () => {
      Object.keys(CURRICULUM[11].B).forEach(topic => expect(Object.keys(CURRICULUM[10].E)).withContext(topic).toContain(topic));
      Object.keys(CURRICULUM[12].B).forEach(topic => expect(Object.keys(CURRICULUM[11].E)).withContext(topic).toContain(topic));
    });

    it('brings what the plan says at each moment', () => {
      const topicsAt = (groep: number, moment: Moment, seed: number) => {
        const random = seeded(seed);
        return new Set(Array.from({ length: 600 }, () => schoolSum(groep, moment, random)!.topic));
      };
      const expected: [number, Moment, string[]][] = [
        [11, 'M', ['haakjes-vergelijking', 'x-beide-kanten', 'negatieve-machten', 'wetenschappelijk']],
        [11, 'E', ['groeifactor', 'kwadraat-vergelijking']],
        [12, 'M', ['ontbinden', 'groei-twee-stappen', 'wortels-vereenvoudigen']],
        [12, 'E', ['goniometrie', 'formule-herleiden', 'procent-stappen']]
      ];
      expected.forEach(([groep, moment, topics], i) => {
        const seen = topicsAt(groep, moment, 110 + i);
        topics.forEach(topic => expect(seen.has(topic)).withContext(`${groep}${moment} ${topic}`).toBeTrue());
      });
    });

    it('never asks klas 4 a times table or a division inside the tables, at any moment (Yobyn: "Klas 4 Uitdaging is asking me 12 / 4")', () => {
      (['B', 'M', 'E'] as Moment[]).forEach(moment => {
        const random = seeded(4);
        for (let i = 0; i < 400; i++) {
          const sum = schoolSum(12, moment, random)!;
          const table = !sum.form && ((sum.operation === '*' && sum.num1 <= 10 && sum.num2 <= 10)
            || (sum.operation === '/' && sum.num2 <= 10 && sum.num1 / sum.num2 <= 10));
          expect(table).withContext(`${moment}: ${sum.num1} ${sum.operation} ${sum.num2}`).toBeFalse();
          expect(sum.form).withContext(`${moment}: a plain sum`).toBeDefined();
        }
      });
    });

    it('practises at the end everything new in the middle', () => {
      [11, 12].forEach(groep => Object.keys(CURRICULUM[groep].M).filter(topic => CURRICULUM[groep].M[topic] > 1)
        .forEach(topic => expect(Object.keys(CURRICULUM[groep].E)).withContext(`${groep} ${topic}`).toContain(topic)));
    });
  });

  describe('klas 2 (grade 8, kept as groep 10)', () => {
    it('starts the year where klas 1 ended', () => {
      Object.keys(CURRICULUM[10].B).forEach(topic => expect(Object.keys(CURRICULUM[9].E)).withContext(topic).toContain(topic));
      (['B', 'M', 'E'] as Moment[]).forEach(moment => expect(schoolSum(10, moment)).withContext(moment).not.toBeNull());
    });

    it('brings powers, roots, equations and brackets in the middle; percentages on and off, Pythagoras and triangles at the end', () => {
      const topicsAt = (moment: Moment, seed: number) => {
        const random = seeded(seed);
        return new Set(Array.from({ length: 600 }, () => schoolSum(10, moment, random)!.topic));
      };
      const middle = topicsAt('M', 101);
      ['machten', 'wortels', 'vergelijkingen', 'haakjes-invullen'].forEach(topic => expect(middle.has(topic)).withContext(topic).toBeTrue());
      const end = topicsAt('E', 102);
      ['procent-erbij-eraf', 'pythagoras', 'driehoek'].forEach(topic => expect(end.has(topic)).withContext(topic).toBeTrue());
    });

    it('never asks a times table on its own, and practises at the end everything new in the middle', () => {
      (['B', 'M', 'E'] as Moment[]).forEach(moment => Object.keys(CURRICULUM[10][moment]).forEach(topic =>
        made(topic).filter(sum => !sum.form).forEach(sum =>
          expect(sum.operation === '*' && sum.num1 <= 10 && sum.num2 <= 10).withContext(topic).toBeFalse())));
      // what is new in the middle (weighted as new, not a review) comes back at the end
      const end = Object.keys(CURRICULUM[10].E);
      Object.keys(CURRICULUM[10].M).filter(topic => CURRICULUM[10].M[topic] > 1)
        .forEach(topic => expect(end).withContext(topic).toContain(topic));
    });
  });

  describe('klas 1 (grade 7, kept as groep 9)', () => {
    it('starts the year where groep 8 ended, with numbers below nought new', () => {
      // below nought: the sums, and the number line that goes on past 0 (number-line.spec.ts)
      Object.keys(CURRICULUM[9].B).filter(topic => topic !== 'negatief-plus-min' && topic !== 'getallenlijn-negatief')
        .forEach(topic => expect(Object.keys(CURRICULUM[8].E)).withContext(topic).toContain(topic));
      (['B', 'M', 'E'] as Moment[]).forEach(moment => expect(schoolSum(9, moment)).withContext(moment).not.toBeNull());
    });

    it('brings × and : below nought, the order of operations and unlike fractions in the middle; formulas, fraction × number and rounding at the end', () => {
      const topicsAt = (moment: Moment, seed: number) => {
        const random = seeded(seed);
        return new Set(Array.from({ length: 600 }, () => schoolSum(9, moment, random)!.topic));
      };
      const middle = topicsAt('M', 91);
      ['negatief-keer-deel', 'voorrang', 'haakjes', 'ongelijknamige-breuken'].forEach(topic => expect(middle.has(topic)).withContext(topic).toBeTrue());
      const end = topicsAt('E', 92);
      ['breuk-keer-getal', 'formule', 'afronden-decimaal'].forEach(topic => expect(end.has(topic)).withContext(topic).toBeTrue());
    });

    it('never asks a times table or a division inside the tables on its own, at any moment', () => {
      (['B', 'M', 'E'] as Moment[]).forEach(moment => Object.keys(CURRICULUM[9][moment]).forEach(topic => {
        expect(topic).withContext(moment).not.toMatch(/^(deel)?tafels-/);
        made(topic).filter(sum => !sum.form).forEach(sum =>
          expect(sum.operation === '*' && sum.num1 <= 10 && sum.num2 <= 10).withContext(`${topic} ${sum.num1} × ${sum.num2}`).toBeFalse());
      }));
    });

    it('keeps practising at the end of klas 1 everything that was new in its middle', () => {
      const end = Object.keys(CURRICULUM[9].E);
      Object.keys(CURRICULUM[9].M).filter(topic => !Object.keys(CURRICULUM[9].B).includes(topic))
        .forEach(topic => expect(end).withContext(topic).toContain(topic));
    });
  });

  describe('groep 8 (grade 6)', () => {
    const figures = (n: number) => String(n).length;

    it('starts the year where groep 7 ended', () => {
      Object.keys(CURRICULUM[8].B).forEach(topic => expect(Object.keys(CURRICULUM[7].E)).withContext(topic).toContain(topic));
      (['B', 'M', 'E'] as Moment[]).forEach(moment => expect(schoolSum(8, moment)).withContext(moment).not.toBeNull());
    });

    it('brings volume, litres, time spans, speed and temperatures below nought at the end of the year', () => {
      const random = seeded(88);
      const topics = new Set(Array.from({ length: 600 }, () => schoolSum(8, 'E', random)!.topic));
      ['inhoud', 'liters', 'tijdsduur', 'snelheid', 'temperatuur'].forEach(topic => expect(topics.has(topic)).withContext(topic).toBeTrue());
      Object.keys(CURRICULUM[8].M).forEach(topic => expect(['inhoud', 'liters', 'tijdsduur', 'snelheid', 'temperatuur']).not.toContain(topic));
    });

    it('brings percentages of any amount, what percentage, bigger fractions, the scale and the mean in its middle', () => {
      const random = seeded(8);
      const topics = new Set(Array.from({ length: 600 }, () => schoolSum(8, 'M', random)!.topic));
      ['procent-van', 'welk-procent', 'breuk-van-groot', 'schaal', 'gemiddelde'].forEach(topic =>
        expect(topics.has(topic)).withContext(topic).toBeTrue());
      // and none of it before the middle
      Object.keys(CURRICULUM[8].B).forEach(topic => expect(['procent-van', 'welk-procent', 'schaal', 'gemiddelde']).not.toContain(topic));
    });

    it('asks nothing a child cannot type in the keypad\'s six figures, and never a times table alone', () => {
      (['B', 'M', 'E'] as Moment[]).forEach(moment => Object.keys(CURRICULUM[8][moment]).forEach(topic =>
        made(topic).forEach(sum => {
          // counted in its own unit: 2,5 × 4 is 1000 hundredths, which is the figures of 10,00 at most
          expect(figures(answer(sum))).withContext(topic).toBeLessThanOrEqual(6);
          expect(Number.isInteger(answer(sum))).withContext(topic).toBeTrue();
        })));
      (['M', 'E'] as Moment[]).forEach(moment => Object.keys(CURRICULUM[8][moment]).forEach(topic =>
        expect(['tafels-6-7-8-9', 'deeltafels-6-7-8-9', 'tafels-1-5-10', 'deeltafels-1-5-10']).not.toContain(topic)));
    });
  });

  describe('groep 7', () => {
    const at = (sum: SchoolSum) => `${sum.num1} ${sum.operation} ${sum.num2}`;
    const figures = (n: number) => String(n).length;

    it('starts the year where groep 6 ended', () => {
      Object.keys(CURRICULUM[7].B).forEach(topic => expect(Object.keys(CURRICULUM[6].E)).withContext(topic).toContain(topic));
      (['B', 'M', 'E'] as Moment[]).forEach(moment => expect(schoolSum(7, moment)).withContext(moment).not.toBeNull());
    });

    it('rounds numbers to a million to thousands in the middle of the year, never one that is a thousand already', () => {
      const sums = made('afronden-duizendtallen', 800);
      sums.forEach(sum => {
        expect(sum.operation).toBe('≈');
        expect(sum.num2).toBe(1000);
        expect(sum.num1 % 1000).withContext(at(sum)).not.toBe(0);
        expect(sum.num1).withContext(at(sum)).toBeGreaterThan(10000);
        expect(sum.num1).withContext(at(sum)).toBeLessThan(1000000);
        // the answer fits the keypad's six figures
        expect(figures(answer(sum))).withContext(at(sum)).toBeLessThanOrEqual(6);
      });
      expect(sums.some(sum => sum.num1 >= 100000)).toBeTrue();
      expect(sums.some(sum => sum.num1 < 100000)).toBeTrue();
    });

    it('multiplies three figures by two in columns: 124 × 36, neither a round ten', () => {
      made('cijferend-keer', 800).forEach(sum => {
        expect(sum.operation).toBe('*');
        expect(figures(sum.num1)).withContext(at(sum)).toBe(3);
        expect(figures(sum.num2)).withContext(at(sum)).toBe(2);
        expect(sum.num1 % 10).withContext(at(sum)).not.toBe(0);
        expect(sum.num2 % 10).withContext(at(sum)).not.toBe(0);
      });
    });

    it('divides by two figures in a staartdeling, coming out whole: 864 : 24', () => {
      const sums = made('staartdeling', 800);
      sums.forEach(sum => {
        expect(sum.operation).toBe('/');
        expect(figures(sum.num2)).withContext(at(sum)).toBe(2);
        expect(sum.num2 % 10).withContext(at(sum)).not.toBe(0);
        expect(isWhole(answer(sum))).withContext(at(sum)).toBeTrue();
        expect(answer(sum)).withContext(at(sum)).toBeGreaterThan(10);
        expect(answer(sum) % 10).withContext(at(sum)).not.toBe(0);
      });
      expect(sums.some(sum => sum.num1 >= 1000)).toBeTrue();
    });

    it('asks nothing a child cannot type in the keypad\'s six figures, a comma answer counted as it is typed', () => {
      (['B', 'M', 'E'] as Moment[]).forEach(moment => Object.keys(CURRICULUM[7][moment]).forEach(topic =>
        made(topic).forEach(sum => {
          const typed = placesOf(sum.form) ? decimal(answer(sum), placesOf(sum.form)) : String(answer(sum));
          expect(typed.replace(',', '').length).withContext(`${topic} ${at(sum)} = ${typed}`).toBeLessThanOrEqual(6);
        })));
    });

    it('takes 50%, 25% and 10% of an amount, each a half, a quarter and a tenth, coming out whole', () => {
      const seen = new Set<string>();
      made('procenten', 800).forEach(sum => {
        seen.add(sum.form!);
        const percent = Number(sum.form!.split('-')[1]);
        expect(sum.operation).toBe('/');
        // the part the percentage is: 25% of 100 is 25, so the amount is shared in 100 : 25
        expect(sum.num2 * percent).withContext(sum.form!).toBe(100);
        expect(isWhole(answer(sum))).withContext(at(sum)).toBeTrue();
        expect(answer(sum)).withContext(at(sum)).toBeGreaterThanOrEqual(2);
        expect(sum.num1).withContext(at(sum)).toBeLessThanOrEqual(500);
      });
      expect(seen).toEqual(new Set(['procent-50', 'procent-25', 'procent-10']));
    });
  });

  describe('a round', () => {
    it('reads the difficulty as the moment in the school year: easy the start, medium the middle, hard the end', () => {
      expect(momentFor('easy')).toBe('B');
      expect(momentFor('medium')).toBe('M');
      expect(momentFor('hard')).toBe('E');
    });

    it('asks every topic of a moment, the new ones about twice as often as the ones they build on', () => {
      ([3, 4, 5, 6, 7] as number[]).forEach(groep => (['B', 'M', 'E'] as Moment[]).forEach(moment => {
        const weights = CURRICULUM[groep][moment];
        const random = seeded(groep * 10 + moment.charCodeAt(0));
        const counts: { [topic: string]: number } = {};
        const draws = 6000;
        for (let i = 0; i < draws; i++) {
          const sum = schoolSum(groep, moment, random)!;
          counts[sum.topic] = (counts[sum.topic] || 0) + 1;
        }
        const total = Object.keys(weights).reduce((sum, topic) => sum + weights[topic], 0);
        Object.keys(weights).forEach(topic => {
          const expected = draws * weights[topic] / total;
          expect(counts[topic] || 0).withContext(`groep ${groep} ${moment} ${topic}`).toBeGreaterThan(expected * 0.8);
          expect(counts[topic] || 0).withContext(`groep ${groep} ${moment} ${topic}`).toBeLessThan(expected * 1.2);
        });
        // Nothing that is not on the list for this moment
        Object.keys(counts).forEach(topic => expect(Object.keys(weights)).withContext(`groep ${groep} ${moment}`).toContain(topic));
      }));
    });

    it('asks what is new at a moment about twice as often as what it carries on from the moment before', () => {
      const before: [number, Moment, number, Moment][] = [
        [3, 'M', 3, 'B'], [3, 'E', 3, 'M'], [4, 'M', 4, 'B'], [4, 'E', 4, 'M'], [5, 'M', 5, 'B'], [5, 'E', 5, 'M'],
        [6, 'M', 6, 'B'], [6, 'E', 6, 'M'], [7, 'M', 7, 'B'], [7, 'E', 7, 'M']
      ];
      before.forEach(([groep, moment, earlierGroep, earlier]) => {
        const random = seeded(groep * 7 + moment.charCodeAt(0));
        const counts: { [topic: string]: number } = {};
        for (let i = 0; i < 8000; i++) {
          const sum = schoolSum(groep, moment, random)!;
          counts[sum.topic] = (counts[sum.topic] || 0) + 1;
        }
        const carried = Object.keys(CURRICULUM[earlierGroep][earlier]);
        const topics = Object.keys(CURRICULUM[groep][moment]);
        const fresh = topics.filter(topic => !carried.includes(topic));
        const again = topics.filter(topic => carried.includes(topic));
        expect(fresh.length).withContext(`groep ${groep} ${moment}`).toBeGreaterThan(0);
        again.forEach(old => fresh.forEach(topic => {
          const ratio = counts[topic] / counts[old];
          expect(ratio).withContext(`groep ${groep} ${moment}: ${topic} against ${old}`).toBeGreaterThan(1.6);
          expect(ratio).withContext(`groep ${groep} ${moment}: ${topic} against ${old}`).toBeLessThan(2.5);
        }));
        // With nothing carried over (groep 3's start, its middle), the new topics come up alike
        if (!again.length) {
          fresh.forEach(topic => expect(counts[topic] / counts[fresh[0]]).withContext(`groep ${groep} ${moment}: ${topic}`).toBeGreaterThan(0.8));
        }
      });
    });

    it('builds every topic it names', () => {
      Object.keys(CURRICULUM).forEach(groep => (['B', 'M', 'E'] as Moment[]).forEach(moment =>
        Object.keys(CURRICULUM[+groep][moment]).forEach(topic => expect(TOPICS[topic]).withContext(topic).toBeDefined())));
    });

    it('unlocks on the grade screen exactly the years whose sums are built, so building one means unlocking it', () => {
      for (let grade = 1; grade <= 10; grade++) {
        const built = (['B', 'M', 'E'] as Moment[]).every(moment => schoolSum(grade + 2, moment) !== null);
        expect(isGradeReady(grade)).withContext(`grade ${grade}`).toBe(built);
      }
    });

    it('builds every year from groep 3 to klas 4 for the start, the middle and the end, and nothing past them', () => {
      for (let groep = 3; groep <= 12; groep++) {
        (['B', 'M', 'E'] as Moment[]).forEach(moment => expect(schoolSum(groep, moment)).withContext(`${groep} ${moment}`).not.toBeNull());
      }
      expect(schoolSum(13, 'M')).toBeNull();
    });
  });
});

describe('the gaps the plan left (docs/CURRICULUM-NL.md, "Not yet"; 2026-10-28)', () => {
  const where = (topic: string) => [3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(groep => (['B', 'M', 'E'] as Moment[])
    .filter(moment => CURRICULUM[groep][moment][topic]).map(moment => `${groep}${moment}`)).reduce((all, at) => all.concat(at), []);

  it('aanvult to 20 and splits above 10 in the middle of groep 4, and aanvult to the next ten at its end', () => {
    made('aanvullen-tot-20').forEach(sum => {
      const at = `${sum.num2} + ? = ${sum.num1}`;
      expect(sum.form).toBe('aanvullen');
      expect(sum.num1).withContext(at).toBeLessThanOrEqual(20);
      expect(sum.num1).withContext(at).toBeGreaterThan(10);
      expect(answer(sum)).withContext(at).toBeGreaterThan(0);
    });
    // to 20 itself, and through the ten: 13 + ? = 20, 8 + ? = 15
    expect(made('aanvullen-tot-20').some(sum => sum.num1 === 20 && sum.num2 > 10)).toBeTrue();
    expect(made('aanvullen-tot-20').some(sum => sum.num1 < 20 && sum.num2 < 10)).toBeTrue();
    made('aanvullen-tot-tiental').forEach(sum => {
      const at = `${sum.num2} + ? = ${sum.num1}`;
      expect(sum.num1 % 10).withContext(at).toBe(0);
      expect(sum.num2 % 10).withContext(at).not.toBe(0);
      expect(answer(sum)).withContext(at).toBeLessThan(10);
      expect(sum.num1).withContext(at).toBeLessThanOrEqual(100);
    });
    made('splitsen-tot-20').forEach(sum => {
      expect(sum.form).toBe('splitsen');
      expect(sum.num1).toBeGreaterThan(10);
      expect(sum.num1).toBeLessThanOrEqual(20);
      expect(Math.min(sum.num2, answer(sum))).toBeGreaterThanOrEqual(2);
    });
    expect(where('aanvullen-tot-20')).toEqual(['4M']);
    expect(where('splitsen-tot-20')).toEqual(['4M']);
    expect(where('aanvullen-tot-tiental')).toEqual(['4E']);
  });

  it('adds fractions with unlike denominators at the end of groep 8, as klas 1 then keeps doing', () => {
    expect(where('ongelijknamige-breuken')).toEqual(['8E', '9M', '9E']);
  });

  it('asks the long side to one decimal in klas 3 when it is not whole, rounded once and right', () => {
    expect(where('pythagoras-decimaal')).toEqual(['11E']);
    // never a whole long side (3-4-5, 6-8-10), and each pair read back from its kept sum alone
    ROUNDED_SIDES.forEach(([a, b]) => {
      expect(Number.isInteger(Math.sqrt(a * a + b * b))).withContext(`${a}, ${b}`).toBeFalse();
      expect(ROUNDED_SIDES.filter(([c, d]) => c * c + d * d === a * a + b * b).length).toBe(1);
    });
    expect(ROUNDED_SIDES).not.toContain([3, 4]);
    made('pythagoras-decimaal', 600).forEach(sum => {
      const [a, b] = roundedSides(sum.num1);
      const right = Math.round(10 * Math.sqrt(a * a + b * b));
      // in tenths, as the child types it: √68 = 8,246… is 8,2, never 8,3 by rounding twice
      expect(answer(sum) / 10).withContext(`${a}, ${b}`).toBe(right);
    });
    expect(roundedSides(Math.floor(100 * Math.sqrt(68)))).toEqual([2, 8]);
    expect(formWorkedStep('schuine-zijde', 583, 10)).toBe('3² + 5² = 9 + 25 = 34 → √34 = 5,83… → 5,8');
    // the root with both its figures, a nought too, and the answer with its one decimal (2026-12-04)
    expect(formWorkedStep('schuine-zijde', 1204, 10)).toBe('8² + 9² = 64 + 81 = 145 → √145 = 12,04… → 12,0');
    expect(formWorkedStep('schuine-zijde', 360, 10)).toBe('2² + 3² = 4 + 9 = 13 → √13 = 3,60… → 3,6');
    const words = { hypotenuse: 'Rechthoekige driehoek: de schuine zijde?' } as any;
    expect(sumLayout({ num1: 583, num2: 10, sign: '≈', form: 'schuine-zijde' }, words).before.map(part => part.text).join(' '))
      .toBe('Rechthoekige driehoek: de schuine zijde? a = 3 b = 5 ≈');
  });
});

describe('a table revisited from groep 5 (2026-11-08)', () => {
  // 4 × 1, 1 × 7 and 9 : 9 are groep 4's to learn; at the start of groep 5 they were 0,7 of every ten questions
  const withOne = (sum: SchoolSum) => (sum.operation === '*' && (sum.num1 === 1 || sum.num2 === 1))
    || (sum.operation === '/' && (sum.num2 === 1 || sum.num1 === sum.num2));

  it('never asks a table fact with a 1 in it in groep 5 or 6', () => {
    const asked: string[] = [];
    [5, 6].forEach(groep => (['B', 'M', 'E'] as Moment[]).forEach(moment => {
      for (let i = 0; i < 3000; i++) {
        const sum = schoolSum(groep, moment)!;
        if (/^(deel)?tafels/.test(sum.topic) && withOne(sum)) {
          asked.push(`${groep}${moment} ${sum.num1} ${sum.operation} ${sum.num2}`);
        }
      }
    }));
    expect(asked.slice(0, 5)).toEqual([]);
  });

  it('still learns them in groep 4: the table of 1, and 1 × 5', () => {
    let ones = 0;
    for (let i = 0; i < 3000; i++) {
      const sum = schoolSum(4, 'M')!;
      ones += /^(deel)?tafels/.test(sum.topic) && withOne(sum) ? 1 : 0;
    }
    expect(ones).toBeGreaterThan(0);
  });
});
