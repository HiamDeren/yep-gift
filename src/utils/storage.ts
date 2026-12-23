import { INITIAL_GIFTS, INITIAL_USERS } from '../data/seed';
import type { DbEngine, DrawHistoryItem, GameState } from '../types';

const STORAGE_KEY = 'yep_gift_state_v2';

export function createInitialState(): GameState {
  return {
    eventTitle: 'YEP Gift — Year End Party 2026',
    users: INITIAL_USERS,
    gifts: INITIAL_GIFTS,
    history: [],
    updatedAt: new Date().toISOString(),
  };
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

export async function fetchRemoteState(): Promise<{ state: GameState; dbEngine: DbEngine }> {
  try {
    const res = await fetch('/api/state', { cache: 'no-store' });
    if (!res.ok) throw new Error('API unavailable');
    const data = (await res.json()) as { state: GameState | null; dbEngine?: DbEngine };
    const engine: DbEngine = data.dbEngine ?? 'local';
    if (data.state && Array.isArray(data.state.users) && Array.isArray(data.state.gifts)) {
      saveLocalState(data.state);
      return { state: { ...data.state, dbEngine: engine }, dbEngine: engine };
    }
    return { state: { ...loadLocalState(), dbEngine: engine }, dbEngine: engine };
  } catch {
    return { state: { ...loadLocalState(), dbEngine: 'local' }, dbEngine: 'local' };
  }
}

export async function saveRemoteState(state: GameState): Promise<boolean> {
  saveLocalState(state);
  try {
    const res = await fetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function recordDrawRemote(
  state: GameState,
  item: DrawHistoryItem,
  actualGiverName?: string
): Promise<void> {
  saveLocalState(state);
  if (state.dbEngine === 'neon') {
    try {
      const res = await fetch('/api/draw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...item, actualGiverName }),
      });
      if (res.ok) return;
    } catch {
      // fall through
    }
  }
  await saveRemoteState(state);
}

export async function undoDrawRemote(
  state: GameState,
  historyId: string,
  giftId: string
): Promise<void> {
  saveLocalState(state);
  if (state.dbEngine === 'neon') {
    try {
      const res = await fetch('/api/undo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ historyId, giftId }),
      });
      if (res.ok) return;
    } catch {
      // fall through
    }
  }
  await saveRemoteState(state);
}
