import { ProgressService, mergeHistory, mergeMissed } from './progress.service';
import { REVIEWS_TO_GRADUATE } from '../teaching/review-schedule';

describe('ProgressService', () => {
  let service: ProgressService;

  const round = (percentage: number) => ({
    correctAnswers: Math.round(percentage / 10),
    total: 10,
    percentage,
    score: percentage,
    grade: 3
  });

  beforeEach(() => {
    localStorage.clear();
    service = new ProgressService();
  });

  afterEach(() => localStorage.clear());

  it('starts with no history and no best', () => {
    expect(service.getHistory()).toEqual([]);
    expect(service.getBestPercentage()).toBeNull();
    expect(service.getRoundsPlayed()).toBe(0);
  });

  it('remembers a finished round', () => {
    service.record(round(80));

    const history = service.getHistory();
    expect(history.length).toBe(1);
    expect(history[0].percentage).toBe(80);
    expect(history[0].date).toBeTruthy();
  });

  it('keeps the newest round first', () => {
    service.record(round(40));
    service.record(round(90));

    expect(service.getHistory()[0].percentage).toBe(90);
  });

  it('reports the best round, not the most recent', () => {
    service.record(round(90));
    service.record(round(50));

    expect(service.getBestPercentage()).toBe(90);
  });

  it('keeps history bounded at twenty rounds', () => {
    for (let i = 0; i < 25; i++) {
      service.record(round(50));
    }

    expect(service.getRoundsPlayed()).toBe(20);
  });

  it('survives a corrupt store rather than breaking the game', () => {
    localStorage.setItem('roundHistory', 'not json at all');

    expect(service.getHistory()).toEqual([]);
    expect(() => service.record(round(70))).not.toThrow();
    expect(service.getBestPercentage()).toBe(70);
  });

  describe('facts to revisit on a later day', () => {
    const fact = (num1: number, num2: number, operation = '+') => ({ num1, num2, operation });

    it('starts with nothing to revisit', () => {
      expect(service.getMissedFacts()).toEqual([]);
      expect(service.takeMissedFacts(2)).toEqual([]);
    });

    it('keeps a missed fact for later', () => {
      service.recordMissed(fact(7, 5));

      expect(service.getMissedFacts()).toEqual([jasmine.objectContaining({ num1: 7, num2: 5 })]);
    });

    it('does not store the same fact twice', () => {
      service.recordMissed(fact(7, 5));
      service.recordMissed(fact(7, 5));

      expect(service.getMissedFacts().length).toBe(1);
    });

    it('treats a different operation as a different fact', () => {
      service.recordMissed(fact(7, 5, '+'));
      service.recordMissed(fact(7, 5, '-'));

      expect(service.getMissedFacts().length).toBe(2);
    });

    it('hands back only what was asked for, and forgets it', () => {
      const missedOn = new Date(2026, 8, 22);
      const tomorrow = new Date(2026, 8, 23);
      service.recordMissed(fact(1, 1), missedOn);
      service.recordMissed(fact(2, 2), missedOn);
      service.recordMissed(fact(3, 3), missedOn);

      const taken = service.takeMissedFacts(2, tomorrow);

      expect(taken.length).toBe(2);
      expect(service.getMissedFacts().length).toBe(1);
    });

    it('hands back nothing on the day a fact was missed', () => {
      // The thing that was broken: a fact used to come back "next round",
      // which for a child playing five rounds in a sitting meant minutes
      // later. That is massed practice, and the gap is what does the work.
      const missedOn = new Date(2026, 8, 22);
      service.recordMissed(fact(7, 5), missedOn);

      expect(service.takeMissedFacts(2, missedOn)).toEqual([]);
      expect(service.getMissedFacts().length).toBe(1);
    });

    it('hands it back the next day', () => {
      service.recordMissed(fact(7, 5), new Date(2026, 8, 22));

      expect(service.takeMissedFacts(2, new Date(2026, 8, 23)).length).toBe(1);
    });

    it('hands back a fact stored before the schedule existed', () => {
      // Migration: it was missed, and nothing says it has been seen since
      localStorage.setItem('missedFacts:guest',
        JSON.stringify([{ num1: 7, num2: 5, operation: '+' }]));

      expect(service.takeMissedFacts(2, new Date(2026, 8, 22)).length).toBe(1);
    });

    it('puts a fact answered right back for another day', () => {
      const day = new Date(2026, 8, 22);
      service.recordMissed(fact(7, 5), day);
      const [taken] = service.takeMissedFacts(1, new Date(2026, 8, 23));

      service.passedReview(taken, new Date(2026, 8, 23));

      expect(service.getMissedFacts().length).toBe(1);
      expect(service.getMissedFacts()[0].reviews).toBe(1);
      expect(service.takeMissedFacts(2, new Date(2026, 8, 23))).toEqual([]);
    });

    it('is done with a fact answered right on enough separate days', () => {
      service.recordMissed(fact(7, 5), new Date(2026, 8, 22));

      let day = 23;
      for (let review = 0; review < REVIEWS_TO_GRADUATE; review++, day++) {
        const [taken] = service.takeMissedFacts(1, new Date(2026, 8, day));
        expect(taken).toBeDefined();
        service.passedReview(taken, new Date(2026, 8, day));
      }

      expect(service.getMissedFacts()).toEqual([]);
    });

    it('sends a fact missed again back to the beginning', () => {
      service.recordMissed(fact(7, 5), new Date(2026, 8, 22));
      const [taken] = service.takeMissedFacts(1, new Date(2026, 8, 23));
      service.passedReview(taken, new Date(2026, 8, 23));

      const [again] = service.takeMissedFacts(1, new Date(2026, 8, 24));
      service.recordMissed(again, new Date(2026, 8, 24));

      expect(service.getMissedFacts()[0].reviews).toBe(0);
    });

    it('keeps the newest mistakes and caps the list', () => {
      for (let i = 0; i < 20; i++) {
        service.recordMissed(fact(i, i), new Date(2026, 8, 22));
      }

      const stored = service.getMissedFacts();
      expect(stored.length).toBe(12);
      expect(stored[0].num1).toBe(19);
    });

    it('carries the whole money question with the fact', () => {
      // The pieces on the table and the unit the answer is in are part of
      // the question, so they have to come back with it tomorrow
      service.recordMissed({ num1: 0, num2: 0, operation: 'money', money: {
      shape: 'count', prompt: 'money-count', values: {},
      pile: [50, 20, 5], answer: 75, unit: 'cents', answerCents: 75,
      worked: '50c + 20c = 70c → 70c + 5c = 75c',
      answerText: '75c', summary: '50c + 20c + 5c'
    } });

      const stored = service.getMissedFacts()[0];
      expect(stored.money!.pile).toEqual([50, 20, 5]);
      expect(stored.money!.unit).toBe('cents');
      expect(stored.money!.answerCents).toBe(75);
    });

    it('keeps two different money questions apart', () => {
      // Every money question is the same 0/money/0 sum, so the signature has
      // to come from the question itself or the second overwrites the first
      const first: any = { ...{
      shape: 'count', prompt: 'money-count', values: {},
      pile: [50, 20, 5], answer: 75, unit: 'cents', answerCents: 75,
      worked: '50c + 20c = 70c → 70c + 5c = 75c',
      answerText: '75c', summary: '50c + 20c + 5c'
    } };
      const second: any = { ...{
      shape: 'count', prompt: 'money-count', values: {},
      pile: [50, 20, 5], answer: 75, unit: 'cents', answerCents: 75,
      worked: '50c + 20c = 70c → 70c + 5c = 75c',
      answerText: '75c', summary: '50c + 20c + 5c'
    }, pile: [100, 100], answer: 2, unit: 'euros',
                            answerCents: 200, summary: '€1 + €1' };
      service.recordMissed({ num1: 0, num2: 0, operation: 'money', money: first });
      service.recordMissed({ num1: 0, num2: 0, operation: 'money', money: second });

      expect(service.getMissedFacts().length).toBe(2);
    });

    it('survives a corrupt store', () => {
      localStorage.setItem('missedFacts', 'not json');

      expect(service.getMissedFacts()).toEqual([]);
    });
  });

  it('ignores a stored value that is not a list', () => {
    localStorage.setItem('roundHistory', '{"nope":true}');

    expect(service.getHistory()).toEqual([]);
  });
});

