// Con el cliente de verdad (supabase-js) y una nube de mentira que puede no contestar.
import { createClient, type Session } from '@supabase/supabase-js';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { leave, openSession, readStored, sessionKey, signedOnly } from './stored-session';

const URL_ = 'https://proyecto.supabase.co';
const KEY = 'sb_publishable_prueba';
const ana = { id: 'ana', email: 'ana@ejemplo.com' };
const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, '');
const token = (exp: number) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'ana', exp })}.firma`;
const seconds = () => Math.floor(Date.now() / 1000);
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function phone(cloud: 'sin red' | 'caída' | 'bien' | 'ya no vale' | Response, expiresIn: number) {
  const store = new Map<string, string>([[sessionKey(URL_), JSON.stringify({ access_token: token(seconds() + expiresIn), refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: seconds() + expiresIn, user: ana })]]);
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  const stored = () => readStored(storage.getItem(sessionKey(URL_)));
  const calls: string[] = [];
  const net = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (cloud === 'sin red') throw new TypeError('Network request failed');
    if (cloud === 'caída') return reply({}, 503);
    if (cloud instanceof Response) return cloud.clone();
    if (url.includes('/token')) return cloud === 'bien' ? reply({ access_token: token(seconds() + 3600), refresh_token: 'r2', token_type: 'bearer', expires_in: 3600, user: ana }) : reply({ code: 'refresh_token_not_found', message: 'x' }, 400);
    return reply([]);
  }) as typeof fetch;
  const client = createClient(URL_, KEY, { auth: { storage, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: signedOnly(net, KEY, () => !!stored()) } });
  return { client, stored, calls, forget: () => storage.removeItem(sessionKey(URL_)) };
}

/** Corre hasta el final, adelantando el reloj: sin red, supabase-js insiste casi medio minuto. */
async function run<T>(p: PromiseLike<T>): Promise<T> {
  let done = false;
  const q = Promise.resolve(p).finally(() => (done = true));
  for (let i = 0; i < 200 && !done; i++) await vi.advanceTimersByTimeAsync(500);
  return q;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it.each(['sin red', 'caída'] as const)('con el pase vencido y la nube %s, abre de una vez con la sesión guardada', async (cloud) => {
  const { client, stored } = phone(cloud, -60);
  const seen: (Session | null)[] = [];
  const opening = openSession(client.auth, stored, (s) => seen.push(s));
  expect(seen.map((s) => s?.user.id)).toEqual(['ana']); // Sin esperar a la red.
  await run(opening);
  expect(seen.map((s) => s?.user.id)).toEqual(['ana']);
  // Lo que pasaba antes: supabase-js contesta que no hay sesión.
  expect((await run(client.auth.getSession())).data.session).toBeNull();
});

it('con señal, se queda con la sesión renovada', async () => {
  const { client, stored } = phone('bien', -60);
  const seen: (Session | null)[] = [];
  await run(openSession(client.auth, stored, (s) => seen.push(s)));
  expect(seen.at(-1)?.refresh_token).toBe('r2');
});

it('si la nube dice que ya no vale, sí cierra', async () => {
  const { client, stored } = phone('ya no vale', -60);
  const seen: (Session | null)[] = [];
  await run(openSession(client.auth, stored, (s) => seen.push(s)));
  expect(seen.at(-1)).toBeNull();
});

it.each([
  ['muchas llamadas', reply({ error_code: 'over_request_rate_limit', message: 'x' }, 429)],
  ['el proyecto en pausa', new Response('paused', { status: 540 })],
  ['el portal de un wifi', new Response('<html>', { status: 403, headers: { 'content-type': 'text/html' } })],
  ['un portal que contesta con su JSON', reply({ error: 'login required' }, 401)],
  ['un portal que contesta 200 con lo suyo', reply({ ok: true })],
])('una respuesta que no habla de tu sesión no la cierra: %s', async (_, r) => {
  const { client, stored } = phone(r, -60);
  const seen: (Session | null)[] = [];
  await run(openSession(client.auth, stored, (s) => seen.push(s)));
  expect(seen.at(-1)?.user.id).toBe('ana');
  expect(stored()?.user.id).toBe('ana');
});

it('sin poder renovar, una lectura cuenta como sin señal: nunca sale sin tu nombre ni contesta vacío', async () => {
  const { client, calls } = phone('caída', -60);
  const { data, error } = await run(client.from('gym_sessions').select());
  expect(data).toBeNull();
  expect(error?.message).toMatch(/Network request failed/);
  expect(calls.some((u) => u.includes('/rest/v1/'))).toBe(false);
});

it('con el pase vigente, las lecturas salen como siempre', async () => {
  const { client, calls } = phone('bien', 3600);
  expect((await run(client.from('gym_sessions').select())).error).toBeNull();
  expect(calls.some((u) => u.includes('/rest/v1/'))).toBe(true);
});

// Supabase-js renueva desde 90 segundos antes: con 60 por delante también se atoraba.
it.each([-60, 60])('salir funciona sin señal, con el pase a %i segundos', async (left) => {
  const { client, stored, forget } = phone('sin red', left);
  const events: string[] = [];
  client.auth.onAuthStateChange((e) => void events.push(e));
  const start = Date.now();
  await run(leave(client.auth, stored, forget));
  expect(Date.now() - start).toBeLessThan(2000); // Antes: 25 segundos.
  expect(stored()).toBeNull();
  expect(events).toContain('SIGNED_OUT');
});

it('lo guardado que no se entiende no abre nada', () => {
  for (const raw of [null, '', 'x', '{}', '{"access_token":"a"}']) expect(readStored(raw)).toBeNull();
});

it('si mientras sale entró otra cuenta, esa se queda', async () => {
  let now = { user: { id: 'ana' }, expires_at: seconds() + 3600 } as Session | null;
  const signOut = vi.fn(async () => {
    now = { user: { id: 'beto' }, expires_at: seconds() + 3600 } as Session;
    return { error: new Error('sin red') };
  });
  await leave({ signOut } as never, () => now, () => (now = null));
  expect(now?.user.id).toBe('beto');
  expect(signOut).toHaveBeenCalledTimes(1);
});
