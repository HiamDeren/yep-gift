import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { RotateCcw, Settings, Undo2, Volume2, VolumeX } from 'lucide-react';
import { HistoryDialog } from '../components/HistoryDialog';
import { NumberBoard } from '../components/NumberBoard';
import { ResetDialog } from '../components/ResetDialog';
import { ResultTicket } from '../components/ResultTicket';
import type { GameState, GiftEntry, User } from '../types';
import {
  currentRound,
  type FreeGiver,
  giverCandidates,
  pickGift,
  randomItem,
  receivedCounts,
} from '../utils/draw';
import { soundFx } from '../utils/sound';
import type { ApiResult } from '../utils/storage';
import { randomPath, SPIN_TIME, spinPosition } from '../utils/spin';

interface GamePageProps {
  state: GameState;
  /** The list on screen may be an old one until the server has answered. */
  isLoading: boolean;
  warning: string | null;
  onConfirmDraw: (gift: GiftEntry, recipient: User, freeGiver: FreeGiver | null) => void;
  onUndoHistory: (historyId: string) => void;
  onReset: (password: string) => Promise<ApiResult>;
  onOpenSetup: () => void;
}

/** How long the winning square stays lit before the result opens. */
const HOLD_TIME = 380;
const GIVER_STEPS = 14;

const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function celebrate() {
  const colors = ['#ffc627', '#ffffff', '#0a6650', '#fff0c2'];
  const shared = { colors, disableForReducedMotion: true };
  confetti({ ...shared, particleCount: 95, spread: 80, origin: { y: 0.56 } });
  confetti({ ...shared, particleCount: 55, angle: 60, spread: 58, origin: { x: 0, y: 0.65 } });
  confetti({ ...shared, particleCount: 55, angle: 120, spread: 58, origin: { x: 1, y: 0.65 } });
}

interface Selection {
  recipient: User;
  gift: GiftEntry;
}

