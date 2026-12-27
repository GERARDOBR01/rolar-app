// Los recuerdos que ya tienes (packages/core/src/keepsakes.ts), guardados en este teléfono y por cuenta: solo se suman.
import { withKeepsakes, type Activity, type Keepsake } from '@rolar/core';
import { useEffect } from 'react';

import { readCache, useSaved, writeCache } from './cache';

export const keepsakesKey = (userId: string) => `recuerdos:${userId}`;

const NONE: Keepsake[] = [];

export const useKeepsakes = (userId: string | undefined): Keepsake[] => useSaved<Keepsake[]>(userId ? keepsakesKey(userId) : null) ?? NONE;

/** Con las sesiones que la pantalla ya leyó, guarda los recuerdos que alcanzan. No pide nada a la nube. */
export function useKeepsakesFrom(userId: string | undefined, activities: Activity[] | null | undefined, today: string) {
  useEffect(() => {
    if (!userId || !activities) return;
    const kept = readCache<Keepsake[]>(keepsakesKey(userId))?.value ?? NONE;
    const now = withKeepsakes(kept, activities, today);
    if (now.length > kept.length) writeCache(keepsakesKey(userId), now);
  }, [userId, activities, today]);
}
