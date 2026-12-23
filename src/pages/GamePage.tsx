import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  CheckCircle2,
  Dices,
  Gift,
  Grid3X3,
  History,
  PartyPopper,
  RotateCcw,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameState, GiftEntry, User } from '../types';
import { soundFx } from '../utils/sound';

interface GamePageProps {
  state: GameState;
  onConfirmDraw: (gift: GiftEntry, recipient: User, actualGiver?: string) => void;
  onUndoHistory: (historyId: string) => void;
}

type GameMode = 'slot' | 'grid';

export function GamePage({ state, onConfirmDraw, onUndoHistory }: GamePageProps) {
  const [mode, setMode] = useState<GameMode>('slot');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isSpinning, setIsSpinning] = useState(false);
  const [displayNumber, setDisplayNumber] = useState<number | null>(null);
  const [selectedGift, setSelectedGift] = useState<GiftEntry | null>(null);
  const [customGiver, setCustomGiver] = useState('');
  const [showDrawnInGrid, setShowDrawnInGrid] = useState(false);
  const [searchHistory, setSearchHistory] = useState('');
  const spinTimerRef = useRef<number | null>(null);

  const userMap = useMemo(() => {
    const map = new Map<string, User>();
    state.users.forEach((u) => map.set(u.id, u));
    return map;
  }, [state.users]);

  const remainingGifts = useMemo(
    () => state.gifts.filter((g) => !g.drawn),
    [state.gifts]
  );

  // Count how many users have >= 1 gift vs 0 gifts (excluded)
  const { activeUserCount, excludedUserCount } = useMemo(() => {
    const activeIds = new Set(state.gifts.map((g) => g.recipientId));
    let active = 0;
    let excluded = 0;
    for (const u of state.users) {
      if (activeIds.has(u.id)) active++;
      else excluded++;
    }
    return { activeUserCount: active, excludedUserCount: excluded };
  }, [state.users, state.gifts]);

  const drawnCount = state.gifts.length - remainingGifts.length;
  const progressPct =
    state.gifts.length > 0 ? Math.round((drawnCount / state.gifts.length) * 100) : 0;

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
      particleCount: 95,
      spread: 80,
      origin: { y: 0.56 },
      colors: ['#e11d48', '#f59e0b', '#10b981', '#ec4899', '#3b82f6'],
    });
    setTimeout(() => {
      confetti({
        particleCount: 55,
        angle: 60,
        spread: 58,
        origin: { x: 0.1, y: 0.65 },
      });
      confetti({
        particleCount: 55,
        angle: 120,
        spread: 58,
        origin: { x: 0.9, y: 0.65 },
      });
    }, 220);
  };

  const revealGift = (gift: GiftEntry) => {
    setSelectedGift(gift);
    setDisplayNumber(gift.giftNumber);
    setCustomGiver('');
    setIsSpinning(false);
    soundFx.win();
    triggerConfetti();
  };

  const handleSpin = () => {
    if (isSpinning || remainingGifts.length === 0) return;

    setSelectedGift(null);
    setIsSpinning(true);

    const array = new Uint32Array(1);
    crypto.getRandomValues(array);
    const winnerIndex = array[0] % remainingGifts.length;
    const winnerGift = remainingGifts[winnerIndex];

    const totalSteps = 28;
    let step = 0;

    const runStep = () => {
      step++;
      const randomCandidate =
        remainingGifts[Math.floor(Math.random() * remainingGifts.length)];
      setDisplayNumber(randomCandidate.giftNumber);
      soundFx.tick(0.85 + (step / totalSteps) * 0.45);

      if (step < totalSteps) {
        const progress = step / totalSteps;
        const delay = 45 + Math.pow(progress, 2.4) * 230;
        spinTimerRef.current = window.setTimeout(runStep, delay);
      } else {
        revealGift(winnerGift);
      }
    };

    runStep();
  };

  const selectedRecipient = selectedGift ? userMap.get(selectedGift.recipientId) ?? null : null;

  // Multi-gift stats for selected recipient and giver
  const recipientStats = useMemo(() => {
    if (!selectedGift) return { total: 0, alreadyReceived: 0 };
    const allForRecipient = state.gifts.filter((g) => g.recipientId === selectedGift.recipientId);
    const alreadyReceived = allForRecipient.filter((g) => g.drawn).length;
    return { total: allForRecipient.length, alreadyReceived };
  }, [selectedGift, state.gifts]);

  const giverStats = useMemo(() => {
    if (!selectedGift || selectedGift.giverType !== 'assigned') return { total: 0, givenSoFar: 0 };
    const matching = state.gifts.filter((g) =>
      selectedGift.giverId
        ? g.giverId === selectedGift.giverId
        : g.giverType === 'assigned' &&
          g.giverName.trim().toLowerCase() === selectedGift.giverName.trim().toLowerCase()
    );
    return {
      total: matching.length,
      givenSoFar: matching.filter((g) => g.drawn).length,
    };
  }, [selectedGift, state.gifts]);

  const handleConfirm = () => {
    if (!selectedGift || !selectedRecipient) return;
    onConfirmDraw(
      selectedGift,
      selectedRecipient,
      selectedGift.giverType === 'free' && customGiver.trim() ? customGiver.trim() : undefined
    );
    setSelectedGift(null);
    setDisplayNumber(null);
    setCustomGiver('');
  };

  const handleCancelSelection = () => {
    setSelectedGift(null);
    setDisplayNumber(null);
    setCustomGiver('');
  };

  const gridItems = useMemo(() => {
    const list = showDrawnInGrid ? state.gifts : remainingGifts;
    return [...list].sort((a, b) => a.giftNumber - b.giftNumber);
  }, [state.gifts, remainingGifts, showDrawnInGrid]);

  const filteredHistory = useMemo(() => {
    const q = searchHistory.trim().toLowerCase();
    if (!q) return state.history;
    return state.history.filter(
      (h) =>
        h.recipientName.toLowerCase().includes(q) ||
        h.giverName.toLowerCase().includes(q) ||
        String(h.giftNumber).includes(q)
    );
  }, [state.history, searchHistory]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Festive Stats & Mode Bar */}
      <div className="mb-6 flex flex-col gap-4 rounded-3xl border border-amber-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-md lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-2xl bg-rose-50 px-3.5 py-2 text-rose-700 ring-1 ring-rose-200">
            <Gift className="h-4 w-4 text-rose-600" />
            <span className="text-sm font-semibold">
              Quà còn lại: <strong className="font-mono-num text-base">{remainingGifts.length}</strong> / {state.gifts.length}
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-3.5 py-2 text-emerald-700 ring-1 ring-emerald-200">
            <Trophy className="h-4 w-4 text-emerald-600" />
            <span className="text-sm font-semibold">
              Đã trao: <strong className="font-mono-num text-base">{drawnCount}</strong> ({progressPct}%)
            </span>
          </div>
          <div className="hidden items-center gap-2 rounded-2xl bg-amber-50 px-3.5 py-2 text-amber-800 ring-1 ring-amber-200 sm:flex">
            <Users className="h-4 w-4 text-amber-600" />
            <span className="text-xs font-medium">
              {activeUserCount} người tham gia · {excludedUserCount} chưa có số
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-2xl bg-amber-50/90 p-1 ring-1 ring-amber-200/80">
            <button
              type="button"
              onClick={() => setMode('slot')}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-sm font-bold transition ${
                mode === 'slot'
                  ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Dices className="h-4 w-4" />
              Quay Số May Mắn
            </button>
            <button
              type="button"
              onClick={() => setMode('grid')}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-sm font-bold transition ${
                mode === 'grid'
                  ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Grid3X3 className="h-4 w-4" />
              Hộp Quà Bí Ẩn
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className="flex items-center gap-1.5 rounded-2xl border border-amber-200 bg-white px-3.5 py-2 text-sm font-semibold text-stone-700 shadow-xs transition hover:bg-amber-50"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-rose-600" />
            ) : (
              <VolumeX className="h-4 w-4 text-stone-400" />
            )}
            <span className="hidden sm:inline">{soundEnabled ? 'Âm thanh: Bật' : 'Âm thanh: Tắt'}</span>
          </button>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Stage Area */}
        <div className="lg:col-span-8">
          {mode === 'slot' ? (
            <div className="relative overflow-hidden rounded-3xl border border-amber-200 bg-gradient-to-b from-white via-amber-50/35 to-rose-50/40 p-6 shadow-xl shadow-amber-900/5 sm:p-10">
              {/* Soft celebratory halos */}
              <div className="pointer-events-none absolute -top-24 left-1/2 h-64 w-96 -translate-x-1/2 rounded-full bg-amber-300/25 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-24 right-10 h-56 w-56 rounded-full bg-rose-300/20 blur-3xl" />

              <div className="relative flex flex-col items-center text-center">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-rose-600">
                  <PartyPopper className="h-3.5 w-3.5" />
                  YEP Gift Lucky Draw 2026
                </div>

                {/* Big Bright Number Drum */}
                <div
                  className={`my-6 flex h-48 w-48 items-center justify-center rounded-full border-4 bg-white transition-all duration-300 sm:h-56 sm:w-56 ${
                    isSpinning
                      ? 'scale-105 border-rose-500 animate-pulse-glow'
                      : selectedGift
                        ? 'border-emerald-500 shadow-[0_18px_50px_rgba(16,185,129,0.22)] ring-8 ring-emerald-100'
                        : 'border-amber-300 shadow-[0_16px_40px_rgba(245,158,11,0.16)] ring-8 ring-amber-100/70'
                  }`}
                >
                  {displayNumber !== null ? (
                    <span className="font-mono-num bg-gradient-to-br from-rose-600 via-red-500 to-amber-500 bg-clip-text text-7xl font-extrabold tracking-tight text-transparent sm:text-8xl">
                      {String(displayNumber).padStart(2, '0')}
                    </span>
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-amber-600">
                      <Gift className="h-14 w-14 text-rose-500 animate-float-slow" />
                      <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                        Sẵn sàng quay
                      </span>
                    </div>
                  )}
                </div>

                {!selectedGift && (
                  <button
                    type="button"
                    disabled={isSpinning || remainingGifts.length === 0}
                    onClick={handleSpin}
                    className="group relative inline-flex items-center gap-3 rounded-2xl bg-gradient-to-r from-rose-600 via-red-500 to-amber-500 px-9 py-4 text-lg font-extrabold text-white shadow-xl shadow-rose-500/25 transition hover:scale-[1.02] hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Dices className={`h-6 w-6 ${isSpinning ? 'animate-spin' : ''}`} />
                    {remainingGifts.length === 0
                      ? 'Đã trao hết tất cả phần quà!'
                      : isSpinning
                        ? 'Đang quay số may mắn...'
                        : 'QUAY SỐ NGAY'}
                  </button>
                )}
              </div>

              {/* Winner Spotlight Card */}
              {selectedGift && selectedRecipient && (
                <div className="animate-pop-in relative mt-4 rounded-3xl border-2 border-amber-300 bg-white p-6 shadow-2xl shadow-amber-900/10">
                  <div className="flex flex-col items-center text-center">
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-rose-700">
                        🎉 Chúc mừng phần quà #{selectedGift.giftNumber}
                      </span>
                      {recipientStats.total > 1 && (
                        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-800">
                          ✨ Phần quà thứ {recipientStats.alreadyReceived + 1}/{recipientStats.total}
                        </span>
                      )}
                    </div>

                    <h2 className="mt-3 text-3xl font-extrabold text-stone-900 sm:text-4xl">
                      {selectedRecipient.name}
                    </h2>

                    {/* Case 1 vs Case 2 */}
                    {selectedGift.giverType === 'assigned' ? (
                      <div className="mt-5 w-full rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50/70 p-5">
                        <div className="flex items-center justify-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                          <UserCheck className="h-4 w-4" />
                          Người lên trao quà (Có thể tặng nhiều lần)
                        </div>
                        <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-2xl font-extrabold text-emerald-950 sm:text-3xl">
                          <span>{selectedGift.giverName}</span>
                          {selectedGift.giverNumber !== null && (
                            <span className="font-mono-num rounded-xl bg-emerald-600 px-3 py-0.5 text-lg text-white shadow-xs">
                              Số {selectedGift.giverNumber}
                            </span>
                          )}
                        </div>
                        {giverStats.total > 1 && (
                          <p className="mt-2 text-xs font-semibold text-emerald-700">
                            🎁 Đã chuẩn bị {giverStats.total} phần quà · Đây là lượt trao thứ{' '}
                            {giverStats.givenSoFar + 1}/{giverStats.total}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="mt-5 w-full rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50/60 p-5">
                        <div className="flex items-center justify-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-700">
                          <Sparkles className="h-4 w-4" />
                          Chế độ: TỰ DO
                        </div>
                        <p className="mt-1.5 text-base font-bold text-stone-800">
                          Tự lên bóc quà hoặc mời bất kỳ ai lên trao quà!
                        </p>
                        <div className="mt-3 flex justify-center">
                          <input
                            type="text"
                            value={customGiver}
                            onChange={(e) => setCustomGiver(e.target.value)}
                            placeholder="(Tuỳ chọn) Ghi tên người lên tặng..."
                            className="w-full max-w-xs rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-center text-sm text-stone-900 placeholder-stone-400 focus:border-rose-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* Confirm / Cancel Actions */}
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={handleConfirm}
                        className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3.5 text-base font-extrabold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-500"
                      >
                        <CheckCircle2 className="h-5 w-5" />
                        Xác nhận đã tặng & Loại số #{selectedGift.giftNumber}
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelSelection}
                        className="inline-flex items-center gap-2 rounded-2xl border border-stone-200 bg-stone-100 px-4 py-3.5 text-sm font-bold text-stone-700 transition hover:bg-stone-200"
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
            <div className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-xl shadow-amber-900/5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-stone-900">Chọn Hộp Quà Bí Ẩn</h2>
                  <p className="text-xs text-stone-500">
                    Bấm trực tiếp vào số quà bất kỳ để mở và xem người nhận + người trao quà.
                  </p>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-stone-600">
                  <input
                    type="checkbox"
                    checked={showDrawnInGrid}
                    onChange={(e) => setShowDrawnInGrid(e.target.checked)}
                    className="h-4 w-4 rounded border-amber-300 text-rose-600 focus:ring-rose-500"
                  />
                  Hiện cả số đã trao
                </label>
              </div>

              {selectedGift && selectedRecipient && (
                <div className="animate-pop-in mb-5 rounded-2xl border-2 border-amber-300 bg-amber-50/60 p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <span className="text-xs font-extrabold uppercase tracking-wider text-rose-600">
                        🎁 Hộp quà số #{selectedGift.giftNumber}
                      </span>
                      <h3 className="text-2xl font-extrabold text-stone-900">
                        {selectedRecipient.name}
                      </h3>
                      <p className="mt-1 text-sm font-bold text-emerald-700">
                        {selectedGift.giverType === 'assigned'
                          ? `🤝 Người trao quà: ${selectedGift.giverName}${
                              selectedGift.giverNumber !== null ? ` (Số ${selectedGift.giverNumber})` : ''
                            }`
                          : '✨ Tự do — Tự bóc hoặc mời người tặng'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleConfirm}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-500"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Xác nhận & Loại số
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelSelection}
                        className="rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-100"
                      >
                        Đóng
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6 md:grid-cols-8">
                {gridItems.map((g) => {
                  const isSelected = selectedGift?.id === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      disabled={g.drawn}
                      onClick={() => revealGift(g)}
                      className={`group relative flex aspect-square flex-col items-center justify-center rounded-2xl border p-2 transition ${
                        g.drawn
                          ? 'cursor-not-allowed border-stone-200 bg-stone-100 text-stone-400 line-through'
                          : isSelected
                            ? 'border-rose-500 bg-rose-50 text-rose-700 ring-2 ring-rose-400'
                            : 'border-amber-200 bg-gradient-to-br from-white to-amber-50 text-stone-900 shadow-xs hover:-translate-y-0.5 hover:border-rose-400 hover:from-rose-50 hover:to-amber-100'
                      }`}
                    >
                      <Gift
                        className={`mb-1 h-4 w-4 transition ${
                          g.drawn ? 'text-stone-300' : 'text-rose-500 group-hover:scale-110'
                        }`}
                      />
                      <span className="font-mono-num text-lg font-extrabold">{g.giftNumber}</span>
                    </button>
                  );
                })}
              </div>

              {gridItems.length === 0 && (
                <div className="py-12 text-center font-semibold text-stone-500">
                  Tất cả hộp quà đã được mở hết! 🎉
                </div>
              )}
            </div>
          )}
        </div>

        {/* History Panel */}
        <div className="lg:col-span-4">
          <div className="flex h-full max-h-[680px] flex-col rounded-3xl border border-amber-200/80 bg-white p-5 shadow-xl shadow-amber-900/5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="h-5 w-5 text-rose-600" />
                <h2 className="text-base font-extrabold text-stone-900">
                  Lịch sử đã trao ({state.history.length})
                </h2>
              </div>
            </div>

            <input
              type="text"
              value={searchHistory}
              onChange={(e) => setSearchHistory(e.target.value)}
              placeholder="Tìm tên người nhận, số, người tặng..."
              className="mb-3 w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3.5 py-2 text-sm text-stone-900 placeholder-stone-400 focus:border-rose-400 focus:bg-white focus:outline-none"
            />

            <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
              {filteredHistory.length === 0 ? (
                <div className="flex h-40 items-center justify-center text-center text-sm text-stone-400">
                  Chưa có lượt quay nào.
                </div>
              ) : (
                filteredHistory.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-2 rounded-2xl border border-amber-100 bg-amber-50/40 p-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num rounded-lg bg-rose-100 px-2 py-0.5 text-xs font-extrabold text-rose-700">
                          #{item.giftNumber}
                        </span>
                        <span className="truncate text-sm font-bold text-stone-900">
                          {item.recipientName}
                        </span>
                      </div>
                      <p className="mt-1 text-xs">
                        {item.giverType === 'assigned' ? (
                          <span className="font-medium text-emerald-700">
                            🤝 Tặng bởi: <strong>{item.giverName}</strong>
                            {item.giverNumber !== null ? ` (#${item.giverNumber})` : ''}
                          </span>
                        ) : (
                          <span className="font-medium text-amber-700">✨ {item.giverName}</span>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onUndoHistory(item.id)}
                      title="Hoàn tác lượt này (trả số về vòng quay)"
                      className="shrink-0 rounded-lg p-1.5 text-stone-400 transition hover:bg-rose-50 hover:text-rose-600"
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
