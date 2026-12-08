import { Component, EventEmitter, Input, Output } from '@angular/core';
import { DECIMAL_KEY, KEYPAD_KEYS, KEYPAD_KEYS_DECIMAL, KEYPAD_KEYS_NO_MINUS, keyFace, keyLabel } from './answer-entry';
import { LanguageService, TranslationKeys } from '../services/language.service';
import { PLAY_WORDS } from '../question/play-words';

/**
 * The touch keypad, so the phone's own keyboard never covers the question.
 *
 * Lifted out of the question screen, which had grown a stylesheet within a
 * few hundred bytes of the build's per-component error budget — the next
 * thing added to that screen would have failed CI rather than warned. The
 * budget is per component, so a genuine seam is a genuine fix.
 *
 * The styles came with it, and had to. Angular's default emulated view
 * encapsulation scopes a component's CSS to that component's own template by
 * rewriting its selectors with a generated attribute, so rules left behind in
 * question.component.css would simply have stopped matching these keys. The
 * refactor that moves the markup and not the styles is silently broken, and
 * looks fine until you open it on a phone.
 */
@Component({
  selector: 'app-keypad',
  templateUrl: './keypad.component.html',
  styleUrls: ['./keypad.component.css']
})
export class KeypadComponent {
  /** True while the answer is settled and the keys should not respond. */
  @Input() disabled = false;

  /**
   * True on a money question at a band that writes decimals, which swaps the
   * minus key for a decimal point.
   */
  @Input() decimal = false;

  /** True where the child writes 0,7: the decimal key shows a comma (it still types the point). */
  @Input() comma = false;

  /**
   * False in a year that never answers below nought (groep 3 to 8): the
   * minus key is left out and its place left open (answer-entry.ts).
   */
  @Input() minus = true;

  /** The key that was pressed. What it means is the answer box's business. */
  @Output() press = new EventEmitter<string>();

  /** Its group and its keys are read in the child's language, with the round's words (2026-12-08). */
  constructor(public languageService: LanguageService) {
    languageService.extend(PLAY_WORDS);
  }

  get keys(): string[] {
    return this.decimal ? KEYPAD_KEYS_DECIMAL : this.minus ? KEYPAD_KEYS : KEYPAD_KEYS_NO_MINUS;
  }

  face(key: string): string {
    return this.comma && key === DECIMAL_KEY ? ',' : keyFace(key);
  }

  label(key: string): string {
    const said = this.comma && key === DECIMAL_KEY ? 'key-comma' : keyLabel(key);
    return said === key ? key : this.languageService.translate(said as TranslationKeys);
  }

  onPress(key: string) {
    if (this.disabled) {
      return;
    }
    this.press.emit(key);
  }
}
