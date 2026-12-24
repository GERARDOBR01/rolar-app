// En el gym, entre serie y serie: cuánto descansar y cuándo subir el peso.
// Descanso: más en los básicos pesados (mueven mucho y cansan más), menos en los aislados y en un día suave.
// Subir: doble progresión. Con el mismo peso se buscan más reps hasta lo alto del rango en todas las series;
// cuando llegas, se sube el peso y se vuelve a lo bajo. Rolar lo sugiere; nunca cambia el peso sola.
// Cuánto sube depende del ejercicio (weightStep): lo que mueven las piernas aguanta saltos más grandes.
// Estancado: tres veces seguidas con el mismo peso sin hacer más reps, se baja un 10% y se vuelve a subir desde ahí
// (stallFor). Es lo que hacen los programas clásicos de fuerza: un paso atrás para seguir avanzando.
import type { GymSet, Muscle } from '@rolar/catalog';

import { catalogItem } from './body';
import { stepFor } from './confirm';

/** Los grupos grandes: un básico de estos (según el libro, `mechanic`) pide más descanso. */
const BIG: Muscle[] = ['chest', 'back', 'shoulders', 'quads', 'hamstrings', 'glutes'];

export const isCompound = (exerciseId: string): boolean => {
  const e = catalogItem(exerciseId);
  return !!e && BIG.includes(e.muscle) && e.mechanic === 'compound';
};

/** Segundos de descanso después de una serie de este ejercicio. */
export function restSeconds(exerciseId: string, light = false): number {
  const e = catalogItem(exerciseId);
  if (!e) return light ? 60 : 90;
  if (e.muscle === 'abs') return light ? 45 : 60;
  const base = isCompound(exerciseId) ? 150 : 90;
  return light ? base - 30 : base;
}

/** Cuánto falta, en segundos enteros, nunca menos de cero. */
export const restLeft = (endsAt: number, now: number) => Math.max(0, Math.ceil((endsAt - now) / 1000));

/** 95 → «1:35». */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** El rango de reps en que cae una serie, [bajo, alto]. */
export function repRange(reps: number): [number, number] {
  if (reps <= 5) return [3, 5];
  if (reps <= 8) return [6, 8];
  if (reps <= 12) return [8, 12];
  return [12, 15];
}

export interface Progression {
  /** «Llegaste a 12 en todas: sube a 32.5 kg y vuelve a 8.» */
  text: string;
  /** Subir el peso, o bajarlo un poco porque te estancaste. Sin esto, subir. */
  kind?: 'up' | 'reset';
  /** Las series que se proponen, una por cada serie de la última vez. */
  sets: GymSet[];
}

const num = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10));

const LEGS: Muscle[] = ['quads', 'hamstrings', 'glutes'];

/**
 * Cuánto subir de una vez. Un básico de pierna con barra o en máquina, 5 kg (10 lb); una mancuerna, 2 kg (5 lb), que es
 * lo que suele haber entre una y la que sigue; lo demás, 2.5 kg (5 lb), el disco más chico de casi todo gym.
 */
export function weightStep(exerciseId: string, unit: 'kg' | 'lb'): number {
  const e = catalogItem(exerciseId);
  const legs = !!e && LEGS.includes(e.muscle) && e.mechanic === 'compound' && (e.equipment === 'barbell' || e.equipment === 'machine' || e.equipment === 'smith');
  if (unit === 'lb') return legs ? 10 : 5;
  if (legs) return 5;
  if (e?.equipment === 'dumbbell') return 2;
  return stepFor('weight', 'kg');
}

/** Cómo se sintió un ejercicio, con un toque: te sobraban unas tres, una, o ninguna. */
export type Feel = 'easy' | 'right' | 'limit';
export const FEEL_NAME: Record<Feel, string> = { easy: 'Fácil', right: 'Justo', limit: 'Al límite' };
/** Se guarda como las repeticiones que te sobraban (`rir`) en la última serie de trabajo. */
export const FEEL_RIR: Record<Feel, number> = { easy: 3, right: 1, limit: 0 };