export function GamePage({
  state,
  isLoading,
  warning,
  onConfirmDraw,
  onUndoHistory,
  onReset,
  onOpenSetup,
}: GamePageProps) {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isSpinning, setIsSpinning] = useState(false);
  const [selected, setSelected] = useState<Selection | null>(null);
  const [freeGiver, setFreeGiver] = useState<FreeGiver | null>(null);
  const [rollingGiver, setRollingGiver] = useState<number | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const spinTimer = useRef<number | undefined>(undefined);
  const spinFrame = useRef(0);
  const boardRef = useRef<HTMLDivElement>(null);
  const reelRef = useRef<HTMLDivElement>(null);

  const round = useMemo(() => currentRound(state), [state]);
  const received = useMemo(() => receivedCounts(state), [state]);
  const open = useMemo(() => new Set(round.people.map((u) => u.id)), [round]);
  const total = state.gifts.length;
  const drawnCount = state.gifts.filter((g) => g.drawn).length;
  const giftsLeft = total - drawnCount;
  const lastDraw = state.history[0];

  useEffect(() => {
    soundFx.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(
    () => () => {
      window.clearTimeout(spinTimer.current);
      window.cancelAnimationFrame(spinFrame.current);
    },
    []
  );

  const pickGiver = useCallback((candidates: FreeGiver[]) => {
    if (candidates.length === 0) return;
    const chosen = randomItem(candidates);
    let step = 0;
    const tick = () => {
      if (step === GIVER_STEPS || prefersReducedMotion()) {
        setRollingGiver(null);
        setFreeGiver(chosen);
        soundFx.match();
        return;
      }
      step++;
      const progress = step / GIVER_STEPS;
      setRollingGiver(candidates[Math.floor(Math.random() * candidates.length)].number);
      soundFx.tick(step, progress);
      spinTimer.current = window.setTimeout(tick, 60 + progress ** 2 * 130);
    };
    tick();
  }, []);

  const reveal = useCallback((recipient: User) => {
    const gift = pickGift(state, recipient);
    setIsSpinning(false);
    if (!gift) return;
    setSelected({ recipient, gift });
    window.scrollTo(0, 0);
    soundFx.win();
    celebrate();
    if (gift.giverType === 'free') pickGiver(giverCandidates(state, recipient.id));
  }, [state, pickGiver]);

  const spin = useCallback(() => {
    if (isLoading || isSpinning || selected || round.people.length === 0) return;

    const winner = randomItem(round.people);
    if (prefersReducedMotion()) {
      reveal(winner);
      return;
    }

    setIsSpinning(true);
    soundFx.start();
    const path = randomPath(round.people, winner);
    const cellAt = (step: number) =>
      boardRef.current?.querySelector<HTMLElement>(`[data-user="${path[step - 1]?.id}"]`);
    const labelAt = (step: number) => (step === 0 ? '?' : String(path[step - 1]?.rowNumber ?? ''));
    let lit = 0;
    let startedAt: number | null = null;

    // Written straight to the page: rendering the whole board on every frame would stutter.
    const frame = (now: number) => {
      startedAt ??= now;
      const time = Math.min(now - startedAt, SPIN_TIME);
      const position = spinPosition(time);

      const step = Math.round(position);
      if (step > lit) {
        // A slow frame can skip squares; each still leaves its trail.
        for (; lit < step; lit++) {
          const passed = cellAt(lit);
          passed?.removeAttribute('data-lit');
          passed?.animate([{ backgroundColor: 'var(--color-gold)' }, {}], {
            duration: 650,
            easing: 'ease-out',
          });
        }
        const cell = cellAt(lit);
        // Its own trail from a moment ago would cover the light.
        cell?.getAnimations().forEach((a) => a.cancel());
        cell?.setAttribute('data-lit', '');
        soundFx.tick(lit, lit / path.length);
      }

      const from = Math.floor(position);
      Array.from(reelRef.current?.children ?? []).forEach((slot, i) => {
        slot.textContent = labelAt(from + i);
        (slot as HTMLElement).style.transform = `translateY(${(from + i - position) * 100}%)`;
      });

      if (time < SPIN_TIME) {
        spinFrame.current = window.requestAnimationFrame(frame);
        return;
      }
      const winnerCell = cellAt(lit);
      winnerCell?.setAttribute('data-lit', 'winner');
      spinTimer.current = window.setTimeout(() => {
        winnerCell?.removeAttribute('data-lit');
        reveal(winner);
      }, HOLD_TIME);
    };
    spinFrame.current = window.requestAnimationFrame(frame);
  }, [isLoading, isSpinning, selected, round, reveal]);

  // Space bar spins, so a presenter remote or keyboard works without aiming the mouse.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const onControl = (e.target as HTMLElement).closest('button, input, a, dialog');
      if (e.code !== 'Space' || e.repeat || onControl || showHistory || showReset) return;
      e.preventDefault();
      spin();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [spin, showHistory, showReset]);

  const backToBoard = () => {
    window.clearTimeout(spinTimer.current);
    setSelected(null);
    setFreeGiver(null);
    setRollingGiver(null);
  };

  const undo = (historyId: string) => {
    soundFx.back();
    onUndoHistory(historyId);
  };

  const confirm = () => {
    if (!selected || rollingGiver !== null) return;
    soundFx.given();
    onConfirmDraw(selected.gift, selected.recipient, freeGiver);
    backToBoard();
  };

  const otherGivers =
    selected?.gift.giverType === 'free'
      ? giverCandidates(state, selected.recipient.id, freeGiver?.userId)
      : [];
  // Every gift set to be given by the same person as this one.
  const giverGifts = state.gifts.filter(
    (g) =>
      selected?.gift.giverType === 'assigned' &&
      g.giverType === 'assigned' &&
      (selected.gift.giverId
        ? g.giverId === selected.gift.giverId
        : g.giverName.trim().toLowerCase() === selected.gift.giverName.trim().toLowerCase())
  );

  const spinLabel = isLoading
    ? 'Đang tải…'
    : isSpinning
      ? 'Đang quay…'
      : total === 0
        ? 'Chưa có quà'
        : giftsLeft === 0
          ? 'Đã trao hết quà'
          : round.people.length === 0
            ? 'Không còn người nhận'
            : 'Quay số';

  return (
    <div className={`on-stage stage ${selected ? '' : 'stage-ready'}`}>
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

      {selected ? (
        <main className="result-main">
          <ResultTicket
            gift={selected.gift}
            recipient={selected.recipient}
            giftOrder={(received.get(selected.recipient.id) ?? 0) + 1}
            giver={state.users.find((u) => u.id === selected.gift.giverId)}
            giverTurn={{
              current: giverGifts.filter((g) => g.drawn).length + 1,
              total: giverGifts.length,
            }}
            freeGiver={freeGiver}
            rollingGiver={rollingGiver}
            onPickAgain={otherGivers.length > 0 ? () => pickGiver(otherGivers) : undefined}
          />
          <div className="action-dock flex justify-center gap-6 max-sm:gap-3">
            <button
              type="button"
              className="btn btn-gold max-sm:min-h-14 max-sm:flex-1 max-sm:px-2 max-sm:text-lg"
              disabled={rollingGiver !== null}
              onClick={confirm}
            >
              Đã trao quà
            </button>
            <button type="button" className="btn btn-ghost btn-big max-sm:min-h-14 max-sm:px-2.5 max-sm:text-base" onClick={() => {
                soundFx.back();
                backToBoard();
              }}
            >
              Quay lại số khác
            </button>
          </div>
        </main>
      ) : (
        <>
          <main className="ready-main">
            <div className="ready-left">
              <section className="ticket ready-ticket">
                <div className="big-number">
                  {isSpinning ? (
                    <div className="reel" ref={reelRef} aria-hidden="true">
                      <span>?</span>
                      <span />
                    </div>
                  ) : (
                    '?'
                  )}
                </div>
                <p className="foot notch">
                  {round.people.length > 0
                    ? `Đợt ${round.number}: còn ${round.people.length} người, ${giftsLeft} phần quà`
                    : total > 0
                      ? 'Thùng quà đã hết'
                      : 'Vào Setup để thêm quà'}
                </p>
              </section>
              <div className="action-dock">
                <button
                  type="button"
                  className="btn btn-gold w-full"
                  disabled={isLoading || isSpinning || round.people.length === 0}
                  onClick={spin}
                >
                  {spinLabel}
                </button>
              </div>
            </div>
            <NumberBoard
              boardRef={boardRef}
              users={state.users}
              open={open}
              received={received}
              disabled={isLoading || isSpinning}
              onOpen={reveal}
            />
          </main>

          <footer className="stage-foot">
            {lastDraw ? (
              <>
                <span>
                  Vừa trao: {lastDraw.recipientName}, quà số {lastDraw.giftNumber}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={isLoading || isSpinning}
                  onClick={() => undo(lastDraw.id)}
                >
                  <Undo2 />
                  Hoàn tác
                </button>
                <button type="button" className="link px-0" onClick={() => setShowHistory(true)}>
                  Xem tất cả lượt đã trao
                </button>
              </>
            ) : (
              <span>Bấm Quay số, hoặc chọn thẳng một ô trên bảng.</span>
            )}
            <button
              type="button"
              className="btn btn-ghost sm:ml-auto"
              disabled={isLoading || isSpinning || drawnCount === 0}
              onClick={() => setShowReset(true)}
            >
              <RotateCcw />
              Đặt lại tất cả
            </button>
          </footer>
        </>
      )}

      {showHistory && (
        <HistoryDialog
          history={state.history}
          users={state.users}
          onUndo={undo}
          onClose={() => setShowHistory(false)}
        />
      )}
      {showReset && (
        <ResetDialog
          drawnCount={drawnCount}
          onReset={onReset}
          onClose={() => setShowReset(false)}
        />
      )}
    </div>
  );
}
