import { useCallback, useMemo, useState } from 'react';
import { Plus, Search, Upload } from 'lucide-react';
import { DataMenu } from '../components/DataMenu';
import { ConfirmDialog } from '../components/Dialog';
import { GiftEditor } from '../components/GiftEditor';
import { ImportPeopleDialog } from '../components/ImportPeopleDialog';
import { UserEditor } from '../components/UserEditor';
import type { GameState, GiftEntry, User } from '../types';
import { spareGifts } from '../utils/draw';
import { numberByName, upgradeState } from '../utils/roster';
import { createInitialState } from '../utils/storage';

interface SetupPageProps {
  state: GameState;
  warning: string | null;
  onUpdateState: (next: GameState) => void;
  onNotice: (message: string) => void;
  onBackToStage: () => void;
  onLogout: () => void;
}

type View = 'gifts' | 'users';
type GiftFilter = 'all' | 'pending' | 'drawn' | 'paired' | 'random' | 'free';
type UserFilter = 'all' | 'received' | 'waiting' | 'paired' | 'multi_giver' | 'admin';
type Editing =
  | { kind: 'gift'; item: GiftEntry; isNew: boolean }
  | { kind: 'user'; item: User; isNew: boolean };

interface PendingConfirm {
  title: string;
  message: string;
  confirmLabel: string;
  action: () => void;
}

function GiverCell({ gift }: { gift: GiftEntry }) {
  return gift.giverType === 'assigned' ? (
    <span className="tag tag-giver">{gift.giverName}</span>
  ) : (
    <>Tự do</>
  );
}

/** Tells the host whether the gifts are enough for everyone, and who depends on the random ones. */
function supplyText(spare: number): string {
  if (spare < 0) return `Thiếu ${-spare} phần quà: ${-spare} người sẽ không được nhận.`;
  if (spare === 0) return 'Đủ quà cho mọi người, không dư.';
  return `Đủ quà cho mọi người, dư ${spare} phần ngẫu nhiên để quay đợt 2.`;
}

function StatusTag({ drawn }: { drawn: boolean }) {
  return (
    <span className={`tag whitespace-nowrap ${drawn ? 'tag-done' : 'tag-wait'}`}>
      {drawn ? 'Đã trao' : 'Chưa trao'}
    </span>
  );
}

function FilterChips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<[T, string, number]>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([id, label, count]) => (
        <button
          key={id}
          type="button"
          className="chip"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
        >
          {label} {count}
        </button>
      ))}
    </div>
  );
}

