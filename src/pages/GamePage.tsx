import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Settings, Undo2, Volume2, VolumeX } from 'lucide-react';
import { HistoryDialog } from '../components/HistoryDialog';
import { NumberBoard } from '../components/NumberBoard';
import { ResultTicket, type Turn } from '../components/ResultTicket';
import type { GameState, GiftEntry, User } from '../types';
import { soundFx } from '../utils/sound';

interface GamePageProps {
  state: GameState;
  warning: string | null;
  onConfirmDraw: (gift: GiftEntry, recipient: User, actualGiver?: string) => void;
  onUndoHistory: (historyId: string) => void;
  onOpenSetup: () => void;
}

const SPIN_STEPS = 28;

const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function celebrate() {
  const colors = ['#ffc627', '#ffffff', '#0a6650', '#fff0c2'];
  const shared = { colors, disableForReducedMotion: true };
  confetti({ ...shared, particleCount: 95, spread: 80, origin: { y: 0.56 } });
  confetti({ ...shared, particleCount: 55, angle: 60, spread: 58, origin: { x: 0, y: 0.65 } });
  confetti({ ...shared, particleCount: 55, angle: 120, spread: 58, origin: { x: 1, y: 0.65 } });
}

/** Which of a person's several gifts this one is. */
function turnOf(gifts: GiftEntry[]): Turn {
  return { current: gifts.filter((g) => g.drawn).length + 1, total: gifts.length };
}

const sameGiver = (a: GiftEntry, b: GiftEntry) =>
  b.giverType === 'assigned' &&
  (a.giverId
    ? a.giverId === b.giverId
    : a.giverName.trim().toLowerCase() === b.giverName.trim().toLowerCase());

