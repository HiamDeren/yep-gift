import type { GameState, User } from '../types';

const collator = new Intl.Collator('vi');

/** "Nguyễn Thị Minh Trang (Nancy)" sorts under "Trang", the way Vietnamese lists do. */
const sortKey = (name: string) => {
  const words = name.replace(/\(.*?\)/g, ' ').trim().split(/\s+/);
  return { given: words.at(-1) ?? '', full: words.join(' ') };
};

/** Numbers everyone from 1 in name order. */
export function numberByName(users: User[]): User[] {
  return users
    .map((user) => ({ user, key: sortKey(user.name) }))
    .sort(
      (a, b) =>
        collator.compare(a.key.given, b.key.given) ||
        collator.compare(a.key.full, b.key.full) ||
        collator.compare(a.user.name, b.user.name)
    )
    .map(({ user }, i) => ({ ...user, rowNumber: i + 1 }));
}

/**
 * Lists made before the draw was by person: every gift there names a recipient. Only gifts with a
 * set giver are real pairs, so the others become random. Old turns followed other rules and go.
 */
export function upgradeState(old: GameState): GameState {
  return {
    ...old,
    version: 2,
    users: numberByName(old.users),
    gifts: old.gifts.map((g) => ({
      ...g,
      recipientId: g.giverType === 'assigned' ? g.recipientId : null,
      drawn: false,
      drawnAt: undefined,
      actualGiverName: undefined,
    })),
    history: [],
  };
}
