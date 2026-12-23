import type { DrawHistoryItem } from '../types';

/**
 * Numbers taken out of the draw because their owner has come up to give a gift.
 * Derived from the history, so undoing that turn puts the number back.
 */
export const excludedNumbers = (history: DrawHistoryItem[]): Set<number> =>
  new Set(history.flatMap((h) => (h.giverNumber === null ? [] : [h.giverNumber])));