describe('ProgressService per player', () => {
  let service: ProgressService;

  const round = (percentage: number, date: string) => ({
    date, percentage, correctAnswers: 9, total: 10, score: 20, grade: 2
  });

  beforeEach(() => {
    localStorage.clear();
    service = new ProgressService();
  });

  afterEach(() => localStorage.clear());

  it('files a guest round under the guest, not under a shared key', () => {
    service.record({ correctAnswers: 9, total: 10, percentage: 90, score: 20, grade: 2 });

    expect(localStorage.getItem('roundHistory:guest')).toBeTruthy();
    expect(localStorage.getItem('roundHistory')).toBeNull();
  });

  it('keeps two children on one tablet apart', () => {
    localStorage.setItem('username', 'ada');
    service.record({ correctAnswers: 10, total: 10, percentage: 100, score: 25, grade: 3 });

    localStorage.setItem('username', 'linus');
    expect(service.getHistory()).toEqual([]);
    expect(service.getBestPercentage()).toBeNull();

    localStorage.setItem('username', 'ada');
    expect(service.getRoundsPlayed()).toBe(1);
    expect(service.getBestPercentage()).toBe(100);
  });

  it('adopts rounds stored before progress was filed per player', () => {
    localStorage.setItem('roundHistory', JSON.stringify([round(80, '2026-09-01T10:00:00.000Z')]));

    expect(service.getRoundsPlayed()).toBe(1);
    expect(localStorage.getItem('roundHistory')).toBeNull();
    expect(localStorage.getItem('roundHistory:guest')).toBeTruthy();
  });

  it('carries a guest’s rounds into the account they sign up for', () => {
    service.record({ correctAnswers: 8, total: 10, percentage: 80, score: 18, grade: 2 });
    service.recordMissed({ num1: 7, num2: 5, operation: '+' });

    service.adoptGuestProgress('ada');

    localStorage.setItem('username', 'ada');
    expect(service.getRoundsPlayed()).toBe(1);
    expect(service.getBestPercentage()).toBe(80);
    expect(service.getMissedFacts().length).toBe(1);
  });

  it('leaves nothing behind for the next guest on the device', () => {
    service.record({ correctAnswers: 8, total: 10, percentage: 80, score: 18, grade: 2 });
    service.recordMissed({ num1: 7, num2: 5, operation: '+' });

    service.adoptGuestProgress('ada');

    expect(service.getHistory()).toEqual([]);
    expect(service.getMissedFacts()).toEqual([]);
    expect(service.hasGuestProgress()).toBe(false);
  });

  it('merges rather than overwrites when the account already has rounds', () => {
    localStorage.setItem('username', 'ada');
    service.record({ correctAnswers: 10, total: 10, percentage: 100, score: 25, grade: 3 });

    localStorage.removeItem('username');
    service.record({ correctAnswers: 6, total: 10, percentage: 60, score: 12, grade: 2 });

    service.adoptGuestProgress('ada');

    localStorage.setItem('username', 'ada');
    expect(service.getRoundsPlayed()).toBe(2);
    expect(service.getBestPercentage()).toBe(100);
  });

  it('does nothing when the guest has played nothing', () => {
    localStorage.setItem('username', 'ada');
    service.record({ correctAnswers: 10, total: 10, percentage: 100, score: 25, grade: 3 });
    const before = localStorage.getItem('roundHistory:user:ada');

    localStorage.removeItem('username');
    service.adoptGuestProgress('ada');

    expect(localStorage.getItem('roundHistory:user:ada')).toBe(before);
  });

  it('survives a corrupt guest store when adopting', () => {
    localStorage.setItem('roundHistory:guest', 'not json');
    localStorage.setItem('missedFacts:guest', '{"nope":true}');

    expect(() => service.adoptGuestProgress('ada')).not.toThrow();
  });

  it('reports whether a guest has anything worth keeping', () => {
    expect(service.hasGuestProgress()).toBe(false);

    service.record({ correctAnswers: 5, total: 10, percentage: 50, score: 10, grade: 1 });

    expect(service.hasGuestProgress()).toBe(true);
  });
});

