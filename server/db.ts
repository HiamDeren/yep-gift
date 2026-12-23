import { neon } from '@neondatabase/serverless';
import { INITIAL_GIFTS, INITIAL_USERS } from '../src/data/seed.js';
import type { DrawHistoryItem, GameState, GiftEntry, User } from '../src/types.js';
import { SCHEMA_STATEMENTS } from './schema.js';

export type Sql = ReturnType<typeof neon<false, false>>;

export const connect = (url: string): Sql => neon(url);

const DEFAULT_TITLE = 'YEP Gift — Year End Party 2026';

// Kept per function instance, so only a cold start pays for the check.
let schemaReady = false;

export async function ensureSchema(sql: Sql): Promise<void> {
  if (schemaReady) return;
  await sql.transaction(SCHEMA_STATEMENTS.map((s) => sql.query(s)));
  const seeded = await sql`SELECT 1 FROM app_meta WHERE key = 'config'`;
  if (seeded.length === 0) {
    await replaceState(sql, {
      eventTitle: DEFAULT_TITLE,
      users: INITIAL_USERS,
      gifts: INITIAL_GIFTS,
      history: [],
      updatedAt: '',
    });
  }
  schemaReady = true;
}

/**
 * Replaces everything in one transaction with one bulk insert per table: a failure leaves the
 * old data untouched, and the whole save is a single round trip.
 */
export async function replaceState(sql: Sql, next: GameState): Promise<void> {
  const users = JSON.stringify(next.users);
  const gifts = JSON.stringify(next.gifts);
  const history = JSON.stringify(next.history ?? []);
  const config = JSON.stringify({ eventTitle: next.eventTitle });

  await sql.transaction([
    sql`DELETE FROM draw_history`,
    sql`DELETE FROM gifts`,
    sql`DELETE FROM users`,
    sql`
      INSERT INTO users (id, row_number, name, is_admin, admin_role)
      SELECT id, "rowNumber", name, COALESCE("isAdmin", FALSE), "adminRole"
      FROM jsonb_to_recordset(${users}::jsonb)
        AS u(id text, "rowNumber" int, name text, "isAdmin" boolean, "adminRole" text)
    `,
    // A giver who was removed from the list keeps their display name but loses the link.
    sql`
      INSERT INTO gifts (id, gift_number, recipient_id, giver_type, giver_id, giver_name,
                         giver_number, note, drawn, drawn_at, actual_giver_name)
      SELECT g.id, g."giftNumber", g."recipientId", g."giverType", giver.id, g."giverName",
             g."giverNumber", g.note, COALESCE(g.drawn, FALSE), g."drawnAt", g."actualGiverName"
      FROM jsonb_to_recordset(${gifts}::jsonb)
        AS g(id text, "giftNumber" int, "recipientId" text, "giverType" text, "giverId" text,
             "giverName" text, "giverNumber" int, note text, drawn boolean,
             "drawnAt" timestamptz, "actualGiverName" text)
      LEFT JOIN users giver ON giver.id = g."giverId"
    `,
    sql`
      INSERT INTO draw_history (id, gift_id, gift_number, recipient_id, recipient_name,
                                giver_type, giver_name, giver_number, drawn_at)
      SELECT h.id, h."giftId", h."giftNumber", h."recipientId", h."recipientName",
             h."giverType", h."giverName", h."giverNumber", h."drawnAt"
      FROM jsonb_to_recordset(${history}::jsonb)
        AS h(id text, "giftId" text, "giftNumber" int, "recipientId" text, "recipientName" text,
             "giverType" text, "giverName" text, "giverNumber" int, "drawnAt" timestamptz)
      JOIN gifts ON gifts.id = h."giftId"
    `,
    sql`
      INSERT INTO app_meta (key, value, updated_at) VALUES ('config', ${config}::jsonb, NOW())
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
    `,
  ]);
}

