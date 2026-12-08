import { Component, ElementRef, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { BONUS_ICONS, BONUS_NAMES, BONUS_ROUTES } from '../bonus/bonus-games';
import { ScoreService } from '../services/score.service';
import { LanguageService, TranslationKeys } from '../services/language.service';
import { ProgressService } from '../services/progress.service';
import { FieldPulseService } from '../services/field-pulse.service';
import { AuthService } from '../services/auth.service';
import { LevelProgress, levelProgress, xpForRound } from '../levels/level-curve';
import { WardrobeItem, itemById, itemForEvent, itemsUnlockedAt } from '../avatar/avatar-model';
import { activeEvent } from '../events/seasonal-events';
import { AvatarService } from '../services/avatar.service';
import { ProgressSyncService } from '../services/progress-sync.service';
import { SoundService } from '../services/sound.service';
import { Avatar } from '../avatar/avatar-model';
import { EASED_KEY } from '../levels/in-round-tuner';
import { RESULT_VERSION, SavedResult, isShowable } from './result-state';
import { StarCount, Tile, praiseFor, prizeScroll, revealTimeline, roundTiles, starsFor } from './round-card';
import { ITEM_WORDS } from '../avatar/item-words';
import { heroWearing, itemIcon } from '../avatar/item-icons';
import { PLAY_WORDS } from '../question/play-words';

/**
 * How many rounds a guest plays before the game mentions an account. Guidance
 * on children's apps is blunt about the cost of getting this wrong: a child
 * who meets an ask every time they finish learns to brace at the moment of
 * success. So the offer waits until there is genuinely something to lose,
 * sits below the celebration rather than over it, and does not come back once
 * it has been waved away.
 */
const ROUNDS_BEFORE_OFFER = 3;
/** The round's tune starts this long after the last star rings. */
export const ROUND_TUNE_AFTER_STARS_MS = 250;
/** The page glides to the prize this long after the stars, the tiles and the level bar have all landed. */
export const PRIZE_AFTER_REVEAL_MS = 400;
/** The level bar fills in this many steps, this far apart. */
const LEVEL_FILL_STEPS = 20;
const LEVEL_FILL_STEP_MS = 40;
/**
 * The child's own hand on the screen. Input, never 'scroll': the router's arrival scroll and this
 * screen's own glide would read as the child's.
 */
const CHILDS_HAND = ['pointerdown', 'wheel', 'touchstart', 'keydown'];
const OFFER_DISMISSED_KEY = 'keepOfferDismissed';

@Component({
  selector: 'app-result',
  templateUrl: './result.component.html',
  styleUrls: ['./result.component.css']
})
export class ResultComponent implements OnInit, OnDestroy {
  score = 0;
  total = 0;
  correctAnswers = 0;
  percentage = 0;
  /** The headline: praise for the work, at every star count. */
  message = '';
  starsEarned: StarCount = 0;
  starsShown = 0;
  /** The character's hop for joy, as the round's tune plays. */
  hopping = false;
  /** What the child did this round, shown as tiles — see round-card.ts. */
  tiles: Tile[] = [];
  tilesShown = 0;
  private timers: number[] = [];
  /** Calls off the glide to the prize and stops listening for the child's hand. */
  private leavePrizeAlone = () => {};
  previousBest: number | null = null;
  isPersonalBest = false;
  roundsPlayed = 0;
  showKeepOffer = false;
  xpEarned = 0;
  level: LevelProgress = levelProgress(0);
  leveledUp = false;
  /** What this level actually handed over, if anything. */
  unlocked: WardrobeItem[] = [];
  /** An event item earned by having played while the event was on. */
  eventItem?: WardrobeItem;
  eventJustEarned = false;
  /** Which event it was, for writing the result down. */
  private eventId?: string;
  /** Where the bar starts before it fills, so the round's gain is visible. */
  levelFillPercent = 0;
  /** Drawn on the way in to the character, so it reads as a door to it. */
  avatar!: Avatar;
  /**
   * True when this screen is showing a round that FINISHED earlier and was
   * never seen — a reload, or the app reopened — or one already shown, come
   * back to in the same session (2026-12-07). Everything on it was already
   * banked at the time; nothing here is awarded again.
   */
  showingAgain = false;

  constructor(
    private scoreService: ScoreService,
    private router: Router,
    public languageService: LanguageService,
    private progressService: ProgressService,
    private fieldPulse: FieldPulseService,
    private authService: AuthService,
    private avatarService: AvatarService,
    private progressSync: ProgressSyncService,
    private soundService: SoundService,
    private host: ElementRef<HTMLElement>
  ) {
    languageService.extend(ITEM_WORDS);
    languageService.extend(PLAY_WORDS);
  }

  ngOnInit() {
    const finalScore = this.scoreService.getFinalScore();

    // A round that has just been played, a round played earlier and never
    // seen, or nothing at all — and the three are not the same screen.
    if (finalScore.total > 0) {
      this.bankRound(finalScore);
    } else if (!this.showBanked()) {
      // Nothing behind this screen. It used to render `NaN%` and write a
      // round of nothing into the history.
      this.router.navigate(['/grade']);
      return;
    }

    this.avatar = this.avatarService.get();
    this.starsEarned = this.getStarsEarned();
    this.fieldPulse.pulse(1);
    this.celebrate();
    // Read now, so nothing offers it back from anywhere else
    this.progressService.markResultSeen();
  }

  /** The round that has just been played: counted, awarded, written down. */
  private bankRound(finalScore: { score: number; total: number; correctAnswers: number; percentage: number }) {
    this.score = finalScore.score;
    this.total = finalScore.total;
    this.correctAnswers = finalScore.correctAnswers;
    this.percentage = finalScore.percentage;
    this.setMessage();

    // Read the old best before recording, so this round can be compared to it
    this.previousBest = this.progressService.getBestPercentage();
    this.isPersonalBest = this.previousBest !== null && this.percentage > this.previousBest;
    this.progressService.record({
      correctAnswers: this.correctAnswers,
      total: this.total,
      percentage: this.percentage,
      score: this.score,
      grade: Number(localStorage.getItem('grade')) || 1,
      difficulty: this.difficultyPlayed()
    });
    this.roundsPlayed = this.progressService.getRoundsPlayed();
    this.awardExperience();
    // A finished round earns one bonus game (Yobyn, 2026-10-09); a round
    // left half way never gets here, so it earns none
    this.progressService.grantBonus();
    this.awardEventItem();

    this.showKeepOffer = this.shouldOfferToKeepProgress();
    this.progressService.saveResult(this.asSavedResult());

    // A round is the moment something new exists to keep. It goes to the
    // account in the background: nothing on this screen waits for it, and a
    // child with no signal never learns it was tried.
    this.progressSync.push().subscribe();

    // Paid, so let it go: a score still standing was banked AGAIN by every later visit here in the
    // same session, back from "Hoe ver je al bent" or the character (2026-12-07). Later visits show
    // the saved result instead, as a reload does
    this.scoreService.resetScore();
  }

  /**
   * A round finished earlier whose result was never shown. Everything here
   * is READ: the history entry, the experience, the level's items and the
   * event's item were all written the first time round, and writing any of
   * them again would pay a child twice for one round.
   */
  private showBanked(): boolean {
    const banked = this.progressService.readResult();
    if (!isShowable(banked, Date.now())) {
      return false;
    }

    const result = banked as SavedResult;
    this.showingAgain = true;
    this.score = result.score;
    this.total = result.total;
    this.correctAnswers = result.correctAnswers;
    this.percentage = result.percentage;
    this.setMessage();
    this.previousBest = result.previousBest;
    this.isPersonalBest = result.isPersonalBest;
    this.roundsPlayed = result.roundsPlayed;
    this.xpEarned = result.xpEarned;
    this.level = levelProgress(result.xpAfter);
    this.leveledUp = result.leveledUp;
    this.unlocked = result.unlockedIds
      .map(id => itemById(id))
      .filter((item): item is WardrobeItem => !!item);
    this.eventJustEarned = result.eventJustEarned;
    this.eventItem = result.eventId ? itemForEvent(result.eventId) : undefined;
    // Deliberately NOT offered here. The offer is about the moment a child
    // finishes a round; an hour later, on a screen they are being shown
    // because something interrupted them, it is an ambush.
    this.showKeepOffer = false;
    return true;
  }

  /** What to SAY about this round, which is all that is worth keeping. */
  private asSavedResult(): SavedResult {
    return {
      version: RESULT_VERSION,
      savedAt: Date.now(),
      seen: false,
      score: this.score,
      total: this.total,
      correctAnswers: this.correctAnswers,
      percentage: this.percentage,
      previousBest: this.previousBest,
      isPersonalBest: this.isPersonalBest,
      roundsPlayed: this.roundsPlayed,
      xpEarned: this.xpEarned,
      xpAfter: this.progressService.getXp(),
      leveledUp: this.leveledUp,
      unlockedIds: this.unlocked.map(item => item.id),
      ...(this.eventItem && this.eventId ? { eventId: this.eventId } : {}),
      eventJustEarned: this.eventJustEarned
    };
  }

  ngOnDestroy() {
    this.timers.forEach(timer => clearTimeout(timer));
    this.timers = [];
    this.leavePrizeAlone();
  }

  private getStarsEarned(): StarCount {
    return starsFor(this.percentage);
  }

  /** The stars counted in words for a screen reader: "2 / 3 ★" was read "two slash three black star" (2026-12-08). */
  get starsLabel(): string {
    return this.languageService.translate('stars-of-three').replace('{stars}', String(this.starsEarned));
  }

  private prefersReducedMotion(): boolean {
    return typeof window !== 'undefined' && !!window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /**
   * Stars land one by one, then the tiles of what the child did. The order
   * lives in round-card.ts; nothing waits for it, the buttons work at once.
   */
  private celebrate() {
    this.fillLevelBar();
    this.tiles = roundTiles({
      correctAnswers: this.correctAnswers,
      xpEarned: this.xpEarned,
      isPersonalBest: this.isPersonalBest
    });

    const reducedMotion = this.prefersReducedMotion();
    const timeline = revealTimeline(this.starsEarned, this.tiles.length, reducedMotion);
    // A round with no stars is done before the level bar is full, so the glide waits for the bar too
    const landed = Math.max(timeline.done, LEVEL_FILL_STEPS * LEVEL_FILL_STEP_MS);
    this.bringPrizeIntoView(reducedMotion ? 0 : landed + PRIZE_AFTER_REVEAL_MS, reducedMotion ? 'auto' : 'smooth');
    if (timeline.done === 0) {
      this.starsShown = this.starsEarned;
      this.tilesShown = this.tiles.length;
      this.soundService.playRoundDone();
      return;
    }
    // Each star rings as it lands, a step higher than the last, and the
    // round's own tune follows — after no stars too: the work is praised
    // whatever the stars say
    timeline.stars.forEach((at, i) => this.timers.push(window.setTimeout(() => {
      this.starsShown = i + 1;
      this.soundService.playStar(i);
    }, at)));
    const afterStars = timeline.stars.length ? timeline.stars[timeline.stars.length - 1] + ROUND_TUNE_AFTER_STARS_MS : 0;
    // The character hops for joy as the round's tune plays
    this.timers.push(window.setTimeout(() => {
      this.soundService.playRoundDone();
      this.hopping = true;
    }, afterStars));
    timeline.tiles.forEach((at, i) => this.timers.push(window.setTimeout(() => this.tilesShown = i + 1, at)));
  }

  /**
   * Once the stars, the tiles and the level bar have landed, the page glides once, just far enough
   * to show the note of what the round won: on a 320 or 360 phone it sat below the fold, and the
   * sticker of the Pet was never shown to the child who won it (2026-12-04). Under reduced motion
   * it is simply there on the first tick. A child who has touched, scrolled or pressed a key already has the screen where
   * they want it, so then nothing moves. Focus stays where it is; nothing is announced.
   */
  private bringPrizeIntoView(after: number, behavior: ScrollBehavior) {
    if (!this.leveledUp && !(this.eventJustEarned && this.eventItem)) {
      return;
    }
    const glide = window.setTimeout(() => {
      this.leavePrizeAlone();
      this.scrollToPrize(behavior);
    }, after);
    this.timers.push(glide);
    const letGo = () => {
      clearTimeout(glide);
      CHILDS_HAND.forEach(type => window.removeEventListener(type, letGo));
    };
    CHILDS_HAND.forEach(type => window.addEventListener(type, letGo, { passive: true }));
    this.leavePrizeAlone = letGo;
  }

  /** The lower of the level-up and event notes, measured where it is now (round-card.ts). */
  private scrollToPrize(behavior: ScrollBehavior) {
    const page = this.host.nativeElement;
    const heading = page.querySelector('.praise');
    const notes = Array.from(page.querySelectorAll('.level-up, .event-earned'));
    if (!heading || !notes.length) {
      return;
    }
    const noteBottom = Math.max(...notes.map(note => note.getBoundingClientRect().bottom));
    const top = prizeScroll(noteBottom, heading.getBoundingClientRect().top, window.innerHeight);
    if (top > 0) {
      window.scrollBy({ top, behavior });
    }
  }

  /**
   * The setting this round was actually played at, or nothing when it changed
   * part way through. A round that cannot say how hard it was must not be
   * counted as evidence about how hard the next one should be — and the
   * suggestion on the difficulty screen reads exactly this field.
   */
  private difficultyPlayed(): string | undefined {
    try {
      if (localStorage.getItem(EASED_KEY) === 'true') {
        localStorage.removeItem(EASED_KEY);
        return undefined;
      }
      return localStorage.getItem('difficulty') || undefined;
    } catch {
      return undefined;
    }
  }

  private setMessage() {
    this.message = this.languageService.translate(praiseFor(starsFor(this.percentage)));
  }

  /**
   * Finishing a round always pays, so a hard round still moves the bar. A
   * child who is struggling is exactly the one who must not watch the ladder
   * stand still.
   */
  private awardExperience() {
    this.xpEarned = xpForRound(this.correctAnswers, this.total);

    const before = levelProgress(this.progressService.getXp());
    this.progressService.addXp(this.xpEarned);
    this.level = levelProgress(this.progressService.getXp());
    // A new tier can mean a new stage: every screen showing the character
    // should see it grow, not just the dressing-up screen
    this.avatarService.refresh();
    this.leveledUp = this.level.level > before.level;

    // Every level crossed on this round, not just the last — a big round can
    // cross two, and the child earned both.
    this.unlocked = [];
    for (let level = before.level + 1; level <= this.level.level; level++) {
      this.unlocked = this.unlocked.concat(itemsUnlockedAt(level));
    }
    // Written down the moment it is won, because a level can say WHAT a
    // child has but never WHEN they got it
    this.unlocked.forEach(item => this.progressService.keepItem(item.id));

    // Start the bar where the child left it, unless they have just levelled
    // up — then it genuinely starts from the bottom of the new level.
    const startFraction = this.leveledUp ? 0 : before.fraction;
    this.levelFillPercent = Math.round(startFraction * 100);
  }

  private fillLevelBar() {
    const target = Math.round(this.level.fraction * 100);

    if (this.prefersReducedMotion()) {
      this.levelFillPercent = target;
      return;
    }

    const start = this.levelFillPercent;
    for (let step = 1; step <= LEVEL_FILL_STEPS; step++) {
      this.timers.push(window.setTimeout(() => {
        this.levelFillPercent = Math.round(start + ((target - start) * step) / LEVEL_FILL_STEPS);
      }, LEVEL_FILL_STEP_MS * step));
    }
  }

  itemName(item: WardrobeItem): string {
    return this.languageService.translate(('item-' + item.id) as TranslationKeys);
  }

  /** A thing won on its sticker in the level-up note, as its tile on the progress screen shows it. */
  wearing(item: WardrobeItem): Avatar {
    return heroWearing(this.avatar, item);
  }

  /** A pet, a bag or shoes on its sticker: the thing itself (item-icons.ts); '' for what is worn. */
  icon(item: WardrobeItem): string {
    return itemIcon(item);
  }

  /**
   * Finishing a round while an event is on earns its item. Nothing is timed
   * at the child and nothing is taken away later: the event returns next
   * year, so a child who was not here has missed nothing permanent.
   */
  private awardEventItem() {
    const event = activeEvent(new Date());
    if (!event) {
      return;
    }
    this.eventId = event.id;

    this.eventJustEarned = this.progressService.getEarnedEvents().indexOf(event.id) < 0;
    this.progressService.earnEvent(event.id);
    this.eventItem = itemForEvent(event.id);
    // After the item is known, not before: the first draft of this recorded
    // a field that had not been assigned yet and kept nothing at all.
    if (this.eventItem) {
      this.progressService.keepItem(this.eventItem.id);
    }
  }

  private shouldOfferToKeepProgress(): boolean {
    return this.authService.isGuest() &&
      this.roundsPlayed >= ROUNDS_BEFORE_OFFER &&
      !this.offerWasDismissed();
  }

  private offerWasDismissed(): boolean {
    try {
      return localStorage.getItem(OFFER_DISMISSED_KEY) === 'true';
    } catch {
      return false;
    }
  }

  createAccount() {
    this.router.navigate(['/login'], { queryParams: { create: 1 } });
  }

  /**
   * Asked once and turned down is an answer. The header keeps a "Sign in"
   * button, so the way back is never hidden — it just stops being pushed.
   */
  dismissKeepOffer() {
    this.showKeepOffer = false;
    try {
      localStorage.setItem(OFFER_DISMISSED_KEY, 'true');
    } catch {
      // If the choice cannot be remembered, the offer reappearing is the
      // lesser harm against failing the screen outright
    }
  }

  seeProgress() {
    this.router.navigate(['/progress']);
  }

  /** The bonus game this round earned, while it has not been played. */
  get bonusReady(): boolean {
    return this.progressService.hasBonus();
  }

  /** Which of the three games it is: picked at random as the round earned it (bonus-games.ts). */
  get bonusIcon(): string {
    return BONUS_ICONS[this.progressService.bonusGame() || 'pong'];
  }

  get bonusName(): string {
    return this.languageService.translate(BONUS_NAMES[this.progressService.bonusGame() || 'pong']);
  }

  /**
   * Off to the bonus game. The round's score is let go first: it has been
   * banked, and a score still standing would be banked AGAIN by the next
   * visit to this screen.
   */
  openBonus() {
    this.scoreService.resetScore();
    this.router.navigate([BONUS_ROUTES[this.progressService.bonusGame() || 'pong']]);
  }

  /** True when this round handed something over that can actually be worn. */
  get justEarnedSomething(): boolean {
    return this.unlocked.length > 0 || this.eventJustEarned;
  }

  /** What this round handed over, to try on: the first thing unlocked, or the event's prize. */
  get newThing(): WardrobeItem | undefined {
    return this.unlocked[0] || (this.eventJustEarned ? this.eventItem : undefined);
  }

  /**
   * The character on "Put it on", already wearing what was just won: the cap on their head before
   * the button is pressed. It was the character as it was, and "Je hebt verdiend: Pet" only words
   * (2026-12-01). The wardrobe is the kid hero's, as on the progress screen.
   */
  get tryOn(): Avatar {
    const item = this.newThing;
    return item && !itemIcon(item) ? heroWearing(this.avatar, item) : this.avatar;
  }

  /** A pet, a bag or shoes is hardly seen on a 32px head and shoulders: the thing itself instead. */
  get tryOnIcon(): string {
    return itemIcon(this.newThing);
  }

  seeCharacter() {
    this.router.navigate(['/avatar']);
  }

  playAgain() {
    this.scoreService.resetScore();
    // Read and done with: a child choosing to play again has had their
    // closure, and nothing should offer this round back to them
    this.progressService.clearResult();
    // Clear the stored grade and difficulty to force new selection
    localStorage.removeItem('grade');
    localStorage.removeItem('difficulty');
    this.router.navigate(['/grade']);
  }
}