describe('progress merging', () => {
  const round = (percentage: number, date: string) => ({
    date, percentage, correctAnswers: 9, total: 10, score: 20, grade: 2
  });

  it('orders merged rounds newest first', () => {
    const merged = mergeHistory(
      [round(90, '2026-09-03T00:00:00.000Z'), round(70, '2026-09-01T00:00:00.000Z')],
      [round(80, '2026-09-02T00:00:00.000Z')]
    );

    expect(merged.map(r => r.percentage)).toEqual([90, 80, 70]);
  });

  it('caps a merged history at twenty rounds', () => {
    const many = Array.from({ length: 18 }, (_, i) =>
      round(50 + i, `2026-09-${String(i + 1).padStart(2, '0')}T00:00:00.000Z`));

    expect(mergeHistory(many, many).length).toBe(20);
  });

  it('keeps the same fact only once, account side first', () => {
    const merged = mergeMissed(
      [{ num1: 3, num2: 4, operation: '+' }],
      [{ num1: 3, num2: 4, operation: '+' }, { num1: 9, num2: 2, operation: '+' }]
    );

    expect(merged.length).toBe(2);
    expect(merged[0]).toEqual({ num1: 3, num2: 4, operation: '+' });
  });

  it('caps merged facts at twelve', () => {
    const facts = Array.from({ length: 10 }, (_, i) => ({ num1: i, num2: 1, operation: '+' }));
    const others = Array.from({ length: 10 }, (_, i) => ({ num1: i, num2: 2, operation: '+' }));

    expect(mergeMissed(facts, others).length).toBe(12);
  });
});