export function GamePage({
  state,
  warning,
  onConfirmDraw,
  onUndoHistory,
  onOpenSetup,
}: GamePageProps) {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isSpinning, setIsSpinning] = useState(false);
  const [rollingNumber, setRollingNumber] = useState<number | null>(null);
  const [selectedGift, setSelectedGift] = useState<GiftEntry | null>(null);
  const [customGiver, setCustomGiver] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const spinTimer = useRef<number | undefined>(undefined);

  const remaining = useMemo(() => state.gifts.filter((g) => !g.drawn), [state.gifts]);
  const total = state.gifts.length;
  const drawnCount = total - remaining.length;
  const recipient = selectedGift && state.users.find((u) => u.id === selectedGift.recipientId);
  const lastDraw = state.history[0];

  useEffect(() => {
    soundFx.enabled = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => () => window.clearTimeout(spinTimer.current), []);

  const reveal = useCallback((gift: GiftEntry) => {
    setIsSpinning(false);
    setRollingNumber(null);
    setCustomGiver('');
    setSelectedGift(gift);
    window.scrollTo(0, 0);
    soundFx.win();
    celebrate();
  }, []);

  const spin = useCallback(() => {
    if (isSpinning || selectedGift || remaining.length === 0) return;

    const [random] = crypto.getRandomValues(new Uint32Array(1));
    const winner = remaining[random % remaining.length];
    if (prefersReducedMotion()) {
      reveal(winner);
      return;
    }

    setIsSpinning(true);
    let step = 0;
    const tick = () => {
      step++;
      const progress = step / SPIN_STEPS;
      setRollingNumber(remaining[Math.floor(Math.random() * remaining.length)].giftNumber);
      soundFx.tick(0.85 + progress * 0.45);
      spinTimer.current = window.setTimeout(
        step < SPIN_STEPS ? tick : () => reveal(winner),
        45 + progress ** 2.4 * 230
      );
    };
    tick();
  }, [isSpinning, selectedGift, remaining, reveal]);

  // Space bar spins, so a presenter remote or keyboard works without aiming the mouse.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const onControl = (e.target as HTMLElement).closest('button, input, a, dialog');
      if (e.code !== 'Space' || e.repeat || onControl || showHistory) return;
      e.preventDefault();
      spin();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [spin, showHistory]);

  const backToBoard = () => {
    setSelectedGift(null);
    setCustomGiver('');
  };

  const confirm = () => {
    if (!selectedGift || !recipient) return;
    const actualGiver = selectedGift.giverType === 'free' ? customGiver.trim() : '';
    onConfirmDraw(selectedGift, recipient, actualGiver || undefined);
    backToBoard();
  };

  const spinLabel = isSpinning
    ? 'Đang quay…'
    : total === 0
      ? 'Chưa có quà'
      : remaining.length === 0
        ? 'Đã trao hết quà'
        : 'Quay số';

  return (
    <div className={`on-stage stage ${selectedGift ? '' : 'stage-ready'}`}>
      <header className="stage-bar">
        <h1 className="brand">YEP Gift</h1>
        <div className="ml-auto flex items-center gap-3 whitespace-nowrap lg:text-xl">
          <span>
            <span className="hidden sm:inline">Đã trao </span>
            {drawnCount}/{total}
          </span>
          <span className="track hidden lg:block" aria-hidden="true">
            <i style={{ width: `${total ? (drawnCount / total) * 100 : 0}%` }} />
          </span>
        </div>
        <button
          type="button"
          className="btn btn-ghost max-sm:px-3"
          aria-pressed={soundEnabled}
          onClick={() => setSoundEnabled((v) => !v)}
        >
          {soundEnabled ? <Volume2 /> : <VolumeX />}
          <span className="max-sm:sr-only">{soundEnabled ? 'Âm thanh bật' : 'Âm thanh tắt'}</span>
        </button>
        <button type="button" className="btn btn-ghost max-sm:px-3" onClick={onOpenSetup}>
          <Settings className="sm:hidden" />
          <span className="max-sm:sr-only">Setup</span>
        </button>
      </header>

      {warning && (
        <p role="status" className="bg-gold px-4 py-2 text-center font-semibold text-ink">
          {warning}
        </p>
      )}

      {selectedGift && recipient ? (
        <main className="result-main">
          <ResultTicket
            gift={selectedGift}
            recipient={recipient}
            recipientTurn={turnOf(state.gifts.filter((g) => g.recipientId === recipient.id))}
            giverTurn={turnOf(state.gifts.filter((g) => sameGiver(selectedGift, g)))}
            customGiver={customGiver}
            onCustomGiverChange={setCustomGiver}
          />
          <div className="action-dock flex justify-center gap-6 max-sm:gap-3">
            <button
              type="button"
              className="btn btn-gold max-sm:min-h-14 max-sm:flex-1 max-sm:px-2 max-sm:text-lg"
              onClick={confirm}
            >
              Đã trao quà
            </button>
            <button type="button" className="btn btn-ghost btn-big max-sm:min-h-14 max-sm:px-2.5 max-sm:text-base" onClick={backToBoard}>
              Quay lại số khác
            </button>
          </div>
        </main>
      ) : (
        <>
          <main className="ready-main">
            <div className="ready-left">
              <section className="ticket ready-ticket">
                <div className="big-number">{rollingNumber ?? '?'}</div>
                <p className="foot notch">
                  {remaining.length > 0
                    ? `Còn ${remaining.length} phần quà trong thùng`
                    : total > 0
                      ? 'Thùng quà đã hết'
                      : 'Vào Setup để thêm quà'}
                </p>
              </section>
              <div className="action-dock">
                <button
                  type="button"
                  className="btn btn-gold w-full"
                  disabled={isSpinning || remaining.length === 0}
                  onClick={spin}
                >
                  {spinLabel}
                </button>
              </div>
            </div>
            <NumberBoard gifts={state.gifts} disabled={isSpinning} onOpen={reveal} />
          </main>

          <footer className="stage-foot">
            {lastDraw ? (
              <>
                <span>
                  Vừa trao: {lastDraw.giftNumber} · {lastDraw.recipientName}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={isSpinning}
                  onClick={() => onUndoHistory(lastDraw.id)}
                >
                  <Undo2 />
                  Hoàn tác
                </button>
                <button type="button" className="link px-0 sm:ml-auto" onClick={() => setShowHistory(true)}>
                  Xem tất cả lượt đã trao
                </button>
              </>
            ) : (
              <span>Bấm Quay số, hoặc chọn thẳng một ô trên bảng.</span>
            )}
          </footer>
        </>
      )}

      {showHistory && (
        <HistoryDialog
          history={state.history}
          onUndo={onUndoHistory}
          onClose={() => setShowHistory(false)}
        />
      )}
    </div>
  );
}
