// Los recuerdos que ya tienes (packages/core/src/keepsakes.ts), guardados en este teléfono y por cuenta: solo se suman.
import { KEEPSAKES, sessionsUntil, withKeepsakes, type Activity, type Keepsake } from '@rolar/core';
import { useEffect } from 'react';

import { readCache, useSaved, writeCache } from './cache';
import { DAY_LIMITS } from './history';
import { isReadRefused, untilRead } from './retry';
import { supabase, timeoutSignal } from './supabase';

export const keepsakesKey = (userId: string) => `recuerdos:${userId}`;

const NONE: Keepsake[] = [];

export const useKeepsakes = (userId: string | undefined): Keepsake[] => useSaved<Keepsake[]>(userId ? keepsakesKey(userId) : null) ?? NONE;

const keptOf = (userId: string) => readCache<Keepsake[]>(keepsakesKey(userId))?.value ?? NONE;

/** Suma los que alcanzan estas sesiones. Uno guardado por una versión más nueva se queda, aunque esta no lo conozca. */
function add(userId: string, sessions: number) {
  const kept = keptOf(userId);
  const won = withKeepsakes(kept, sessions).filter((k) => !kept.includes(k));
  if (won.length) writeCache(keepsakesKey(userId), [...kept, ...won]);
}

/**
 * Guarda los recuerdos que alcanzan las sesiones que Hoy ya leyó. Hoy lee pocas de cada una (`DAY_LIMITS`):
 * si alguna pudo llegar a su tope y falta un recuerdo, le pregunta a la nube cuántas son en total, sin traerlas.
 */
const FEW = Math.min(DAY_LIMITS.gym, DAY_LIMITS.bjj);
export function useKeepsakesFrom(userId: string | undefined, activities: Activity[] | null | undefined, today: string) {
  const sessions = activities ? sessionsUntil(activities, today) : 0;
  useEffect(() => {
    if (userId && sessions) add(userId, sessions);
  }, [userId, sessions]);

  const many = sessions >= FEW;
  useEffect(() => {
    if (!userId || !many || KEEPSAKES.every((k) => keptOf(userId).includes(k.id))) return;
    let cancelled = false;
    const count = (table: 'gym_sessions' | 'bjj_sessions') => supabase.from(table).select('id', { count: 'exact', head: true }).abortSignal(timeoutSignal());
    const stop = untilRead(async () => {
      const [gym, bjj] = await Promise.all([count('gym_sessions'), count('bjj_sessions')]);
      if (cancelled) return true;
      const error = gym.error ?? bjj.error;
      if (error) return isReadRefused(error.code);
      add(userId, (gym.count ?? 0) + (bjj.count ?? 0));
      return true;
    });
    return () => {
      cancelled = true;
      stop();
    };
  }, [userId, many]);
}
