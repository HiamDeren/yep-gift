import { useState } from 'react';
import { Undo2 } from 'lucide-react';
import type { DrawHistoryItem, User } from '../types';
import { Dialog } from './Dialog';

export function HistoryDialog({
  history,
  users,
  onUndo,
  onClose,
}: {
  history: DrawHistoryItem[];
  users: User[];
  onUndo: (historyId: string) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const numberOf = new Map(users.map((u) => [u.id, u.rowNumber]));
  const q = search.trim().toLowerCase();
  const items = history.filter(
    (h) =>
      !q ||
      h.recipientName.toLowerCase().includes(q) ||
      h.giverName.toLowerCase().includes(q) ||
      String(h.giftNumber).includes(q) ||
      String(numberOf.get(h.recipientId) ?? '').includes(q) ||
      String(h.giverNumber ?? '').includes(q)
  );

  return (
    <Dialog title={`Đã trao ${history.length} phần quà`} onClose={onClose}>
      <input
        type="search"
        className="input"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Tìm lượt đã trao"
        placeholder="Tìm số, người nhận hoặc người trao"
      />
      {items.length === 0 ? (
        <p className="py-10 text-center text-ink-muted">
          {history.length === 0 ? 'Chưa trao phần quà nào.' : 'Không tìm thấy lượt nào.'}
        </p>
      ) : (
        <ul className="mt-3">
          {items.map((h) => (
            <li key={h.id} className="flex items-center gap-4 border-b border-line py-2">
              <span className="w-14 flex-none font-display text-[22px] text-stage">
                {numberOf.get(h.recipientId)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{h.recipientName}</span>
                <span className="block text-sm text-ink-muted">
                  Quà số {h.giftNumber}.{' '}
                  {h.giverType === 'assigned' ? `Người trao: ${h.giverName}` : h.giverName}
                  {h.giverNumber !== null && `, số ${h.giverNumber}`}
                </span>
              </span>
              <button type="button" className="btn btn-line" onClick={() => onUndo(h.id)}>
                <Undo2 />
                Hoàn tác
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
