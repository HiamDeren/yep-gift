import { useState } from 'react';
import type { GiftEntry, User } from '../types';
import { EditorPanel } from './EditorPanel';

export function GiftEditor({
  gift,
  isNew,
  users,
  gifts,
  onSave,
  onDelete,
  onClose,
}: {
  gift: GiftEntry;
  isNew: boolean;
  users: User[];
  gifts: GiftEntry[];
  onSave: (gift: GiftEntry) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState(gift);
  const [error, setError] = useState('');
  const patch = (changes: Partial<GiftEntry>) => setForm((f) => ({ ...f, ...changes }));
  const isFree = form.giverType === 'free';

  const handleSubmit = () => {
    if (gifts.some((g) => g.giftNumber === form.giftNumber && g.id !== form.id)) {
      setError(`Số ${form.giftNumber} đã có rồi. Chọn số khác nhé.`);
      return;
    }
    onSave({
      ...form,
      giverId: isFree ? null : (form.giverId ?? null),
      giverName: isFree ? 'Tự do' : form.giverName.trim(),
      giverNumber: isFree ? null : form.giverNumber,
      note: form.note?.trim() || undefined,
    });
  };

  return (
    <EditorPanel
      title={isNew ? 'Thêm quà' : `Sửa quà số ${gift.giftNumber}`}
      error={error}
      deleteLabel="Xóa quà"
      onSubmit={handleSubmit}
      onDelete={isNew ? undefined : onDelete}
      onClose={onClose}
    >
      <label className="field">
        <span>Số quà</span>
        <input
          type="number"
          min={1}
          required
          className="input"
          value={form.giftNumber || ''}
          onChange={(e) => patch({ giftNumber: Number(e.target.value) })}
        />
      </label>

      <label className="field">
        <span>Người nhận</span>
        <select
          required
          className="input"
          value={form.recipientId}
          onChange={(e) => patch({ recipientId: e.target.value })}
        >
          <option value="" disabled>
            Chọn người nhận
          </option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
      </label>

      <fieldset className="field">
        <legend>Cách trao</legend>
        <div className="flex gap-2">
          <button
            type="button"
            className="chip"
            aria-pressed={!isFree}
            onClick={() =>
              patch({ giverType: 'assigned', giverName: isFree ? '' : form.giverName })
            }
          >
            Có người trao
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={isFree}
            onClick={() => patch({ giverType: 'free' })}
          >
            Tự do
          </button>
        </div>
      </fieldset>

      {!isFree && (
        <>
          <label className="field">
            <span>Người trao</span>
            <select
              className="input"
              value={form.giverId ?? ''}
              onChange={(e) => {
                const giver = users.find((u) => u.id === e.target.value);
                patch({ giverId: giver?.id ?? null, giverName: giver?.name ?? form.giverName });
              }}
            >
              <option value="">Không có trong danh sách</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-[1fr_96px] gap-3">
            <label className="field">
              <span>Tên hiện trên vé</span>
              <input
                required
                className="input"
                value={form.giverName}
                onChange={(e) => patch({ giverName: e.target.value })}
              />
            </label>
            <label className="field">
              <span>Số</span>
              <input
                type="number"
                min={1}
                className="input"
                value={form.giverNumber ?? ''}
                onChange={(e) =>
                  patch({ giverNumber: e.target.value ? Number(e.target.value) : null })
                }
              />
            </label>
          </div>
        </>
      )}

      <label className="field">
        <span>Ghi chú</span>
        <input
          className="input"
          value={form.note ?? ''}
          onChange={(e) => patch({ note: e.target.value })}
        />
      </label>

      <label className="check">
        <input
          type="checkbox"
          checked={form.drawn}
          onChange={(e) => patch({ drawn: e.target.checked })}
        />
        Đã trao quà này
      </label>
    </EditorPanel>
  );
}
