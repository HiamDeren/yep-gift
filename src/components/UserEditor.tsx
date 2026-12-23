import { useState } from 'react';
import type { User } from '../types';
import { EditorPanel } from './EditorPanel';

export function UserEditor({
  user,
  isNew,
  users,
  onSave,
  onDelete,
  onClose,
}: {
  user: User;
  isNew: boolean;
  users: User[];
  onSave: (user: User) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState(user);
  const [error, setError] = useState('');
  const patch = (changes: Partial<User>) => setForm((f) => ({ ...f, ...changes }));

  const handleSubmit = () => {
    const name = form.name.trim();
    if (!name) {
      setError('Nhập họ tên trước khi lưu.');
      return;
    }
    const owner = users.find((u) => u.rowNumber === form.rowNumber && u.id !== form.id);
    if (owner) {
      setError(`Số ${form.rowNumber} là của ${owner.name}. Chọn số khác nhé.`);
      return;
    }
    onSave({
      ...form,
      name,
      adminRole: form.isAdmin ? form.adminRole?.trim() || 'BTC' : undefined,
    });
  };

  return (
    <EditorPanel
      title={isNew ? 'Thêm người' : 'Sửa người chơi'}
      error={error}
      deleteLabel="Xóa người"
      onSubmit={handleSubmit}
      onDelete={isNew ? undefined : onDelete}
      onClose={onClose}
    >
      <label className="field">
        <span>Họ và tên</span>
        <input
          required
          className="input"
          value={form.name}
          onChange={(e) => patch({ name: e.target.value })}
        />
      </label>
      <label className="field">
        <span>Số trên bảng</span>
        <input
          type="number"
          min={1}
          required
          className="input"
          value={form.rowNumber || ''}
          onChange={(e) => patch({ rowNumber: Number(e.target.value) })}
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={form.isAdmin}
          onChange={(e) => patch({ isAdmin: e.target.checked })}
        />
        Thuộc Ban Tổ Chức
      </label>
      {form.isAdmin && (
        <label className="field">
          <span>Vai trò</span>
          <input
            className="input"
            value={form.adminRole ?? ''}
            onChange={(e) => patch({ adminRole: e.target.value })}
          />
        </label>
      )}
    </EditorPanel>
  );
}
