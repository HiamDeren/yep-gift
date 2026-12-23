import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  CheckCircle2,
  Gift,
  History,
  RotateCcw,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  Dices,
  Grid3X3,
} from 'lucide-react';
import type { GameState, Participant } from '../types';
import { soundFx } from '../utils/sound';

interface GamePageProps {
  state: GameState;
  onConfirmDraw: (participant: Participant, actualGiver?: string) => void;
  onUndoHistory: (historyId: string) => void;
}

type GameMode = 'slot' | 'grid';

export function GamePage({ state, onConfirmDraw, onUndoHistory }: GamePageProps) {
  const [mode, setMode] = useState<GameMode>('slot');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isSpinning, setIsSpinning] = useState(false);
  const [displayNumber, setDisplayNumber] = useState<number | null>(null);
  const [selectedWinner, setSelectedWinner] = useState<Participant | null>(null);
  const [customGiver, setCustomGiver] = useState('');
  const [showDrawnInGrid, setShowDrawnInGrid] = useState(false);
  const [searchHistory, setSearchHistory] = useState('');
  const spinTimerRef = useRef<number | null>(null);

  // Only participants with a valid giftNumber participate
  const eligibleParticipants = useMemo(
    () => state.participants.filter((p) => p.giftNumber !== null && p.giftNumber > 0),
    [state.participants]
  );

  const remainingParticipants = useMemo(
    () => eligibleParticipants.filter((p) => !p.drawn),
    [eligibleParticipants]
  );

  const excludedCount = state.participants.length - eligibleParticipants.length;
  const drawnCount = eligibleParticipants.length - remainingParticipants.length;
  const progressPct =
    eligibleParticipants.length > 0
      ? Math.round((drawnCount / eligibleParticipants.length) * 100)
      : 0;

  useEffect(() => {
    soundFx.enabled = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  const triggerConfetti = () => {
    confetti({
      particleCount: 90,
      spread: 75,
      origin: { y: 0.58 },
      colors: ['#fbbf24', '#f43f5e', '#34d399', '#38bdf8', '#a855f7'],
    });
    setTimeout(() => {
      confetti({
        particleCount: 50,
        angle: 60,
        spread: 55,
        origin: { x: 0.1, y: 0.65 },
      });
      confetti({
        particleCount: 50,
        angle: 120,
        spread: 55,
        origin: { x: 0.9, y: 0.65 },
      });
    }, 220);
  };

  const revealWinner = (winner: Participant) => {
    setSelectedWinner(winner);
    setDisplayNumber(winner.giftNumber);
    setCustomGiver('');
    setIsSpinning(false);
    soundFx.win();
    triggerConfetti();
  };

  const handleSpin = () => {
    if (isSpinning || remainingParticipants.length === 0) return;

    setSelectedWinner(null);
    setIsSpinning(true);

    // Pick final winner using crypto random if available
    const array = new Uint32Array(1);
    crypto.getRandomValues(array);
    const winnerIndex = array[0] % remainingParticipants.length;
    const winner = remainingParticipants[winnerIndex];

    const totalSteps = 28;
    let step = 0;

    const runStep = () => {
      step++;
      const randomCandidate =
        remainingParticipants[Math.floor(Math.random() * remainingParticipants.length)];
      setDisplayNumber(randomCandidate.giftNumber);
      soundFx.tick(0.85 + (step / totalSteps) * 0.4);

      if (step < totalSteps) {
        // Ease-out delay: starts fast (45ms) and slows down (up to ~260ms)
        const progress = step / totalSteps;
        const delay = 45 + Math.pow(progress, 2.4) * 230;
        spinTimerRef.current = window.setTimeout(runStep, delay);
      } else {
        revealWinner(winner);
      }
    };

    runStep();
  };

  const handleConfirm = () => {
    if (!selectedWinner) return;
    onConfirmDraw(
      selectedWinner,
      selectedWinner.giverType === 'free' && customGiver.trim()
        ? customGiver.trim()
        : undefined
    );
    setSelectedWinner(null);
    setDisplayNumber(null);
    setCustomGiver('');
  };

  const handleCancelSelection = () => {
    setSelectedWinner(null);
    setDisplayNumber(null);
    setCustomGiver('');
  };

  // Lookup full giver info if giverNumber matches someone
  const matchedGiverParticipant = useMemo(() => {
    if (!selectedWinner || selectedWinner.giverNumber === null) return null;
    return (
      state.participants.find((p) => p.giftNumber === selectedWinner.giverNumber) ?? null
    );
  }, [selectedWinner, state.participants]);

  const gridItems = useMemo(() => {
    const list = showDrawnInGrid ? eligibleParticipants : remainingParticipants;
    return [...list].sort((a, b) => (a.giftNumber ?? 0) - (b.giftNumber ?? 0));
  }, [eligibleParticipants, remainingParticipants, showDrawnInGrid]);

  const filteredHistory = useMemo(() => {
    const q = searchHistory.trim().toLowerCase();
    if (!q) return state.history;
    return state.history.filter(
      (h) =>
        h.participantName.toLowerCase().includes(q) ||
        h.giverName.toLowerCase().includes(q) ||
        String(h.giftNumber).includes(q)
    );
  }, [state.history, searchHistory]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Stats & Mode Bar */}
      <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-white/10 bg-slate-900/70 p-4 backdrop-blur-md lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl bg-amber-500/15 px-3.5 py-2 text-amber-300 ring-1 ring-amber-400/30">
            <Users className="h-4 w-4" />
            <span className="text-sm font-semibold">
              Còn lại: <strong className="font-mono-num text-base">{remainingParticipants.length}</strong> / {eligibleParticipants.length}
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-emerald-500/15 px-3.5 py-2 text-emerald-300 ring-1 ring-emerald-400/30">
            <Trophy className="h-4 w-4" />
            <span className="text-sm font-semibold">
              Đã trao: <strong className="font-mono-num text-base">{drawnCount}</strong> ({progressPct}%)
            </span>
          </div>
          <div className="hidden items-center gap-2 rounded-xl bg-slate-800/80 px-3.5 py-2 text-slate-400 sm:flex">
            <span className="text-xs">Loại (chưa có số): {excludedCount} người</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-950/80 p-1 ring-1 ring-white/10">
            <button
              type="button"
              onClick={() => setMode('slot')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                mode === 'slot'
                  ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Dices className="h-4 w-4" />
              Quay Số May Mắn
            </button>
            <button
              type="button"
              onClick={() => setMode('grid')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                mode === 'grid'
                  ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Grid3X3 className="h-4 w-4" />
              Hộp Quà Bí Ẩn
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-800/80 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-amber-400" />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-500" />
            )}
            <span className="hidden sm:inline">{soundEnabled ? 'Âm thanh: Bật' : 'Âm thanh: Tắt'}</span>
          </button>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left / Stage Area (8 cols) */}
        <div className="lg:col-span-8">
          {mode === 'slot' ? (
            <div className="relative overflow-hidden rounded-3xl border border-amber-400/20 bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 p-6 shadow-2xl sm:p-10">
              {/* Decorative ambient glow */}
              <div className="pointer-events-none absolute -top-24 left-1/2 h-64 w-96 -translate-x-1/2 rounded-full bg-amber-500/15 blur-3xl" />

              <div className="relative flex flex-col items-center text-center">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-500/10 px-4 py-1 text-xs font-bold uppercase tracking-widest text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Lucky Gift Draw 2026
                </div>

                {/* Big Number Drum */}
                <div
                  className={`my-6 flex h-48 w-48 items-center justify-center rounded-full border-4 transition-all duration-300 sm:h-56 sm:w-56 ${
                    isSpinning
                      ? 'scale-105 border-amber-400 bg-gradient-to-br from-amber-500/25 to-rose-500/25 animate-pulse-glow'
                      : selectedWinner
                        ? 'border-emerald-400 bg-gradient-to-br from-emerald-500/20 to-amber-500/20 shadow-[0_0_60px_rgba(52,211,153,0.3)]'
                        : 'border-white/15 bg-slate-950/80 shadow-inner'
                  }`}
                >
                  {displayNumber !== null ? (
                    <span className="font-mono-num bg-gradient-to-b from-amber-200 via-amber-400 to-rose-400 bg-clip-text text-7xl font-extrabold tracking-tight text-transparent sm:text-8xl">
                      {String(displayNumber).padStart(2, '0')}
                    </span>
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-slate-500">
                      <Gift className="h-14 w-14 text-amber-400/60 animate-float-slow" />
                      <span className="text-xs font-semibold uppercase tracking-wider">Sẵn sàng</span>
                    </div>
                  )}
                </div>

                {/* Spin Button (hidden when winner card is open for confirmation) */}
                {!selectedWinner && (
                  <button
                    type="button"
                    disabled={isSpinning || remainingParticipants.length === 0}
                    onClick={handleSpin}
                    className="group relative inline-flex items-center gap-3 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-8 py-4 text-lg font-extrabold text-white shadow-xl shadow-rose-500/25 transition hover:scale-[1.02] hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Dices className={`h-6 w-6 ${isSpinning ? 'animate-spin' : ''}`} />
                    {remainingParticipants.length === 0
                      ? 'Đã hết quà trong danh sách!'
                      : isSpinning
                        ? 'Đang quay số may mắn...'
                        : 'QUAY SỐ NGAY'}
                  </button>
                )}
              </div>

              {/* Winner Spotlight Card */}
              {selectedWinner && (
                <div className="animate-pop-in relative mt-4 rounded-2xl border border-amber-400/40 bg-slate-950/90 p-6 shadow-2xl">
                  <div className="flex flex-col items-center text-center">
                    <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                      🎉 Chúc mừng chủ nhân phần quà số #{selectedWinner.giftNumber}
                    </span>
                    <h2 className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">
                      {selectedWinner.name}
                    </h2>
                    <p className="mt-1 text-sm font-medium text-slate-400">
                      {selectedWinner.unit}
                    </p>

                    {/* Case 1 vs Case 2 */}
                    {selectedWinner.giverType === 'assigned' ? (
                      <div className="mt-5 w-full rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-5">
                        <div className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
                          <UserCheck className="h-4 w-4" />
                          Người lên trao quà (Theo danh sách)
                        </div>
                        <div className="mt-2 text-2xl font-extrabold text-emerald-200 sm:text-3xl">
                          {selectedWinner.giverName}
                          {selectedWinner.giverNumber !== null && (
                            <span className="ml-2 inline-block rounded-lg bg-emerald-500/25 px-2.5 py-0.5 font-mono-num text-xl text-emerald-300">
                              Số {selectedWinner.giverNumber}
                            </span>
                          )}
                        </div>
                        {matchedGiverParticipant && (
                          <p className="mt-1 text-xs text-emerald-300/80">
                            ({matchedGiverParticipant.name} — {matchedGiverParticipant.unit})
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="mt-5 w-full rounded-2xl border border-amber-400/40 bg-amber-500/10 p-5">
                        <div className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                          <Sparkles className="h-4 w-4" />
                          Chế độ: TỰ DO
                        </div>
                        <p className="mt-1.5 text-base font-semibold text-amber-100">
                          Tự lên bóc quà hoặc mời bất kỳ ai lên trao quà!
                        </p>
                        <div className="mt-3 flex justify-center">
                          <input
                            type="text"
                            value={customGiver}
                            onChange={(e) => setCustomGiver(e.target.value)}
                            placeholder="(Tuỳ chọn) Ghi tên người lên tặng..."
                            className="w-full max-w-xs rounded-xl border border-white/15 bg-slate-900/90 px-3.5 py-2 text-center text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* Confirm / Cancel Actions */}
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={handleConfirm}
                        className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-base font-bold text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400"
                      >
                        <CheckCircle2 className="h-5 w-5" />
                        Xác nhận đã tặng & Loại số #{selectedWinner.giftNumber}
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelSelection}
                        className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-300 transition hover:bg-slate-700"
                      >
                        <RotateCcw className="h-4 w-4" />
                        Hủy / Quay lại
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Mystery Gift Grid Mode */
            <div className="rounded-3xl border border-white/10 bg-slate-900/80 p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-white">Chọn Hộp Quà Bí Ẩn</h2>
                  <p className="text-xs text-slate-400">
                    Bấm trực tiếp vào số bất kỳ để mở quà, hoặc chuyển sang Quay Số.
                  </p>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-300">
                  <input
                    type="checkbox"
                    checked={showDrawnInGrid}
                    onChange={(e) => setShowDrawnInGrid(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-amber-500 focus:ring-amber-500"
                  />
                  Hiện cả số đã nhận
                </label>
              </div>

              {selectedWinner && (
                <div className="animate-pop-in mb-5 rounded-2xl border border-amber-400/50 bg-slate-950/95 p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                        🎁 Hộp quà số #{selectedWinner.giftNumber}
                      </span>
                      <h3 className="text-2xl font-extrabold text-white">{selectedWinner.name}</h3>
                      <p className="text-xs text-slate-400">{selectedWinner.unit}</p>
                      <p className="mt-2 text-sm font-semibold text-emerald-300">
                        {selectedWinner.giverType === 'assigned'
                          ? `🤝 Người trao quà: ${selectedWinner.giverName}${
                              selectedWinner.giverNumber !== null ? ` (Số ${selectedWinner.giverNumber})` : ''
                            }`
                          : '✨ Tự do — Tự bóc hoặc mời người tặng'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleConfirm}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Xác nhận & Loại số
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelSelection}
                        className="rounded-xl border border-white/15 bg-slate-800 px-3 py-2.5 text-sm text-slate-300 hover:bg-slate-700"
                      >
                        Đóng
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6 md:grid-cols-8">
                {gridItems.map((p) => {
                  const isSelected = selectedWinner?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={p.drawn}
                      onClick={() => revealWinner(p)}
                      className={`group relative flex aspect-square flex-col items-center justify-center rounded-2xl border p-2 transition ${
                        p.drawn
                          ? 'cursor-not-allowed border-white/5 bg-slate-950/40 text-slate-600 line-through'
                          : isSelected
                            ? 'border-amber-400 bg-amber-500/25 text-amber-200 ring-2 ring-amber-400'
                            : 'border-white/10 bg-gradient-to-br from-slate-800/90 to-slate-900 text-white hover:-translate-y-0.5 hover:border-amber-400/60 hover:from-amber-500/20 hover:to-rose-500/20'
                      }`}
                    >
                      <Gift
                        className={`mb-1 h-4 w-4 ${
                          p.drawn ? 'text-slate-700' : 'text-amber-400 group-hover:scale-110 transition'
                        }`}
                      />
                      <span className="font-mono-num text-lg font-extrabold">
                        {p.giftNumber}
                      </span>
                    </button>
                  );
                })}
              </div>

              {gridItems.length === 0 && (
                <div className="py-12 text-center text-slate-400">
                  Tất cả hộp quà đã được mở hết! 🎉
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right / History Panel (4 cols) */}
        <div className="lg:col-span-4">
          <div className="flex h-full max-h-[680px] flex-col rounded-3xl border border-white/10 bg-slate-900/80 p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="h-5 w-5 text-amber-400" />
                <h2 className="text-base font-bold text-white">Lịch sử đã trao ({state.history.length})</h2>
              </div>
            </div>

            <input
              type="text"
              value={searchHistory}
              onChange={(e) => setSearchHistory(e.target.value)}
              placeholder="Tìm tên, số, người tặng..."
              className="mb-3 w-full rounded-xl border border-white/10 bg-slate-950/80 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />

            <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
              {filteredHistory.length === 0 ? (
                <div className="flex h-40 items-center justify-center text-center text-sm text-slate-500">
                  Chưa có lượt quay nào.
                </div>
              ) : (
                filteredHistory.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-2 rounded-2xl border border-white/10 bg-slate-950/70 p-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num rounded-lg bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-300">
                          #{item.giftNumber}
                        </span>
                        <span className="truncate text-sm font-bold text-white">
                          {item.participantName}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {item.giverType === 'assigned' ? (
                          <span className="text-emerald-300">
                            🤝 Tặng bởi: <strong>{item.giverName}</strong>
                            {item.giverNumber !== null ? ` (#${item.giverNumber})` : ''}
                          </span>
                        ) : (
                          <span className="text-amber-300/90">
                            ✨ {item.giverName}
                          </span>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onUndoHistory(item.id)}
                      title="Hoàn tác lượt này (trả số về danh sách)"
                      className="shrink-0 rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-800 hover:text-rose-400"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
