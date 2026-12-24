import type { GameState } from '../src/types.js';
import {
  type AuthEnv,
  CLEAR_SESSION_COOKIE,
  createSessionCookie,
  hasSession,
  isCorrectPin,
} from './auth.js';
import {
  allowLogin,
  connect,
  ensureSchema,
  readState,
  recordDraw,
  replaceState,
  resetDraws,
  type Sql,
  undoDraw,
} from './db.js';

const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Null when the password is right, else the answer to send back. */
async function refusePin(env: AuthEnv, sql: Sql, request: Request): Promise<Response | null> {
  if (!env.SETUP_PIN) return fail(503, 'Chưa cấu hình SETUP_PIN trên Vercel.');
  // Vercel sets this header itself, so a client cannot fake its address.
  if (!(await allowLogin(sql, request.headers.get('x-real-ip') ?? 'unknown'))) {
    return fail(429, 'Nhập sai quá nhiều lần. Vui lòng chờ 1 phút rồi thử lại.');
  }
  const { pin } = (await request.json()) as { pin?: unknown };
  if (typeof pin !== 'string' || !(await isCorrectPin(env, pin.trim()))) {
    return fail(401, 'Mật khẩu không đúng.');
  }
  return null;
}

async function handleApi(request: Request, env: AuthEnv, pathname: string): Promise<Response> {
  const route = `${request.method} ${pathname}`;

  if (!env.NEON_DATABASE_URL) {
    if (route === 'GET /api/state') return Response.json({ state: null, dbEngine: 'local' });
    return fail(503, 'Chưa cấu hình NEON_DATABASE_URL trên Vercel.');
  }

  switch (route) {
    case 'POST /api/login': {
      const sql = connect(env.NEON_DATABASE_URL);
      await ensureSchema(sql);
      const refused = await refusePin(env, sql, request);
      if (refused) return refused;
      return Response.json(
        { ok: true },
        { headers: { 'set-cookie': await createSessionCookie(env) } }
      );
    }

    case 'POST /api/logout':
      return Response.json({ ok: true }, { headers: { 'set-cookie': CLEAR_SESSION_COOKIE } });

    case 'GET /api/state': {
      const sql = connect(env.NEON_DATABASE_URL);
      await ensureSchema(sql);
      return Response.json({ state: await readState(sql), dbEngine: 'neon' });
    }

    case 'PUT /api/state': {
      if (!(await hasSession(env, request))) return fail(401, 'Phiên đăng nhập đã hết hạn.');
      const next = (await request.json()) as GameState;
      if (!Array.isArray(next?.users) || !Array.isArray(next?.gifts)) {
        return fail(400, 'Dữ liệu không hợp lệ.');
      }
      // A tab opened before the draw was by person would turn every gift into a pair.
      if (next.version !== 2) return fail(400, 'Trang này là bản cũ. Tải lại trang.');
      const sql = connect(env.NEON_DATABASE_URL);
      await ensureSchema(sql);
      await replaceState(sql, next);
      return Response.json({ ok: true });
    }

    // Draw and undo stay open: the stage screen runs without signing in to Setup.
    case 'POST /api/draw': {
      const body = (await request.json()) as {
        id?: string;
        giftId?: string;
        recipientId?: string;
        receivedBefore?: number;
        actualGiverName?: string;
        giverNumber?: number | null;
      };
      if (!body.id || !body.giftId) return fail(400, 'Dữ liệu không hợp lệ.');
      // A tab opened before the draw was by person does not send these.
      if (!body.recipientId || !Number.isInteger(body.receivedBefore)) {
        return fail(400, 'Trang này là bản cũ. Tải lại trang.');
      }
      const sql = connect(env.NEON_DATABASE_URL);
      await ensureSchema(sql);
      const recorded = await recordDraw(sql, {
        historyId: body.id,
        giftId: body.giftId,
        recipientId: body.recipientId,
        receivedBefore: body.receivedBefore!,
        freeGiver: {
          name: body.actualGiverName ?? null,
          number: Number.isInteger(body.giverNumber) ? body.giverNumber! : null,
        },
      });
      return recorded
        ? Response.json({ ok: true })
        : fail(409, 'Phần quà này đã được trao, hoặc người này vừa nhận quà trên máy khác.');
    }

    case 'POST /api/undo': {
      const { historyId } = (await request.json()) as { historyId?: string };
      if (!historyId) return fail(400, 'Dữ liệu không hợp lệ.');
      const sql = connect(env.NEON_DATABASE_URL);
      await ensureSchema(sql);
      await undoDraw(sql, historyId);
      return Response.json({ ok: true });
    }

    // Asks for the password itself: the stage screen that sends this is not signed in.
    case 'POST /api/reset': {
      const sql = connect(env.NEON_DATABASE_URL);
      await ensureSchema(sql);
      const refused = await refusePin(env, sql, request);
      if (refused) return refused;
      await resetDraws(sql);
      return Response.json({ ok: true });
    }
  }

  return fail(404, 'Not found');
}

export async function handleRequest(request: Request): Promise<Response> {
  const env: AuthEnv = {
    NEON_DATABASE_URL: process.env.NEON_DATABASE_URL,
    SETUP_PIN: process.env.SETUP_PIN,
  };
  try {
    return await handleApi(request, env, new URL(request.url).pathname);
  } catch (err) {
    // Driver errors can name the database host, so log them instead of returning them.
    console.error(err);
    return fail(500, 'Lỗi máy chủ, vui lòng thử lại.');
  }
}
