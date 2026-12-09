import type { BonusGame } from './bonus-games';

/**
 * What the result screen's button says and opens for each bonus game. Moved
 * here from bonus-games.ts on 2026-12-09, unchanged but for the frog: only
 * the result screen imports it, so it is fetched with that screen and the
 * first load does not carry it (ProgressService carries bonus-games.ts).
 */

/** Where each is played: all in the bonus screens, fetched only when opened. */
export const BONUS_ROUTES: { [game in BonusGame]: string } = { pong: '/bonus', jump: '/bonus/jump', balloons: '/bonus/balloons', frog: '/bonus/frog' };

/** What the result screen's button shows before the name. */
export const BONUS_ICONS: { [game in BonusGame]: string } = { pong: '🏓', jump: '🏀', balloons: '🎈', frog: '🐸' };

/** The result screen's word for each game's name (play-words.ts). */
export const BONUS_NAMES = { pong: 'bonus-game', jump: 'bonus-jump', balloons: 'bonus-balloons', frog: 'bonus-frog' } as const;
