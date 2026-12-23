import { useMemo, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import type { GameState } from '../types';
import {
  type ImportMode,
  type ImportRole,
  type ParsedFile,
  planImport,
  readPeopleFile,
} from '../utils/importPeople';
import { Dialog } from './Dialog';

const MAX_ERRORS_SHOWN = 8;

export function ImportPeopleDialog({
  state,
  onImport,
  onClose,
}: {
  state: GameState;
  onImport: (changes: Partial<GameState>) => void;
  onClose: () => void;
}) {
  const [fileName, setFileName] = useState('');
  const [parsed, setParsed] = useState<ParsedFile | null>(null);
  const [role, setRole] = useState<ImportRole>('giver');
  const [mode, setMode] = useState<ImportMode>('merge');

  const plan = useMemo(
    () => (parsed && parsed.errors.length === 0 ? planImport(state, parsed.people, mode, role) : null),
    [parsed, state, mode, role]
  );
  const errors = parsed?.errors.length ? parsed.errors : (plan?.errors ?? []);
  const giftCount = parsed?.people.reduce((sum, p) => sum + p.numbers.length, 0) ?? 0;

  const handleFile = async (file: File) => {
    setParsed(null);
    setFileName(file.name);
    setParsed(await readPeopleFile(file));
  };

  const changes = plan
    ? [
        [plan.newUsers, 'người mới'],
        [plan.newGifts, 'số quà mới'],
        [plan.movedGifts, role === 'giver' ? 'số quà đổi người tặng' : 'số quà đổi người nhận'],
        [plan.lostPairs, 'cặp chuyển thành người nhận ngẫu nhiên'],
        [plan.removedUsers, 'người bị bỏ khỏi danh sách'],
        [plan.removedGifts, 'số quà bị xóa'],
        [plan.removedDraws, 'lượt đã trao bị xóa'],
      ].filter(([count]) => count !== 0)
    : [];

  return (
    <Dialog title="Tải danh sách lên" onClose={onClose}>
      <p>
        File Excel (.xlsx) hoặc CSV gồm ba cột: <b>Họ và tên</b>, <b>Số lượng quà</b> và{' '}
        <b>Số quà</b>. Người có nhiều quà thì ghi các số cách nhau bằng dấu chấm phẩy, ví dụ 12; 45.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <label
          className={`btn focus-within:outline-3 focus-within:outline-offset-3 ${parsed ? 'btn-line' : 'btn-red'}`}
        >
          <Upload />
          {parsed ? 'Chọn file khác' : 'Chọn file'}
          <input
            type="file"
            accept=".xlsx,.csv,.tsv,.txt"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) handleFile(file);
            }}
          />
        </label>
        <a className="btn btn-line" href="/mau-danh-sach.xlsx" download>
          <Download />
          Tải file mẫu
        </a>
      </div>

      {fileName && !parsed && <p className="mt-5">Đang đọc {fileName}…</p>}

      {parsed && parsed.errors.length === 0 && (
        <>
          <p className="mt-5 font-semibold">
            {fileName}: {parsed.people.length} người, {giftCount} số quà
          </p>
          <ul className="mt-2 max-h-52 overflow-y-auto rounded-md border border-line" tabIndex={0}>
            {parsed.people.map((p) => (
              <li
                key={p.name}
                className="flex justify-between gap-4 border-b border-line px-4 py-2 last:border-0"
              >
                <span>{p.name}</span>
                {p.numbers.length > 0 ? (
                  <span className="text-right font-display text-stage">{p.numbers.join(', ')}</span>
                ) : (
                  <span className="text-ink-muted">Không ghi số quà</span>
                )}
              </li>
            ))}
          </ul>

          <fieldset className="field mt-5">
            <legend>Số quà trong file là</legend>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="chip"
                aria-pressed={role === 'giver'}
                onClick={() => setRole('giver')}
              >
                Quà người đó chuẩn bị
              </button>
              <button
                type="button"
                className="chip"
                aria-pressed={role === 'recipient'}
                onClick={() => setRole('recipient')}
              >
                Quà dành cho người đó
              </button>
            </div>
          </fieldset>
          <fieldset className="field mt-5">
            <legend>Cách nhập</legend>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="chip"
                aria-pressed={mode === 'merge'}
                onClick={() => setMode('merge')}
              >
                Thêm vào danh sách
              </button>
              <button
                type="button"
                className="chip"
                aria-pressed={mode === 'replace'}
                onClick={() => setMode('replace')}
              >
                Thay toàn bộ
              </button>
            </div>
          </fieldset>
          <p className="mt-3 text-sm text-ink-muted">
            {mode === 'merge'
              ? `Người và số quà không có trong file được giữ nguyên. ${
                  role === 'giver'
                    ? 'Quà mới có người nhận ngẫu nhiên, quà đã ghi sẵn người nhận thì giữ nguyên cặp.'
                    : 'Quà đã có thì giữ nguyên người trao.'
                }`
              : `Bắt đầu lại từ file này: mọi quà, cặp ghi sẵn và lượt đã trao hiện có bị xóa. ${
                  role === 'giver'
                    ? 'Mọi quà có người nhận ngẫu nhiên.'
                    : 'Mọi quà được trao tự do.'
                }`}
          </p>
        </>
      )}

      {errors.length > 0 && (
        <div role="alert" className="mt-5">
          <p className="error">Sửa {errors.length} lỗi sau trong file rồi chọn lại:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {errors.slice(0, MAX_ERRORS_SHOWN).map((e) => (
              <li key={e}>{e}</li>
            ))}
            {errors.length > MAX_ERRORS_SHOWN && (
              <li>Và {errors.length - MAX_ERRORS_SHOWN} lỗi khác.</li>
            )}
          </ul>
          {parsed?.hint && <p className="mt-3 text-sm text-ink-muted">{parsed.hint}</p>}
        </div>
      )}

      {plan && errors.length === 0 && (
        <>
          <p className="mt-4 font-semibold">
            {changes.length > 0
              ? `Thay đổi: ${changes.map(([count, label]) => `${count} ${label}`).join(', ')}.`
              : 'Danh sách hiện tại đã giống file này.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
            <button type="button" className="btn btn-line" onClick={onClose}>
              Không nhập
            </button>
            <button
              type="button"
              className={`btn ${mode === 'replace' ? 'btn-danger' : 'btn-red'}`}
              onClick={() => {
                onImport(plan.next);
                onClose();
              }}
            >
              {mode === 'replace' ? 'Thay toàn bộ danh sách' : 'Thêm vào danh sách'}
            </button>
          </div>
          <p className="mt-3 text-right text-sm text-ink-muted">
            Bản sao lưu của danh sách hiện tại được tải về máy trước.
          </p>
        </>
      )}
    </Dialog>
  );
}
