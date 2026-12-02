import { Avatar, NO_ITEM, WardrobeItem } from './avatar-model';

/**
 * What an item looks like where the character is a head and shoulders, or
 * flat: the dressing-up screen's swatches and the scrapbook. A pet sits
 * beside the stand, a backpack or cape is on the back, and shoes are below
 * the frame, so a picture of the character looks much the same with one as
 * without; the thing is shown by itself instead.
 */
export const ITEM_ICONS: { [id: string]: string } = {
  [NO_ITEM]: '○',
  kitten: '🐱',
  puppy: '🐶',
  dragon: '🐲',
  backpack: '🎒',
  cape: '🦸',
  'high-tops': '👟',
  boots: '🥾',
  'light-up': '✨'
};

/** The slots whose items are shown by an icon rather than worn by the character. */
export const ICON_SLOTS = ['pet', 'back', 'shoes'];

/** The icon for an item in one of those slots (each has its own), or '' for anything the character is shown wearing. */
export function itemIcon(item: WardrobeItem | undefined): string {
  return item && ICON_SLOTS.indexOf(item.slot) >= 0 ? ITEM_ICONS[item.id] : '';
}

/**
 * The kid hero with the child's own face, wearing the thing: the wardrobe is the kid's, whatever
 * character plays. One picture of a thing won, wherever it is shown: its tile on the progress
 * screen, and its sticker and "Put it on" on the result screen (2026-12-02).
 */
export function heroWearing(avatar: Avatar, item: WardrobeItem): Avatar {
  return { ...avatar, family: 'kid', [item.slot]: item.id } as Avatar;
}
