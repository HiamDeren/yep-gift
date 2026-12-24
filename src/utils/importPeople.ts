import type { GameState, GiftEntry, User } from '../types';
import { numberByName } from './roster';

type Cell = unknown;

export interface ImportedPerson {
  name: string;
  numbers: number[];
}

export interface ParsedFile {
  people: ImportedPerson[];
  /** The gifts set for people, from the workbook's pair sheet. */
  pairs?: ImportedPerson[];
  /** Other sheets that look like a list but are not read. */
  skipped?: string[];
  errors: string[];
  /** How to fix unreadable gift numbers, when there are any. */
  hint?: string;
}

export type ImportMode = 'merge' | 'replace';

/** Whether the numbers in the file are gifts the person prepared or gifts set for them. */
export type ImportRole = 'giver' | 'recipient';

export interface ImportPlan {
  next: Pick<GameState, 'users' | 'gifts' | 'history'>;
  errors: string[];
  newUsers: number;
  removedUsers: number;
  newGifts: number;
  movedGifts: number;
  removedGifts: number;
  removedDraws: number;
  /** Gifts whose set recipient is gone, or turned out to be the person who prepared them. */
  lostPairs: number;
  /** Gifts that get their recipient from the pair sheet. */
  setPairs: number;
}

const MAX_GIFT_NUMBER = 99999;
const MAX_TITLE_LENGTH = 40;
const NO_PEOPLE = 'File không có người nào.';
export const PAIR_SHEET = 'Cặp cố định';
const FORMAT_HINT = 'Trong Excel, đặt cột Số quà ở định dạng Văn bản và ngăn cách các số bằng dấu chấm phẩy.';

const text = (cell: Cell) => (cell == null ? '' : String(cell).normalize('NFC').trim());

const cleanName = (cell: Cell) => text(cell).replace(/\s+/g, ' ');

const nameKey = (name: string) => cleanName(name).toLowerCase();

/** Lowercase without Vietnamese marks, so headers match however they are typed. */
const plain = (cell: Cell) =>
  cleanName(cell).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');

function findColumns(header: Cell[]) {
  let name = -1;
  let count = -1;
  const numbers: number[] = [];
  Array.from(header, plain).forEach((title, i) => {
    if (/so luong|^sl\b|quantity|qty|count/.test(title)) {
      if (count < 0) count = i;
    } else if (/^stt$|so thu tu|dien thoai|sdt/.test(title)) {
      return;
    } else if (/\bten\b|name|user|nguoi nhan|nguoi choi/.test(title)) {
      if (name < 0) name = i;
    } else if (/\bso\b|number/.test(title)) {
      numbers.push(i);
    }
  });
  return name >= 0 && numbers.length > 0 ? { name, count, numbers } : null;
}