describe('ProgressService experience', () => {
  let service: ProgressService;

  beforeEach(() => {
    localStorage.clear();
    service = new ProgressService();
  });

  afterEach(() => localStorage.clear());

  it('starts a new player at nothing earned', () => {
    expect(service.getXp()).toBe(0);
  });

  it('accumulates across rounds', () => {
    service.addXp(24);
    service.addXp(18);

    expect(service.getXp()).toBe(42);
  });

  it('files experience per player, like everything else', () => {
    service.addXp(30);
    localStorage.setItem('username', 'ada');

    expect(service.getXp()).toBe(0);

    localStorage.removeItem('username');
    expect(service.getXp()).toBe(30);
  });

  it('survives history rolling off the end', () => {
    // History is capped at twenty rounds; a level must not be capped with it
    for (let i = 0; i < 25; i++) {
      service.record({ correctAnswers: 8, total: 10, percentage: 80, score: 18, grade: 2 });
      service.addXp(26);
    }

    expect(service.getRoundsPlayed()).toBe(20);
    expect(service.getXp()).toBe(25 * 26);
  });

  it('ignores nothing, negatives and junk', () => {
    service.addXp(0);
    service.addXp(-40);
    service.addXp(NaN);

    expect(service.getXp()).toBe(0);
  });

  it('reads a corrupt total as a fresh start rather than NaN', () => {
    localStorage.setItem('xp:guest', 'plenty');

    expect(service.getXp()).toBe(0);

    service.addXp(10);
    expect(service.getXp()).toBe(10);
  });

  it('carries experience into the account a guest signs up for', () => {
    service.addXp(120);

    service.adoptGuestProgress('ada');

    expect(service.getXp()).toBe(0);
    localStorage.setItem('username', 'ada');
    expect(service.getXp()).toBe(120);
  });

  it('adds to what an account already had rather than replacing it', () => {
    localStorage.setItem('username', 'ada');
    service.addXp(200);
    localStorage.removeItem('username');
    service.addXp(50);

    service.adoptGuestProgress('ada');

    localStorage.setItem('username', 'ada');
    expect(service.getXp()).toBe(250);
  });

  it('carries experience even when no rounds are left in history', () => {
    service.addXp(75);
    localStorage.removeItem('roundHistory:guest');

    service.adoptGuestProgress('ada');

    localStorage.setItem('username', 'ada');
    expect(service.getXp()).toBe(75);
  });

  describe('per kind of character (Yobyn, 2026-10-10)', () => {
    const playAs = (family: string, owner = 'guest') =>
      localStorage.setItem(`avatar:${owner}`, JSON.stringify({ family }));

    it('pays the character being played, and only that one', () => {
      playAs('robot');
      service.addXp(40);
      expect(service.getXp()).toBe(40);
      expect(service.getXp('robot')).toBe(40);
      expect(service.getXp('kid')).toBe(0);
      playAs('kid');
      expect(service.getXp()).toBe(0);
      service.addXp(15);
      expect([service.getXp('kid'), service.getXp('robot')]).toEqual([15, 40]);
    });

    it('pays the kid hero until a child has chosen anything', () => {
      service.addXp(30);
      expect(service.getXp('kid')).toBe(30);
    });

    it('pays a family named, whoever is on screen', () => {
      service.addXp(25, 'pizza');
      expect(service.getXp('pizza')).toBe(25);
      expect(service.getXp()).toBe(0);
    });

    it('gives what was earned before, as one number, to the character the child had then', () => {
      playAs('creature');
      localStorage.setItem('xp:guest', '640');
      expect(service.getXp('creature')).toBe(640);
      expect(service.getXp('kid')).toBe(0);
      // moved once, not again when they switch
      expect(localStorage.getItem('xp:guest')).toBeNull();
      playAs('space');
      expect(service.getXp('creature')).toBe(640);
      expect(service.getXp()).toBe(0);
    });

    it('carries each character\u2019s experience into the account, family by family', () => {
      localStorage.setItem('username', 'ada');
      service.addXp(100, 'kid');
      service.addXp(10, 'robot');
      localStorage.removeItem('username');
      service.addXp(20, 'kid');
      service.addXp(30, 'space');

      service.adoptGuestProgress('ada');

      localStorage.setItem('username', 'ada');
      expect(['kid', 'robot', 'space'].map(family => service.getXp(family as any))).toEqual([120, 10, 30]);
      localStorage.removeItem('username');
      expect(service.getXp('space')).toBe(0);
    });

    it('sends and takes back every character\u2019s experience when syncing', () => {
      localStorage.setItem('username', 'ada');
      service.addXp(70, 'animal');
      expect(service.exportSynced()!.familyXp).toEqual({ animal: 70 });
      service.importSynced({ version: 1, familyXp: { animal: 90, kid: 5 } });
      expect([service.getXp('animal'), service.getXp('kid')]).toEqual([90, 5]);
    });
  });
});