export async function readState(sql: Sql): Promise<GameState> {
  const [users, gifts, history, meta] = await sql.transaction(
    [
      sql`
        SELECT id, row_number AS "rowNumber", name, is_admin AS "isAdmin", admin_role AS "adminRole"
        FROM users ORDER BY row_number, name
      `,
      sql`
        SELECT id, gift_number AS "giftNumber", recipient_id AS "recipientId",
               giver_type AS "giverType", giver_id AS "giverId", giver_name AS "giverName",
               giver_number AS "giverNumber", note, drawn, drawn_at AS "drawnAt",
               actual_giver_name AS "actualGiverName"
        FROM gifts ORDER BY gift_number
      `,
      sql`
        SELECT id, gift_id AS "giftId", gift_number AS "giftNumber", recipient_id AS "recipientId",
               recipient_name AS "recipientName", giver_type AS "giverType",
               giver_name AS "giverName", giver_number AS "giverNumber", drawn_at AS "drawnAt"
        FROM draw_history ORDER BY drawn_at DESC
      `,
      sql`SELECT value, updated_at FROM app_meta WHERE key = 'config'`,
    ],
    { readOnly: true }
  );

  const config = meta[0] as
    | { value: { eventTitle?: string }; updated_at: string }
    | undefined;

  // The app models missing optional fields as undefined, not null.
  const dropNulls = <T>(row: Record<string, unknown>, keys: string[]) => {
    for (const k of keys) if (row[k] === null) delete row[k];
    return row as T;
  };

  return {
    eventTitle: config?.value.eventTitle ?? DEFAULT_TITLE,
    users: users.map((u) => dropNulls<User>(u, ['adminRole'])),
    gifts: gifts.map((g) => dropNulls<GiftEntry>(g, ['note', 'drawnAt', 'actualGiverName'])),
    history: history as DrawHistoryItem[],
    updatedAt: config?.updated_at ?? new Date().toISOString(),
    dbEngine: 'neon',
  };
}

/**
 * Marks a gift as given. Returns false when it does not exist, was already drawn elsewhere, or
 * left the draw. The giver's own number is stored with the turn, which takes that number out of
 * the draw until the turn is undone (see src/utils/excluded.ts).
 */
export async function recordDraw(
  sql: Sql,
  historyId: string,
  giftId: string,
  freeGiver: { name: string | null; number: number | null }
): Promise<boolean> {
  const rows = await sql`
    WITH g AS (
      UPDATE gifts SET drawn = TRUE, drawn_at = NOW(), actual_giver_name = ${freeGiver.name}::text
      WHERE id = ${giftId} AND NOT drawn
        AND NOT EXISTS (
          SELECT 1 FROM draw_history h WHERE h.giver_number = gifts.gift_number
             OR (gifts.giver_type = 'free' AND h.giver_number = ${freeGiver.number}::int)
        )
      RETURNING *
    )
    INSERT INTO draw_history (id, gift_id, gift_number, recipient_id, recipient_name,
                              giver_type, giver_name, giver_number, drawn_at)
    SELECT ${historyId}, g.id, g.gift_number, g.recipient_id, u.name, g.giver_type,
           CASE WHEN g.giver_type = 'assigned' THEN g.giver_name
                WHEN g.actual_giver_name IS NOT NULL THEN 'Tự do (' || g.actual_giver_name || ')'
                ELSE 'Tự do' END,
           CASE WHEN g.giver_type = 'assigned' THEN g.giver_number
                ELSE ${freeGiver.number}::int END,
           g.drawn_at
    FROM g JOIN users u ON u.id = g.recipient_id
    RETURNING id
  `;
  return rows.length > 0;
}

export async function undoDraw(sql: Sql, historyId: string): Promise<void> {
  await sql`
    WITH h AS (DELETE FROM draw_history WHERE id = ${historyId} RETURNING gift_id)
    UPDATE gifts SET drawn = FALSE, drawn_at = NULL, actual_giver_name = NULL
    FROM h WHERE gifts.id = h.gift_id
  `;
}

const LOGIN_LIMIT = 10;

/** Counts a sign-in attempt. Returns false after 10 attempts from one address within a minute. */
export async function allowLogin(sql: Sql, ip: string): Promise<boolean> {
  const [row] = await sql`
    INSERT INTO login_attempts AS a (ip, attempts, window_start) VALUES (${ip}, 1, NOW())
    ON CONFLICT (ip) DO UPDATE SET
      attempts = CASE WHEN a.window_start < NOW() - INTERVAL '1 minute' THEN 1
                      ELSE a.attempts + 1 END,
      window_start = CASE WHEN a.window_start < NOW() - INTERVAL '1 minute' THEN NOW()
                          ELSE a.window_start END
    RETURNING attempts
  `;
  return Number(row.attempts) <= LOGIN_LIMIT;
}
