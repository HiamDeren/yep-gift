import { useEffect, type FormEvent, type ReactNode } from 'react';
import { Trash2, X } from 'lucide-react';

/** Side panel for adding or editing one row; it covers the screen on phones. */
export function EditorPanel({
  title,
  error,
  deleteLabel,
  onSubmit,
  onDelete,
  onClose,
  children,
}: {
  title: string;
  error: string;
  deleteLabel: string;
  onSubmit: () => void;
  /** Omitted for a new row, which has nothing to delete yet. */
  onDelete?: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <form onSubmit={handleSubmit} className="editor" aria-label={title}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[22px] leading-tight font-extrabold">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Đóng" className="p-2.5">
          <X />
        </button>
      </div>
      {children}
      <div className="editor-actions">
        <p role="alert" className="error mb-3 empty:hidden">
          {error}
        </p>
        <div className="flex gap-3">
          <button type="submit" className="btn btn-red min-h-13 flex-1">
            Lưu
          </button>
          {onDelete && (
            <button type="button" className="btn btn-danger min-h-13" onClick={onDelete}>
              <Trash2 />
              {deleteLabel}
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
