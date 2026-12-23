import { useCallback, useEffect, useRef, useState } from 'react';
import { Database, Gift, PartyPopper, Settings } from 'lucide-react';
import { GamePage } from './pages/GamePage';
import { SetupPage } from './pages/SetupPage';
import type { DbEngine, DrawHistoryItem, GameState, GiftEntry, User } from './types';
import {
  type ApiResult,
  fetchRemoteState,
  loadLocalState,
  logout,
  recordDrawRemote,
  saveLocalState,
  saveRemoteState,
  undoDrawRemote,
} from './utils/storage';

type Tab = 'game' | 'setup';

export function App() {
  const [tab, setTab] = useState<Tab>(() =>
    window.location.hash === '#setup' ? 'setup' : 'game'
  );
  const [state, setState] = useState<GameState>(() => loadLocalState());
  const [dbEngine, setDbEngine] = useState<DbEngine>('local');
  const [currentAdmin, setCurrentAdmin] = useState<User | null>(null);

  // Lets a poll notice that a change was made while it was in flight, so its older
  // snapshot does not overwrite the screen.
  const writes = useRef({ pending: 0, count: 0 });

  const syncFromServer = useCallback(async () => {
    if (writes.current.pending > 0) return;
    const startedAt = writes.current.count;
    const res = await fetchRemoteState();
    if (!res || writes.current.count !== startedAt) return;
    if (res.state) setState(res.state);
    setDbEngine(res.dbEngine);
  }, []);

  useEffect(() => {
    syncFromServer();
  }, [syncFromServer]);

  useEffect(() => {
    const id = window.setInterval(syncFromServer, 6000);
    return () => window.clearInterval(id);
  }, [syncFromServer]);

  useEffect(() => {
    window.location.hash = tab === 'setup' ? '#setup' : '';
  }, [tab]);

  const persist = async (next: GameState, request: () => Promise<ApiResult>) => {
    setState(next);
    saveLocalState(next);
    if (dbEngine === 'local') return;

    writes.current.count++;
    writes.current.pending++;
    const result = await request();
    writes.current.pending--;
    if (result.ok) return;

    if (result.status === 401) setCurrentAdmin(null);
    await syncFromServer();
    window.alert(`Chưa lưu được vào database: ${result.error}`);
  };

  const updateAndPersist = (next: GameState) => {
    const nextState = { ...next, dbEngine };
    persist(nextState, () => saveRemoteState(nextState));
  };

  const handleConfirmDraw = (gift: GiftEntry, recipient: User, actualGiver?: string) => {
    const now = new Date().toISOString();
    const historyItem: DrawHistoryItem = {
      id: `draw-${Date.now()}`,
      giftId: gift.id,
      giftNumber: gift.giftNumber,
      recipientId: recipient.id,
      recipientName: recipient.name,
      giverType: gift.giverType,
      giverName:
        gift.giverType === 'assigned'
          ? gift.giverName
          : actualGiver
            ? `Tự do (${actualGiver})`
            : 'Tự do',
      giverNumber: gift.giverNumber,
      drawnAt: now,
    };

    const nextState: GameState = {
      ...state,
      gifts: state.gifts.map((g) =>
        g.id === gift.id
          ? { ...g, drawn: true, drawnAt: now, actualGiverName: actualGiver }
          : g
      ),
      history: [historyItem, ...state.history],
      updatedAt: now,
      dbEngine,
    };
    persist(nextState, () => recordDrawRemote(historyItem, actualGiver));
  };

  const handleUndoHistory = (historyId: string) => {
    const target = state.history.find((h) => h.id === historyId);
    if (!target) return;
    const nextState: GameState = {
      ...state,
      gifts: state.gifts.map((g) =>
        g.id === target.giftId
          ? { ...g, drawn: false, drawnAt: undefined, actualGiverName: undefined }
          : g
      ),
      history: state.history.filter((h) => h.id !== historyId),
      updatedAt: new Date().toISOString(),
      dbEngine,
    };
    persist(nextState, () => undoDrawRemote(historyId));
  };

  const engineLabel = dbEngine === 'neon' ? 'Neon Postgres' : 'Local Mode';

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-100/70 via-[#FFFBF4] to-rose-50/50 text-stone-900">
      {/* Bright Festive Header */}
      <header className="sticky top-0 z-40 border-b border-amber-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-600 via-red-500 to-amber-500 text-white shadow-md shadow-rose-500/20">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-lg font-extrabold tracking-tight text-stone-900 sm:text-xl">
                  YEP Gift
                </h1>
                <PartyPopper className="h-4 w-4 text-rose-500" />
              </div>
              <p className="text-xs font-medium text-stone-500">
                Year End Party 2026 · Trao Quà May Mắn
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div
              className={`hidden items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold sm:flex ${
                dbEngine === 'neon'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-stone-100 text-stone-600'
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              <span>{engineLabel}</span>
            </div>

            <nav className="inline-flex rounded-2xl bg-amber-100/70 p-1 ring-1 ring-amber-200/80">
              <button
                type="button"
                onClick={() => setTab('game')}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-sm font-bold transition ${
                  tab === 'game'
                    ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Gift className="h-4 w-4" />
                <span>Quay Số</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('setup')}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-sm font-bold transition ${
                  tab === 'setup'
                    ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Settings className="h-4 w-4" />
                <span>Setup & Số</span>
              </button>
            </nav>
          </div>
        </div>
      </header>

      <main className="pb-12">
        {tab === 'game' ? (
          <GamePage
            state={state}
            onConfirmDraw={handleConfirmDraw}
            onUndoHistory={handleUndoHistory}
          />
        ) : (
          <SetupPage
            state={state}
            currentAdmin={currentAdmin}
            onLogin={(admin) => setCurrentAdmin(admin)}
            onLogout={() => {
              setCurrentAdmin(null);
              logout();
            }}
            onUpdateState={updateAndPersist}
          />
        )}
      </main>
    </div>
  );
}

export default App;
