export type GiverType = 'free' | 'assigned';

export type DbEngine = 'neon' | 'local';

export interface User {
  id: string;
  /** The person's number on the board. */
  rowNumber: number;
  name: string;
  isAdmin: boolean;
  adminRole?: string;
}

export interface GiftEntry {
  id: string;
  giftNumber: number;
  /** Set for a pair: this gift only goes to that person. Null means a random recipient. */
  recipientId: string | null;
  giverType: GiverType;
  giverId?: string | null;
  giverName: string;
  note?: string;
  drawn: boolean;
  drawnAt?: string;
  actualGiverName?: string;
}

export interface DrawHistoryItem {
  id: string;
  giftId: string;
  giftNumber: number;
  recipientId: string;
  recipientName: string;
  giverType: GiverType;
  giverName: string;
  /** The giver's number on the board. */
  giverNumber: number | null;
  drawnAt: string;
}

export interface GameState {
  eventTitle: string;
  users: User[];
  gifts: GiftEntry[];
  history: DrawHistoryItem[];
  updatedAt: string;
  /** 2 since the draw is by person; older backups have none. */
  version?: number;
  dbEngine?: DbEngine;
}