const lastWork = (sets: GymSet[]) => sets.map((s) => s.set_type !== 'warmup').lastIndexOf(true);

/** Cómo se sintió, por lo que dijiste de la última serie de trabajo (el toque, la voz o su esfuerzo). Null si no se dijo. */
export function feelOf(sets: GymSet[]): Feel | null {
  const s = sets[lastWork(sets)];
  const left = s?.rir ?? (s?.rpe !== undefined ? 10 - s.rpe : undefined);
  if (left === undefined) return null;
  return left >= 3 ? 'easy' : left < 1 ? 'limit' : 'right';
}

/** Las mismas series con cómo se sintió, o sin eso (null). Reemplaza el esfuerzo de esa serie: dirían dos cosas. */
export function withFeel(sets: GymSet[], feel: Feel | null): GymSet[] {
  const at = lastWork(sets);
  return sets.map((s, k) => {
    if (k !== at) return s;
    const { rir: _r, rpe: _e, ...rest } = s;
    return feel ? { ...rest, rir: FEEL_RIR[feel] } : rest;
  });
}

/** Lo más que se sube de una vez cuando algo se hizo fácil: dos saltos, y no más del 10% antes de llegar a lo alto del rango. */
const EASY_STEPS = 2;
const EASY_SHARE = 0.1;

/** Lo que podrías una sola vez (Epley), contando las que te sobraban. Solo para comparar pesos: nunca se enseña. */
const oneRep = (weight: number, reps: number) => weight * (1 + reps / 30);

/**
 * Si toca subir el peso, a partir de las series de la última vez. Null si no: falta llegar a lo alto del rango en
 * todas, las series no tienen el mismo peso, o no llevan peso.
 * Cómo se sintió lo afina (decisión 0036): fácil sube antes, o dos saltos; al límite espera una vez más con el mismo peso
 * (`before`, las series de la vez anterior, dice si ya esperó). Una serie planeada al fallo no espera: ahí es lo normal.
 */
export function progressionFor(last: GymSet[], exerciseId?: string, before?: GymSet[]): Progression | null {
  const work = last.filter((s) => s.set_type !== 'warmup');
  if (!work.length) return null;
  const first = work[0]!;
  if (first.reps === undefined || first.weight === undefined || !first.unit || first.weight === 0) return null;
  const sameLoad = (x: GymSet) => x.weight === first.weight && x.unit === first.unit && !!x.per_side === !!first.per_side;
  if (!work.every(sameLoad)) return null;
  const [low, high] = repRange(first.reps);
  const full = (x: GymSet[]) => x.length > 0 && x.every((s) => (s.reps ?? 0) >= high);
  const top = full(work);
  const feel = feelOf(last);
  const step = exerciseId ? weightStep(exerciseId, first.unit) : stepFor('weight', first.unit);

  let steps = top ? 1 : 0;
  if (feel === 'easy') {
    const reps = Math.min(...work.map((s) => s.reps ?? 0));
    if (reps < low) return null;
    // El peso con que harías lo bajo del rango y te sobraría una.
    const target = oneRep(first.weight, reps + FEEL_RIR.easy) / oneRep(1, low + FEEL_RIR.right);
    const fits = Math.min(EASY_STEPS, Math.floor((target - first.weight) / step + 1e-9));
    const allowed = Math.floor((first.weight * EASY_SHARE) / step + 1e-9);
    steps = Math.max(steps, Math.min(fits, allowed));
  } else if (top && feel === 'limit' && !work.at(-1)!.to_failure) {
    const prior = (before ?? []).filter((s) => s.set_type !== 'warmup');
    if (!(prior.every(sameLoad) && full(prior))) steps = 0;
  }
  if (steps < 1) return null;
  const weight = first.weight + steps * step;
  const sets = work.map((s): GymSet => ({ reps: low, weight, unit: first.unit!, ...(s.per_side ? { per_side: true } : {}) }));
  const why = feel === 'easy' ? 'Se te hizo fácil' : `Llegaste a ${high} en todas`;
  return { text: `${why}: sube a ${num(weight)} ${first.unit} y ${feel === 'easy' ? 'busca' : 'vuelve a'} ${low}.`, kind: 'up', sets };
}