describe('ProgressService remembering events', () => {
  let service: ProgressService;

  beforeEach(() => {
    localStorage.clear();
    service = new ProgressService();
  });

  afterEach(() => localStorage.clear());

  it('starts with no events behind a child', () => {
    expect(service.getEarnedEvents()).toEqual([]);
  });

  it('remembers an event they were here for', () => {
    service.earnEvent('winter');

    expect(service.getEarnedEvents()).toEqual(['winter']);
    expect(new ProgressService().getEarnedEvents()).toEqual(['winter']);
  });

  it('never records the same event twice', () => {
    service.earnEvent('winter');
    service.earnEvent('winter');
    service.earnEvent('winter');

    expect(service.getEarnedEvents()).toEqual(['winter']);
  });

  it('keeps every event, not just the latest', () => {
    service.earnEvent('winter');
    service.earnEvent('spring');

    expect(service.getEarnedEvents()).toEqual(['winter', 'spring']);
  });

  it('ignores an empty id rather than storing one', () => {
    service.earnEvent('');

    expect(service.getEarnedEvents()).toEqual([]);
  });

  it('reads a corrupt store as no events rather than breaking', () => {
    localStorage.setItem('events:guest', 'not json');

    expect(new ProgressService().getEarnedEvents()).toEqual([]);
  });

  it('files events per player like everything else', () => {
    service.earnEvent('winter');
    localStorage.setItem('username', 'ada');

    expect(service.getEarnedEvents()).toEqual([]);
  });

  it('carries events into the account a guest signs up for', () => {
    service.earnEvent('winter');

    service.adoptGuestProgress('ada');

    localStorage.setItem('username', 'ada');
    expect(service.getEarnedEvents()).toEqual(['winter']);
  });

  it('unions them rather than replacing what the account already had', () => {
    localStorage.setItem('username', 'ada');
    service.earnEvent('spring');
    localStorage.removeItem('username');
    service.earnEvent('winter');

    service.adoptGuestProgress('ada');

    localStorage.setItem('username', 'ada');
    expect(service.getEarnedEvents().sort()).toEqual(['spring', 'winter']);
  });

  it('carries events even when nothing else was earned', () => {
    service.earnEvent('autumn');

    service.adoptGuestProgress('ada');

    localStorage.setItem('username', 'ada');
    expect(service.getEarnedEvents()).toEqual(['autumn']);
  });
});

