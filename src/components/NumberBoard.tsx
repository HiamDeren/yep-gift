import type { CSSProperties, RefObject } from 'react';
import type { User } from '../types';

/** Lô tô board of people: shows who has a gift and lets the host open a number directly. */
export function NumberBoard({
  boardRef,
  users,
  open,
  received,
  disabled,
  onOpen,
}: {
  /** Lets a spin light up squares, found by `data-user`. */
  boardRef: RefObject<HTMLDivElement | null>;
  users: User[];
  /** Ids of the people who can be drawn in this round. */
  open: Set<string>;
  received: Map<string, number>;
  disabled: boolean;
  onOpen: (user: User) => void;
}) {
  const sorted = [...users].sort((a, b) => a.rowNumber - b.rowNumber);
  const columns = Math.min(14, Math.max(7, Math.ceil(Math.sqrt(users.length * 1.1))));

  return (
    <div
      ref={boardRef}
      className="board [--cols:7] lg:[--cols:var(--wide-cols)]"
      style={{ '--wide-cols': columns } as CSSProperties}
      role="group"
      aria-label="Bảng số của mọi người"
    >
      {sorted.map((u) => {
        const isOpen = open.has(u.id);
        const count = received.get(u.id) ?? 0;
        return (
          <button
            key={u.id}
            type="button"
            data-user={u.id}
            title={u.name}
            disabled={!isOpen || disabled}
            onClick={() => onOpen(u)}
            className={`cell ${isOpen ? '' : count > 0 ? 'cell-done' : 'cell-none'}`}
            aria-label={
              isOpen
                ? `Mở số ${u.rowNumber}, ${u.name}`
                : `Số ${u.rowNumber}, ${u.name}, ${count > 0 ? `đã nhận ${count} phần` : 'không còn quà để nhận'}`
            }
          >
            {u.rowNumber}
          </button>
        );
      })}
    </div>
  );
}
