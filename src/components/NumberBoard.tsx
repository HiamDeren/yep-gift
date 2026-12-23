import type { CSSProperties } from 'react';
import type { GiftEntry } from '../types';

/** Lô tô board: shows progress and lets the host open a number directly. */
export function NumberBoard({
  gifts,
  excluded,
  disabled,
  onOpen,
}: {
  gifts: GiftEntry[];
  /** Numbers whose owner already came up to give a free gift. */
  excluded: Set<number>;
  disabled: boolean;
  onOpen: (gift: GiftEntry) => void;
}) {
  const sorted = [...gifts].sort((a, b) => a.giftNumber - b.giftNumber);
  const columns = Math.min(14, Math.max(7, Math.ceil(Math.sqrt(gifts.length * 1.1))));

  return (
    <div
      className="board [--cols:7] lg:[--cols:var(--wide-cols)]"
      style={{ '--wide-cols': columns } as CSSProperties}
      role="group"
      aria-label="Bảng số quà"
    >
      {sorted.map((g) => {
        const isOut = !g.drawn && excluded.has(g.giftNumber);
        return (
          <button
            key={g.id}
            type="button"
            disabled={g.drawn || isOut || disabled}
            onClick={() => onOpen(g)}
            className={`cell ${g.drawn ? 'cell-done' : isOut ? 'cell-out' : ''}`}
            aria-label={
              g.drawn
                ? `Số ${g.giftNumber}, đã trao`
                : isOut
                  ? `Số ${g.giftNumber}, đã loại`
                  : `Mở số ${g.giftNumber}`
            }
          >
            {g.giftNumber}
          </button>
        );
      })}
    </div>
  );
}
