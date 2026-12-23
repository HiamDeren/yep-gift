import { useEffect, useRef, useState } from 'react';
import { ArrowDownAZ, ChevronDown, Download, ListRestart, RotateCcw, Upload } from 'lucide-react';

/** Backups plus the actions that affect everything, kept away from the everyday buttons. */
export function DataMenu({
  footnote,
  onExport,
  onImport,
  onRenumber,
  onResetDraws,
  onRestoreDefaults,
}: {
  footnote: string;
  onExport: () => void;
  onImport: (file: File) => void;
  onRenumber: () => void;
  onResetDraws: () => void;
  onRestoreDefaults: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const run = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        className="btn btn-line"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        Dữ liệu
        <ChevronDown />
      </button>
      {open && (
        <div className="menu">
          <button type="button" className="menu-item" onClick={run(onExport)}>
            <Download />
            Tải bản sao lưu
          </button>
          <label className="menu-item cursor-pointer">
            <Upload />
            Nhập từ file sao lưu
            <input
              type="file"
              accept="application/json"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                setOpen(false);
                if (file) onImport(file);
              }}
            />
          </label>
          <button type="button" className="menu-item" onClick={run(onRenumber)}>
            <ArrowDownAZ />
            <span>
              Đánh số lại theo tên
              <small>Số của mọi người có thể đổi</small>
            </span>
          </button>
          <hr className="mx-3 my-2 border-line" />
          <button type="button" className="menu-item text-danger" onClick={run(onResetDraws)}>
            <RotateCcw />
            <span>
              Đặt lại lượt quay
              <small>Mọi quà trở về Chưa trao</small>
            </span>
          </button>
          <button type="button" className="menu-item text-danger" onClick={run(onRestoreDefaults)}>
            <ListRestart />
            <span>
              Khôi phục danh sách gốc
              <small>Xóa hết chỉnh sửa trên web</small>
            </span>
          </button>
          <p className="px-3 pt-3 pb-1 text-sm text-ink-muted">{footnote}</p>
        </div>
      )}
    </div>
  );
}