describe('ProgressService counting everything done', () => {
  let service: ProgressService;

  const round = (correct: number, total = 10) => ({
    correctAnswers: correct, total, percentage: (correct / total) * 100,
    score: correct * 2, grade: 2
  });

  beforeEach(() => {
    localStorage.clear();
    service = new ProgressService();
  });

  afterEach(() => localStorage.clear());

  it('starts a new child at nothing done', () => {
    expect(service.getTotals()).toEqual({ rounds: 0, questions: 0, correct: 0 });
  });

  it('counts a round as it is recorded', () => {
    service.record(round(7));

    expect(service.getTotals()).toEqual({ rounds: 1, questions: 10, correct: 7 });
  });

  it('keeps counting past the twenty rounds history remembers', () => {
    // The whole reason these are stored rather than derived
    for (let i = 0; i < 25; i++) {
      service.record(round(6));
    }

    expect(service.getRoundsPlayed()).toBe(20);
    expect(service.getTotals().rounds).toBe(25);
    expect(service.getTotals().questions).toBe(250);
    expect(service.getTotals().correct).toBe(150);
  });

  it('never goes down, whatever the round was like', () => {
    let previous = service.getTotals();

    [10, 0, 3, 0, 9, 1].forEach(correct => {
      service.record(round(correct));
      const now = service.getTotals();

      // A bad round still moves every number forward
      expect(now.rounds).toBeGreaterThan(previous.rounds);
      expect(now.questions).toBeGreaterThan(previous.questions);
      expect(now.correct).toBeGreaterThanOrEqual(previous.correct);
      previous = now;
    });
  });

  it('survives a reload', () => {
    service.record(round(8));

    expect(new ProgressService().getTotals().rounds).toBe(1);
  });

  it('reads a corrupt count as nothing done rather than NaN on a screen', () => {
    localStorage.setItem('totals:guest', 'not json');
    expect(new ProgressService().getTotals()).toEqual({ rounds: 0, questions: 0, correct: 0 });

    localStorage.setItem('totals:guest', JSON.stringify({ rounds: 'lots', questions: -4 }));
    expect(new ProgressService().getTotals()).toEqual({ rounds: 0, questions: 0, correct: 0 });
  });

  it('counts per player, like everything else', () => {
    service.record(round(9));
    localStorage.setItem('username', 'ada');

    expect(service.getTotals().rounds).toBe(0);
  });

  it('adds a guest’s totals to the account they sign up for', () => {
    localStorage.setItem('username', 'ada');
    service.record(round(10));
    localStorage.removeItem('username');
    service.record(round(4));
    service.record(round(6));

    service.adoptGuestProgress('ada');

    localStorage.setItem('username', 'ada');
    expect(service.getTotals()).toEqual({ rounds: 3, questions: 30, correct: 20 });
  });
});

describe('ProgressService: the round in play', () => {
  let service: ProgressService;

  const round: any = {
    version: 2,
    savedAt: Date.now(),
    grade: 4,
    difficulty: 'easy',
    eased: false,
    questionsAnswered: 2,
    correctAnswers: 2,
    score: 3,
    streak: 2,
    results: [true, true],
    question: { num1: 5, num2: 6, operation: '+' },
    isReplay: false,
    missed: [],
    offerSpent: false,
    answered: false,
    wrongAttempts: 0
  };

  beforeEach(() => {
    localStorage.clear();
    service = new ProgressService();
  });

  afterEach(() => localStorage.clear());

  it('has nothing to give back before a round is saved', () => {
    expect(service.readRound()).toBeNull();
  });

  it('gives back what it was given', () => {
    service.saveRound(round);

    expect(service.readRound()).toEqual(round);
  });

  it('files it under the child who is playing', () => {
    service.saveRound(round);
    expect(localStorage.getItem('round:guest')).toBeTruthy();

    localStorage.setItem('username', 'sam');

    // Sam has not started anything; the guest's round is not theirs to find
    expect(service.readRound()).toBeNull();
  });

  it('keeps two children on one tablet out of one another\'s round', () => {
    localStorage.setItem('username', 'ada');
    service.saveRound({ ...round, grade: 9 });
    localStorage.setItem('username', 'sam');
    service.saveRound({ ...round, grade: 2 });

    expect(service.readRound()!.grade).toBe(2);
    localStorage.setItem('username', 'ada');
    expect(service.readRound()!.grade).toBe(9);
  });

  it('forgets it when told to', () => {
    service.saveRound(round);

    service.clearRound();

    expect(service.readRound()).toBeNull();
  });

  it('is happy to be told to forget a round that was never there', () => {
    expect(() => service.clearRound()).not.toThrow();
  });

  it('reads an unreadable round as no round', () => {
    localStorage.setItem('round:guest', 'not a round');

    expect(service.readRound()).toBeNull();
  });

  it('does not hand a half-finished round over with a guest\'s progress', () => {
    service.saveRound(round);
    service.record({ correctAnswers: 8, total: 10, percentage: 80, score: 9, grade: 4 });

    service.adoptGuestProgress('ada');

    expect(localStorage.getItem('round:guest')).toBeNull();
  });
});

