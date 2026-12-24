import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ApiResult } from '../utils/storage';
import { Dialog } from './Dialog';

/** Asks for the Setup password: anyone with the link can open the draw page. */
export function ResetDialog({
  drawnCount,
  onReset,
  onClose,
}: {
  drawnCount: number;
  onReset: (password: string) => Promise<ApiResult>;
  onClose: () => void;
}) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Opening a dialog focuses its close button, so this has to come after.
  useEffect(() => inputRef.current?.focus(), []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSending) return;
    setIsSending(true);
    const result = await onReset(password);
    setIsSending(false);
    if (result.ok) {
      onClose();
      return;
    }
    setPassword('');
    setError(result.error ?? 'Không đặt lại được.');
    inputRef.current?.focus();
  };

  return (
    <Dialog title="Đặt lại tất cả về Chưa trao?" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <p>
          {drawnCount} lượt đã trao sẽ bị xóa và quay lại từ đầu. Danh sách người, quà và các cặp cố
          định giữ nguyên. Bản sao lưu được tải về máy này.
        </p>
        <label className="field mt-5 block">
          <span>Mật khẩu Setup</span>
          <input
            ref={inputRef}
            type="password"
            inputMode="numeric"
            autoComplete="off"
            required
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={error !== ''}
            aria-describedby="reset-error"
          />
        </label>
        <p id="reset-error" role="alert" className="error empty:hidden">
          {error}
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" className="btn btn-line" onClick={onClose}>
            Không, giữ nguyên
          </button>
          <button type="submit" className="btn btn-danger" disabled={isSending}>
            {isSending ? 'Đang đặt lại…' : 'Đặt lại tất cả'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
