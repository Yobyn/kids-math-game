/**
 * The bonus games a finished round can offer (Yobyn, 2026-10-10: "the two
 * ball games will be randomly selected and given as an option to play after
 * completing a session"), a third since 2026-10-13, and a fourth since
 * 2026-12-09. One is picked at random as the round earns it, and
 * kept with it (ProgressService.grantBonus), so coming back to the result
 * screen offers the same one.
 *
 * Only what ProgressService needs, since it carries this file into the first
 * load: the result screen's names, icons and routes are in bonus-offer.ts.
 */
export type BonusGame = 'pong' | 'jump' | 'balloons' | 'frog';

/**
 * The third, Ballonnen, came on 2026-10-13 (Yobyn: "focus on adding one game"); the fourth,
 * Kikkersprong, on 2026-12-09 (Yobyn, 2026-12-07: the number line as a game of its own).
 */
export const BONUS_GAMES: BonusGame[] = ['pong', 'jump', 'balloons', 'frog'];

export function pickBonusGame(random: () => number = Math.random): BonusGame {
  return BONUS_GAMES[Math.min(BONUS_GAMES.length - 1, Math.floor(random() * BONUS_GAMES.length))];
}

/**
 * The game kept in storage. Anything else that is there is a bonus earned
 * before there was a choice, which was the paddle game.
 */
export function readBonusGame(stored: string | null): BonusGame | null {
  if (stored === null) {
    return null;
  }
  return BONUS_GAMES.indexOf(stored as BonusGame) >= 0 ? stored as BonusGame : 'pong';
}
