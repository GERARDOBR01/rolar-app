// El cliente de verdad (supabase-js) con el crypto del teléfono imitado, contra un servidor de mentira que revisa el código
// como lo hace Supabase: lo que importa es que un enlace ajeno no abra ninguna sesión.
import { createClient } from '@supabase/supabase-js';
import { beforeAll, describe, expect, it, vi } from 'vitest';

const real = vi.hoisted(() => globalThis.crypto);
vi.mock('expo-crypto', () => ({
  getRandomValues: (a: Uint32Array<ArrayBuffer>) => real.getRandomValues(a),
  randomUUID: () => real.randomUUID(),
  digest: (algorithm: string, data: BufferSource) => real.subtle.digest(algorithm, data),
}));
const sha256 = async (s: string) => {
  const bytes = new Uint8Array(await real.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const pending = new Map<string, { challenge: string; method: string; email: string }>();
let n = 0;
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const server = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(input));
  const body = JSON.parse(String(init?.body ?? '{}'));
  if (url.pathname.endsWith('/recover')) {
    pending.set(`codigo-${++n}`, { challenge: body.code_challenge, method: body.code_challenge_method, email: body.email });
    return reply({});
  }
  const p = pending.get(body.auth_code);
  pending.delete(body.auth_code);
  if (!p || (await sha256(String(body.code_verifier))) !== p.challenge) return reply({ code: 'bad_code_verifier', message: 'x' }, 400);
  return reply({ access_token: 'a', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, user: { id: p.email, email: p.email } });
}) as typeof fetch;

function phone() {
  const store = new Map<string, string>();
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  return createClient('https://x.supabase.co', 'llave', { auth: { storage, flowType: 'pkce', autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: server } });
}

beforeAll(async () => {
  vi.stubGlobal('crypto', undefined); // Como Hermes.
  await import('./webcrypto');
});

describe('«Olvidé mi contraseña» con PKCE', () => {
  it('abre en el teléfono que lo pidió, con SHA-256 y no en claro', async () => {
    const ana = phone();
    expect((await ana.auth.resetPasswordForEmail('ana@ejemplo.com')).error).toBeNull();
    expect(pending.get(`codigo-${n}`)?.method).toBe('s256');
    const { data, error } = await ana.auth.exchangeCodeForSession(`codigo-${n}`);
    expect(error).toBeNull();
    expect(data.session?.user.email).toBe('ana@ejemplo.com');
  });
  it('el enlace de otro no te mete en su cuenta, ni el tuyo robado sirve en otro teléfono', async () => {
    const ana = phone();
    const beto = phone();
    await beto.auth.resetPasswordForEmail('beto@ejemplo.com');
    expect((await ana.auth.exchangeCodeForSession(`codigo-${n}`)).error).not.toBeNull();
    await ana.auth.resetPasswordForEmail('ana@ejemplo.com');
    const robado = `codigo-${n}`;
    await beto.auth.resetPasswordForEmail('beto@ejemplo.com');
    expect((await beto.auth.exchangeCodeForSession(robado)).error).not.toBeNull();
    for (const p of [ana, beto]) expect((await p.auth.getSession()).data.session).toBeNull();
  });
});
