// Tu sesión sin señal. El pase de la cuenta dura una hora y renovarlo pide red: sin ella, `getSession` tarda unos 25 segundos y
// contesta «no hay sesión», aunque sigue guardada en el teléfono. Antes eso te mandaba a «Entrar» en pleno gym, donde sin red
// tampoco se puede entrar. Ahora se pinta con la guardada y solo se cierra si la nube dice que ya no vale.
// Sin React Native, para probarlo con el cliente de verdad (stored-session.test.ts).
import type { Session, SupabaseClient } from '@supabase/supabase-js';

type Auth = Pick<SupabaseClient['auth'], 'getSession' | 'signOut'>;

/** Donde supabase-js guarda la sesión de este proyecto. */
export const sessionKey = (url: string) => `sb-${new URL(url).hostname.split('.')[0]}-auth-token`;

/** La sesión guardada, aunque su pase ya haya vencido. Null si no hay o no se entiende. */
export function readStored(raw: string | null): Session | null {
  try {
    const s = JSON.parse(raw ?? 'null') as Session | null;
    return s?.access_token && s.refresh_token && s.user?.id ? s : null;
  } catch {
    return null;
  }
}

/** No se pudo preguntar (sin red, o la nube caída): no dice nada de si la sesión vale. */
const couldNotAsk = (e: { name?: string } | null) => e?.name === 'AuthRetryableFetchError';

/** Abre con la sesión guardada de una vez, y la corrige con lo que conteste la nube. */
export async function openSession(auth: Auth, stored: () => Session | null, set: (s: Session | null) => void): Promise<void> {
  const saved = stored();
  if (saved) set(saved);
  const { data, error } = await auth.getSession();
  // Mientras se preguntaba pudo haber salido de la cuenta: entonces ya no hay guardada y no se toca nada.
  if (data.session) set(data.session);
  else if (!couldNotAsk(error)) set(null);
  else if (!saved) set(stored());
}

/** supabase-js renueva el pase desde 90 segundos antes de que venza. */
const RENEW_MS = 90_000;

/**
 * Salir, también sin señal. Con el pase vencido, supabase-js primero intenta renovarlo: sin red tarda unos 25 segundos y no cierra
 * nada. Por eso ahí se olvida antes de avisar.
 */
export async function leave(auth: Auth, stored: () => Session | null, forget: () => void): Promise<void> {
  const mine = stored();
  // Solo se olvida la tuya: si mientras tanto entró otra cuenta, esa se queda.
  const forgetMine = () => {
    if (stored()?.user.id === mine?.user.id) forget();
  };
  if ((mine?.expires_at ?? Infinity) * 1000 <= Date.now() + RENEW_MS) forgetMine();
  const { error } = await auth.signOut();
  if (!error || (stored() && stored()?.user.id !== mine?.user.id)) return;
  forgetMine();
  await auth.signOut();
}

/** ¿Es la nube diciendo que esta sesión ya no vale? Un 429, un proyecto en pausa o el portal de un wifi no lo dicen. */
async function refused(r: Response): Promise<boolean> {
  if (![400, 401, 403, 404, 422].includes(r.status)) return false;
  const body = (await r.clone().json().catch(() => null)) as { code?: unknown; error_code?: unknown; error?: unknown } | null;
  // Los códigos de la cuenta, no cualquier «error»: un portal de wifi también contesta 401 con su JSON.
  const code = body?.error_code ?? (typeof body?.code === 'string' ? body.code : body?.error);
  return typeof code === 'string' && /^[a-z]+(_[a-z0-9]+)+$/.test(code);
}

/** Un 200 que sí trae un pase nuevo, no la página de un portal. */
const renewed = async (r: Response): Promise<boolean> => r.ok && !!((await r.clone().json().catch(() => null)) as { access_token?: unknown } | null)?.access_token;

/**
 * Si el pase venció y no se pudo renovar, supabase-js manda la llamada sin tu nombre: la nube contesta vacío, y parecería que
 * se borró tu historial. Con una sesión guardada, esa llamada cuenta como sin señal y se intenta después.
 * Y al renovar, supabase-js borra la sesión con casi cualquier respuesta rara: aquí solo le llega el rechazo de verdad.
 */
export function signedOnly(real: typeof fetch, key: string, hasSession: () => boolean): typeof fetch {
  return ((input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const who = new Headers(init?.headers).get('Authorization');
    if (!url.includes('/auth/v1/') && (!who || who === `Bearer ${key}`) && hasSession()) return Promise.reject(new TypeError('Network request failed'));
    if (!url.includes('grant_type=refresh_token')) return real(input, init);
    return real(input, init).then(async (r) => {
      if ((await renewed(r)) || (await refused(r))) return r;
      throw new TypeError('Network request failed');
    });
  }) as typeof fetch;
}