describe('ProgressService: writing down when things happened', () => {
  let service: ProgressService;

  beforeEach(() => {
    localStorage.clear();
    service = new ProgressService();
  });

  afterEach(() => localStorage.clear());

  it('records the day an event was earned', () => {
    service.earnEvent('winter', new Date('2026-12-20T10:00:00.000Z'));

    expect(service.getEventRecord()).toEqual([
      { id: 'winter', date: '2026-12-20T10:00:00.000Z' }
    ]);
  });

  it('still answers the old question, for everything that asks it', () => {
    // The wardrobe only needs to know WHICH events, not when
    service.earnEvent('winter');
    service.earnEvent('spring');

    expect(service.getEarnedEvents()).toEqual(['winter', 'spring']);
  });

  it('never re-dates an event a child already earned', () => {
    service.earnEvent('winter', new Date('2025-12-20T10:00:00.000Z'));
    service.earnEvent('winter', new Date('2026-12-20T10:00:00.000Z'));

    expect(service.getEventRecord().length).toBe(1);
    expect(service.getEventRecord()[0].date).toBe('2025-12-20T10:00:00.000Z');
  });

  it('reads events stored before dates existed, without losing them', () => {
    // A child who earned an event last year keeps it; the date is simply
    // not known, and the book says so rather than making one up
    localStorage.setItem('events:guest', JSON.stringify(['winter', 'autumn']));

    expect(service.getEventRecord()).toEqual([{ id: 'winter' }, { id: 'autumn' }]);
    expect(service.getEarnedEvents()).toEqual(['winter', 'autumn']);
  });

  it('records an item the day it is won', () => {
    service.keepItem('crown', new Date('2026-09-01T09:00:00.000Z'));

    expect(service.getKeepsakes()).toEqual([
      { id: 'crown', date: '2026-09-01T09:00:00.000Z' }
    ]);
  });

  it('records each item once, however many rounds pass', () => {
    service.keepItem('crown', new Date('2026-09-01T09:00:00.000Z'));
    service.keepItem('crown', new Date('2026-09-02T09:00:00.000Z'));
    service.keepItem('cap', new Date('2026-09-03T09:00:00.000Z'));

    expect(service.getKeepsakes().map(item => item.id)).toEqual(['crown', 'cap']);
  });

  it('ignores an item with no name', () => {
    service.keepItem('');

    expect(service.getKeepsakes()).toEqual([]);
  });

  it('reads a corrupt record as nothing, never as an error', () => {
    localStorage.setItem('keepsakes:guest', 'not json');

    expect(service.getKeepsakes()).toEqual([]);
  });

  it('files them under the child who is playing', () => {
    service.keepItem('crown');
    localStorage.setItem('username', 'sam');

    expect(service.getKeepsakes()).toEqual([]);
  });

  it('carries both records over when a guest signs up', () => {
    service.earnEvent('winter', new Date('2026-01-01T00:00:00.000Z'));
    service.keepItem('crown', new Date('2026-02-01T00:00:00.000Z'));
    service.record({ correctAnswers: 8, total: 10, percentage: 80, score: 9, grade: 3 });

    service.adoptGuestProgress('ada');
    localStorage.setItem('username', 'ada');

    expect(service.getEventRecord()[0].date).toBe('2026-01-01T00:00:00.000Z');
    expect(service.getKeepsakes()[0]).toEqual({ id: 'crown', date: '2026-02-01T00:00:00.000Z' });
  });
});

