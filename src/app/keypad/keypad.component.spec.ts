import { ComponentFixture, TestBed } from '@angular/core/testing';
import { KeypadComponent } from './keypad.component';
import { KEYPAD_KEYS } from './answer-entry';
import { Language, LanguageService } from '../services/language.service';

describe('KeypadComponent', () => {
  let fixture: ComponentFixture<KeypadComponent>;
  let component: KeypadComponent;

  function keys(): HTMLButtonElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('.key'));
  }

  beforeEach(async () => {
    // The keys are read in the child's language (2026-12-08): these are the English ones
    localStorage.clear();
    await TestBed.configureTestingModule({
      declarations: [KeypadComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(KeypadComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('draws a key for every key there is', () => {
    expect(keys().length).toBe(KEYPAD_KEYS.length);
  });

  describe('without the minus key, for the years that never answer below nought (2026-11-14)', () => {
    const faces = () => keys().map(button => button.textContent!.trim());
    const left = (face: string) => Math.round(keys().find(button => button.textContent!.trim() === face)!.getBoundingClientRect().left);

    it('has the minus key unless it is told otherwise', () => {
      expect(faces()).toContain('\u2212');
    });

    it('leaves the key out and its place open, so 0 stays under 8 and ⌫ under 9', () => {
      component.minus = false;
      fixture.detectChanges();
      expect(faces()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '⌫']);
      expect(left('0')).toBe(left('8'));
      expect(left('⌫')).toBe(left('9'));
      // the open place is nothing to press or to read out
      const gap = fixture.nativeElement.querySelector('.key-gap') as HTMLElement;
      expect(gap.tagName).not.toBe('BUTTON');
      expect(gap.getAttribute('aria-hidden')).toBe('true');
    });

    it('still swaps in the decimal key where a sum has a comma', () => {
      component.minus = false;
      component.decimal = true;
      fixture.detectChanges();
      expect(faces()).toContain('.');
      expect(faces().length).toBe(12);
    });
  });

  it('shows the decimal key as a comma where the child writes 0,7, and still types the point', () => {
    component.decimal = true;
    component.comma = true;
    fixture.detectChanges();
    const key = keys().find(button => button.textContent!.trim() === ',')!;
    expect(key).toBeTruthy();
    expect(key.getAttribute('aria-label')).toBe('comma');
    spyOn(component.press, 'emit');
    key.click();
    expect(component.press.emit).toHaveBeenCalledWith('.');
    // and a point where it writes 0.7
    component.comma = false;
    fixture.detectChanges();
    expect(keys().map(button => button.textContent!.trim())).toContain('.');
  });

  it('draws the comma large enough to find, since it is only a few pixels of ink', () => {
    component.decimal = true;
    component.comma = true;
    fixture.detectChanges();
    const size = (face: string) =>
      parseFloat(getComputedStyle(keys().find(button => button.textContent!.trim() === face)!).fontSize);
    expect(size(',')).toBeGreaterThanOrEqual(1.6 * size('7'));
  });

  it('carries its own styles, which is the point of the move', () => {
    // Angular scopes a component's CSS to its own template, so rules left
    // behind in the question screen's stylesheet would simply not match
    const key = keys()[0];

    expect(getComputedStyle(key).borderRadius).not.toBe('0px');
    expect(getComputedStyle(key).minHeight).not.toBe('0px');
  });

  it('keeps the keys light, like everything else there is to read', () => {
    const luminance = (colour: string): number => {
      const parts = (colour.match(/\d+/g) || ['0', '0', '0']).slice(0, 3).map(Number);
      const [r, g, b] = parts.map(channel => {
        const c = channel / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };

    expect(luminance(getComputedStyle(keys()[0]).backgroundColor)).toBeGreaterThan(0.7);
  });

  it('gives every key a tap target a child can hit', () => {
    keys().forEach(key => {
      expect(parseFloat(getComputedStyle(key).minHeight)).toBeGreaterThanOrEqual(44);
    });
  });

  it('names the delete key for anyone reading by ear', () => {
    const del = keys().find(key => key.getAttribute('aria-label') === 'delete');

    expect(del).toBeTruthy();
    expect(del!.textContent!.trim()).not.toBe('delete');
  });

  it('says which key was pressed and nothing about what it means', () => {
    const pressed: string[] = [];
    component.press.subscribe((key: string) => pressed.push(key));

    keys()[0].click();
    expect(pressed).toEqual([KEYPAD_KEYS[0]]);
  });

  it('goes quiet when it is disabled', () => {
    const pressed: string[] = [];
    component.press.subscribe((key: string) => pressed.push(key));
    component.disabled = true;
    fixture.detectChanges();

    keys()[0].click();
    component.onPress('9');

    expect(pressed).toEqual([]);
    expect(keys()[0].disabled).toBe(true);
  });

  it('marks the keys that are not digits, so they read differently', () => {
    const marked = keys().filter(key => key.classList.contains('key-action'));

    expect(marked.length).toBe(2);
    expect(marked.map(key => key.getAttribute('aria-label')).sort()).toEqual(['delete', 'minus']);
  });
});

describe('KeypadComponent: read in the child\u2019s language (2026-12-08)', () => {
  // "Number pad", "delete", "minus" and "comma" were English in every language: the most-heard
  // English in the game, on every question of every round
  let fixture: ComponentFixture<KeypadComponent>;
  let component: KeypadComponent;

  const keys = (): HTMLButtonElement[] => Array.from(fixture.nativeElement.querySelectorAll('.key'));
  const named = (face: string) => keys().find(key => key.textContent!.trim() === face)!.getAttribute('aria-label');
  const group = () => (fixture.nativeElement.querySelector('[role="group"]') as HTMLElement).getAttribute('aria-label');

  async function open(lang: Language) {
    localStorage.clear();
    localStorage.setItem('language', lang);
    await TestBed.configureTestingModule({ declarations: [KeypadComponent] }).compileComponents();
    fixture = TestBed.createComponent(KeypadComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  /** Each key's name: the minus keypad, then the decimal one with a point and with a comma. */
  function heard(): Array<string | null> {
    component.decimal = false;
    component.comma = false;
    fixture.detectChanges();
    const minusPad = [group(), named('\u232B'), named('\u2212'), named('7')];
    component.decimal = true;
    fixture.detectChanges();
    const point = named('.');
    component.comma = true;
    fixture.detectChanges();
    return [...minusPad, point, named(',')];
  }

  afterEach(() => localStorage.clear());

  it('speaks Dutch in Dutch', async () => {
    await open('nl');
    expect(heard()).toEqual(['Cijfertoetsen', 'wissen', 'min', '7', 'punt', 'komma']);
  });

  it('speaks Spanish in Spanish', async () => {
    await open('es');
    expect(heard()).toEqual(['Teclado de números', 'borrar', 'menos', '7', 'punto', 'coma']);
  });

  it('speaks English exactly as before', async () => {
    await open('en');
    expect(heard()).toEqual(['Number pad', 'delete', 'minus', '7', 'point', 'comma']);
  });

  it('keeps the faces as they were, in every language', async () => {
    for (const lang of ['nl', 'es', 'en'] as Language[]) {
      TestBed.resetTestingModule();
      await open(lang);
      expect(keys().map(key => key.textContent!.trim())).withContext(lang)
        .toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '\u2212', '0', '\u232B']);
      component.decimal = true;
      component.comma = true;
      fixture.detectChanges();
      expect(keys().map(key => key.textContent!.trim())).withContext(lang).toContain(',');
    }
  });

  it('follows a switch of language mid-round', async () => {
    await open('nl');
    expect(named('\u232B')).toBe('wissen');
    TestBed.inject(LanguageService).setLanguage('es');
    fixture.detectChanges();
    expect(group()).toBe('Teclado de números');
    expect(named('\u232B')).toBe('borrar');
  });
});
