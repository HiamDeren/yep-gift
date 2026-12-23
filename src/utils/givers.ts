import type { GameState, GiftEntry, User } from '../types';

/** Who gives a "free" gift: a person picked by the app, with one of their own numbers. */
export interface FreeGiver {
  userId: string;
  name: string;
  number: number;
}

/**
 * The people who can be picked to give this gift: everyone with a number, except the recipient.
 * Only those who go up the fewest times are returned, counting the gifts already set to be given
 * by them, so nobody is called twice while others have not been called at all.
 * Giving never affects receiving: a giver's own numbers stay in the draw.
 */
export function giverCandidates(
  { users, gifts, history }: GameState,
  gift: GiftEntry,
  exceptUserId?: string
): FreeGiver[] {
  const ownerOf = new Map(gifts.map((g) => [g.giftNumber, g.recipientId]));
  const firstNumber = new Map<string, number>();
  for (const g of gifts) {
    firstNumber.set(g.recipientId, Math.min(g.giftNumber, firstNumber.get(g.recipientId) ?? Infinity));
  }

  const turns = new Map<string, number>();
  const count = (userId: string | null | undefined) => {
    if (userId) turns.set(userId, (turns.get(userId) ?? 0) + 1);
  };
  for (const g of gifts) {
    if (g.giverType === 'assigned') count(g.giverId ?? ownerOf.get(g.giverNumber ?? NaN));
  }
  for (const h of history) {
    if (h.giverType === 'free') count(ownerOf.get(h.giverNumber ?? NaN));
  }

  const candidates = users.flatMap((u: User) => {
    const number = firstNumber.get(u.id);
    return number === undefined || u.id === gift.recipientId || u.id === exceptUserId
      ? []
      : [{ userId: u.id, name: u.name, number }];
  });
  const fewest = Math.min(...candidates.map((c) => turns.get(c.userId) ?? 0));
  return candidates.filter((c) => (turns.get(c.userId) ?? 0) === fewest);
}