export function SetupPage({
  state,
  warning,
  onUpdateState,
  onNotice,
  onBackToStage,
  onLogout,
}: SetupPageProps) {
  const [view, setView] = useState<View>('gifts');
  const [search, setSearch] = useState('');
  const [giftFilter, setGiftFilter] = useState<GiftFilter>('all');
  const [userFilter, setUserFilter] = useState<UserFilter>('all');
  const [editing, setEditing] = useState<Editing | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [showImport, setShowImport] = useState(false);
  const closeEditor = useCallback(() => setEditing(null), []);

  const users = useMemo(
    () => [...state.users].sort((a, b) => a.rowNumber - b.rowNumber),
    [state.users]
  );
  const nameOf = useMemo(() => new Map(users.map((u) => [u.id, u.name])), [users]);

  const { received, paired, given } = useMemo(() => {
    const add = (map: Map<string, number[]>, id: string | null | undefined, number: number) => {
      if (id) map.set(id, [...(map.get(id) ?? []), number]);
    };
    const received = new Map<string, number[]>();
    const paired = new Map<string, number[]>();
    const given = new Map<string, number[]>();
    for (const h of state.history) add(received, h.recipientId, h.giftNumber);
    for (const g of state.gifts) {
      add(paired, g.recipientId, g.giftNumber);
      add(given, g.giverId, g.giftNumber);
    }
    return { received, paired, given };
  }, [state.gifts, state.history]);
  const receiverOf = useMemo(
    () => new Map(state.history.map((h) => [h.giftId, h.recipientName])),
    [state.history]
  );
  const recipientText = (g: GiftEntry) =>
    receiverOf.get(g.id) ?? (g.recipientId ? (nameOf.get(g.recipientId) ?? 'Không rõ') : null);

  const giftMatches: Record<GiftFilter, (g: GiftEntry) => boolean> = {
    all: () => true,
    pending: (g) => !g.drawn,
    drawn: (g) => g.drawn,
    paired: (g) => g.recipientId !== null,
    random: (g) => g.recipientId === null,
    free: (g) => g.giverType === 'free',
  };
  const userMatches: Record<UserFilter, (u: User) => boolean> = {
    all: () => true,
    received: (u) => received.has(u.id),
    waiting: (u) => !received.has(u.id),
    paired: (u) => paired.has(u.id),
    multi_giver: (u) => (given.get(u.id)?.length ?? 0) > 1,
    admin: (u) => u.isAdmin,
  };
  const spare = spareGifts(state);
  const countGifts = (f: GiftFilter) => state.gifts.filter(giftMatches[f]).length;
  const countUsers = (f: UserFilter) => users.filter(userMatches[f]).length;

  const q = search.trim().toLowerCase();
  const visibleGifts = state.gifts
    .filter(giftMatches[giftFilter])
    .filter(
      (g) =>
        !q ||
        (recipientText(g) ?? '').toLowerCase().includes(q) ||
        g.giverName.toLowerCase().includes(q) ||
        String(g.giftNumber).includes(q)
    )
    .sort((a, b) => a.giftNumber - b.giftNumber);
  const visibleUsers = users
    .filter(userMatches[userFilter])
    .filter((u) => !q || u.name.toLowerCase().includes(q) || String(u.rowNumber).includes(q));
  const isEmpty = (view === 'gifts' ? visibleGifts : visibleUsers).length === 0;

  const update = (changes: Partial<GameState>) => {
    onUpdateState({
      ...state,
      ...changes,
      updatedAt: new Date().toISOString(),
    });
  };

  const switchView = (next: View) => {
    setView(next);
    setSearch('');
    setEditing(null);
  };

  const saveGift = (gift: GiftEntry) => {
    const exists = state.gifts.some((g) => g.id === gift.id);
    update({
      gifts: exists
        ? state.gifts.map((g) => (g.id === gift.id ? gift : g))
        : [...state.gifts, gift],
      // Unticking "Đã trao" also takes the turn out of the history.
      history: gift.drawn ? state.history : state.history.filter((h) => h.giftId !== gift.id),
    });
    setEditing(null);
  };

  const deleteGift = (gift: GiftEntry) =>
    setPendingConfirm({
      title: `Xóa quà số ${gift.giftNumber}?`,
      message: recipientText(gift)
        ? `Đây là phần quà của ${recipientText(gift)}.`
        : 'Phần quà này sẽ không còn trong thùng.',
      confirmLabel: 'Xóa quà',
      action: () => {
        update({
          gifts: state.gifts.filter((g) => g.id !== gift.id),
          history: state.history.filter((h) => h.giftId !== gift.id),
        });
        setEditing(null);
      },
    });

  const saveUser = (user: User) => {
    const exists = state.users.some((u) => u.id === user.id);
    update({
      users: exists
        ? state.users.map((u) => (u.id === user.id ? user : u))
        : [...state.users, user],
    });
    setEditing(null);
  };

  const deleteUser = (user: User) => {
    const received = state.history.filter((h) => h.recipientId === user.id).length;
    setPendingConfirm({
      title: `Xóa ${user.name}?`,
      message:
        received > 0
          ? `${received} phần quà người này đã nhận trở lại thùng quà.`
          : 'Quà ghi sẵn cho người này sẽ chuyển thành ngẫu nhiên.',
      confirmLabel: 'Xóa người',
      action: () => {
        const history = state.history.filter((h) => h.recipientId !== user.id);
        const given = new Set(history.map((h) => h.giftId));
        update({
          users: state.users.filter((u) => u.id !== user.id),
          gifts: state.gifts.map((g) => ({
            ...g,
            recipientId: g.recipientId === user.id ? null : g.recipientId,
            giverId: g.giverId === user.id ? null : g.giverId,
            ...(g.drawn && !given.has(g.id)
              ? { drawn: false, drawnAt: undefined, actualGiverName: undefined }
              : {}),
          })),
          history,
        });
        setEditing(null);
      },
    });
  };

  const downloadBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yep-gift-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const replaceEverything = (changes: Partial<GameState>) => {
    downloadBackup();
    update(changes);
    setEditing(null);
  };

  const handleResetDraws = () =>
    setPendingConfirm({
      title: 'Đặt lại lượt quay?',
      message: `${state.history.length} lượt đã trao sẽ bị xóa, mọi quà trở về Chưa trao. Bản sao lưu được tải về máy trước.`,
      confirmLabel: 'Đặt lại lượt quay',
      action: () =>
        replaceEverything({
          gifts: state.gifts.map((g) => ({
            ...g,
            drawn: false,
            drawnAt: undefined,
            actualGiverName: undefined,
          })),
          history: [],
        }),
    });

  const handleRenumber = () =>
    setPendingConfirm({
      title: 'Đánh số lại theo tên?',
      message:
        'Mọi người được đánh số từ 1 theo thứ tự tên. Nếu đã phát số cho mọi người thì số đó có thể không còn đúng. Bản sao lưu được tải về máy trước.',
      confirmLabel: 'Đánh số lại',
      action: () => replaceEverything({ users: numberByName(state.users) }),
    });

  const handleRestoreDefaults = () =>
    setPendingConfirm({
      title: 'Khôi phục danh sách gốc?',
      message:
        'Mọi chỉnh sửa về quà, người chơi và lượt đã trao sẽ bị thay bằng danh sách ban đầu. Bản sao lưu được tải về máy trước.',
      confirmLabel: 'Khôi phục danh sách gốc',
      action: () => replaceEverything(createInitialState()),
    });

  const handleImport = async (file: File) => {
    try {
      const raw = JSON.parse(await file.text()) as GameState;
      if (!Array.isArray(raw.users) || !Array.isArray(raw.gifts)) throw new Error();
      const isOld = raw.version === undefined;
      const parsed = isOld ? upgradeState(raw) : raw;
      setPendingConfirm({
        title: 'Thay dữ liệu bằng file này?',
        message: `File có ${parsed.gifts.length} phần quà và ${parsed.users.length} người. ${
          isOld ? 'File thuộc bản cũ nên không giữ được các lượt đã quay. ' : ''
        }Bản sao lưu của dữ liệu hiện tại được tải về máy trước.`,
        confirmLabel: 'Thay dữ liệu',
        action: () =>
          replaceEverything({
            eventTitle: parsed.eventTitle ?? state.eventTitle,
            users: parsed.users,
            gifts: parsed.gifts,
            history: Array.isArray(parsed.history) ? parsed.history : [],
          }),
      });
    } catch {
      onNotice('File này không phải bản sao lưu của YEP Gift.');
    }
  };

  const addGift = () =>
    setEditing({
      kind: 'gift',
      isNew: true,
      item: {
        id: `g-${crypto.randomUUID()}`,
        giftNumber: Math.max(0, ...state.gifts.map((g) => g.giftNumber)) + 1,
        recipientId: null,
        giverType: 'free',
        giverId: null,
        giverName: 'Tự do',
        drawn: false,
      },
    });

  const addUser = () =>
    setEditing({
      kind: 'user',
      isNew: true,
      item: {
        id: `u-${crypto.randomUUID()}`,
        rowNumber: Math.max(0, ...users.map((u) => u.rowNumber)) + 1,
        name: '',
        isAdmin: false,
      },
    });

  const lastUpdate = `Sửa lần cuối ${new Date(state.updatedAt).toLocaleString('vi-VN')}`;

  return (
    <div className="min-h-dvh">
      <header className="setup-bar">
        <h1 className="brand text-stage max-sm:sr-only">YEP Gift</h1>
        <div role="tablist" className="flex gap-6 max-lg:order-last max-lg:w-full">
          <button
            type="button"
            role="tab"
            className="tab"
            aria-selected={view === 'gifts'}
            onClick={() => switchView('gifts')}
          >
            Quà ({state.gifts.length})
          </button>
          <button
            type="button"
            role="tab"
            className="tab"
            aria-selected={view === 'users'}
            onClick={() => switchView('users')}
          >
            Người chơi ({users.length})
          </button>
        </div>
        <button type="button" className="link ml-auto max-sm:ml-0 max-sm:mr-auto max-sm:px-0" onClick={onLogout}>
          Thoát
        </button>
        <div className="max-lg:order-1">
          <DataMenu
            footnote={lastUpdate}
            onExport={downloadBackup}
            onImport={handleImport}
            onRenumber={handleRenumber}
            onResetDraws={handleResetDraws}
            onRestoreDefaults={handleRestoreDefaults}
          />
        </div>
        <button type="button" className="btn btn-red max-lg:order-1" onClick={onBackToStage}>
          <span className="max-sm:hidden">Về màn quay số</span>
          <span className="sm:hidden">Màn quay</span>
        </button>
      </header>

      {warning && (
        <p role="status" className="bg-gold px-8 py-2 font-semibold">
          {warning}
        </p>
      )}

      <div className="flex items-start">
        <main className="flex min-w-0 flex-1 flex-col gap-4 px-4 py-6 lg:px-8">
          <div className="flex flex-wrap gap-3">
            <div className="relative min-w-56 flex-1">
              <Search className="pointer-events-none absolute top-3 left-3.5 text-ink-muted" />
              <input
                type="search"
                className="input pl-12"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Tìm trong danh sách"
                placeholder={
                  view === 'gifts' ? 'Tìm số, người nhận hoặc người trao' : 'Tìm tên hoặc số'
                }
              />
            </div>
            <button
              type="button"
              className="btn btn-line min-h-12"
              onClick={() => setShowImport(true)}
            >
              <Upload />
              Tải danh sách lên
            </button>
            <button
              type="button"
              className="btn btn-red min-h-12"
              onClick={view === 'gifts' ? addGift : addUser}
            >
              <Plus />
              {view === 'gifts' ? 'Thêm quà' : 'Thêm người'}
            </button>
          </div>

          {view === 'gifts' ? (
            <>
              <FilterChips<GiftFilter>
                value={giftFilter}
                onChange={setGiftFilter}
                options={[
                  ['all', 'Tất cả', countGifts('all')],
                  ['pending', 'Chưa trao', countGifts('pending')],
                  ['drawn', 'Đã trao', countGifts('drawn')],
                  ['paired', 'Đúng cặp', countGifts('paired')],
                  ['random', 'Người nhận ngẫu nhiên', countGifts('random')],
                  ['free', 'Trao tự do', countGifts('free')],
                ]}
              />
              <p className={`font-semibold ${spare < 0 ? 'text-danger' : ''}`}>{supplyText(spare)}</p>
              <table className="list">
                <thead>
                  <tr>
                    <th>Số</th>
                    <th>Người nhận</th>
                    <th className="wide">Người trao</th>
                    <th className="wide">Trạng thái</th>
                    <th>
                      <span className="sr-only">Thao tác</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleGifts.map((g) => (
                    <tr key={g.id} aria-current={editing?.item.id === g.id || undefined}>
                      <td className="no">{g.giftNumber}</td>
                      <td>
                        {recipientText(g) ? (
                          <span className="font-semibold">{recipientText(g)}</span>
                        ) : (
                          <span className="text-ink-muted">Ngẫu nhiên</span>
                        )}
                        {g.note && <span className="block text-sm text-ink-muted">{g.note}</span>}
                        <span className="mt-1 flex flex-wrap items-center gap-2 pb-1 text-sm min-[720px]:hidden">
                          <StatusTag drawn={g.drawn} />
                          <GiverCell gift={g} />
                        </span>
                      </td>
                      <td className="wide">
                        <GiverCell gift={g} />
                      </td>
                      <td className="wide">
                        <StatusTag drawn={g.drawn} />
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="link"
                          aria-label={`Sửa quà số ${g.giftNumber}`}
                          onClick={() => setEditing({ kind: 'gift', item: g, isNew: false })}
                        >
                          Sửa
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : (
            <>
              <FilterChips<UserFilter>
                value={userFilter}
                onChange={setUserFilter}
                options={[
                  ['all', 'Tất cả', countUsers('all')],
                  ['received', 'Đã nhận quà', countUsers('received')],
                  ['waiting', 'Chưa nhận quà', countUsers('waiting')],
                  ['paired', 'Có quà ghi sẵn', countUsers('paired')],
                  ['multi_giver', 'Tặng nhiều quà', countUsers('multi_giver')],
                  ['admin', 'Ban Tổ Chức', countUsers('admin')],
                ]}
              />
              <table className="list">
                <thead>
                  <tr>
                    <th>Số</th>
                    <th>Họ và tên</th>
                    <th className="wide">Quà nhận</th>
                    <th className="wide">Quà tặng</th>
                    <th>
                      <span className="sr-only">Thao tác</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleUsers.map((u) => {
                    const got = received.get(u.id);
                    const waiting = paired.get(u.id)?.filter((n) => !got?.includes(n)) ?? [];
                    const gets = [
                      got && `Đã nhận quà ${got.join(', ')}`,
                      waiting.length > 0 && `Ghi sẵn quà ${waiting.join(', ')}`,
                    ]
                      .filter(Boolean)
                      .join('. ');
                    return (
                      <tr key={u.id} aria-current={editing?.item.id === u.id || undefined}>
                        <td className="no">{u.rowNumber}</td>
                        <td>
                          <span className="font-semibold">{u.name}</span>
                          {u.isAdmin && (
                            <span className="block text-sm text-ink-muted">
                              {u.adminRole ?? 'BTC'}
                            </span>
                          )}
                          <span className="text-sm text-ink-muted min-[720px]:hidden">
                            {gets || 'Ngẫu nhiên'}
                          </span>
                        </td>
                        <td className="wide">
                          {gets || <span className="text-ink-muted">Ngẫu nhiên</span>}
                        </td>
                        <td className="wide">{given.get(u.id)?.join(', ')}</td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="link"
                            aria-label={`Sửa ${u.name}`}
                            onClick={() => setEditing({ kind: 'user', item: u, isNew: false })}
                          >
                            Sửa
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          )}

          {isEmpty && (
            <p className="py-12 text-center text-ink-muted">
              Không có kết quả. Thử từ khóa khác hoặc chọn Tất cả.
            </p>
          )}
        </main>

        {editing?.kind === 'gift' && (
          <GiftEditor
            key={editing.item.id}
            gift={editing.item}
            isNew={editing.isNew}
            users={users}
            gifts={state.gifts}
            onSave={saveGift}
            onDelete={() => deleteGift(editing.item)}
            onClose={closeEditor}
          />
        )}
        {editing?.kind === 'user' && (
          <UserEditor
            key={editing.item.id}
            user={editing.item}
            isNew={editing.isNew}
            users={users}
            onSave={saveUser}
            onDelete={() => deleteUser(editing.item)}
            onClose={closeEditor}
          />
        )}
      </div>

      {showImport && (
        <ImportPeopleDialog
          state={state}
          onImport={replaceEverything}
          onClose={() => setShowImport(false)}
        />
      )}

      {pendingConfirm && (
        <ConfirmDialog
          title={pendingConfirm.title}
          message={pendingConfirm.message}
          confirmLabel={pendingConfirm.confirmLabel}
          onConfirm={pendingConfirm.action}
          onClose={() => setPendingConfirm(null)}
        />
      )}
    </div>
  );
}
