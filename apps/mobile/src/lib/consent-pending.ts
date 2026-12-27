// El permiso de salud, aceptado sin señal: se guarda en el teléfono con la hora en que se dio y se sube después. Sin esto, al
// cambiar el texto (CONSENT_VERSION), quien abría Rolar en un gym sin señal no podía entrar a su entreno.
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { clearCache, readCache, useSaved, writeCache } from './cache';
import { countsNow, sendConsent, type ConsentData } from './consent';
import { withTimeout } from './retry';
import { supabase } from './supabase';

const key = (userId: string) => `permiso:${userId}`;
const update = async (data: ConsentData) => (await withTimeout(supabase.auth.updateUser({ data }), 12_000, 'guardar tu permiso')).error;

/** Sube el permiso; sin señal lo deja guardado. Devuelve el error que sí hay que enseñar, o null. */
export const giveConsent = (userId: string) => sendConsent(update, (d) => writeCache(key(userId), d));

/** ¿Hay un permiso dado aquí que aún no sube? De paso lo sube al abrir y al volver a la app. `synced`: la cuenta ya lo tiene. */
export function usePendingConsent(userId: string | null, synced: boolean): boolean {
  const pending = useSaved<ConsentData>(userId ? key(userId) : null);
  useEffect(() => {
    if (!userId) return;
    const send = () => {
      const p = readCache<ConsentData>(key(userId))?.value;
      if (!p) return;
      if (synced) clearCache(key(userId));
      // Con la hora en que se dio. Al llegar, la sesión trae el permiso y se borra la copia.
      else if (countsNow(p)) void update(p).catch(() => undefined);
    };
    send();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && send());
    return () => sub.remove();
  }, [userId, synced]);
  return countsNow(pending);
}
