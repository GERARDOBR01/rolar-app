// Tus días de atleta (decisión 0030): lo que mediste y lo que comiste, por día. Como tus rutinas, el teléfono manda: cada
// cambio se guarda aquí al momento y el buzón sube ese día. Al abrir la app se leen los de la nube y se juntan día por
// día (mergeAthleteDays en core): gana lo más nuevo, salvo lo que aún espera en el buzón.
import { addDays, localDate, mergeAthleteDays, type AthleteDay, type BodyEntry, type FoodEntry } from '@rolar/core';
import { useCallback, useEffect, useRef } from 'react';

import { readCache, useSaved, writeCache } from './cache';
import { useOutbox } from './outbox';
import { isPermanentPgCode, untilRead } from './retry';
import { useSession } from './session';
import { supabase, timeoutSignal } from './supabase';

/** Qué hace Rolar con «Bajar», según tu edad (decisión 0075). Lo dicen Atleta y Comida. */
export const WEIGHT_GOAL_HELP = {
  yes: 'Si tienes torneo y categoría, manda el plan para llegar a tu peso.',
  minor: 'Estás creciendo: aunque digas bajar, tu comida va para mantener. Es un aproximado.',
  unknown: 'Para bajar hace falta el año en que naciste. Mientras, tu comida va para mantener.',
};

const key = (userId: string) => `athlete-days:${userId}`;
/** Cuántos días se traen de la nube: un año y algo, lo que enseñan las gráficas. */
const CLOUD_DAYS = 400;
const NONE: AthleteDay[] = [];
const outboxKey = (day: string) => `atleta:${day}`;

export const readAthleteDays = (userId: string | undefined): AthleteDay[] => (userId ? (readCache<AthleteDay[]>(key(userId))?.value ?? []) : []);

let upload: ((userId: string, d: AthleteDay) => void) | null = null;

function write(userId: string, days: AthleteDay[]) {
  writeCache(key(userId), [...days].sort((a, b) => (a.day < b.day ? -1 : 1)));
}

/** Cambia un día aquí mismo y lo manda al buzón. Un día que queda vacío se guarda vacío (así se borra en la nube). */
function change(userId: string, day: string, f: (d: AthleteDay) => AthleteDay): AthleteDay {
  const list = readAthleteDays(userId);
  const before = list.find((d) => d.day === day) ?? { day, body: {}, food: {}, updated_at: '' };
  const next = { ...f(before), day, updated_at: new Date().toISOString() };
  write(userId, [...list.filter((d) => d.day !== day), next]);
  upload?.(userId, next);
  return next;
}

/** Lee tus días de la nube una vez por sesión (si falla, insiste hasta lograrlo) y deja que cada cambio suba por el buzón. Va una vez, en _layout. */
export function useAthleteSync() {
  const userId = useSession().session?.user.id;
  const outbox = useOutbox();
  const outboxRef = useRef(outbox);
  useEffect(() => {
    outboxRef.current = outbox;
  });

  useEffect(() => {
    if (!userId) return;
    upload = (uid, d) => {
      if (uid === userId) outboxRef.current.put('athlete_day', outboxKey(d.day), d);
    };
    let cancelled = false;
    const stop = untilRead(async () => {
      const since = addDays(localDate(new Date()), -CLOUD_DAYS);
      const { data, error } = await supabase
        .from('athlete_days')
        .select('day, body, food, updated_at')
        .gte('day', since)
        .order('day', { ascending: true })
        .abortSignal(timeoutSignal());
      if (cancelled) return true;
      // Sin señal se vuelve a leer: antes, si fallaba al abrir, tu peso no llegaba hasta la próxima vez.
      // Sin permiso (42501) no se arregla leyendo otra vez.
      if (error) return error.code === '42501' || isPermanentPgCode(error.code);
      const waiting = new Set(outboxRef.current.entries.filter((e) => e.kind === 'athlete_day').map((e) => (e.payload as AthleteDay).day));
      const { days, push } = mergeAthleteDays(readAthleteDays(userId), (data ?? []) as AthleteDay[], waiting, since);
      write(userId, days);
      for (const d of push) outboxRef.current.put('athlete_day', outboxKey(d.day), d);
      return true;
    });
    return () => {
      cancelled = true;
      stop();
      upload = null;
    };
  }, [userId]);
}

export interface AthleteDaysState {
  days: AthleteDay[];
  /** Junta lo medido con lo de ese día; `undefined` en un campo lo quita. */
  putBody: (day: string, patch: Partial<Record<keyof BodyEntry, number | undefined>>) => void;
  putFood: (day: string, food: FoodEntry) => void;
}

export function useAthleteDays(): AthleteDaysState {
  const userId = useSession().session?.user.id;
  const days = useSaved<AthleteDay[]>(userId ? key(userId) : null) ?? NONE;
  const putBody = useCallback(
    (day: string, patch: Partial<Record<keyof BodyEntry, number | undefined>>) => {
      if (!userId) return;
      change(userId, day, (d) => {
        const body: Record<string, number> = { ...d.body } as Record<string, number>;
        for (const [k, v] of Object.entries(patch)) {
          if (v === undefined || !Number.isFinite(v)) delete body[k];
          else body[k] = v;
        }
        return { ...d, body };
      });
    },
    [userId],
  );
  const putFood = useCallback(
    (day: string, food: FoodEntry) => {
      if (!userId) return;
      change(userId, day, (d) => ({ ...d, food }));
    },
    [userId],
  );
  return { days, putBody, putFood };
}
