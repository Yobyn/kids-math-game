/**
 * What a key press does to the answer a child is typing, kept free of the DOM
 * so every key can be checked against every state of the box.
 *
 * This lived inside the question component, tangled up with the field it was
 * editing, which meant the only way to test "does the minus key toggle" was
 * to build the whole quiz screen. It is a pure string transform and now says
 * so.
 */

/** The keys, in the order they are laid out: three columns, four rows. */
export const KEYPAD_KEYS = [
  '1', '2', '3',
  '4', '5', '6',
  '7', '8', '9',
  '-', '0', 'del'
];

/**
 * The same twelve keys with the minus swapped for a decimal point, used on
 * money questions once a child writes amounts as €3.40. A thirteenth key
 * would narrow all the others on a phone, and the swap costs nothing: change
 * is never negative and no money answer here ever is.
 */
export const KEYPAD_KEYS_DECIMAL = KEYPAD_KEYS.map(key => (key === '-' ? '.' : key));

/**
 * The keys with the minus left out and its place left open (an empty key
 * name), for the years that never answer below nought: groep 3 to 8. The
 * minus is a toggle, so one stray tap of it made a right 13 a wrong −13,
 * and a six-year-old has no use for it. The place stays open so 0 keeps
 * its place under 8, as on a telephone.
 */
export const KEYPAD_KEYS_NO_MINUS = KEYPAD_KEYS.map(key => (key === '-' ? '' : key));

/** The key that adds a decimal point, on the money keypad only. */
export const DECIMAL_KEY = '.';

/**
 * Longer than any answer the game can ask for. It exists so a child leaning
 * on a key cannot push the question off the screen.
 */
export const MAX_DIGITS = 6;

/** The key that removes the last character. */
export const DELETE_KEY = 'del';

/** What the answer box should hold after `key` is pressed. */
export function applyKey(current: string, key: string): string {
  const answer = current == null ? '' : String(current);

  if (key === DELETE_KEY) {
    return answer.slice(0, -1);
  }

  if (key === '-') {
    // A toggle rather than a character: a minus is only ever meaningful at
    // the front, and a child who types one in the middle has made a typo the
    // game should not have allowed.
    return answer.startsWith('-') ? answer.slice(1) : '-' + answer;
  }

  if (key === DECIMAL_KEY) {
    // One point, and never the first character: "€.50" is not how anybody
    // writes it, and a child who wants fifty cents types 0 first.
    return answer && answer.indexOf(DECIMAL_KEY) < 0 ? answer + DECIMAL_KEY : answer;
  }

  return digitsIn(answer) < MAX_DIGITS ? answer + key : answer;
}

/** How many digits are typed, not counting a leading minus or a point. */
export function digitsIn(answer: string): number {
  return (answer || '').replace('-', '').replace(DECIMAL_KEY, '').length;
}

/** What to show in the empty box, which is a prompt rather than a value. */
export function placeholderFor(answer: string): string {
  return answer ? '' : '?';
}

/**
 * The face of a key: the delete key is drawn rather than spelled, and the
 * minus is the minus every sum on the card is written with, −, not the
 * short hyphen a keyboard types. It still types "-", which marks as a number.
 */
export function keyFace(key: string): string {
  return key === DELETE_KEY ? '⌫' : key === '-' ? '\u2212' : key;
}

/**
 * What a screen reader should say, since "⌫" and "." are not words: the key
 * of a word in the child's language (question/play-words.ts), or a digit
 * itself, which the reader says in the page's language. They were English
 * words in every language (2026-12-08).
 */
export function keyLabel(key: string): string {
  if (key === DELETE_KEY) {
    return 'key-delete';
  }
  // Read aloud as "hyphen" or "dash" otherwise
  if (key === '-') {
    return 'key-minus';
  }
  return key === DECIMAL_KEY ? 'key-point' : key;
}