function readNumbers(cell: Cell): { numbers: number[]; bad: string[] } {
  const numbers: number[] = [];
  const bad: string[] = [];
  if (cell instanceof Date) return { numbers, bad: [cell.toLocaleDateString('vi-VN')] };
  // A numeric cell is a single number: 12.45 there is Excel's reading of "12,45".
  const parts = typeof cell === 'number' ? [String(cell)] : text(cell).split(/[\s,;/&+]+/);
  for (const part of parts) {
    if (!part) continue;
    const value = Number(part.replace(/^#/, ''));
    if (/^#?\d+$/.test(part) && value >= 1 && value <= MAX_GIFT_NUMBER) numbers.push(value);
    else bad.push(part);
  }
  return { numbers, bad };
}

const findHeader = (rows: Cell[][]) =>
  rows.slice(0, 20).findIndex((row) => findColumns(row) !== null);

/** Turns sheet rows into people with their gift numbers, and lists every problem by row. */
export function parseRows(rows: Cell[][]): ParsedFile {
  const headerIndex = findHeader(rows);
  if (headerIndex < 0) {
    return {
      people: [],
      errors: ['Không tìm thấy cột Họ và tên và cột Số quà. Tải file mẫu để xem cách đặt tên cột.'],
    };
  }

  const columns = findColumns(rows[headerIndex])!;
  const people = new Map<string, ImportedPerson>();
  const ownerOf = new Map<number, string>();
  const errors: string[] = [];
  let hint: string | undefined;

  rows.slice(headerIndex + 1).forEach((row, i) => {
    const line = `Dòng ${headerIndex + i + 2}`;
    const name = cleanName(row[columns.name]);
    const countText = columns.count < 0 ? '' : text(row[columns.count]);
    const cells = columns.numbers.map((c) => readNumbers(row[c]));
    const numbers = cells.flatMap((c) => c.numbers);
    const bad = cells.flatMap((c) => c.bad);

    if (!name && !countText && numbers.length === 0 && bad.length === 0) return;
    if (numbers.length === 0 && /^tong( cong| so)?$/.test(plain(name))) return;
    if (!name) {
      errors.push(`${line}: thiếu tên.`);
      return;
    }
    if (bad.length > 0) {
      errors.push(`${line} (${name}): số quà "${bad.join(', ')}" không hợp lệ.`);
      hint = FORMAT_HINT;
      return;
    }
    if (countText && Number(countText) !== numbers.length) {
      errors.push(
        `${line} (${name}): số lượng ghi ${countText} nhưng có ${numbers.length} số quà${
          numbers.length > 0 ? ` (${numbers.join(', ')})` : ''
        }.`
      );
      return;
    }

    // A person may take several rows, one per gift.
    const key = nameKey(name);
    const person = people.get(key) ?? { name, numbers: [] };
    people.set(key, person);
    for (const n of numbers) {
      const owner = ownerOf.get(n);
      if (owner) {
        errors.push(`${line} (${name}): số ${n} đã thuộc về ${owner}.`);
      } else {
        ownerOf.set(n, name);
        person.numbers.push(n);
      }
    }
  });

  if (people.size === 0 && errors.length === 0) errors.push(NO_PEOPLE);
  return { people: [...people.values()], errors, hint };
}

/**
 * Works out the new lists. When adding to a list, gifts that already exist only change the side
 * the file is about.
 */
export function planImport(
  state: GameState,
  people: ImportedPerson[],
  mode: ImportMode,
  role: ImportRole
): ImportPlan {
  const errors: string[] = [];
  const userByName = new Map<string, User>();
  for (const u of state.users) {
    if (!userByName.has(nameKey(u.name))) userByName.set(nameKey(u.name), u);
  }
  // A new list starts clean: gift number 5 there is not the old number 5, with its old pair.
  const oldGifts = mode === 'merge' ? state.gifts : [];
  const oldHistory = mode === 'merge' ? state.history : [];
  const pairs = oldGifts.filter((g) => g.recipientId !== null);
  const giftByNumber = new Map(oldGifts.map((g) => [g.giftNumber, g]));

  let rowNumber = mode === 'merge' ? Math.max(0, ...state.users.map((u) => u.rowNumber)) : 0;
  const historyOf = new Map(oldHistory.map((h) => [h.giftId, h]));
  const sideOf = (user: User): Partial<GiftEntry> =>
    role === 'recipient'
      ? { recipientId: user.id }
      : { giverType: 'assigned', giverId: user.id, giverName: user.name };
  let newUsers = 0;
  let newGifts = 0;
  let movedGifts = 0;
  const fileUsers = new Map<string, User>();
  const fileGifts = new Map<number, GiftEntry>();

  for (const person of people) {
    const existing = userByName.get(nameKey(person.name));
    if (!existing) newUsers++;
    const user: User = existing
      ? { ...existing, rowNumber: mode === 'replace' ? ++rowNumber : existing.rowNumber }
      : {
          id: `u-${crypto.randomUUID()}`,
          rowNumber: ++rowNumber,
          name: person.name,
          isAdmin: false,
        };
    fileUsers.set(user.id, user);

    for (const giftNumber of person.numbers) {
      const gift = giftByNumber.get(giftNumber);
      if (!gift) {
        newGifts++;
        fileGifts.set(giftNumber, {
          id: `g-${crypto.randomUUID()}`,
          giftNumber,
          recipientId: null,
          giverType: 'free',
          giverId: null,
          giverName: 'Tự do',
          drawn: false,
          ...sideOf(user),
        });
      } else if ((role === 'recipient' ? gift.recipientId : gift.giverId) === user.id) {
        fileGifts.set(giftNumber, gift);
      } else {
        if (gift.drawn) {
          const owner = historyOf.get(gift.id)?.recipientName ?? 'người khác';
          errors.push(`Quà số ${giftNumber} đã trao cho ${owner}, không đổi sang ${person.name} được.`);
        }
        movedGifts++;
        fileGifts.set(giftNumber, {
          ...gift,
          ...sideOf(user),
          drawn: false,
          drawnAt: undefined,
          actualGiverName: undefined,
        });
      }
    }
  }

  const keptUsers = mode === 'merge' ? state.users.filter((u) => !fileUsers.has(u.id)) : [];
  // A new list gets fresh numbers; adding to a list never changes a number already handed out.
  const users =
    mode === 'replace' ? numberByName([...fileUsers.values()]) : [...fileUsers.values(), ...keptUsers];
  const userIds = new Set(users.map((u) => u.id));

  const keptGifts = oldGifts.filter((g) => !fileGifts.has(g.giftNumber));
  const gifts = [...fileGifts.values(), ...keptGifts].map((g): GiftEntry => {
    const giverId = g.giverId && userIds.has(g.giverId) ? g.giverId : null;
    const isKept = g.recipientId && userIds.has(g.recipientId) && g.recipientId !== giverId;
    return { ...g, giverId, recipientId: isKept ? g.recipientId : null };
  });
  const drawnIds = new Set(gifts.filter((g) => g.drawn).map((g) => g.id));
  const history = oldHistory.filter((h) => drawnIds.has(h.giftId) && userIds.has(h.recipientId));
  const keptDraws = new Set(history.map((h) => h.giftId));
  for (const g of gifts) {
    if (g.drawn && !keptDraws.has(g.id)) {
      Object.assign(g, { drawn: false, drawnAt: undefined, actualGiverName: undefined });
    }
  }

  return {
    next: { users, gifts, history },
    errors,
    newUsers,
    removedUsers: state.users.length + newUsers - users.length,
    newGifts,
    movedGifts,
    removedGifts: state.gifts.length + newGifts - gifts.length,
    removedDraws: state.history.length - history.length,
    lostPairs: pairs.filter((p) => gifts.some((g) => g.id === p.id && g.recipientId === null)).length,
    setPairs: 0,
  };
}

/** Imports a workbook with both sheets: who prepared each gift, then who the set gifts are for. */
export function planWorkbook(
  state: GameState,
  people: ImportedPerson[],
  pairs: ImportedPerson[],
  mode: ImportMode
): ImportPlan {
  const list = planImport(state, people, mode, 'giver');
  const listed = { ...state, ...list.next };
  const userByName = new Map(listed.users.map((u) => [nameKey(u.name), u]));
  const giftByNumber = new Map(listed.gifts.map((g) => [g.giftNumber, g]));

  // A name or number that is only on the pair sheet is a typo, not a new person or gift.
  const errors: string[] = [];
  for (const { name, numbers } of pairs) {
    const user = userByName.get(nameKey(name));
    if (!user) errors.push(`${PAIR_SHEET}: ${name} không có trong danh sách người.`);
    for (const n of numbers) {
      const gift = giftByNumber.get(n);
      if (!gift) errors.push(`${PAIR_SHEET}: quà số ${n} của ${name} chưa có ai chuẩn bị.`);
      else if (user && gift.giverId === user.id) {
        errors.push(`${PAIR_SHEET}: ${name} không thể nhận quà số ${n} do chính mình chuẩn bị.`);
      }
    }
  }
  if (list.errors.length + errors.length > 0) return { ...list, errors: [...list.errors, ...errors] };

  const paired = planImport(listed, pairs, 'merge', 'recipient');
  const recipientOf = new Map(paired.next.gifts.map((g) => [g.id, g.recipientId]));
  const oldPairs = mode === 'merge' ? state.gifts.filter((g) => g.recipientId !== null) : [];
  return {
    ...list,
    next: paired.next,
    errors: paired.errors,
    removedDraws: list.removedDraws + paired.removedDraws,
    lostPairs: oldPairs.filter((g) => recipientOf.get(g.id) === null).length,
    setPairs: paired.movedGifts,
  };
}

/** Minimal CSV reader: quoted cells, and whichever of ; , or tab the header row uses. */
export function parseCsv(source: string): string[][] {
  const header = source.split(/\r?\n/).find((l) => l.trim()) ?? '';
  const delimiter = [';', '\t', ','].reduce((best, d) =>
    header.split(d).length > header.split(best).length ? d : best
  );

  const rows: string[][] = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (source[i + 1] === '"') cell += source[++i];
      else quoted = false;
    } else if (c === '"' && !cell.trim()) {
      quoted = true;
      cell = '';
    } else if (c === delimiter || c === '\n') {
      rows.at(-1)!.push(cell);
      cell = '';
      if (c === '\n') rows.push([]);
    } else if (c !== '\r') {
      cell += c;
    }
  }
  rows.at(-1)!.push(cell);
  return rows;
}

/** Reads the list from the first sheet and, when there is one, the pairs from the pair sheet. */
export function parseWorkbook(sheets: { sheet: string; data: Cell[][] }[]): ParsedFile {
  const isPairs = (title: string) => /\bcap\b/.test(plain(title));
  const pairSheet = sheets.find((s) => isPairs(s.sheet) && s.data.some((row) => row.some((c) => text(c))));
  // Sentences on an instructions sheet mention names and numbers too, so only short titles count.
  const isList = (s: (typeof sheets)[number]) => {
    const titles = s.data.map((row) => row.map((c) => (text(c).length <= MAX_TITLE_LENGTH ? c : null)));
    return s !== pairSheet && findHeader(titles) >= 0;
  };

  let list = sheets[0];
  if (list === pairSheet) {
    const other = sheets.find(isList);
    // A file with only pairs is an ordinary one-sheet file.
    if (!other) return parseRows(list.data);
    list = other;
  }

  const parsed = parseRows(list?.data ?? []);
  const skipped = sheets.filter((s) => s !== list && isList(s)).map((s) => s.sheet);
  if (!pairSheet) return { ...parsed, skipped };

  const pairs = parseRows(pairSheet.data);
  // The header alone means that there are no set pairs.
  const pairErrors = pairs.people.length === 0 && pairs.errors[0] === NO_PEOPLE ? [] : pairs.errors;
  return {
    people: parsed.people,
    pairs: pairs.people.filter((p) => p.numbers.length > 0),
    skipped,
    errors: [
      ...parsed.errors.map((e) => `${list.sheet}: ${e}`),
      ...pairErrors.map((e) => `${pairSheet.sheet}: ${e}`),
    ],
    hint: parsed.hint ?? pairs.hint,
  };
}

function decodeText(buffer: ArrayBuffer): string {
  const [a, b] = new Uint8Array(buffer);
  // Excel's "Unicode Text" export.
  if (a === 0xff && b === 0xfe) return new TextDecoder('utf-16le').decode(buffer);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1258').decode(buffer);
  }
}

export async function readPeopleFile(file: File): Promise<ParsedFile> {
  if (/\.(csv|tsv|txt)$/i.test(file.name)) {
    return parseRows(parseCsv(decodeText(await file.arrayBuffer())));
  }
  if (!/\.xlsx$/i.test(file.name)) {
    return { people: [], errors: ['Chỉ đọc được file .xlsx hoặc .csv. Hãy lưu lại file ở một trong hai dạng này.'] };
  }
  try {
    // Loaded on demand: the stage screen never needs it.
    const { default: readWorkbook } = await import('read-excel-file/browser');
    return parseWorkbook(await readWorkbook(file));
  } catch {
    return { people: [], errors: ['Không mở được file này. Mở bằng Excel rồi lưu lại dạng .xlsx và thử lại.'] };
  }
}
