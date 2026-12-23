import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Edit3,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import type { AdminUser, GameState, GiverType, Participant } from '../types';
import { createInitialState } from '../utils/storage';

interface SetupPageProps {
  state: GameState;
  currentAdmin: AdminUser | null;
  onLogin: (admin: AdminUser) => void;
  onLogout: () => void;
  onUpdateState: (next: GameState) => void;
}

type FilterType = 'all' | 'eligible' | 'excluded' | 'free' | 'assigned' | 'duplicate' | 'drawn';

export function SetupPage({
  state,
  currentAdmin,
  onLogin,
  onLogout,
  onUpdateState,
}: SetupPageProps) {
  const [selectedAdminId, setSelectedAdminId] = useState<string>(state.admins[0]?.id ?? '');
  const [pinInput, setPinInput] = useState('');
  const [loginError, setLoginError] = useState('');

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [editing, setEditing] = useState<Participant | null>(null);
  const [isNewModal, setIsNewModal] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);

  // Detect duplicate gift numbers among active participants
  const duplicateNumbers = useMemo(() => {
    const counts = new Map<number, number>();
    for (const p of state.participants) {
      if (p.giftNumber !== null && p.giftNumber > 0) {
        counts.set(p.giftNumber, (counts.get(p.giftNumber) ?? 0) + 1);
      }
    }
    const dups = new Set<number>();
    counts.forEach((count, num) => {
      if (count > 1) dups.add(num);
    });
    return dups;
  }, [state.participants]);

  const stats = useMemo(() => {
    const eligible = state.participants.filter((p) => p.giftNumber !== null && p.giftNumber > 0);
    const excluded = state.participants.filter((p) => p.giftNumber === null || p.giftNumber <= 0);
    const free = eligible.filter((p) => p.giverType === 'free');
    const assigned = eligible.filter((p) => p.giverType === 'assigned');
    const drawn = eligible.filter((p) => p.drawn);
    return {
      total: state.participants.length,
      eligible: eligible.length,
      excluded: excluded.length,
      free: free.length,
      assigned: assigned.length,
      drawn: drawn.length,
    };
  }, [state.participants]);

  const filteredParticipants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.participants.filter((p) => {
      if (filter === 'eligible' && (p.giftNumber === null || p.giftNumber <= 0)) return false;
      if (filter === 'excluded' && p.giftNumber !== null && p.giftNumber > 0) return false;
      if (filter === 'free' && (p.giftNumber === null || p.giverType !== 'free')) return false;
      if (filter === 'assigned' && (p.giftNumber === null || p.giverType !== 'assigned')) return false;
      if (filter === 'drawn' && !p.drawn) return false;
      if (filter === 'duplicate' && (p.giftNumber === null || !duplicateNumbers.has(p.giftNumber))) {
        return false;
      }

      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.unit.toLowerCase().includes(q) ||
        p.giverName.toLowerCase().includes(q) ||
        String(p.giftNumber ?? '').includes(q) ||
        String(p.giverNumber ?? '').includes(q)
      );
    });
  }, [state.participants, search, filter, duplicateNumbers]);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const admin = state.admins.find((a) => a.id === selectedAdminId);
    if (!admin) {
      setLoginError('Vui lòng chọn tài khoản.');
      return;
    }
    if (admin.pin !== pinInput.trim()) {
      setLoginError('Mã PIN không đúng (mặc định: 2026).');
      return;
    }
    setLoginError('');
    setPinInput('');
    onLogin(admin);
  };

  if (!currentAdmin) {
    return (
      <div className="mx-auto flex min-h-[75vh] max-w-md items-center justify-center px-4">
        <form
          onSubmit={handleLoginSubmit}
          className="w-full rounded-3xl border border-white/10 bg-slate-900/90 p-7 shadow-2xl backdrop-blur"
        >
          <div className="mb-6 flex flex-col items-center text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400 ring-1 ring-amber-400/30">
              <Lock className="h-7 w-7" />
            </div>
            <h1 className="text-xl font-extrabold text-white">Khu vực Setup & Quản lý số</h1>
            <p className="mt-1 text-xs text-slate-400">
              Chỉ dành cho {state.admins.length} thành viên Ban Tổ Chức được phân quyền.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Chọn tài khoản BTC
              </label>
              <select
                value={selectedAdminId}
                onChange={(e) => setSelectedAdminId(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
              >
                {state.admins.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} — {a.role}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Mã PIN xác thực
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                <input
                  type="password"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Nhập mã PIN (mặc định: 2026)"
                  className="w-full rounded-xl border border-white/15 bg-slate-950 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            {loginError && (
              <p className="rounded-xl bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-300">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
            >
              Đăng nhập Quản trị
            </button>
          </div>
        </form>
      </div>
    );
  }

  const saveParticipant = (updated: Participant) => {
    const exists = state.participants.some((p) => p.id === updated.id);
    const nextParticipants = exists
      ? state.participants.map((p) => (p.id === updated.id ? updated : p))
      : [...state.participants, updated];

    onUpdateState({
      ...state,
      participants: nextParticipants,
      updatedAt: new Date().toISOString(),
      updatedBy: currentAdmin.name,
    });
    setEditing(null);
    setIsNewModal(false);
  };

  const deleteParticipant = (id: string) => {
    if (!window.confirm('Bạn có chắc muốn xóa người này khỏi danh sách?')) return;
    onUpdateState({
      ...state,
      participants: state.participants.filter((p) => p.id !== id),
      updatedAt: new Date().toISOString(),
      updatedBy: currentAdmin.name,
    });
  };

  const handleResetDraws = () => {
    if (!window.confirm('Reset toàn bộ lượt đã quay về trạng thái chưa quay? (Danh sách số vẫn giữ nguyên)')) {
      return;
    }
    onUpdateState({
      ...state,
      participants: state.participants.map((p) => ({
        ...p,
        drawn: false,
        drawnAt: undefined,
        actualGiver: undefined,
      })),
      history: [],
      updatedAt: new Date().toISOString(),
      updatedBy: currentAdmin.name,
    });
  };

  const handleRestoreDefaults = () => {
    if (!window.confirm('Khôi phục toàn bộ dữ liệu gốc từ file PDF? Mọi chỉnh sửa hiện tại sẽ bị ghi đè.')) {
      return;
    }
    const fresh = createInitialState();
    onUpdateState({
      ...fresh,
      admins: state.admins,
      updatedAt: new Date().toISOString(),
      updatedBy: currentAdmin.name,
    });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yep-2026-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as GameState;
        if (!Array.isArray(parsed.participants)) throw new Error('Invalid format');
        onUpdateState({
          ...parsed,
          updatedAt: new Date().toISOString(),
          updatedBy: currentAdmin.name,
        });
      } catch {
        alert('File JSON không hợp lệ.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const openNewParticipant = () => {
    const maxRow = state.participants.reduce((m, p) => Math.max(m, p.rowNumber), 0);
    setIsNewModal(true);
    setEditing({
      id: `row-${Date.now()}`,
      rowNumber: maxRow + 1,
      unit: 'V06410 Jordan',
      name: '',
      giftNumber: null,
      giverType: 'free',
      giverName: 'Tự do',
      giverNumber: null,
      drawn: false,
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Admin Header */}
      <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-white/10 bg-slate-900/80 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-white">
              Đang đăng nhập: <span className="text-amber-300">{currentAdmin.name}</span>
            </div>
            <div className="text-xs text-slate-400">
              Cập nhật lần cuối: {new Date(state.updatedAt).toLocaleString('vi-VN')}
              {state.updatedBy ? ` bởi ${state.updatedBy}` : ''}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAdminModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <KeyRound className="h-3.5 w-3.5 text-amber-400" />
            Quản lý 3 User & PIN
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700">
            <Upload className="h-3.5 w-3.5" />
            Import
            <input type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleResetDraws}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset lượt quay
          </button>
          <button
            type="button"
            onClick={handleRestoreDefaults}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/25"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Khôi phục PDF
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-400 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Thoát
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Tổng danh sách" value={stats.total} />
        <StatCard label="Tham gia (có số)" value={stats.eligible} accent="text-emerald-400" />
        <StatCard label="Tự do" value={stats.free} accent="text-amber-300" />
        <StatCard label="Có người tặng" value={stats.assigned} accent="text-sky-300" />
        <StatCard label="Loại (chưa có số)" value={stats.excluded} accent="text-slate-400" />
        <StatCard label="Đã trao quà" value={stats.drawn} accent="text-rose-300" />
      </div>

      {/* Duplicate Warning */}
      {duplicateNumbers.size > 0 && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400" />
            <span>
              Phát hiện <strong>{duplicateNumbers.size}</strong> số bị trùng:{' '}
              <strong className="font-mono-num">
                {[...duplicateNumbers].sort((a, b) => a - b).join(', ')}
              </strong>
              . Vui lòng kiểm tra và chỉnh sửa lại!
            </span>
          </div>
          <button
            type="button"
            onClick={() => setFilter('duplicate')}
            className="rounded-lg bg-rose-500 px-3 py-1 text-xs font-bold text-white hover:bg-rose-400"
          >
            Lọc số trùng
          </button>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên, bộ phận, số..."
              className="w-full rounded-xl border border-white/10 bg-slate-900 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as FilterType)}
            className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-slate-200 focus:border-amber-400 focus:outline-none"
          >
            <option value="all">Tất cả ({stats.total})</option>
            <option value="eligible">Đang tham gia ({stats.eligible})</option>
            <option value="free">Tự do ({stats.free})</option>
            <option value="assigned">Có người tặng ({stats.assigned})</option>
            <option value="excluded">Loại / Chưa có số ({stats.excluded})</option>
            <option value="drawn">Đã trao quà ({stats.drawn})</option>
            <option value="duplicate">Số bị trùng ({duplicateNumbers.size})</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openNewParticipant}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400"
        >
          <UserPlus className="h-4 w-4" />
          Thêm người mới
        </button>
      </div>

      {/* Participants Table */}
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900/80">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 bg-slate-950/60 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3">STT</th>
                <th className="px-4 py-3">Họ và tên</th>
                <th className="px-4 py-3">Bộ phận</th>
                <th className="px-4 py-3 text-center">Số quà</th>
                <th className="px-4 py-3">Người đưa quà</th>
                <th className="px-4 py-3 text-center">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredParticipants.map((p) => {
                const isDup = p.giftNumber !== null && duplicateNumbers.has(p.giftNumber);
                const isExcluded = p.giftNumber === null || p.giftNumber <= 0;
                return (
                  <tr
                    key={p.id}
                    className={`transition hover:bg-white/[0.03] ${
                      isExcluded ? 'opacity-55' : ''
                    }`}
                  >
                    <td className="font-mono-num px-4 py-3 text-xs text-slate-500">
                      {p.rowNumber}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-white">{p.name}</div>
                      {p.note && <div className="text-xs text-amber-400/80">Note: {p.note}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">{p.unit}</td>
                    <td className="px-4 py-3 text-center">
                      {isExcluded ? (
                        <span className="rounded-lg bg-slate-800 px-2 py-1 text-xs text-slate-500">
                          Không có
                        </span>
                      ) : (
                        <span
                          className={`font-mono-num inline-block rounded-lg px-2.5 py-1 text-sm font-bold ${
                            isDup
                              ? 'bg-rose-500/25 text-rose-300 ring-1 ring-rose-400'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {p.giftNumber}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {isExcluded ? (
                        <span className="text-xs text-slate-500">—</span>
                      ) : p.giverType === 'assigned' ? (
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-300">
                            {p.giverName}
                          </span>
                          {p.giverNumber !== null && (
                            <span className="font-mono-num text-xs text-slate-400">
                              (#{p.giverNumber})
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                          Tự do
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {isExcluded ? (
                        <span className="text-xs text-slate-500">Loại</span>
                      ) : p.drawn ? (
                        <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                          Đã nhận
                        </span>
                      ) : (
                        <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-semibold text-sky-300">
                          Chờ quay
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setIsNewModal(false);
                            setEditing({ ...p });
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-amber-300"
                          title="Chỉnh sửa"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteParticipant(p.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                          title="Xóa"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit / Add Participant Modal */}
      {editing && (
        <ParticipantModal
          participant={editing}
          isNew={isNewModal}
          onClose={() => {
            setEditing(null);
            setIsNewModal(false);
          }}
          onSave={saveParticipant}
        />
      )}

      {/* Manage Admins Modal */}
      {showAdminModal && (
        <AdminsModal
          admins={state.admins}
          onClose={() => setShowAdminModal(false)}
          onSave={(admins) => {
            onUpdateState({
              ...state,
              admins,
              updatedAt: new Date().toISOString(),
              updatedBy: currentAdmin.name,
            });
            setShowAdminModal(false);
          }}
        />
      )}
    </div>
  );
}

function StatCard({ label, value, accent = 'text-white' }: { label: string; value: number; accent?: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-3.5">
      <div className="text-xs text-slate-400">{label}</div>
      <div className={`font-mono-num mt-1 text-2xl font-extrabold ${accent}`}>{value}</div>
    </div>
  );
}

function ParticipantModal({
  participant,
  isNew,
  onClose,
  onSave,
}: {
  participant: Participant;
  isNew: boolean;
  onClose: () => void;
  onSave: (p: Participant) => void;
}) {
  const [form, setForm] = useState<Participant>(participant);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSave({
      ...form,
      name: form.name.trim(),
      unit: form.unit.trim() || 'Khác',
      giverName:
        form.giftNumber === null
          ? 'Không tham gia'
          : form.giverType === 'free'
            ? 'Tự do'
            : form.giverName.trim() || 'Chưa rõ',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-3xl border border-white/15 bg-slate-900 p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-white">
            {isNew ? 'Thêm nhân sự mới' : `Chỉnh sửa: ${participant.name}`}
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-300">Họ và tên *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">Bộ phận</label>
            <input
              type="text"
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Số quà (bỏ trống = Loại)
            </label>
            <input
              type="number"
              min={1}
              value={form.giftNumber ?? ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  giftNumber: e.target.value ? Number(e.target.value) : null,
                })
              }
              placeholder="Không tham gia"
              className="font-mono-num w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">Chế độ tặng quà</label>
            <select
              value={form.giverType}
              onChange={(e) => setForm({ ...form, giverType: e.target.value as GiverType })}
              className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
            >
              <option value="free">Tự do</option>
              <option value="assigned">Chỉ định người tặng</option>
            </select>
          </div>

          {form.giverType === 'assigned' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Tên người đưa quà
                </label>
                <input
                  type="text"
                  value={form.giverName}
                  onChange={(e) => setForm({ ...form, giverName: e.target.value })}
                  placeholder="Ví dụ: Điệp"
                  className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Số của người đưa quà (STT)
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.giverNumber ?? ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      giverNumber: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  placeholder="Ví dụ: 70"
                  className="font-mono-num w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
            </>
          )}

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-300">Ghi chú</label>
            <input
              type="text"
              value={form.note ?? ''}
              onChange={(e) => setForm({ ...form, note: e.target.value || undefined })}
              className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300 sm:col-span-2">
            <input
              type="checkbox"
              checked={form.drawn}
              onChange={(e) => setForm({ ...form, drawn: e.target.checked })}
              className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-amber-500"
            />
            Đã nhận quà (loại khỏi vòng quay)
          </label>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/15 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-700"
          >
            Hủy
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400"
          >
            <Save className="h-4 w-4" />
            Lưu thay đổi
          </button>
        </div>
      </form>
    </div>
  );
}

function AdminsModal({
  admins,
  onClose,
  onSave,
}: {
  admins: AdminUser[];
  onClose: () => void;
  onSave: (admins: AdminUser[]) => void;
}) {
  const [list, setList] = useState<AdminUser[]>(admins);

  const updateItem = (idx: number, patch: Partial<AdminUser>) => {
    setList((prev) => prev.map((a, i) => (i === idx ? { ...a, ...patch } : a)));
  };

  const addAdmin = () => {
    setList((prev) => [
      ...prev,
      { id: `admin-${Date.now()}`, name: 'BTC Mới', role: 'Quản trị', pin: '2026' },
    ]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-3xl border border-white/15 bg-slate-900 p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-white">Quản lý tài khoản Setup (2-3 User)</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
          {list.map((admin, idx) => (
            <div
              key={admin.id}
              className="grid grid-cols-1 gap-2 rounded-2xl border border-white/10 bg-slate-950/80 p-3 sm:grid-cols-12"
            >
              <input
                type="text"
                value={admin.name}
                onChange={(e) => updateItem(idx, { name: e.target.value })}
                placeholder="Tên user"
                className="sm:col-span-5 rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                value={admin.role}
                onChange={(e) => updateItem(idx, { role: e.target.value })}
                placeholder="Vai trò"
                className="sm:col-span-3 rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                value={admin.pin}
                onChange={(e) => updateItem(idx, { pin: e.target.value })}
                placeholder="PIN"
                className="font-mono-num sm:col-span-3 rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-amber-300"
              />
              <button
                type="button"
                disabled={list.length <= 1}
                onClick={() => setList((prev) => prev.filter((_, i) => i !== idx))}
                className="sm:col-span-1 flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-400 disabled:opacity-30"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between">
          <button
            type="button"
            onClick={addAdmin}
            className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Thêm User
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/15 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-300"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => onSave(list)}
              className="rounded-xl bg-amber-500 px-5 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              Lưu danh sách
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
