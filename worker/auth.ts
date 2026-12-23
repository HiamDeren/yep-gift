const COOKIE = 'yep_setup';
const SESSION_SECONDS = 12 * 60 * 60;

export interface AuthEnv {
  SETUP_PIN?: string;
  NEON_DATABASE_URL?: string;
}

// The signing key includes the database URL because a short PIN alone could be guessed offline
// or by forging cookies. Changing either secret signs everyone out.
async function sign(env: AuthEnv, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(`${env.SETUP_PIN}:${env.NEON_DATABASE_URL}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function sameDigest(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function isCorrectPin(env: AuthEnv, pin: string): Promise<boolean> {
  if (!env.SETUP_PIN) return false;
  const [given, expected] = await Promise.all([
    sign(env, `pin:${pin}`),
    sign(env, `pin:${env.SETUP_PIN}`),
  ]);
  return sameDigest(given, expected);
}

export async function createSessionCookie(env: AuthEnv): Promise<string> {
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const signature = await sign(env, `session:${expires}`);
  return `${COOKIE}=${expires}.${signature}; Path=/api; Max-Age=${SESSION_SECONDS}; HttpOnly; Secure; SameSite=Strict`;
}

export const CLEAR_SESSION_COOKIE = `${COOKIE}=; Path=/api; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;

export async function hasSession(env: AuthEnv, request: Request): Promise<boolean> {
  if (!env.SETUP_PIN) return false;
  const match = (request.headers.get('cookie') ?? '').match(/(?:^|;\s*)yep_setup=(\d+)\.([0-9a-f]+)/);
  if (!match) return false;
  const [, expires, signature] = match;
  if (Number(expires) * 1000 < Date.now()) return false;
  return sameDigest(signature, await sign(env, `session:${expires}`));
}
