import { DEFAULT_ADMINS, INITIAL_PARTICIPANTS } from '../data/participants';
import type { GameState } from '../types';

const STORAGE_KEY = 'yep_2026_lucky_gift_state_v1';

export function createInitialState(): GameState {
  return {
    eventTitle: 'Year End Party 2026 — Lucky Gift Exchange',
    participants: INITIAL_PARTICIPANTS,
    history: [],
    admins: DEFAULT_ADMINS,
    updatedAt: new Date().toISOString(),
  };
}

export function loadLocalState(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as GameState;
    if (!Array.isArray(parsed.participants)) return createInitialState();
    return {
      ...createInitialState(),
      ...parsed,
      admins: parsed.admins?.length ? parsed.admins : DEFAULT_ADMINS,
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

export async function fetchRemoteState(): Promise<{ state: GameState; cloudEnabled: boolean }> {
  try {
    const res = await fetch('/api/state', { cache: 'no-store' });
    if (!res.ok) throw new Error('API unavailable');
    const data = (await res.json()) as { state: GameState | null; cloudEnabled?: boolean };
    if (data.state && Array.isArray(data.state.participants)) {
      saveLocalState(data.state);
      return { state: data.state, cloudEnabled: Boolean(data.cloudEnabled) };
    }
    return { state: loadLocalState(), cloudEnabled: Boolean(data.cloudEnabled) };
  } catch {
    return { state: loadLocalState(), cloudEnabled: false };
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
