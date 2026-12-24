import { INITIAL_GIFTS, INITIAL_USERS } from '../data/seed';
import type { DbEngine, DrawHistoryItem, GameState } from '../types';
import { upgradeState } from './roster';

const STORAGE_KEY = 'yep_gift_state_v3';

export function createInitialState(): GameState {
  return upgradeState({
    eventTitle: 'YEP Gift — Year End Party 2026',
    users: INITIAL_USERS,
    gifts: INITIAL_GIFTS,
    history: [],
    updatedAt: new Date().toISOString(),
  });
}

export function loadLocalState(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as GameState;
    if (!Array.isArray(parsed.users) || !Array.isArray(parsed.gifts)) {
      return createInitialState();
    }
    return {
      ...createInitialState(),
      ...parsed,
    };
  } catch {
    return createInitialState();
  }
}

export function saveLocalState(state: GameState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

/** Returns null when the server cannot be reached, so callers keep what is on screen. */
export async function fetchRemoteState(): Promise<{
  state: GameState | null;
  dbEngine: DbEngine;
} | null> {
  try {
    const res = await fetch('/api/state', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as { state: GameState | null; dbEngine?: DbEngine };
    if (data.state) saveLocalState(data.state);
    return { state: data.state, dbEngine: data.dbEngine ?? 'local' };
  } catch {
    return null;
  }
}

export interface ApiResult {
  ok: boolean;
  status: number;
  error?: string;
}

async function send(method: string, path: string, body?: unknown): Promise<ApiResult> {
  try {
    const res = await fetch(path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.ok) return { ok: true, status: res.status };
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    return { ok: false, status: res.status, error: data.error ?? `Lỗi máy chủ (${res.status}).` };
  } catch {
    return { ok: false, status: 0, error: 'Mất kết nối mạng.' };
  }
}

export const login = (pin: string) => send('POST', '/api/login', { pin });

export const logout = () => send('POST', '/api/logout');

export const saveRemoteState = (state: GameState) => send('PUT', '/api/state', state);

export const recordDrawRemote = (
  item: DrawHistoryItem,
  receivedBefore: number,
  actualGiverName?: string
) =>
  send('POST', '/api/draw', {
    id: item.id,
    giftId: item.giftId,
    recipientId: item.recipientId,
    receivedBefore,
    actualGiverName,
    giverNumber: item.giverNumber,
  });

export const undoDrawRemote = (historyId: string) => send('POST', '/api/undo', { historyId });

export const resetDrawsRemote = (pin: string) => send('POST', '/api/reset', { pin });

export const withoutDraws = (state: GameState): GameState => ({
  ...state,
  gifts: state.gifts.map((g) => ({
    ...g,
    drawn: false,
    drawnAt: undefined,
    actualGiverName: undefined,
  })),
  history: [],
  updatedAt: new Date().toISOString(),
});

export function downloadBackup(state: GameState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `yep-gift-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-')}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
