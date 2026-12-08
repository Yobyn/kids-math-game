import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { GradeSelectComponent } from './grade-select.component';
import { AvatarComponent } from '../avatar/avatar.component';
import { routes } from '../app-routing.module';
import { LAST_READY_GRADE } from '../levels/school-year';

describe('GradeSelectComponent', () => {
  let fixture: ComponentFixture<GradeSelectComponent>;
  let component: GradeSelectComponent;
  let router: Router;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [GradeSelectComponent, AvatarComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(GradeSelectComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    spyOn(router, 'navigate');
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('offers a card for every grade', () => {
    const cards = fixture.nativeElement.querySelectorAll('.grade-card');
    expect(cards.length).toBe(component.grades.length);
  });

  it('stores the chosen grade and moves on', () => {
    component.selectGrade(4);

    expect(localStorage.getItem('grade')).toBe('4');
    expect(router.navigate).toHaveBeenCalledWith(['/difficulty']);
  });

  it('exposes each card to assistive tech as a button', () => {
    const card = fixture.nativeElement.querySelector('.grade-card');

    expect(card.getAttribute('role')).toBe('button');
    expect(card.getAttribute('tabindex')).toBe('0');
    expect(card.getAttribute('aria-label')).toBe(component.grades[0].name);
  });

  it('can be chosen with the keyboard, not just a tap', () => {
    const card = fixture.nativeElement.querySelector('.grade-card');
    card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    expect(localStorage.getItem('grade')).toBe('1');
  });

  it('keeps a card comfortably larger than the adult minimum target', () => {
    const card = fixture.nativeElement.querySelector('.grade-card');
    expect(card.getBoundingClientRect().height).toBeGreaterThanOrEqual(48);
  });

  it('counts the 96px minimum from the edge a finger lands on, on a phone', () => {
    // Measured from the content box, the minimum came on top of the padding
    // and border: every card was 128px, and a 360x640 phone showed four of
    // the ten groups
    if (!window.matchMedia('(max-width: 560px)').matches) {
      pending('the window is wider than a phone');
      return;
    }
    const cards = Array.from(fixture.nativeElement.querySelectorAll('.grade-card')) as HTMLElement[];
    cards.forEach(card => {
      expect(getComputedStyle(card).boxSizing).toBe('border-box');
      expect(card.getBoundingClientRect().height).toBeGreaterThanOrEqual(96);
    });
  });

  it('lines up "your character" and "for grown-ups" on a phone held sideways', () => {
    // src/fit.css sets them side by side when the screen is short
    document.documentElement.setAttribute('data-fit', 'short');
    try {
      const middle = (selector: string) => {
        const box = (fixture.nativeElement.querySelector(selector) as HTMLElement).getBoundingClientRect();
        return box.top + box.height / 2;
      };
      expect(Math.abs(middle('.your-character') - middle('.grown-ups-link'))).toBeLessThan(1.5);
    } finally {
      document.documentElement.removeAttribute('data-fit');
    }
  });
});

describe('GradeSelectComponent naming the year as the school does', () => {
  function build(language: string) {
    localStorage.clear();
    localStorage.setItem('language', language);
    const fixture = TestBed.createComponent(GradeSelectComponent);
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [GradeSelectComponent, AvatarComponent]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('calls the cards groep 3 to 8 and klas 1 to 4 in Dutch, so a child finds their own class', () => {
    const fixture = build('nl');
    const names = fixture.componentInstance.grades.map(grade => grade.name);
    expect(names).toEqual(['Groep 3', 'Groep 4', 'Groep 5', 'Groep 6', 'Groep 7', 'Groep 8', 'Klas 1', 'Klas 2', 'Klas 3', 'Klas 4']);
    expect(fixture.componentInstance.grades[0].description).toBe('Rekenen in groep 3');
    expect(fixture.componentInstance.grades[6].description).toBe('Wiskunde in klas 1');
    const badges = Array.from(fixture.nativeElement.querySelectorAll('.grade-card .grade-badge') as NodeListOf<HTMLElement>)
      .map(badge => badge.textContent!.trim());
    expect(badges).toEqual(['3', '4', '5', '6', '7', '8', '1', '2', '3', '4']);
    expect(fixture.nativeElement.querySelector('.grade-card').textContent).toContain('Groep 3');
    expect(fixture.componentInstance.grades.map(grade => grade.badge)).toEqual([3, 4, 5, 6, 7, 8, 1, 2, 3, 4]);
  });

  it('still stores the game\'s own grade: groep 3 is grade 1', () => {
    const fixture = build('nl');
    spyOn(TestBed.inject(Router), 'navigate');
    fixture.nativeElement.querySelector('.grade-card').click();
    expect(localStorage.getItem('grade')).toBe('1');
  });

  it('keeps grade 1 to 10 in English', () => {
    const fixture = build('en');
    expect(fixture.componentInstance.grades[0].name).toBe('Grade 1');
    expect(fixture.componentInstance.grades.map(grade => grade.badge)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('calls the cards by the Spanish school year, 1º de Primaria to 4º de ESO, not "Grado 7" (2026-11-05)', () => {
    const fixture = build('es');
    const names = fixture.componentInstance.grades.map(grade => grade.name);
    expect(names).toEqual(['1º de Primaria', '2º de Primaria', '3º de Primaria', '4º de Primaria', '5º de Primaria',
      '6º de Primaria', '1º de ESO', '2º de ESO', '3º de ESO', '4º de ESO']);
    expect(fixture.componentInstance.grades.map(grade => grade.badge)).toEqual([1, 2, 3, 4, 5, 6, 1, 2, 3, 4]);
    expect(fixture.componentInstance.grades[6].description).toBe('Matemáticas de 1º de ESO');
    fixture.componentInstance.carryOnGrade = 2;
    expect(fixture.componentInstance.carryOnLabel).toBe('Sigue en 2º de Primaria');
  });

  // In the climb screen's own voice ("Elige tu subida", "Pick your climb", "Kies je klim"): Spanish said the formal "Seleccione Grado"
  const heading = (language: string) => build(language).nativeElement.querySelector('h1').textContent.trim();
  it('asks "Elige tu curso" in Spanish (2026-11-05)', () => expect(heading('es')).toBe('Elige tu curso'));
  it('asks "Pick your grade" in English (2026-11-05)', () => expect(heading('en')).toBe('Pick your grade'));
  it('asks "Kies je groep" in Dutch (2026-11-05)', () => expect(heading('nl')).toBe('Kies je groep'));

  it('offers to carry on in the groep the child last played', () => {
    const fixture = build('nl');
    fixture.componentInstance.carryOnGrade = 2;
    expect(fixture.componentInstance.carryOnLabel).toContain('Groep 4');
  });
});

describe('GradeSelectComponent offering the grade last played', () => {
  let fixture: ComponentFixture<GradeSelectComponent>;
  let component: GradeSelectComponent;
  let router: Router;

  const round = (grade: number, daysAgo = 0) => ({
    date: new Date(2026, 8, 22 - daysAgo).toISOString(),
    correctAnswers: 7, total: 10, percentage: 70, score: 14, grade
  });

  function open(history: any[] = []) {
    if (history.length) {
      localStorage.setItem('roundHistory:guest', JSON.stringify(history));
    }
    fixture = TestBed.createComponent(GradeSelectComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    spyOn(router, 'navigate');
    fixture.detectChanges();
  }

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [GradeSelectComponent, AvatarComponent]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('offers nothing to a child who has never played', () => {
    open();

    expect(component.carryOnGrade).toBeUndefined();
    expect(fixture.nativeElement.querySelector('.carry-on')).toBeNull();
    expect(fixture.nativeElement.querySelector('.or-pick')).toBeNull();
  });

  it('offers the grade the child last played', () => {
    open([round(3)]);

    expect(component.carryOnGrade).toBe(3);
    expect(fixture.nativeElement.querySelector('.carry-on')).toBeTruthy();
  });

  it('names the grade rather than leaving a placeholder', () => {
    open([round(4)]);

    const label = fixture.nativeElement.querySelector('.carry-on').textContent;
    expect(label).toContain('4');
    expect(label).not.toContain('{grade}');
  });

  it('takes the most recent grade when the child has moved', () => {
    open([round(5), round(2, 1), round(2, 2)]);

    expect(component.carryOnGrade).toBe(5);
  });

  it('still shows every grade underneath, because it offers rather than decides', () => {
    open([round(3)]);

    expect(fixture.nativeElement.querySelectorAll('.grade-card').length)
      .toBe(component.grades.length);
    expect(fixture.nativeElement.querySelector('.or-pick')).toBeTruthy();
  });

  it('goes straight on when the offer is taken', () => {
    open([round(3)]);
    fixture.nativeElement.querySelector('.carry-on').click();

    expect(localStorage.getItem('grade')).toBe('3');
    expect(router.navigate).toHaveBeenCalledWith(['/difficulty']);
  });

  it('offers nothing when history says nothing sensible', () => {
    open([{ date: 'x', correctAnswers: 1, total: 10, percentage: 10, score: 1, grade: 0 } as any]);

    expect(component.carryOnGrade).toBeUndefined();
  });
});

describe('GradeSelectComponent marking a grade to try next', () => {
  let fixture: ComponentFixture<GradeSelectComponent>;
  let component: GradeSelectComponent;

  const round = (grade: number, percentage: number, difficulty = 'hard') => ({
    date: '2026-09-22T10:00:00.000Z',
    correctAnswers: Math.round(percentage / 10),
    total: 10, percentage, score: percentage, grade, difficulty
  });

  function open(history: any[]) {
    localStorage.setItem('roundHistory:guest', JSON.stringify(history));
    fixture = TestBed.createComponent(GradeSelectComponent);
    component = fixture.componentInstance;
    spyOn(TestBed.inject(Router), 'navigate');
    fixture.detectChanges();
  }

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [GradeSelectComponent, AvatarComponent]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('marks the next grade after a run at the top rung', () => {
    open([round(3, 100), round(3, 95), round(3, 90)]);

    expect(component.suggestedGrade).toBe(4);
    const marked = fixture.nativeElement.querySelectorAll('.grade-card.suggested');
    expect(marked.length).toBe(1);
    expect(marked[0].textContent).toContain('4');
  });

  it('says why, in words, rather than only colouring the card', () => {
    open([round(3, 100), round(3, 95), round(3, 90)]);

    const line = fixture.nativeElement.querySelector('.grade-card.suggested .suggestion');
    expect(line).toBeTruthy();
    expect(line.textContent.trim().length).toBeGreaterThan(0);
  });

  it('leaves every other card exactly as choosable', () => {
    // A suggestion, not a decision — the same rule the difficulty screen keeps
    open([round(3, 100), round(3, 95), round(3, 90)]);

    const cards = fixture.nativeElement.querySelectorAll('.grade-card');
    expect(cards.length).toBe(component.grades.length);
    Array.from(cards).forEach((card: any) => {
      expect(card.getAttribute('role')).toBe('button');
      expect(card.getAttribute('tabindex')).toBe('0');
    });
  });

  it('marks nothing for a child having an ordinary time of it', () => {
    open([round(3, 70), round(3, 60), round(3, 80)]);

    expect(component.suggestedGrade).toBeUndefined();
    expect(fixture.nativeElement.querySelector('.grade-card.suggested')).toBeNull();
  });

  it('marks nothing while there is still a harder rung at this grade', () => {
    open([round(3, 100, 'easy'), round(3, 100, 'easy'), round(3, 100, 'easy')]);

    expect(component.suggestedGrade).toBeUndefined();
  });

  it('marks nothing for a child who has never played', () => {
    open([]);

    expect(component.suggestedGrade).toBeUndefined();
  });

  it('carries on offering the grade they are on, alongside the suggestion', () => {
    // It points at a door; it does not close the one they are standing in
    open([round(3, 100), round(3, 95), round(3, 90)]);

    expect(component.carryOnGrade).toBe(3);
    expect(fixture.nativeElement.querySelector('.carry-on')).toBeTruthy();
  });
});

describe('GradeSelectComponent pointing at the character', () => {
  let fixture: ComponentFixture<GradeSelectComponent>;
  let router: Router;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [GradeSelectComponent, AvatarComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(GradeSelectComponent);
    router = TestBed.inject(Router);
    spyOn(router, 'navigate');
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('names the way in rather than leaving it to an unlabelled circle', () => {
    const door = fixture.nativeElement.querySelector('.your-character');

    expect(door).toBeTruthy();
    expect(door.textContent.trim().length).toBeGreaterThan(0);
  });

  it('draws the character on it, so it looks like what it opens', () => {
    expect(fixture.nativeElement.querySelector('.your-character app-avatar')).toBeTruthy();
  });

  it('opens the character', () => {
    fixture.nativeElement.querySelector('.your-character').click();

    expect(router.navigate).toHaveBeenCalledWith(['/avatar']);
  });

  it('keeps a target a child can hit', () => {
    const door = fixture.nativeElement.querySelector('.your-character');

    expect(parseFloat(getComputedStyle(door).minHeight)).toBeGreaterThanOrEqual(44);
  });
});

describe('GradeSelectComponent: the round they left half finished', () => {
  let fixture: ComponentFixture<GradeSelectComponent>;
  let component: GradeSelectComponent;
  let router: Router;

  const KEY = 'round:guest';

  function storeRound(overrides: any = {}) {
    localStorage.setItem(KEY, JSON.stringify({
      version: 2,
      savedAt: Date.now(),
      grade: 5,
      difficulty: 'hard',
      eased: false,
      questionsAnswered: 6,
      correctAnswers: 5,
      score: 8,
      streak: 1,
      results: [true, true, true, false, true, true],
      question: { num1: 12, num2: 9, operation: '+' },
      isReplay: false,
      missed: [],
      offerSpent: false,
      answered: false,
      wrongAttempts: 0,
      ...overrides
    }));
  }

  function open() {
    fixture = TestBed.createComponent(GradeSelectComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [GradeSelectComponent, AvatarComponent]
    }).compileComponents();
    router = TestBed.inject(Router);
    spyOn(router, 'navigate');
  });

  afterEach(() => localStorage.clear());

  it('says nothing when there is nothing half finished', () => {
    open();

    expect(component.unfinished).toBeNull();
    expect(fixture.nativeElement.querySelector('.resume-round')).toBeNull();
  });

  it('offers the round back, and says which question they were on', () => {
    storeRound();

    open();

    expect(component.unfinished).toBeTruthy();
    const button = fixture.nativeElement.querySelector('.resume-round');
    expect(button).toBeTruthy();
    expect(button.textContent).toContain('7');
  });

  it('puts it above the grade list, because it is the more specific offer', () => {
    storeRound();
    localStorage.setItem('roundHistory:guest', JSON.stringify([{
      date: new Date().toISOString(), correctAnswers: 8, total: 10,
      percentage: 80, score: 10, grade: 5
    }]));

    open();

    const order = Array.from(
      fixture.nativeElement.querySelectorAll('.resume-round, .carry-on, .grade-card')
    ).map((element: any) => element.className.split(' ')[0]);
    expect(order[0]).toBe('resume-round');
  });

  it('sends them somewhere that actually exists', () => {
    // A path that is only ALMOST right ('/question' for '/questions') hits the
    // wildcard and lands the child back where they started, and a test that
    // only checks what was asked for cannot see it.
    storeRound();
    open();

    fixture.nativeElement.querySelector('.resume-round').click();

    const target = (router.navigate as jasmine.Spy).calls.mostRecent().args[0][0];
    expect(routes.some(route => `/${route.path}` === target)).toBe(true);
  });

  it('carries the round back with its own grade and difficulty', () => {
    storeRound();
    open();

    fixture.nativeElement.querySelector('.resume-round').click();

    expect(localStorage.getItem('grade')).toBe('5');
    expect(localStorage.getItem('difficulty')).toBe('hard');
    expect(localStorage.getItem('roundResume')).toBe('resume');
    expect(router.navigate).toHaveBeenCalledWith(['/questions']);
  });

  it('does not offer a round that has gone cold', () => {
    storeRound({ savedAt: Date.now() - 9 * 60 * 60 * 1000 });

    open();

    expect(component.unfinished).toBeNull();
  });

  it('does not offer a round with nothing answered in it', () => {
    storeRound({ questionsAnswered: 0 });

    open();

    expect(component.unfinished).toBeNull();
  });

  it('does not offer a finished round, which belongs on the result screen', () => {
    storeRound({ questionsAnswered: 10 });

    open();

    expect(component.unfinished).toBeNull();
  });

  it('shows nothing rather than failing on a round it cannot read', () => {
    localStorage.setItem(KEY, 'half a round');

    open();

    expect(component.unfinished).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.grade-card').length).toBe(10);
  });

  it('lets the half-finished round go when a grade is chosen instead', () => {
    // Picking a grade is choosing to start something new, said out loud
    storeRound();
    open();

    component.selectGrade(2);

    expect(localStorage.getItem(KEY)).toBeNull();
    expect(component.unfinished).toBeNull();
  });

  it('keeps a target a child can hit', () => {
    storeRound();
    open();

    const button = fixture.nativeElement.querySelector('.resume-round');

    expect(parseFloat(getComputedStyle(button).minHeight)).toBeGreaterThanOrEqual(44);
  });
});

describe('GradeSelectComponent offering a result the child never saw', () => {
  let fixture: ComponentFixture<GradeSelectComponent>;
  let component: GradeSelectComponent;
  let router: Router;

  const banked = (overrides: any = {}) => JSON.stringify({
    version: 1,
    savedAt: Date.now(),
    seen: false,
    score: 16,
    total: 10,
    correctAnswers: 8,
    percentage: 80,
    previousBest: 70,
    isPersonalBest: true,
    roundsPlayed: 4,
    xpEarned: 26,
    xpAfter: 140,
    leveledUp: false,
    unlockedIds: [],
    eventJustEarned: false,
    ...overrides
  });

  function open(result?: string) {
    if (result) {
      localStorage.setItem('result:guest', result);
    }
    fixture = TestBed.createComponent(GradeSelectComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    spyOn(router, 'navigate');
    fixture.detectChanges();
  }

  const card = () => fixture.nativeElement.querySelector('.see-result');

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [GradeSelectComponent, AvatarComponent]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('offers nothing when no round has finished', () => {
    open();

    expect(component.unseenResult).toBeNull();
    expect(card()).toBeNull();
  });

  it('offers a finished round whose result was never seen', () => {
    open(banked());

    expect(component.unseenResult).toBeTruthy();
    expect(card()).toBeTruthy();
  });

  it('says how it went, rather than making a child open it to find out', () => {
    open(banked());

    expect(card().textContent).toContain('8');
    expect(card().textContent).toContain('10');
    expect(component.unseenResultLine).not.toContain('{');
  });

  it('never offers a result the child has already read', () => {
    open(banked({ seen: true }));

    expect(component.unseenResult).toBeNull();
    expect(card()).toBeNull();
  });

  it('never offers one that has gone cold', () => {
    open(banked({ savedAt: Date.now() - (5 * 60 * 60 * 1000) }));

    expect(component.unseenResult).toBeNull();
  });

  it('never offers a result with nothing in it', () => {
    open(banked({ total: 0 }));

    expect(component.unseenResult).toBeNull();
  });

  it('opens the result screen when it is taken', () => {
    open(banked());

    card().click();

    expect(router.navigate).toHaveBeenCalledWith(['/result']);
  });

  it('goes to a route the app actually has', () => {
    // The same check the resume card carries: the argument passing a test
    // proves nothing about whether the wildcard bounces a child straight out
    open(banked());
    card().click();

    const target = (router.navigate as jasmine.Spy).calls.mostRecent().args[0][0];
    expect(routes.some(route => '/' + route.path === target)).toBe(true);
  });

  it('gives the offer a target a child can hit', () => {
    open(banked());

    const rect = card().getBoundingClientRect();
    expect(Math.min(rect.width, rect.height)).toBeGreaterThanOrEqual(44);
  });

  it('stops offering it once the child starts something new', () => {
    // Choosing a grade is an answer to the offer too
    open(banked());

    component.selectGrade(3);

    expect(component.unseenResult).toBeNull();
    expect(JSON.parse(localStorage.getItem('result:guest')!).seen).toBe(true);
  });

  it('puts an unfinished round above it, because that one is still in play', () => {
    localStorage.setItem('round:guest', JSON.stringify({
      version: 2, savedAt: Date.now(), grade: 3, difficulty: 'medium', eased: false,
      questionsAnswered: 4, correctAnswers: 3, score: 6, streak: 1,
      results: [true, true, false, true],
      question: { num1: 7, num2: 8, operation: '+' },
      isReplay: false, missed: [], offerSpent: false, answered: false, wrongAttempts: 0
    }));
    open(banked());

    const cards = Array.from(fixture.nativeElement.querySelectorAll('.resume-round, .see-result'));
    expect(cards.length).toBe(2);
    expect((cards[0] as HTMLElement).className).toContain('resume-round');
  });
});

describe('GradeSelectComponent locking a year not built yet', () => {
  let fixture: ComponentFixture<GradeSelectComponent>;
  let component: GradeSelectComponent;
  let router: Router;

  /** Every year is built now; `readyUpTo` sets the lock lower, as when groep 8 and the klassen were not yet. */
  function build(language = 'nl', history?: unknown[], readyUpTo = 5) {
    localStorage.clear();
    localStorage.setItem('language', language);
    if (history) {
      localStorage.setItem('roundHistory:guest', JSON.stringify(history));
    }
    fixture = TestBed.createComponent(GradeSelectComponent);
    component = fixture.componentInstance;
    component.readyUpTo = readyUpTo;
    router = TestBed.inject(Router);
    if (!jasmine.isSpy(router.navigate)) {
      spyOn(router, 'navigate');
    }
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [GradeSelectComponent, AvatarComponent]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  const cards = () => Array.from(fixture.nativeElement.querySelectorAll('.grade-card')) as HTMLElement[];

  it('opens every year now that all of them are built: groep 3 to klas 4 (LAST_READY_GRADE 10)', () => {
    expect(LAST_READY_GRADE).toBe(10);
    build('nl', undefined, LAST_READY_GRADE);
    expect(cards().length).toBe(10);
    expect(cards().some(card => card.classList.contains('locked'))).toBeFalse();
    expect(fixture.nativeElement.textContent).not.toContain('Komt eraan');
  });

  it('locks every year after the last one built, and only those', () => {
    build();
    expect(cards().map(card => card.classList.contains('locked'))).toEqual(
      Array.from({ length: 10 }, (_, i) => i + 1 > 5));
    expect(cards()[5].getAttribute('aria-disabled')).toBe('true');
    expect(cards()[4].getAttribute('aria-disabled')).toBeNull();
  });

  it('says a locked year is coming, on the card and to a screen reader', () => {
    build();
    const locked = cards()[9];
    expect(locked.textContent).toContain('Komt eraan');
    expect(locked.getAttribute('aria-label')).toContain('Komt eraan');
    expect(cards()[0].textContent).not.toContain('Komt eraan');
  });

  it('does nothing when a locked year is tapped or chosen with the keyboard', () => {
    build();
    cards()[9].click();
    cards()[9].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    component.selectGrade(10);

    expect(localStorage.getItem('grade')).toBeNull();
    expect(router.navigate).not.toHaveBeenCalled();
    // and an open one still goes on
    cards()[0].click();
    expect(router.navigate).toHaveBeenCalledWith(['/difficulty']);
  });

  it('never offers to carry on in a locked year, nor suggests one', () => {
    const round = (grade: number) => ({
      date: '2026-09-22T10:00:00.000Z', correctAnswers: 10, total: 10, percentage: 100, score: 100, grade, difficulty: 'hard'
    });
    build('nl', [round(10)]);
    expect(component.carryOnGrade).toBeUndefined();
    expect(fixture.nativeElement.querySelector('.carry-on')).toBeNull();

    build('nl', Array.from({ length: 6 }, () => round(5)));
    expect(component.carryOnGrade).toBe(5);
    expect(component.suggestedGrade === undefined || component.suggestedGrade <= 5).toBeTrue();
  });
});

describe('GradeSelectComponent: the way to the character, named once (2026-12-08)', () => {
  // It read "Your character Jouw figuur": the picture's name, then the button's own words
  let fixture: ComponentFixture<GradeSelectComponent>;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [GradeSelectComponent, AvatarComponent]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  (['nl', 'es', 'en'] as const).forEach(language => {
    it(`in ${language}, says its words and leaves the picture on it out`, () => {
      localStorage.setItem('language', language);
      fixture = TestBed.createComponent(GradeSelectComponent);
      fixture.detectChanges();
      const door = fixture.nativeElement.querySelector('.your-character') as HTMLElement;
      const picture = door.querySelector('app-avatar')!;
      expect(picture.getAttribute('aria-hidden')).toBe('true');
      const words = Array.from(door.children).filter(child => child !== picture).map(child => child.textContent!.trim()).join(' ');
      expect(words).toBe({ nl: 'Jouw figuur', es: 'Tu personaje', en: 'Your character' }[language]);
    });
  });
});
