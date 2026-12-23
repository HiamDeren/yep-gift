import { neon } from '@neondatabase/serverless';
import { INITIAL_GIFTS, INITIAL_USERS } from '../src/data/seed';
import type { DrawHistoryItem, GameState, GiftEntry, User } from '../src/types';

interface Env {
  DATABASE_URL?: string;
  YEP_KV?: {
    get(key: string): Promise<string | null>;
    put(key: string, value: string): Promise<void>;
  };
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
}

const KV_KEY = 'yep_gift_state_v2';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

async function ensureSchemaAndSeed(sql: ReturnType<typeof neon>) {
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      row_number INTEGER NOT NULL,
      name TEXT NOT NULL,
      is_admin BOOLEAN NOT NULL DEFAULT FALSE,
      admin_role TEXT,
      admin_pin TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS gifts (
      id TEXT PRIMARY KEY,
      gift_number INTEGER UNIQUE NOT NULL,
      recipient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      giver_type TEXT NOT NULL CHECK (giver_type IN ('free', 'assigned')),
      giver_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      giver_name TEXT NOT NULL,
      giver_number INTEGER,
      note TEXT,
      drawn BOOLEAN NOT NULL DEFAULT FALSE,
      drawn_at TIMESTAMPTZ,
      actual_giver_name TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS draw_history (
      id TEXT PRIMARY KEY,
      gift_id TEXT NOT NULL REFERENCES gifts(id) ON DELETE CASCADE,
      gift_number INTEGER NOT NULL,
      recipient_id TEXT NOT NULL,
      recipient_name TEXT NOT NULL,
      giver_type TEXT NOT NULL,
      giver_name TEXT NOT NULL,
      giver_number INTEGER,
      drawn_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  const existing = (await sql`SELECT COUNT(*)::int AS cnt FROM users`) as Array<{ cnt: number }>;
  if ((existing[0]?.cnt ?? 0) === 0) {
    await seedNeon(sql, INITIAL_USERS, INITIAL_GIFTS, []);
  }
}

async function seedNeon(
  sql: ReturnType<typeof neon>,
  users: User[],
  gifts: GiftEntry[],
  history: DrawHistoryItem[],
  eventTitle = 'YEP Gift — Year End Party',
  updatedBy?: string
) {
  for (const u of users) {
    await sql`
      INSERT INTO users (id, row_number, name, is_admin, admin_role, admin_pin)
      VALUES (${u.id}, ${u.rowNumber}, ${u.name}, ${u.isAdmin}, ${u.adminRole ?? null}, ${u.adminPin ?? null})
      ON CONFLICT (id) DO UPDATE SET
        row_number = EXCLUDED.row_number,
        name = EXCLUDED.name,
        is_admin = EXCLUDED.is_admin,
        admin_role = EXCLUDED.admin_role,
        admin_pin = EXCLUDED.admin_pin
    `;
  }

  for (const g of gifts) {
    await sql`
      INSERT INTO gifts (id, gift_number, recipient_id, giver_type, giver_id, giver_name, giver_number, note, drawn, drawn_at, actual_giver_name)
      VALUES (
        ${g.id},
        ${g.giftNumber},
        ${g.recipientId},
        ${g.giverType},
        ${g.giverId ?? null},
        ${g.giverName},
        ${g.giverNumber ?? null},
        ${g.note ?? null},
        ${g.drawn},
        ${g.drawnAt ?? null},
        ${g.actualGiverName ?? null}
      )
      ON CONFLICT (id) DO UPDATE SET
        gift_number = EXCLUDED.gift_number,
        recipient_id = EXCLUDED.recipient_id,
        giver_type = EXCLUDED.giver_type,
        giver_id = EXCLUDED.giver_id,
        giver_name = EXCLUDED.giver_name,
        giver_number = EXCLUDED.giver_number,
        note = EXCLUDED.note,
        drawn = EXCLUDED.drawn,
        drawn_at = EXCLUDED.drawn_at,
        actual_giver_name = EXCLUDED.actual_giver_name
    `;
  }

  for (const h of history) {
    await sql`
      INSERT INTO draw_history (id, gift_id, gift_number, recipient_id, recipient_name, giver_type, giver_name, giver_number, drawn_at)
      VALUES (
        ${h.id},
        ${h.giftId},
        ${h.giftNumber},
        ${h.recipientId},
        ${h.recipientName},
        ${h.giverType},
        ${h.giverName},
        ${h.giverNumber ?? null},
        ${h.drawnAt}
      )
      ON CONFLICT (id) DO NOTHING
    `;
  }

  await sql`
    INSERT INTO app_meta (key, value, updated_at)
    VALUES ('config', ${JSON.stringify({ eventTitle, updatedBy })}::jsonb, NOW())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
  `;
}

async function readNeonState(sql: ReturnType<typeof neon>): Promise<GameState> {
  await ensureSchemaAndSeed(sql);

  const userRows = (await sql`
    SELECT id, row_number, name, is_admin, admin_role, admin_pin
    FROM users
    ORDER BY row_number ASC, name ASC
  `) as Array<{
    id: string;
    row_number: number;
    name: string;
    is_admin: boolean;
    admin_role: string | null;
    admin_pin: string | null;
  }>;

  const giftRows = (await sql`
    SELECT id, gift_number, recipient_id, giver_type, giver_id, giver_name, giver_number, note, drawn, drawn_at, actual_giver_name
    FROM gifts
    ORDER BY gift_number ASC
  `) as Array<{
    id: string;
    gift_number: number;
    recipient_id: string;
    giver_type: 'free' | 'assigned';
    giver_id: string | null;
    giver_name: string;
    giver_number: number | null;
    note: string | null;
    drawn: boolean;
    drawn_at: string | null;
    actual_giver_name: string | null;
  }>;

  const historyRows = (await sql`
    SELECT id, gift_id, gift_number, recipient_id, recipient_name, giver_type, giver_name, giver_number, drawn_at
    FROM draw_history
    ORDER BY drawn_at DESC
  `) as Array<{
    id: string;
    gift_id: string;
    gift_number: number;
    recipient_id: string;
    recipient_name: string;
    giver_type: 'free' | 'assigned';
    giver_name: string;
    giver_number: number | null;
    drawn_at: string;
  }>;

  const metaRows = (await sql`
    SELECT value, updated_at FROM app_meta WHERE key = 'config' LIMIT 1
  `) as Array<{ value: { eventTitle?: string; updatedBy?: string }; updated_at: string }>;

  const meta = metaRows[0];

  return {
    eventTitle: meta?.value?.eventTitle ?? 'YEP Gift — Year End Party',
    users: userRows.map((u) => ({
      id: u.id,
      rowNumber: u.row_number,
      name: u.name,
      isAdmin: u.is_admin,
      adminRole: u.admin_role ?? undefined,
      adminPin: u.admin_pin ?? undefined,
    })),
    gifts: giftRows.map((g) => ({
      id: g.id,
      giftNumber: g.gift_number,
      recipientId: g.recipient_id,
      giverType: g.giver_type,
      giverId: g.giver_id,
      giverName: g.giver_name,
      giverNumber: g.giver_number,
      note: g.note ?? undefined,
      drawn: g.drawn,
      drawnAt: g.drawn_at ?? undefined,
      actualGiverName: g.actual_giver_name ?? undefined,
    })),
    history: historyRows.map((h) => ({
      id: h.id,
      giftId: h.gift_id,
      giftNumber: h.gift_number,
      recipientId: h.recipient_id,
      recipientName: h.recipient_name,
      giverType: h.giver_type,
      giverName: h.giver_name,
      giverNumber: h.giver_number,
      drawnAt: h.drawn_at,
    })),
    updatedAt: meta?.updated_at ?? new Date().toISOString(),
    updatedBy: meta?.value?.updatedBy,
    dbEngine: 'neon',
  };
}

async function replaceNeonState(sql: ReturnType<typeof neon>, next: GameState) {
  await ensureSchemaAndSeed(sql);
  await sql`DELETE FROM draw_history`;
  await sql`DELETE FROM gifts`;
  await sql`DELETE FROM users`;
  await seedNeon(sql, next.users, next.gifts, next.history, next.eventTitle, next.updatedBy);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    try {
      if (url.pathname === '/api/state') {
        if (env.DATABASE_URL) {
          const sql = neon(env.DATABASE_URL);
          if (request.method === 'GET') {
            const state = await readNeonState(sql);
            return Response.json({ state, dbEngine: 'neon' });
          }
          if (request.method === 'PUT') {
            const body = (await request.json()) as GameState;
            await replaceNeonState(sql, body);
            return Response.json({ ok: true, dbEngine: 'neon' });
          }
        }

        if (env.YEP_KV) {
          if (request.method === 'GET') {
            const raw = await env.YEP_KV.get(KV_KEY);
            return Response.json({
              state: raw ? JSON.parse(raw) : null,
              dbEngine: 'kv',
            });
          }
          if (request.method === 'PUT') {
            const body = await request.text();
            await env.YEP_KV.put(KV_KEY, body);
            return Response.json({ ok: true, dbEngine: 'kv' });
          }
        }

        return Response.json({ state: null, dbEngine: 'local' });
      }

      if (url.pathname === '/api/draw' && request.method === 'POST' && env.DATABASE_URL) {
        const sql = neon(env.DATABASE_URL);
        await ensureSchemaAndSeed(sql);
        const item = (await request.json()) as DrawHistoryItem & { actualGiverName?: string };
        await sql`
          UPDATE gifts
          SET drawn = TRUE, drawn_at = ${item.drawnAt}, actual_giver_name = ${item.actualGiverName ?? null}
          WHERE id = ${item.giftId}
        `;
        await sql`
          INSERT INTO draw_history (id, gift_id, gift_number, recipient_id, recipient_name, giver_type, giver_name, giver_number, drawn_at)
          VALUES (${item.id}, ${item.giftId}, ${item.giftNumber}, ${item.recipientId}, ${item.recipientName}, ${item.giverType}, ${item.giverName}, ${item.giverNumber ?? null}, ${item.drawnAt})
          ON CONFLICT (id) DO NOTHING
        `;
        return Response.json({ ok: true, dbEngine: 'neon' });
      }

      if (url.pathname === '/api/undo' && request.method === 'POST' && env.DATABASE_URL) {
        const sql = neon(env.DATABASE_URL);
        await ensureSchemaAndSeed(sql);
        const { historyId, giftId } = (await request.json()) as { historyId: string; giftId: string };
        await sql`
          UPDATE gifts SET drawn = FALSE, drawn_at = NULL, actual_giver_name = NULL WHERE id = ${giftId}
        `;
        await sql`DELETE FROM draw_history WHERE id = ${historyId}`;
        return Response.json({ ok: true, dbEngine: 'neon' });
      }
    } catch (err) {
      return Response.json(
        { error: err instanceof Error ? err.message : 'Database error' },
        { status: 500 }
      );
    }

    const res = await env.ASSETS.fetch(request);
    const extMatch = url.pathname.match(/\.[a-z0-9]+$/i);
    const ext = extMatch ? extMatch[0].toLowerCase() : '.html';
    const contentType = MIME_TYPES[ext] || 'text/html; charset=utf-8';
    const headers = new Headers(res.headers);
    if (!headers.get('content-type')) {
      headers.set('content-type', contentType);
    }
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  },
};
