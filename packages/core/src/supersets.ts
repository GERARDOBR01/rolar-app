// Superseries: dos o más ejercicios vecinos que se hacen alternando (A1, B1, descanso, A2, B2...).
// Se guardan como `superset_group` en cada ejercicio, igual que los dice la voz. Funciones puras.
import type { GymLog } from '@rolar/catalog';

import type { Draft } from './guided';

type Exercises = GymLog['exercises'];

/** Los ejercicios vecinos que comparten superserie con el i, en orden (él incluido). Sin superserie, solo él. */
export function groupOf(exercises: readonly { superset_group?: number | undefined }[], i: number): number[] {
  const g = exercises[i]?.superset_group;
  if (g === undefined) return [i];
  let a = i;
  let b = i;
  while (a > 0 && exercises[a - 1]!.superset_group === g) a--;
  while (b < exercises.length - 1 && exercises[b + 1]!.superset_group === g) b++;
  return Array.from({ length: b - a + 1 }, (_, k) => a + k);
}

/** Si el i y el que sigue van en superserie. */
export const linkedToNext = (exercises: Exercises, i: number): boolean =>
  i + 1 < exercises.length && exercises[i]!.superset_group !== undefined && exercises[i]!.superset_group === exercises[i + 1]!.superset_group;

function withGroup<T extends Exercises[number]>(ex: T, g: number | undefined): T {
  const { superset_group: _, ...rest } = ex;
  return (g === undefined ? rest : { ...rest, superset_group: g }) as T;
}

/**
 * Deja las superseries en orden: cada grupo son vecinos, tiene al menos dos y se numeran 1, 2, 3... de arriba abajo.
 * Un ejercicio que se quedó solo (porque se borró su pareja) pierde la marca.
 */
export function normalizeSupersets(exercises: Exercises): Exercises {
  const runs: { start: number; end: number; g: number | undefined }[] = [];
  exercises.forEach((ex, i) => {
    const last = runs[runs.length - 1];
    if (last && ex.superset_group !== undefined && last.g === ex.superset_group) last.end = i;
    else runs.push({ start: i, end: i, g: ex.superset_group });
  });
  let n = 0;
  const groups = exercises.map(() => undefined as number | undefined);
  for (const r of runs) {
    if (r.g === undefined || r.end === r.start) continue;
    n++;
    for (let k = r.start; k <= r.end; k++) groups[k] = n;
  }
  const changed = exercises.some((ex, i) => ex.superset_group !== groups[i]);
  return changed ? exercises.map((ex, i) => withGroup(ex, groups[i])) : exercises;
}

/** Une el ejercicio i con el que sigue en una superserie, o los separa si ya iban juntos. */
export function toggleSuperset(log: GymLog, i: number): GymLog {
  const ex = log.exercises;
  if (i < 0 || i + 1 >= ex.length) return log;
  let next: Exercises;
  if (linkedToNext(ex, i)) {
    // Se corta entre i e i+1: lo de abajo toma un grupo nuevo (si queda solo, normalizar le quita la marca).
    const fresh = Math.max(0, ...ex.map((e) => e.superset_group ?? 0)) + 1;
    const below = new Set(groupOf(ex, i + 1).filter((k) => k > i));
    next = ex.map((e, k) => (below.has(k) ? withGroup(e, fresh) : e));
  } else {
    // Se juntan: el de abajo (y su grupo, si tenía) toma el grupo del de arriba, o uno nuevo.
    const g = ex[i]!.superset_group ?? Math.max(0, ...ex.map((e) => e.superset_group ?? 0)) + 1;
    const joined = new Set([i, ...groupOf(ex, i + 1)]);
    next = ex.map((e, k) => (joined.has(k) ? withGroup(e, g) : e));
  }
  return { ...log, exercises: normalizeSupersets(next) };
}

/**
 * La próxima serie por hacer, [ejercicio, serie]. En una superserie se alterna: la primera de cada uno, luego la
 * segunda de cada uno... Si uno tiene más series, las que le sobran van al final.
 */
export function nextSetInOrder(d: Draft): [number, number] | null {
  const i = d.done.findIndex((row) => row.some((v) => !v));
  if (i === -1) return null;
  const group = groupOf(d.log.exercises, i).filter((k) => d.done[k]?.some((v) => !v));
  const firstPending = (k: number) => d.done[k]!.findIndex((v) => !v);
  const round = Math.min(...group.map(firstPending));
  // Siempre hay uno: el que tiene en `round` su primera serie pendiente.
  return [group.find((m) => d.done[m]![round] === false)!, round];
}

/**
 * Si al marcar la serie j del ejercicio i toca descansar. En una superserie, no mientras otro del grupo tenga su
 * serie j por hacer: el descanso llega al terminar la vuelta.
 */
export function restsAfter(d: Draft, i: number, j: number): boolean {
  return !groupOf(d.log.exercises, i).some((k) => k !== i && d.done[k]?.[j] === false);
}

/** «Superserie con Remo con barra» para el ejercicio i, o null si va solo. */
export function partnersOf(exercises: Exercises, i: number): number[] {
  return groupOf(exercises, i).filter((k) => k !== i);
}
