import type { GameState, GiftEntry, User } from '../types';

/*
 * The rules of the draw, all in this file:
 *  1. A gift set for someone (a pair) only ever goes to that person.
 *  2. The other gifts are random, but never go to the person who prepared them.
 *  3. Each round draws among the people who have received the fewest gifts, so nobody gets a
 *     second one while someone who can still receive has none.
 *  4. Going up to give never affects receiving.
 */

/** Who gives a "free" gift: a person picked by the app. */
export interface FreeGiver {
  userId: string;
  name: string;
  number: number;
}

export interface Round {
  /** 1 while people are getting their first gift, 2 for their second, and so on. */
  number: number;
  /** Who can be drawn now. */
  people: User[];
}

export function randomItem<T>(items: T[]): T {
  const [random] = crypto.getRandomValues(new Uint32Array(1));
  return items[random % items.length];
}

/** Gifts already received, by person. */
export function receivedCounts({ history }: GameState): Map<string, number> {
  const counts = new Map<string, number>();
  for (const h of history) counts.set(h.recipientId, (counts.get(h.recipientId) ?? 0) + 1);
  return counts;
}

/** What this person can receive now. Their own pairs come first and save the random gifts for others. */
function giftsFor(gifts: GiftEntry[], userId: string): GiftEntry[] {
  const open = gifts.filter((g) => !g.drawn);
  const paired = open.filter((g) => g.recipientId === userId);
  return paired.length > 0
    ? paired
    : open.filter((g) => g.recipientId === null && g.giverId !== userId);
}

export function currentRound(state: GameState): Round {
  const counts = receivedCounts(state);
  const able = state.users.filter((u) => giftsFor(state.gifts, u.id).length > 0);
  const fewest = Math.min(...able.map((u) => counts.get(u.id) ?? 0));
  return {
    number: able.length > 0 ? fewest + 1 : 0,
    people: able.filter((u) => (counts.get(u.id) ?? 0) === fewest),
  };
}

export function pickGift(state: GameState, user: User): GiftEntry | null {
  const options = giftsFor(state.gifts, user.id);
  if (options.length === 0) return null;
  // Do not leave someone in this round with nothing but gifts they prepared themselves.
  const waiting = currentRound(state).people.filter((u) => u.id !== user.id);
  const safe = options.filter((gift) => {
    const rest = state.gifts.map((g) => (g.id === gift.id ? { ...g, drawn: true } : g));
    const left = rest.filter((g) => !g.drawn && g.recipientId === null);
    // Only possible when every random gift left was prepared by one person.
    const only = left.length > 0 && left.every((g) => g.giverId === left[0].giverId) && left[0].giverId;
    return !only || !waiting.some((u) => u.id === only && giftsFor(rest, u.id).length === 0);
  });
  return randomItem(safe.length > 0 ? safe : options);
}

/**
 * Who can be picked to give a "free" gift: everyone but the recipient, limited to those who go up
 * the fewest times, counting the gifts already set to be given by them.
 */
export function giverCandidates(
  { users, gifts, history }: GameState,
  recipientId: string,
  exceptUserId?: string
): FreeGiver[] {
  const idOf = new Map(users.map((u) => [u.rowNumber, u.id]));
  const turns = new Map<string, number>();
  const count = (userId: string | null | undefined) => {
    if (userId) turns.set(userId, (turns.get(userId) ?? 0) + 1);
  };
  for (const g of gifts) if (g.giverType === 'assigned') count(g.giverId);
  for (const h of history) if (h.giverType === 'free') count(idOf.get(h.giverNumber ?? NaN));

  const candidates = users.filter((u) => u.id !== recipientId && u.id !== exceptUserId);
  const fewest = Math.min(...candidates.map((u) => turns.get(u.id) ?? 0));
  return candidates
    .filter((u) => (turns.get(u.id) ?? 0) === fewest)
    .map((u) => ({ userId: u.id, name: u.name, number: u.rowNumber }));
}

/**
 * Random gifts minus the people who have no pair and so depend on them.
 * Below zero, that many people go home with nothing; above zero there is a second round.
 */
export function spareGifts({ users, gifts }: Pick<GameState, 'users' | 'gifts'>): number {
  const paired = new Set(gifts.map((g) => g.recipientId));
  const random = gifts.filter((g) => g.recipientId === null).length;
  return random - users.filter((u) => !paired.has(u.id)).length;
}
