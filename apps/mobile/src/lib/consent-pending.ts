// El permiso de salud, aceptado sin señal: se guarda en el teléfono con la hora en que se dio y se sube después. Sin esto, al
// cambiar el texto (CONSENT_VERSION), quien abría Rolar en un gym sin señal no podía entrar a su entreno.
import { useCallback, useRef } from 'react';

import { clearCache, readCache, useSaved, writeCache } from './cache';
import { countsNow, noAnswerYet, sendConsent, type ConsentData } from './consent';
import { reportError } from './errors';
import { useQueueRunner } from './queue-runner';
import { withTimeout } from './retry';
import { supabase } from './supabase';

const key = (userId: string) => `permiso:${userId}`;
const update = async (data: ConsentData) => (await withTimeout(supabase.auth.updateUser({ data }), 12_000, 'guardar tu permiso')).error;

/** Sube el permiso; sin señal lo deja guardado. Devuelve el error que sí hay que enseñar, o null. */
export const giveConsent = (userId: string) => sendConsent(update, (d) => writeCache(key(userId), d));

/** ¿Hay un permiso dado aquí que aún no sube? De paso lo sube, al ritmo de las demás colas. `synced`: la cuenta ya lo tiene. */
export function usePendingConsent(userId: string | null, synced: boolean): boolean {
  const pending = useSaved<ConsentData>(userId ? key(userId) : null);
  const busy = useRef(false);
  const told = useRef(false);
  const send = useCallback(async () => {
    const p = userId ? readCache<ConsentData>(key(userId))?.value : null;
    if (!userId || !p || busy.current) return;
    if (synced) return clearCache(key(userId));
    if (!countsNow(p)) return;
    busy.current = true;
    try {
      // Con la hora en que se dio. Al llegar, la sesión trae el permiso y se borra la copia.
      const error = await update(p).catch((e: unknown) => e);
      // Si la nube dice que no, hay que saberlo: la persona sigue adentro y su permiso no queda anotado.
      if (error && !noAnswerYet(error) && !told.current) {
        told.current = true;
        reportError(error);
      }
    } finally {
      busy.current = false;
    }
  }, [userId, synced]);
  useQueueRunner(send);
  return countsNow(pending);
}
