// Lo que le cambiaste a la hoja, mientras dura «Hecho» (decisión 0088): el borrador ya se guardó como sesión y se borró, y aquí queda una
// copia para preguntar si los cambios se quedan en tu rutina. Solo en el teléfono, una a la vez; ignorarla no toca nada.
import type { Draft, FullSets } from '@rolar/core';

import { clearCache, readCache, writeCache } from './cache';

const key = (userId: string) => `cambios:${userId}`;

interface Kept {
  draft: Draft;
  /** Las series completas de cada ejercicio, calculadas antes de que esta sesión entrara a tu historial. */
  full: FullSets;
}

export const rememberSheet = (userId: string, draft: Draft, full: FullSets) => void writeCache<Kept>(key(userId), { draft, full });
/** La del entreno que empezó a esa hora; otra cosa no. */
export const lastSheet = (userId: string, at: string): Kept | null => {
  const kept = readCache<Kept>(key(userId))?.value;
  return kept?.draft.started_at === at ? kept : null;
};
export const forgetSheet = (userId: string) => clearCache(key(userId));
