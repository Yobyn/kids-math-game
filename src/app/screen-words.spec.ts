import { NO_ERRORS_SCHEMA, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FormsModule } from '@angular/forms';
import { LanguageService, SUPPORTED_LANGUAGES, Words } from './services/language.service';
import { LoginComponent } from './login/login.component';
import { RegisterComponent } from './register/register.component';
import { GradeSelectComponent } from './grade-select/grade-select.component';
import { DifficultySelectComponent } from './difficulty-select/difficulty-select.component';
import { QuestionComponent } from './question/question.component';
import { RoundTrackComponent } from './question/round-track.component';
import { KeypadComponent } from './keypad/keypad.component';
import { CoinPickerComponent } from './money/coin-picker.component';
import { ResultComponent } from './result/result.component';
import { ProgressComponent } from './progress/progress.component';
import { ScrapbookComponent } from './scrapbook/scrapbook.component';
import { AvatarChooserComponent } from './avatar/avatar-chooser.component';
import { LOGIN_WORDS } from './login/login-words';
import { SELECT_WORDS } from './grade-select/select-words';
import { PLAY_WORDS } from './question/play-words';
import { PROGRESS_WORDS } from './progress/progress-words';
import { ITEM_WORDS } from './avatar/item-words';
import { BonusComponent } from './bonus/bonus.component';
import { BalloonsComponent } from './bonus/balloons.component';
import { FrogComponent } from './bonus/frog.component';
import { BONUS_WORDS } from './bonus/bonus-words';

/**
 * Every screen fetched on its own brings the words it shows, and hands them
 * to the language service as it opens (app-routing.module.ts). A screen that
 * forgot would show "play-as-guest" where "Play as guest" should be, and
 * nothing else would notice: the first load no longer has those words.
 */
describe('a screen fetched on its own brings its own words', () => {
  const SCREENS: Array<[string, Type<unknown>, Array<Words<string>>]> = [
    ['title', LoginComponent, [LOGIN_WORDS]],
    ['sign-up', RegisterComponent, [LOGIN_WORDS]],
    ['grade', GradeSelectComponent, [SELECT_WORDS]],
    ['difficulty', DifficultySelectComponent, [SELECT_WORDS]],
    ['round', QuestionComponent, [PLAY_WORDS]],
    ['round track', RoundTrackComponent, [PLAY_WORDS]],
    // Its group and its keys, read on every question (2026-12-08)
    ['keypad', KeypadComponent, [PLAY_WORDS]],
    ['coin tray', CoinPickerComponent, [PLAY_WORDS]],
    ['result', ResultComponent, [PLAY_WORDS, ITEM_WORDS]],
    ['progress', ProgressComponent, [ITEM_WORDS, PROGRESS_WORDS]],
    ['scrapbook', ScrapbookComponent, [ITEM_WORDS]],
    ['dressing up', AvatarChooserComponent, [ITEM_WORDS]],
    ['bonus game', BonusComponent, [BONUS_WORDS]],
    ['balloon game', BalloonsComponent, [BONUS_WORDS]],
    // Kikkersprong (2026-12-09)
    ['frog game', FrogComponent, [BONUS_WORDS]]
  ];

  afterEach(() => localStorage.clear());

  SCREENS.forEach(([name, screen, wordSets]) => {
    it(`the ${name} screen adds its words as it opens, in every language`, async () => {
      localStorage.clear();
      localStorage.setItem('guest', 'true');
      await TestBed.configureTestingModule({
        // The sign-up form needs forms, as its own module gives it
        imports: [RouterTestingModule, HttpClientTestingModule, FormsModule],
        declarations: [screen],
        schemas: [NO_ERRORS_SCHEMA]
      }).compileComponents();
      const service = TestBed.inject(LanguageService);
      const keys = wordSets.map(words => Object.keys(words.en)).reduce((all, list) => all.concat(list), [] as string[]);
      // Not there before: the first load does not carry them
      keys.forEach(key => expect(service.translate(key as any)).withContext(`${name}: ${key} before`).toBe(key));

      TestBed.createComponent(screen);

      SUPPORTED_LANGUAGES.forEach(lang => {
        service.setLanguage(lang);
        wordSets.forEach(words => Object.keys(words.en).forEach(key =>
          expect(service.translate(key as any)).withContext(`${name} ${lang}: ${key}`).toBe((words[lang] as any)[key])));
      });
    });
  });

  it('has the words a screen reader says for the keypad and the stars, in every language (2026-12-08)', () => {
    const play = ['keypad', 'key-delete', 'key-minus', 'key-point', 'key-comma', 'stars-of-three'];
    SUPPORTED_LANGUAGES.forEach(lang => {
      play.forEach(key => expect((PLAY_WORDS[lang] as any)[key]).withContext(`${lang}: ${key}`).toBeTruthy());
      expect((PROGRESS_WORDS[lang] as any)['best-stars-of-three']).withContext(`${lang}: best-stars-of-three`).toContain('{stars}');
      expect((PLAY_WORDS[lang] as any)['stars-of-three']).withContext(`${lang}: stars-of-three`).toContain('{stars}');
    });
  });

  it('names the grade and difficulty cards in words, never in keys, though the cards are built as the screen is', async () => {
    localStorage.setItem('guest', 'true');
    localStorage.setItem('grade', '3');
    localStorage.setItem('language', 'en');
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule, HttpClientTestingModule],
      declarations: [GradeSelectComponent, DifficultySelectComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    const grades = TestBed.createComponent(GradeSelectComponent).componentInstance.grades;
    expect(grades[0].description).toBe(`${SELECT_WORDS.en['maths-for-grade']} 1`);
    const climbs = TestBed.createComponent(DifficultySelectComponent).componentInstance.difficulties;
    expect(climbs.map(climb => climb.name)).toEqual([SELECT_WORDS.en['climb-easy'], SELECT_WORDS.en['climb-medium'], SELECT_WORDS.en['climb-hard']]);
    expect(climbs.map(climb => climb.description)).toEqual([SELECT_WORDS.en['easy-desc'], SELECT_WORDS.en['medium-desc'], SELECT_WORDS.en['hard-desc']]);
  });

  it('renames the grade and difficulty cards when the child switches language on them', async () => {
    localStorage.setItem('guest', 'true');
    localStorage.setItem('grade', '3');
    localStorage.setItem('language', 'nl');
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule, HttpClientTestingModule],
      declarations: [GradeSelectComponent, DifficultySelectComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    const service = TestBed.inject(LanguageService);
    const grade = TestBed.createComponent(GradeSelectComponent);
    grade.detectChanges();
    const difficulty = TestBed.createComponent(DifficultySelectComponent).componentInstance;
    expect(grade.componentInstance.grades[0].name).toBe('Groep 3');
    expect(difficulty.difficulties[0].name).toBe(SELECT_WORDS.nl['climb-easy']);

    service.setLanguage('en');
    grade.detectChanges();

    expect(grade.componentInstance.grades[0].name).toBe('Grade 1');
    expect(grade.componentInstance.grades[0].badge).toBe(1);
    expect(grade.nativeElement.querySelector('.grade-card').textContent).toContain('Grade 1');
    expect(difficulty.difficulties[0].name).toBe(SELECT_WORDS.en['climb-easy']);
    // The same cards on every look within a language, so the list is not redrawn for nothing
    expect(grade.componentInstance.grades).toBe(grade.componentInstance.grades);
  });
});
