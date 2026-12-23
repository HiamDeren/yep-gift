interface Env {
  YEP_KV?: {
    get(key: string): Promise<string | null>;
    put(key: string, value: string): Promise<void>;
  };
}

const KV_KEY = 'yep_2026_state_v1';

export const onRequestGet = async (context: { env: Env }) => {
  const kv = context.env.YEP_KV;
  if (!kv) {
    return Response.json({ state: null, cloudEnabled: false });
  }

  const raw = await kv.get(KV_KEY);
  return Response.json({
    state: raw ? JSON.parse(raw) : null,
    cloudEnabled: true,
  });
};

export const onRequestPut = async (context: { env: Env; request: Request }) => {
  const kv = context.env.YEP_KV;
  if (!kv) {
    return Response.json({ ok: false, cloudEnabled: false }, { status: 200 });
  }

  const body = await context.request.text();
  await kv.put(KV_KEY, body);
  return Response.json({ ok: true, cloudEnabled: true });
};