describe('ProgressService remembering what stuck', () => {
  let service: ProgressService;

  const fact = (num1: number, num2: number, operation = '+') => ({ num1, num2, operation });
  const stored = () => JSON.parse(localStorage.getItem('learned:guest') || '[]');

  /**
   * Answers the fact right on enough separate days to graduate it, starting
   * from the day it was missed. The days really do come from `from`: the
   * first draft of this hard-coded them and quietly made two tests assert
   * the same date whatever they passed in.
   */
  function learn(f: any, from = new Date(2026, 8, 20)) {
    service.recordMissed(f, from);
    let current = f;
    for (let day = 1; day <= REVIEWS_TO_GRADUATE; day++) {
      const on = new Date(from.getFullYear(), from.getMonth(), from.getDate() + day);
      const [taken] = service.takeMissedFacts(1, on);
      current = taken || current;
      service.passedReview(current, on);
    }
    return current;
  }

  beforeEach(() => {
    localStorage.clear();
    service = new ProgressService();
  });

  afterEach(() => localStorage.clear());

  it('writes nothing down while a fact is still being practised', () => {
    service.recordMissed(fact(8, 7), new Date(2026, 8, 20));
    const [taken] = service.takeMissedFacts(1, new Date(2026, 8, 21));
    service.passedReview(taken, new Date(2026, 8, 21));

    expect(service.getLearned()).toEqual([]);
    expect(service.getMissedFacts().length).toBe(1);
  });

  it('writes it down at the moment it leaves the queue', () => {
    // The graduation moment used to be the moment the only record vanished
    learn(fact(8, 7));

    expect(service.getMissedFacts()).toEqual([]);
    expect(service.getLearned().length).toBe(1);
    expect(service.getLearned()[0].fact.num1).toBe(8);
    expect(service.getLearned()[0].on).toBe('2026-09-23');
  });

  it('keeps the day it actually happened, not today', () => {
    // Missed on 1 August, and right on the three days after it
    learn(fact(9, 6), new Date(2026, 7, 1));

    expect(service.getLearned()[0].on).toBe('2026-08-04');
  });

  it('files it under the child who learned it', () => {
    learn(fact(8, 7));
    localStorage.setItem('username', 'robin');
    localStorage.setItem('token', 'x');

    expect(service.getLearned()).toEqual([]);
    expect(stored().length).toBe(1);
  });

  it('remembers several, newest first', () => {
    learn(fact(8, 7), new Date(2026, 8, 1));
    learn(fact(9, 6), new Date(2026, 8, 10));

    expect(service.getLearned().map(item => item.fact.num1)).toEqual([9, 8]);
  });

  it('counts a fact learned twice only once', () => {
    learn(fact(8, 7), new Date(2026, 8, 1));
    learn(fact(8, 7), new Date(2026, 8, 12));

    expect(service.getLearned().length).toBe(1);
    expect(service.getLearned()[0].on).toBe('2026-09-15');
  });

  it('survives a store somebody has edited', () => {
    localStorage.setItem('learned:guest', '{not json');

    expect(service.getLearned()).toEqual([]);
  });

  it('survives a store holding something that is not a list', () => {
    localStorage.setItem('learned:guest', '"nonsense"');

    expect(service.getLearned()).toEqual([]);
  });
});

describe('ProgressService and the bonus game a round earns', () => {
  let service: ProgressService;

  beforeEach(() => {
    localStorage.clear();
    service = new ProgressService();
  });

  afterEach(() => localStorage.clear());

  it('holds one game, spent once', () => {
    expect(service.hasBonus()).toBeFalse();
    expect(service.useBonus()).toBeFalse();
    service.grantBonus();
    expect(service.hasBonus()).toBeTrue();
    expect(service.useBonus()).toBeTrue();
    expect(service.hasBonus()).toBeFalse();
    expect(service.useBonus()).toBeFalse();
  });

  it('never piles games up: two rounds in a row still leave one', () => {
    service.grantBonus();
    service.grantBonus();
    expect(service.useBonus()).toBeTrue();
    expect(service.useBonus()).toBeFalse();
  });

  it('picks one of the four games at random, and keeps it with the bonus', () => {
    const picked = new Set<string>();
    for (let i = 0; i < 60; i++) {
      service.grantBonus();
      picked.add(service.bonusGame()!);
    }
    // Kikkersprong the fourth since 2026-12-09
    expect(Array.from(picked).sort()).toEqual(['balloons', 'frog', 'jump', 'pong']);
    service.grantBonus('jump');
    expect(service.bonusGame()).toBe('jump');
    expect(service.bonusGame()).toBe('jump');
    service.useBonus();
    expect(service.bonusGame()).toBeNull();
  });

  it('reads a bonus earned before there was a choice as the paddle game', () => {
    localStorage.setItem('bonus:guest', String(Date.now()));
    expect(service.hasBonus()).toBeTrue();
    expect(service.bonusGame()).toBe('pong');
  });

  it('names a child\'s own key, for a screen that keeps its own things', () => {
    expect(service.ownerKey('bonusBest')).toBe('bonusBest:guest');
    localStorage.setItem('username', 'sam');
    localStorage.setItem('token', 't');
    expect(service.ownerKey('bonusBest')).toBe('bonusBest:user:sam');
  });

  it('keeps a child\'s game to that child', () => {
    service.grantBonus();
    localStorage.setItem('username', 'sam');
    localStorage.setItem('token', 't');
    expect(service.hasBonus()).toBeFalse();
  });
});