/** Lo que dice el botón de la sugerencia: subir el peso, o bajarlo para salir del estancamiento. */
export const progressionVerb = (p: Pick<Progression, 'kind'> | null | undefined): string => (p?.kind === 'reset' ? 'Bajar' : 'Subir');

/**
 * Lo que ganaste en un día suave sobre tu último día fuerte: más peso, o el mismo con más reps en todas. Devuelve tus
 * series fuertes con ese peso y esas reps (los calentamientos y cuántas son no cambian), o null si no ganaste nada.
 * Menos peso o menos reps no cuentan: en un día suave no se mide lo que puedes.
 */
export function gainedOn(strong: GymSet[], light: GymSet[]): GymSet[] | null {
  const was = steadyLoad(strong);
  const now = steadyLoad(light);
  if (!was || !now || was.unit !== now.unit || !!was.work[0]!.per_side !== !!now.work[0]!.per_side) return null;
  const least = (l: { work: GymSet[] }) => Math.min(...l.work.map((s) => s.reps!));
  if (now.weight < was.weight || (now.weight === was.weight && least(now) <= Math.max(...was.work.map((s) => s.reps!)))) return null;
  const reps = least(now);
  // Cómo se sintió es lo del día suave, no lo del fuerte.
  return withFeel(strong.map((s) => (s.set_type === 'warmup' ? s : { ...s, weight: now.weight, reps })), feelOf(light));
}

/** Las series de trabajo con un mismo peso, o null si no hay o cambian de peso. */
function steadyLoad(sets: GymSet[]): { weight: number; unit: 'kg' | 'lb'; reps: number; work: GymSet[] } | null {
  const work = sets.filter((s) => s.set_type !== 'warmup');
  const first = work[0];
  if (!first || first.weight === undefined || first.weight === 0 || !first.unit || first.reps === undefined) return null;
  if (!work.every((s) => s.weight === first.weight && s.unit === first.unit && s.reps !== undefined)) return null;
  return { weight: first.weight, unit: first.unit, reps: work.reduce((n, s) => n + (s.reps ?? 0), 0), work };
}

/**
 * Si te estancaste: las últimas tres veces (lo más nuevo primero) con el mismo peso y sin una rep más que la primera de
 * ellas. Propone bajar un 10% (redondeado al disco) con lo bajo del rango, para volver a subir desde ahí. Null si no.
 */
export function stallFor(recent: GymSet[][], exerciseId: string): Progression | null {
  if (recent.length < 3) return null;
  const loads = recent.slice(0, 3).map(steadyLoad);
  if (loads.some((l) => l === null)) return null;
  const [newest, , oldest] = loads as NonNullable<ReturnType<typeof steadyLoad>>[];
  if (!loads.every((l) => l!.weight === newest!.weight && l!.unit === newest!.unit)) return null;
  if (newest!.reps > oldest!.reps) return null;
  const step = weightStep(exerciseId, newest!.unit);
  const weight = Math.min(newest!.weight - step, Math.round((newest!.weight * 0.9) / step) * step);
  if (weight <= 0) return null;
  const [low] = repRange(newest!.work[0]!.reps!);
  const sets = newest!.work.map((s): GymSet => ({ reps: low, weight, unit: newest!.unit, ...(s.per_side ? { per_side: true } : {}) }));
  return {
    text: `Tres veces igual con ${num(newest!.weight)} ${newest!.unit}: baja a ${num(weight)} ${newest!.unit} y vuelve a subir desde ahí.`,
    kind: 'reset',
    sets,
  };
}
