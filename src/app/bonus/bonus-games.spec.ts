import { BONUS_GAMES, BonusGame, pickBonusGame, readBonusGame } from './bonus-games';
import { ProgressService } from '../services/progress.service';

describe('the bonus game a round earns, picked from four (Kikkersprong, 2026-12-09)', () => {
  const FOUR: BonusGame[] = ['pong', 'jump', 'balloons', 'frog'];

  afterEach(() => localStorage.clear());

  it('picks each of the four a quarter of the time', () => {
    expect(BONUS_GAMES).toEqual(FOUR);
    expect([0, 0.25, 0.5, 0.75].map(at => pickBonusGame(() => at))).toEqual(['pong', 'jump', 'balloons', 'frog']);
    expect([0.24, 0.49, 0.74, 0.999].map(at => pickBonusGame(() => at))).toEqual(['pong', 'jump', 'balloons', 'frog']);
    // A random() of exactly 1 is never given, but is still a game
    expect(pickBonusGame(() => 1)).toBe('frog');
  });

  it('reads each stored game back, an unknown one as the paddle game, and none as none', () => {
    FOUR.forEach(game => expect(readBonusGame(game)).toBe(game));
    expect(readBonusGame('tennis')).toBe('pong');
    expect(readBonusGame(null)).toBeNull();
  });

  it('keeps the frog with the round that earned it, as it keeps the others', () => {
    localStorage.setItem('guest', 'true');
    const progress = new ProgressService();
    FOUR.forEach(game => {
      progress.grantBonus(game);
      expect(progress.bonusGame()).toBe(game);
    });
    expect(progress.useBonus()).toBeTrue();
    expect(progress.bonusGame()).toBeNull();
  });
});
