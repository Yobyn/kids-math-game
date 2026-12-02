import { Avatar, NO_ITEM, WARDROBE, defaultAvatar, findItem } from './avatar-model';
import { ICON_SLOTS, ITEM_ICONS, heroWearing, itemIcon } from './item-icons';

describe('item icons', () => {
  it('gives every pet, everything for the back and every pair of shoes an icon of its own', () => {
    const shown = WARDROBE.filter(item => ICON_SLOTS.indexOf(item.slot) >= 0 && item.id !== NO_ITEM);
    expect(shown.length).toBe(8);
    const icons = shown.map(item => itemIcon(item));
    icons.forEach(icon => expect(icon.length).toBeGreaterThan(0));
    expect(new Set(icons).size).toBe(icons.length);
    // And "nothing" has one too, in each of those rows
    ICON_SLOTS.forEach(slot => expect(itemIcon(findItem(slot as any, NO_ITEM))).toBe(ITEM_ICONS[NO_ITEM]));
  });

  it('gives nothing an icon that the character is shown wearing', () => {
    expect(itemIcon(findItem('hat', 'crown'))).toBe('');
    expect(itemIcon(findItem('top', 'hoodie'))).toBe('');
    expect(itemIcon(undefined)).toBe('');
  });

  it('puts a thing won on the kid hero with the face of the child, and leaves the character itself as it is', () => {
    const child: Avatar = { ...defaultAvatar(), family: 'robot' };
    const worn = heroWearing(child, findItem('hat', 'cap')!);
    expect(worn.family).toBe('kid');
    expect(worn.hat).toBe('cap');
    expect(worn.skin).toBe(child.skin);
    expect(child.family).toBe('robot');
    expect(child.hat).not.toBe('cap');
  });
});
