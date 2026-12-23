import { useMemo, useState } from 'react';
import {
  Database,
  Download,
  Edit3,
  Gift,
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
  Users,
  X,
} from 'lucide-react';
import type { GameState, GiftEntry, GiverType, User } from '../types';
import { createInitialState } from '../utils/storage';

interface SetupPageProps {
  state: GameState;
  currentAdmin: User | null;
  onLogin: (admin: User) => void;
  onLogout: () => void;
  onUpdateState: (next: GameState) => void;
}

type SetupTab = 'gifts' | 'users';
type GiftFilter = 'all' | 'pending' | 'drawn' | 'free' | 'assigned';
type UserFilter = 'all' | 'active' | 'excluded' | 'multi_gift' | 'multi_giver' | 'admin';

export function SetupPage({
  state,
  currentAdmin,
  onLogin,
  onLogout,
  onUpdateState,
}: SetupPageProps) {
  const admins = useMemo(() => state.users.filter((u) => u.isAdmin), [state.users]);
  const [selectedAdminId, setSelectedAdminId] = useState<string>(admins[0]?.id ?? '');
  const [pinInput, setPinInput] = useState('');
  const [loginError, setLoginError] = useState('');

  const [setupTab, setSetupTab] = useState<SetupTab>('gifts');
  const [search, setSearch] = useState('');
  const [giftFilter, setGiftFilter] = useState<GiftFilter>('all');
  const [userFilter, setUserFilter] = useState<UserFilter>('all');

  const [editingGift, setEditingGift] = useState<GiftEntry | null>(null);
  const [isNewGift, setIsNewGift] = useState(false);

  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [isNewUser, setIsNewUser] = useState(false);

  const userMap = useMemo(() => {
    const map = new Map<string, User>();
    state.users.forEach((u) => map.set(u.id, u));
    return map;
  }, [state.users]);

  const userCounts = useMemo(() => {
    const receiveCount = new Map<string, number>();
    const giveCount = new Map<string, number>();
    for (const g of state.gifts) {
      receiveCount.set(g.recipientId, (receiveCount.get(g.recipientId) ?? 0) + 1);
      if (g.giverId) {
        giveCount.set(g.giverId, (giveCount.get(g.giverId) ?? 0) + 1);
      }
    }
    return { receiveCount, giveCount };
  }, [state.gifts]);

  const stats = useMemo(() => {
    const drawn = state.gifts.filter((g) => g.drawn).length;
    const free = state.gifts.filter((g) => g.giverType === 'free').length;
    const assigned = state.gifts.filter((g) => g.giverType === 'assigned').length;
    const activeUsers = state.users.filter((u) => (userCounts.receiveCount.get(u.id) ?? 0) > 0).length;
    return {
      totalGifts: state.gifts.length,
      drawn,
      pending: state.gifts.length - drawn,
      free,
      assigned,
      totalUsers: state.users.length,
      activeUsers,
      excludedUsers: state.users.length - activeUsers,
    };
  }, [state.gifts, state.users, userCounts]);

  const filteredGifts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.gifts
      .filter((g) => {
        if (giftFilter === 'pending' && g.drawn) return false;
        if (giftFilter === 'drawn' && !g.drawn) return false;
        if (giftFilter === 'free' && g.giverType !== 'free') return false;
        if (giftFilter === 'assigned' && g.giverType !== 'assigned') return false;
        if (!q) return true;
        const recipientName = userMap.get(g.recipientId)?.name ?? '';
        return (
          recipientName.toLowerCase().includes(q) ||
          g.giverName.toLowerCase().includes(q) ||
          String(g.giftNumber).includes(q)
        );
      })
      .sort((a, b) => a.giftNumber - b.giftNumber);
  }, [state.gifts, giftFilter, search, userMap]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.users
      .filter((u) => {
        const rec = userCounts.receiveCount.get(u.id) ?? 0;
        const giv = userCounts.giveCount.get(u.id) ?? 0;
        if (userFilter === 'active' && rec === 0) return false;
        if (userFilter === 'excluded' && rec > 0) return false;
        if (userFilter === 'multi_gift' && rec < 2) return false;
        if (userFilter === 'multi_giver' && giv < 2) return false;
        if (userFilter === 'admin' && !u.isAdmin) return false;
        if (!q) return true;
        return u.name.toLowerCase().includes(q) || String(u.rowNumber).includes(q);
      })
      .sort((a, b) => a.rowNumber - b.rowNumber);
  }, [state.users, userCounts, userFilter, search]);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const admin = admins.find((a) => a.id === selectedAdminId) ?? admins[0];
    if (!admin) {
      setLoginError('Không tìm thấy tài khoản quản trị.');
      return;
    }
    if ((admin.adminPin ?? '2026') !== pinInput.trim()) {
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
          className="w-full rounded-3xl border border-amber-200 bg-white p-7 shadow-xl shadow-amber-900/10"
        >
          <div className="mb-6 flex flex-col items-center text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow-md">
              <Lock className="h-7 w-7" />
            </div>
            <h1 className="text-xl font-extrabold text-stone-900">Setup & Quản lý YEP Gift</h1>
            <p className="mt-1 text-xs text-stone-500">
              Chỉ dành cho {admins.length} thành viên Ban Tổ Chức được cấp quyền.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-stone-700">
                Chọn tài khoản BTC
              </label>
              <select
                value={selectedAdminId || admins[0]?.id || ''}
                onChange={(e) => setSelectedAdminId(e.target.value)}
                className="w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:border-rose-500 focus:bg-white focus:outline-none"
              >
                {admins.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.adminRole ?? 'BTC'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-stone-700">
                Mã PIN xác thực
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
                <input
                  type="password"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Nhập mã PIN (mặc định: 2026)"
                  className="w-full rounded-xl border border-amber-200 bg-amber-50/40 py-2.5 pl-10 pr-3.5 text-sm text-stone-900 placeholder-stone-400 focus:border-rose-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {loginError && (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600 ring-1 ring-rose-200">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 py-3 text-sm font-extrabold text-white shadow-md transition hover:brightness-105"
            >
              Đăng nhập Quản trị
            </button>
          </div>
        </form>
      </div>
    );
  }

  const saveGift = (gift: GiftEntry) => {
    // Prevent duplicate gift number
    const conflict = state.gifts.find(
      (g) => g.giftNumber === gift.giftNumber && g.id !== gift.id
    );
    if (conflict) {
      alert(`Số quà #${gift.giftNumber} đã tồn tại! Vui lòng chọn số khác.`);
      return;
    }
    const exists = state.gifts.some((g) => g.id === gift.id);
    const nextGifts = exists
      ? state.gifts.map((g) => (g.id === gift.id ? gift : g))
      : [...state.gifts, gift];

    onUpdateState({
      ...state,
      gifts: nextGifts,
      updatedAt: new Date().toISOString(),
      updatedBy: currentAdmin.name,
    });
    setEditingGift(null);
    setIsNewGift(false);
  };

  const deleteGift = (id: string) => {
    if (!window.confirm('Xóa số quà này khỏi danh sách?')) return;
    onUpdateState({
      ...state,
      gifts: state.gifts.filter((g) => g.id !== id),
      history: state.history.filter((h) => h.giftId !== id),
      updatedAt: new Date().toISOString(),
      updatedBy: currentAdmin.name,
    });
  };

  const saveUser = (user: User) => {
    const exists = state.users.some((u) => u.id === user.id);
    const nextUsers = exists
      ? state.users.map((u) => (u.id === user.id ? user : u))
      : [...state.users, user];

    onUpdateState({
      ...state,
      users: nextUsers,
      updatedAt: new Date().toISOString(),
      updatedBy: currentAdmin.name,
    });
    setEditingUser(null);
    setIsNewUser(false);
  };

  const deleteUser = (id: string) => {
    if (id === currentAdmin.id) {
      alert('Không thể xóa tài khoản đang đăng nhập.');
      return;
    }
    if (!window.confirm('Xóa người dùng này và các số quà nhận của họ?')) return;
    onUpdateState({
      ...state,
      users: state.users.filter((u) => u.id !== id),
      gifts: state.gifts.filter((g) => g.recipientId !== id),
      updatedAt: new Date().toISOString(),
      updatedBy: currentAdmin.name,
    });
  };

  const handleResetDraws = () => {
    if (!window.confirm('Reset toàn bộ lượt quay về chưa quay? (Danh sách số quà vẫn giữ nguyên)')) {
      return;
    }
    onUpdateState({
      ...state,
      gifts: state.gifts.map((g) => ({
        ...g,
        drawn: false,
        drawnAt: undefined,
        actualGiverName: undefined,
      })),
      history: [],
      updatedAt: new Date().toISOString(),
      updatedBy: currentAdmin.name,
    });
  };

  const handleRestoreDefaults = () => {
    if (!window.confirm('Khôi phục toàn bộ dữ liệu gốc từ PDF? Mọi thay đổi hiện tại sẽ bị ghi đè.')) {
      return;
    }
    const fresh = createInitialState();
    onUpdateState({
      ...fresh,
      updatedAt: new Date().toISOString(),
      updatedBy: currentAdmin.name,
    });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yep-gift-backup-${new Date().toISOString().slice(0, 10)}.json`;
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
        if (!Array.isArray(parsed.users) || !Array.isArray(parsed.gifts)) {
          throw new Error('Invalid format');
        }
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

  const openNewGiftModal = () => {
    const maxNum = state.gifts.reduce((m, g) => Math.max(m, g.giftNumber), 0);
    setIsNewGift(true);
    setEditingGift({
      id: `g-${Date.now()}`,
      giftNumber: maxNum + 1,
      recipientId: state.users[0]?.id ?? '',
      giverType: 'free',
      giverId: null,
      giverName: 'Tự do',
      giverNumber: null,
      drawn: false,
    });
  };

  const openNewUserModal = () => {
    const maxRow = state.users.reduce((m, u) => Math.max(m, u.rowNumber), 0);
    setIsNewUser(true);
    setEditingUser({
      id: `u-${Date.now()}`,
      rowNumber: maxRow + 1,
      name: '',
      isAdmin: false,
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Neon Postgres Status Banner */}
      {state.dbEngine !== 'neon' && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 shrink-0 text-amber-600" />
            <span>
              <strong>Neon Database:</strong> Chưa cấu hình Secret <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">DATABASE_URL</code> trên Cloudflare Worker — dữ liệu đang lưu tạm trên{' '}
              <strong>{state.dbEngine === 'kv' ? 'Cloudflare KV' : 'LocalStorage'}</strong>. Thêm <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">DATABASE_URL</code> của Neon để tự động tạo bảng và đồng bộ Postgres!
            </span>
          </div>
        </div>
      )}

      {/* Admin Header */}
      <div className="mb-6 flex flex-col gap-4 rounded-3xl border border-amber-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-extrabold text-stone-900">
              BTC: <span className="text-rose-600">{currentAdmin.name}</span>
            </div>
            <div className="text-xs text-stone-500">
              Cập nhật: {new Date(state.updatedAt).toLocaleString('vi-VN')}
              {state.updatedBy ? ` bởi ${state.updatedBy}` : ''}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs font-bold text-stone-700 hover:bg-amber-100"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs font-bold text-stone-700 hover:bg-amber-100">
            <Upload className="h-3.5 w-3.5" />
            Import
            <input type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleResetDraws}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-100 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset lượt quay
          </button>
          <button
            type="button"
            onClick={handleRestoreDefaults}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Khôi phục PDF
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-xl bg-stone-100 px-3 py-2 text-xs font-bold text-stone-600 hover:bg-stone-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            Thoát
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Tổng số quà" value={stats.totalGifts} accent="text-rose-600" />
        <StatCard label="Quà chờ quay" value={stats.pending} accent="text-amber-600" />
        <StatCard label="Quà đã trao" value={stats.drawn} accent="text-emerald-600" />
        <StatCard label="Người tham gia" value={stats.activeUsers} accent="text-stone-900" />
        <StatCard label="Chưa có số (Loại)" value={stats.excludedUsers} accent="text-stone-400" />
        <StatCard label="Tự do / Chỉ định" value={`${stats.free}/${stats.assigned}`} accent="text-sky-700" />
      </div>

      {/* Sub-tabs: Gifts vs Users */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-2xl bg-amber-100/70 p-1 ring-1 ring-amber-200">
          <button
            type="button"
            onClick={() => setSetupTab('gifts')}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
              setupTab === 'gifts'
                ? 'bg-white text-rose-600 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Gift className="h-4 w-4" />
            Quản lý Số Quà ({state.gifts.length})
          </button>
          <button
            type="button"
            onClick={() => setSetupTab('users')}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
              setupTab === 'users'
                ? 'bg-white text-rose-600 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Users className="h-4 w-4" />
            Danh sách Người chơi & BTC ({state.users.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={setupTab === 'gifts' ? 'Tìm số quà, người nhận, người tặng...' : 'Tìm tên người chơi...'}
              className="w-full rounded-xl border border-amber-200 bg-white py-2 pl-9 pr-3 text-sm text-stone-900 placeholder-stone-400 focus:border-rose-400 focus:outline-none"
            />
          </div>

          {setupTab === 'gifts' ? (
            <>
              <select
                value={giftFilter}
                onChange={(e) => setGiftFilter(e.target.value as GiftFilter)}
                className="rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm font-medium text-stone-700 focus:border-rose-400 focus:outline-none"
              >
                <option value="all">Tất cả quà</option>
                <option value="pending">Chờ quay ({stats.pending})</option>
                <option value="drawn">Đã trao ({stats.drawn})</option>
                <option value="free">Tự do ({stats.free})</option>
                <option value="assigned">Chỉ định ({stats.assigned})</option>
              </select>
              <button
                type="button"
                onClick={openNewGiftModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 px-4 py-2 text-sm font-bold text-white shadow-sm hover:brightness-105"
              >
                <Plus className="h-4 w-4" />
                Thêm số quà
              </button>
            </>
          ) : (
            <>
              <select
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value as UserFilter)}
                className="rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm font-medium text-stone-700 focus:border-rose-400 focus:outline-none"
              >
                <option value="all">Tất cả người chơi</option>
                <option value="active">Có số tham gia ({stats.activeUsers})</option>
                <option value="excluded">Chưa có số / Loại ({stats.excludedUsers})</option>
                <option value="multi_gift">Nhận nhiều quà (2+)</option>
                <option value="multi_giver">Tặng nhiều quà (2+)</option>
                <option value="admin">Ban Tổ Chức ({admins.length})</option>
              </select>
              <button
                type="button"
                onClick={openNewUserModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 px-4 py-2 text-sm font-bold text-white shadow-sm hover:brightness-105"
              >
                <UserPlus className="h-4 w-4" />
                Thêm người
              </button>
            </>
          )}
        </div>
      </div>

      {/* Tables */}
      {setupTab === 'gifts' ? (
        <div className="overflow-hidden rounded-3xl border border-amber-200/80 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-amber-100 bg-amber-50/70 text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3 text-center">Số quà</th>
                  <th className="px-4 py-3">Người nhận quà</th>
                  <th className="px-4 py-3">Người đưa quà (có thể tặng nhiều lần)</th>
                  <th className="px-4 py-3 text-center">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100/70">
                {filteredGifts.map((g) => {
                  const recipient = userMap.get(g.recipientId);
                  const recipientGiftCount = userCounts.receiveCount.get(g.recipientId) ?? 1;
                  return (
                    <tr key={g.id} className="transition hover:bg-amber-50/40">
                      <td className="px-4 py-3 text-center">
                        <span className="font-mono-num inline-block rounded-xl bg-amber-100 px-3 py-1 text-sm font-extrabold text-amber-900">
                          #{g.giftNumber}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-stone-900">
                            {recipient?.name ?? 'Không rõ'}
                          </span>
                          {recipientGiftCount > 1 && (
                            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                              Nhận {recipientGiftCount} quà
                            </span>
                          )}
                        </div>
                        {g.note && <div className="text-xs text-stone-500">Note: {g.note}</div>}
                      </td>
                      <td className="px-4 py-3">
                        {g.giverType === 'assigned' ? (
                          <div className="flex items-center gap-1.5">
                            <span className="rounded-lg bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                              {g.giverName}
                            </span>
                            {g.giverNumber !== null && (
                              <span className="font-mono-num text-xs text-stone-500">
                                (#{g.giverNumber})
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="rounded-lg bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-600">
                            Tự do
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {g.drawn ? (
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                            Đã trao
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                            Chờ quay
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setIsNewGift(false);
                              setEditingGift({ ...g });
                            }}
                            className="rounded-lg p-1.5 text-stone-400 hover:bg-amber-100 hover:text-amber-800"
                            title="Chỉnh sửa số quà"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteGift(g.id)}
                            className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-100 hover:text-rose-600"
                            title="Xóa số quà"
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
      ) : (
        <div className="overflow-hidden rounded-3xl border border-amber-200/80 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-amber-100 bg-amber-50/70 text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">STT</th>
                  <th className="px-4 py-3">Họ và tên</th>
                  <th className="px-4 py-3 text-center">Quà nhận</th>
                  <th className="px-4 py-3 text-center">Quà tặng đi</th>
                  <th className="px-4 py-3 text-center">Quyền Setup</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100/70">
                {filteredUsers.map((u) => {
                  const rec = userCounts.receiveCount.get(u.id) ?? 0;
                  const giv = userCounts.giveCount.get(u.id) ?? 0;
                  const userGiftNums = state.gifts
                    .filter((g) => g.recipientId === u.id)
                    .map((g) => `#${g.giftNumber}`)
                    .join(', ');
                  return (
                    <tr
                      key={u.id}
                      className={`transition hover:bg-amber-50/40 ${rec === 0 ? 'bg-stone-50/70' : ''}`}
                    >
                      <td className="font-mono-num px-4 py-3 text-xs text-stone-400">
                        {u.rowNumber}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-stone-900">{u.name}</div>
                        {userGiftNums && (
                          <div className="font-mono-num text-xs text-amber-700">{userGiftNums}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {rec === 0 ? (
                          <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-xs font-semibold text-stone-600">
                            0 (Loại)
                          </span>
                        ) : (
                          <span className="font-mono-num rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                            {rec} quà
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {giv > 0 ? (
                          <span className="font-mono-num rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                            {giv} phần
                          </span>
                        ) : (
                          <span className="text-xs text-stone-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {u.isAdmin ? (
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                            {u.adminRole ?? 'BTC'} (PIN: {u.adminPin ?? '2026'})
                          </span>
                        ) : (
                          <span className="text-xs text-stone-400">Người chơi</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setIsNewUser(false);
                              setEditingUser({ ...u });
                            }}
                            className="rounded-lg p-1.5 text-stone-400 hover:bg-amber-100 hover:text-amber-800"
                            title="Sửa người chơi / Phân quyền BTC"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteUser(u.id)}
                            className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-100 hover:text-rose-600"
                            title="Xóa người chơi"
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
      )}

      {editingGift && (
        <GiftModal
          gift={editingGift}
          users={state.users}
          isNew={isNewGift}
          onClose={() => {
            setEditingGift(null);
            setIsNewGift(false);
          }}
          onSave={saveGift}
        />
      )}

      {editingUser && (
        <UserModal
          user={editingUser}
          isNew={isNewUser}
          onClose={() => {
            setEditingUser(null);
            setIsNewUser(false);
          }}
          onSave={saveUser}
        />
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  accent = 'text-stone-900',
}: {
  label: string;
  value: number | string;
  accent?: string;
}) {
  return (
    <div className="rounded-2xl border border-amber-200/80 bg-white p-3.5 shadow-xs">
      <div className="text-xs font-medium text-stone-500">{label}</div>
      <div className={`font-mono-num mt-1 text-2xl font-extrabold ${accent}`}>{value}</div>
    </div>
  );
}

function GiftModal({
  gift,
  users,
  isNew,
  onClose,
  onSave,
}: {
  gift: GiftEntry;
  users: User[];
  isNew: boolean;
  onClose: () => void;
  onSave: (g: GiftEntry) => void;
}) {
  const [form, setForm] = useState<GiftEntry>(gift);

  const sortedUsers = useMemo(
    () => [...users].sort((a, b) => a.rowNumber - b.rowNumber),
    [users]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.giftNumber || form.giftNumber <= 0 || !form.recipientId) return;
    onSave({
      ...form,
      giverName:
        form.giverType === 'free' ? 'Tự do' : form.giverName.trim() || 'Chưa rõ',
      giverId: form.giverType === 'free' ? null : form.giverId ?? null,
      giverNumber: form.giverType === 'free' ? null : form.giverNumber,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/45 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-3xl border border-amber-200 bg-white p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-extrabold text-stone-900">
            {isNew ? 'Thêm Số Quà Mới' : `Chỉnh sửa Quà #${gift.giftNumber}`}
          </h3>
          <button type="button" onClick={onClose} className="text-stone-400 hover:text-stone-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">Số quà *</label>
            <input
              type="number"
              min={1}
              required
              value={form.giftNumber}
              onChange={(e) => setForm({ ...form, giftNumber: Number(e.target.value) })}
              className="font-mono-num w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3 py-2 text-sm font-bold text-stone-900 focus:border-rose-400 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">
              Người nhận (nhận nhiều quà OK) *
            </label>
            <select
              value={form.recipientId}
              onChange={(e) => setForm({ ...form, recipientId: e.target.value })}
              className="w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3 py-2 text-sm text-stone-900 focus:border-rose-400 focus:bg-white focus:outline-none"
            >
              {sortedUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  #{u.rowNumber} — {u.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-bold text-stone-700">Chế độ tặng quà</label>
            <select
              value={form.giverType}
              onChange={(e) => setForm({ ...form, giverType: e.target.value as GiverType })}
              className="w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3 py-2 text-sm text-stone-900 focus:border-rose-400 focus:bg-white focus:outline-none"
            >
              <option value="free">Tự do</option>
              <option value="assigned">Chỉ định người tặng (có thể tặng nhiều lần)</option>
            </select>
          </div>

          {form.giverType === 'assigned' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">
                  Chọn người đưa quà
                </label>
                <select
                  value={form.giverId ?? ''}
                  onChange={(e) => {
                    const id = e.target.value || null;
                    const chosen = sortedUsers.find((u) => u.id === id);
                    setForm({
                      ...form,
                      giverId: id,
                      giverName: chosen ? chosen.name : form.giverName,
                    });
                  }}
                  className="w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3 py-2 text-sm text-stone-900 focus:border-rose-400 focus:bg-white focus:outline-none"
                >
                  <option value="">-- Nhập tay bên cạnh --</option>
                  {sortedUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      #{u.rowNumber} — {u.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">
                  Tên hiển thị người tặng
                </label>
                <input
                  type="text"
                  value={form.giverName}
                  onChange={(e) => setForm({ ...form, giverName: e.target.value })}
                  placeholder="Ví dụ: Điệp"
                  className="w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3 py-2 text-sm text-stone-900 focus:border-rose-400 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">
                  Số STT người tặng (tuỳ chọn)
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
                  className="font-mono-num w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3 py-2 text-sm text-stone-900 focus:border-rose-400 focus:bg-white focus:outline-none"
                />
              </div>
            </>
          )}

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-bold text-stone-700">Ghi chú</label>
            <input
              type="text"
              value={form.note ?? ''}
              onChange={(e) => setForm({ ...form, note: e.target.value || undefined })}
              className="w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3 py-2 text-sm text-stone-900 focus:border-rose-400 focus:bg-white focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-stone-700 sm:col-span-2">
            <input
              type="checkbox"
              checked={form.drawn}
              onChange={(e) => setForm({ ...form, drawn: e.target.checked })}
              className="h-4 w-4 rounded border-amber-300 text-rose-600"
            />
            Đã trao xong (loại khỏi vòng quay)
          </label>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-stone-200 bg-stone-100 px-4 py-2 text-sm font-bold text-stone-700 hover:bg-stone-200"
          >
            Hủy
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 px-5 py-2 text-sm font-bold text-white shadow-sm hover:brightness-105"
          >
            <Save className="h-4 w-4" />
            Lưu số quà
          </button>
        </div>
      </form>
    </div>
  );
}

function UserModal({
  user,
  isNew,
  onClose,
  onSave,
}: {
  user: User;
  isNew: boolean;
  onClose: () => void;
  onSave: (u: User) => void;
}) {
  const [form, setForm] = useState<User>(user);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSave({
      ...form,
      name: form.name.trim(),
      adminRole: form.isAdmin ? form.adminRole?.trim() || 'BTC' : undefined,
      adminPin: form.isAdmin ? form.adminPin?.trim() || '2026' : undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/45 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-3xl border border-amber-200 bg-white p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-extrabold text-stone-900">
            {isNew ? 'Thêm người chơi mới' : `Chỉnh sửa: ${user.name}`}
          </h3>
          <button type="button" onClick={onClose} className="text-stone-400 hover:text-stone-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">Họ và tên *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3 py-2 text-sm text-stone-900 focus:border-rose-400 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">STT danh sách</label>
            <input
              type="number"
              min={1}
              value={form.rowNumber}
              onChange={(e) => setForm({ ...form, rowNumber: Number(e.target.value) })}
              className="font-mono-num w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3 py-2 text-sm text-stone-900 focus:border-rose-400 focus:bg-white focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-stone-800">
            <input
              type="checkbox"
              checked={form.isAdmin}
              onChange={(e) =>
                setForm({
                  ...form,
                  isAdmin: e.target.checked,
                  adminPin: form.adminPin || '2026',
                  adminRole: form.adminRole || 'BTC',
                })
              }
              className="h-4 w-4 rounded border-amber-300 text-rose-600"
            />
            Cấp quyền Ban Tổ Chức (Setup & Quản lý số)
          </label>

          {form.isAdmin && (
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-amber-200 bg-amber-50/60 p-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">Vai trò BTC</label>
                <input
                  type="text"
                  value={form.adminRole ?? ''}
                  onChange={(e) => setForm({ ...form, adminRole: e.target.value })}
                  className="w-full rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-xs text-stone-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">Mã PIN</label>
                <input
                  type="text"
                  value={form.adminPin ?? ''}
                  onChange={(e) => setForm({ ...form, adminPin: e.target.value })}
                  className="font-mono-num w-full rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-xs font-bold text-rose-600"
                />
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-stone-200 bg-stone-100 px-4 py-2 text-sm font-bold text-stone-700 hover:bg-stone-200"
          >
            Hủy
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 px-5 py-2 text-sm font-bold text-white shadow-sm hover:brightness-105"
          >
            <Save className="h-4 w-4" />
            Lưu người chơi
          </button>
        </div>
      </form>
    </div>
  );
}
