import { useCallback, useEffect, useRef, useState } from 'react';
import { GamePage } from './pages/GamePage';
import { LoginPage } from './pages/LoginPage';
import { SetupPage } from './pages/SetupPage';
import { type FreeGiver, receivedCounts } from './utils/draw';
import type { DbEngine, DrawHistoryItem, GameState, GiftEntry, User } from './types';
import {
  type ApiResult,
  downloadBackup,
  fetchRemoteState,
  loadLocalState,
  logout,
  recordDrawRemote,
  resetDrawsRemote,
  saveLocalState,
  saveRemoteState,
  undoDrawRemote,
  withoutDraws,
} from './utils/storage';

type Tab = 'game' | 'setup';

const tabFromAddress = (): Tab => (window.location.hash === '#setup' ? 'setup' : 'game');

export function App() {
  const [tab, setTab] = useState<Tab>(tabFromAddress);
  const [state, setState] = useState<GameState>(() => loadLocalState());
  // null until the server has answered once.
  const [dbEngine, setDbEngine] = useState<DbEngine | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Lets a poll notice that a change was made while it was in flight, so its older
  // snapshot does not overwrite the screen.
  const writes = useRef({ pending: 0, count: 0 });

  const syncFromServer = useCallback(async () => {
    if (writes.current.pending > 0) return;
    const startedAt = writes.current.count;
    const res = await fetchRemoteState();
    setIsOffline(!res);
    if (!res || writes.current.count !== startedAt) return;
    if (res.state) setState(res.state);
    setDbEngine(res.dbEngine);
  }, []);

  useEffect(() => {
    syncFromServer();
    const id = window.setInterval(syncFromServer, 6000);
    return () => window.clearInterval(id);
  }, [syncFromServer]);

  useEffect(() => {
    window.location.hash = tab === 'setup' ? '#setup' : '';
    window.scrollTo(0, 0);
  }, [tab]);

  // The browser's back button, or #setup typed into the address bar.
  useEffect(() => {
    const follow = () => setTab(tabFromAddress());
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);

  const persist = async (next: GameState, request: () => Promise<ApiResult>) => {
    setState(next);
    saveLocalState(next);
    if (dbEngine === 'local') return;

    writes.current.count++;
    writes.current.pending++;
    const result = await request();
    writes.current.pending--;
    if (result.ok) return;

    if (result.status === 401) setIsSignedIn(false);
    setNotice(
      `Chưa lưu được. ${result.error}${
        result.status === 401 ? '' : ' Kiểm tra lại rồi làm lại thao tác vừa rồi.'
      }`
    );
    await syncFromServer();
  };

  const updateAndPersist = (next: GameState) => {
    persist(next, () => saveRemoteState(next));
  };

  const handleConfirmDraw = (gift: GiftEntry, recipient: User, freeGiver: FreeGiver | null) => {
    const actualGiver = freeGiver?.name;
    const now = new Date().toISOString();
    const historyItem: DrawHistoryItem = {
      id: `draw-${crypto.randomUUID()}`,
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
      giverNumber:
        (gift.giverType === 'assigned'
          ? state.users.find((u) => u.id === gift.giverId)?.rowNumber
          : freeGiver?.number) ?? null,
      drawnAt: now,
    };

    const nextState: GameState = {
      ...state,
      gifts: state.gifts.map((g) =>
        g.id === gift.id ? { ...g, drawn: true, drawnAt: now, actualGiverName: actualGiver } : g
      ),
      history: [historyItem, ...state.history],
      updatedAt: now,
    };
    const receivedBefore = receivedCounts(state).get(recipient.id) ?? 0;
    persist(nextState, () => recordDrawRemote(historyItem, receivedBefore, actualGiver));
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
    };
    persist(nextState, () => undoDrawRemote(historyId));
  };

  /** Unlike a draw, the screen only changes once the server has agreed. */
  const handleReset = async (password: string): Promise<ApiResult> => {
    writes.current.count++;
    writes.current.pending++;
    const result = await resetDrawsRemote(password);
    writes.current.pending--;
    if (result.ok) {
      downloadBackup(state);
      const next = withoutDraws(state);
      setState(next);
      saveLocalState(next);
    }
    return result;
  };

  const warning = isOffline
    ? 'Mất kết nối. Lượt trao lúc này có thể chưa được lưu.'
    : dbEngine === 'local'
      ? 'Chưa kết nối database. Dữ liệu chỉ lưu trên máy này.'
      : null;

  return (
    <>
      {tab === 'game' ? (
        <GamePage
          state={state}
          isLoading={dbEngine === null && !isOffline}
          warning={warning}
          onConfirmDraw={handleConfirmDraw}
          onUndoHistory={handleUndoHistory}
          onReset={handleReset}
          onOpenSetup={() => setTab('setup')}
        />
      ) : isSignedIn ? (
        <SetupPage
          state={state}
          warning={warning}
          onUpdateState={updateAndPersist}
          onNotice={setNotice}
          onBackToStage={() => setTab('game')}
          onLogout={() => {
            setIsSignedIn(false);
            logout();
          }}
        />
      ) : (
        <LoginPage onLogin={() => setIsSignedIn(true)} onBackToStage={() => setTab('game')} />
      )}

      {notice && (
        <div role="alert" className="notice">
          <span>{notice}</span>
          <button type="button" className="btn btn-red" onClick={() => setNotice(null)}>
            Đã hiểu
          </button>
        </div>
      )}
    </>
  );
}

export default App;
