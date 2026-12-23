export type GiverType = 'free' | 'assigned';

export type DbEngine = 'neon' | 'kv' | 'local';

export interface User {
  id: string;
  rowNumber: number;
  name: string;
  isAdmin: boolean;
  adminRole?: string;
  adminPin?: string;
}

export interface GiftEntry {
  id: string;
  giftNumber: number;
  recipientId: string;
  giverType: GiverType;
  giverId?: string | null;
  giverName: string;
  giverNumber: number | null;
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
  giverNumber: number | null;
  drawnAt: string;
}

export interface GameState {
  eventTitle: string;
  users: User[];
  gifts: GiftEntry[];
  history: DrawHistoryItem[];
  updatedAt: string;
  updatedBy?: string;
  dbEngine?: DbEngine;
}
