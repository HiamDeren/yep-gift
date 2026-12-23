import { useCallback, useEffect, useState } from 'react';
import { Cloud, CloudOff, Gift, Settings, Sparkles } from 'lucide-react';
import { GamePage } from './pages/GamePage';
import { SetupPage } from './pages/SetupPage';
import type { AdminUser, DrawHistoryItem, GameState, Participant } from './types';
import { fetchRemoteState, loadLocalState, saveRemoteState } from './utils/storage';

type Tab = 'game' | 'setup';

export function App() {
  const [tab, setTab] = useState<Tab>(() =>
    window.location.hash === '#setup' ? 'setup' : 'game'
  );
  const [state, setState] = useState<GameState>(() => loadLocalState());
  const [cloudEnabled, setCloudEnabled] = useState(false);
  const [currentAdmin, setCurrentAdmin] = useState<AdminUser | null>(null);

  const syncFromServer = useCallback(async () => {
    const res = await fetchRemoteState();
    setState(res.state);
    setCloudEnabled(res.cloudEnabled);
  }, []);

  useEffect(() => {
    syncFromServer();
  }, [syncFromServer]);

  // Periodically sync on Game view so changes from Setup on another device appear live
  useEffect(() => {
    if (tab !== 'game' || !cloudEnabled) return;
    const id = window.setInterval(syncFromServer, 6000);
    return () => window.clearInterval(id);
  }, [tab, cloudEnabled, syncFromServer]);

  useEffect(() => {
    window.location.hash = tab === 'setup' ? '#setup' : '';
  }, [tab]);

  const updateAndPersist = (next: GameState) => {
    setState(next);
    saveRemoteState(next);
  };

  const handleConfirmDraw = (participant: Participant, actualGiver?: string) => {
    const now = new Date().toISOString();
    const historyItem: DrawHistoryItem = {
      id: `draw-${Date.now()}`,
      participantId: participant.id,
      participantName: participant.name,
      participantUnit: participant.unit,
      giftNumber: participant.giftNumber!,
      giverType: participant.giverType,
      giverName:
        participant.giverType === 'assigned'
          ? participant.giverName
          : actualGiver
            ? `Tự do (${actualGiver})`
            : 'Tự do',
      giverNumber: participant.giverNumber,
      drawnAt: now,
    };

    const nextState: GameState = {
      ...state,
      participants: state.participants.map((p) =>
        p.id === participant.id
          ? { ...p, drawn: true, drawnAt: now, actualGiver }
          : p
      ),
      history: [historyItem, ...state.history],
      updatedAt: now,
    };
    updateAndPersist(nextState);
  };

  const handleUndoHistory = (historyId: string) => {
    const target = state.history.find((h) => h.id === historyId);
    if (!target) return;
    const nextState: GameState = {
      ...state,
      participants: state.participants.map((p) =>
        p.id === target.participantId
          ? { ...p, drawn: false, drawnAt: undefined, actualGiver: undefined }
          : p
      ),
      history: state.history.filter((h) => h.id !== historyId),
      updatedAt: new Date().toISOString(),
    };
    updateAndPersist(nextState);
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-rose-500 text-slate-950 shadow-lg shadow-amber-500/20">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                  Year End Party 2026
                </h1>
                <Sparkles className="hidden h-4 w-4 text-amber-400 sm:inline" />
              </div>
              <p className="text-xs text-slate-400">Vòng Quay Trao Quà May Mắn</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div
              title={
                cloudEnabled
                  ? 'Đang đồng bộ Cloud (Cloudflare KV)'
                  : 'Chế độ lưu cục bộ (LocalStorage)'
              }
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium sm:flex ${
                cloudEnabled
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {cloudEnabled ? <Cloud className="h-3.5 w-3.5" /> : <CloudOff className="h-3.5 w-3.5" />}
              <span>{cloudEnabled ? 'Cloud Sync' : 'Local Mode'}</span>
            </div>

            <nav className="inline-flex rounded-xl bg-slate-900 p-1 ring-1 ring-white/10">
              <button
                type="button"
                onClick={() => setTab('game')}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                  tab === 'game'
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Gift className="h-4 w-4" />
                <span>Quay Số</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('setup')}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                  tab === 'setup'
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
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
            onLogout={() => setCurrentAdmin(null)}
            onUpdateState={updateAndPersist}
          />
        )}
      </main>
    </div>
  );
}

export default App;
