export type GiverType = 'free' | 'assigned';

export interface Participant {
  id: string;
  rowNumber: number;
  unit: string;
  name: string;
  giftNumber: number | null;
  giverType: GiverType;
  giverName: string;
  giverNumber: number | null;
  note?: string;
  drawn: boolean;
  drawnAt?: string;
  actualGiver?: string;
}

export interface DrawHistoryItem {
  id: string;
  participantId: string;
  participantName: string;
  participantUnit: string;
  giftNumber: number;
  giverType: GiverType;
  giverName: string;
  giverNumber: number | null;
  drawnAt: string;
}

export interface AdminUser {
  id: string;
  name: string;
  role: string;
  pin: string;
}

export interface GameState {
  eventTitle: string;
  participants: Participant[];
  history: DrawHistoryItem[];
  admins: AdminUser[];
  updatedAt: string;
  updatedBy?: string;
}
