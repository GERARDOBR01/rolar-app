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

/** Salir, también sin señal: con el pase vencido y sin red, supabase-js no cierra nada y el botón no hacía nada. */
export async function leave(auth: Auth, forget: () => void): Promise<void> {
  const { error } = await auth.signOut();
  if (!error) return;
  forget();
  await auth.signOut();
}

/**
 * Si el pase venció y no se pudo renovar, supabase-js manda la llamada sin tu nombre: la nube contesta vacío, y parecería que
 * se borró tu historial. Con una sesión guardada, esa llamada cuenta como sin señal y se intenta después.
 */
export function signedOnly(real: typeof fetch, key: string, hasSession: () => boolean): typeof fetch {
  return ((input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const who = new Headers(init?.headers).get('Authorization');
    if (!url.includes('/auth/v1/') && (!who || who === `Bearer ${key}`) && hasSession()) return Promise.reject(new TypeError('Network request failed'));
    return real(input, init);
  }) as typeof fetch;
}
