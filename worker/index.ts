import type { GameState } from '../src/types';
import { CLEAR_SESSION_COOKIE, createSessionCookie, hasSession, isCorrectPin } from './auth';
import { connect, ensureSchema, readState, recordDraw, replaceState, undoDraw } from './db';

interface Env {
  NEON_DATABASE_URL?: string;
  SETUP_PIN?: string;
  LOGIN_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
  ASSETS: { fetch(request: Request): Promise<Response> };
}

// Assets uploaded through the Cloudflare API can arrive without a content type.
const MIME_TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  js: 'application/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  svg: 'image/svg+xml',
  json: 'application/json; charset=utf-8',
  png: 'image/png',
  ico: 'image/x-icon',
  woff2: 'font/woff2',
};

async function serveAsset(request: Request, env: Env, pathname: string): Promise<Response> {
  const res = await env.ASSETS.fetch(request);
  if (res.headers.get('content-type')) return res;
  const ext = pathname.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase() ?? 'html';
  const headers = new Headers(res.headers);
  headers.set('content-type', MIME_TYPES[ext] ?? MIME_TYPES.html);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

const fail = (status: number, error: string) => Response.json({ error }, { status });

async function handleApi(request: Request, env: Env, pathname: string): Promise<Response> {
  const route = `${request.method} ${pathname}`;

  if (!env.NEON_DATABASE_URL) {
    if (route === 'GET /api/state') return Response.json({ state: null, dbEngine: 'local' });
    return fail(503, 'Chưa cấu hình NEON_DATABASE_URL trên Worker.');
  }

  switch (route) {
    case 'POST /api/login': {
      if (!env.SETUP_PIN) return fail(503, 'Chưa cấu hình SETUP_PIN trên Worker.');
      const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
      if (env.LOGIN_LIMITER && !(await env.LOGIN_LIMITER.limit({ key: ip })).success) {
        return fail(429, 'Nhập sai quá nhiều lần. Vui lòng chờ 1 phút rồi thử lại.');
      }
      const { pin } = (await request.json()) as { pin?: unknown };
      if (typeof pin !== 'string' || !(await isCorrectPin(env, pin.trim()))) {
        return fail(401, 'Mật khẩu không đúng.');
      }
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
        actualGiverName?: string;
      };
      if (!body.id || !body.giftId) return fail(400, 'Dữ liệu không hợp lệ.');
      const sql = connect(env.NEON_DATABASE_URL);
      await ensureSchema(sql);
      const recorded = await recordDraw(sql, body.id, body.giftId, body.actualGiverName ?? null);
      return recorded ? Response.json({ ok: true }) : fail(409, 'Số quà này đã được trao trước đó.');
    }

    case 'POST /api/undo': {
      const { historyId } = (await request.json()) as { historyId?: string };
      if (!historyId) return fail(400, 'Dữ liệu không hợp lệ.');
      const sql = connect(env.NEON_DATABASE_URL);
      await ensureSchema(sql);
      await undoDraw(sql, historyId);
      return Response.json({ ok: true });
    }
  }

  return fail(404, 'Not found');
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith('/api/')) return serveAsset(request, env, pathname);
    try {
      return await handleApi(request, env, pathname);
    } catch (err) {
      // Driver errors can name the database host, so log them instead of returning them.
      console.error(err);
      return fail(500, 'Lỗi máy chủ, vui lòng thử lại.');
    }
  },
};
