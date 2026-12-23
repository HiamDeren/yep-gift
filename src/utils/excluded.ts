import type { DrawHistoryItem } from '../types';

/**
 * Numbers taken out of the draw because their owner came up to give a "free" gift.
 * Derived from the history, so undoing that turn puts the number back.
 */
export const excludedNumbers = (history: DrawHistoryItem[]): Set<number> =>
  new Set(
    history.flatMap((h) => (h.giverType === 'free' && h.giverNumber !== null ? [h.giverNumber] : []))
  );
