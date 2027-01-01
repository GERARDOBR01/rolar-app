// Lo que necesita la pantalla Confirmar: qué preguntar, cómo editar el registro y qué se guarda al confirmar.
// Funciones puras: reciben un registro y devuelven otro nuevo, nunca lo modifican.
import { EXERCISES, GymLog, normalizeTerm, type GymExerciseEntry, type GymSet } from '@rolar/catalog';

import { ownExercise } from './own';
import { loadLabel } from './weight';

// ---------- nombres ----------

const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]));

/** Nombre en español de un ejercicio del catálogo; para los propios (u_*), el que le pusiste o su id legible. */
export function exerciseName(id: string): string {
  const item = BY_ID.get(id);
  if (item) return item.names.es;
  return ownExercise(id)?.name ?? id.replace(/^u_/, '').replace(/_/g, ' ');
}

/** Ejercicios del catálogo que coinciden con lo escrito (nombre o alias, sin importar acentos). Los que empiezan igual van primero. */
/**
 * El ejercicio del catálogo que se llama exactamente así (por su nombre o un alias), o null. Sirve para no ofrecer
 * «Crear "Sentadilla"» cuando «sentadilla» ya es la sentadilla con barra.
 */
export function exactExercise(query: string): string | null {
  const q = normalizeTerm(query);
  if (!q) return null;
  return EXERCISES.find((e) => [e.names.es, e.names.en, ...e.aliases].some((t) => normalizeTerm(t) === q))?.id ?? null;
}

/** Los ejercicios que has hecho, del más reciente al más viejo, sin repetir y sin lo que no te gusta: lo primero que se ofrece al agregar uno. */
export function recentExercises(history: { at: string; exercises: { exercise_id: string }[] }[], exclude: ReadonlySet<string> = new Set(), limit = 12): { id: string; name: string }[] {
  const ids = [...history].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).flatMap((s) => s.exercises.map((e) => e.exercise_id));
  return [...new Set(ids)].filter((id) => !exclude.has(id)).slice(0, limit).map((id) => ({ id, name: exerciseName(id) }));
}

export function searchExercises(query: string, limit = 8): { id: string; name: string }[] {
  const q = normalizeTerm(query);
  if (!q) return EXERCISES.slice(0, limit).map((e) => ({ id: e.id, name: e.names.es }));
  const scored: { id: string; name: string; score: number }[] = [];
  for (const e of EXERCISES) {
    const terms = [e.names.es, e.names.en, ...e.aliases].map(normalizeTerm);
    // Lo que dijiste tal cual (un nombre o un alias: «sentadilla» es la de barra) va primero.
    const score = terms.includes(q) ? 3 : terms.some((t) => t.startsWith(q)) ? 2 : terms.some((t) => t.includes(q)) ? 1 : 0;
    if (score) scored.push({ id: e.id, name: e.names.es, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'es'))
    .slice(0, limit)
    .map(({ id, name }) => ({ id, name }));
}

// ---------- preguntas ----------

export type Question =
  | { kind: 'doubtful'; exercise: number; text: string }
  | { kind: 'unknown'; unknown: number; text: string; guess?: string }
  | { kind: 'no_sets'; exercise: number; text: string };

/** Lo que la app pregunta antes de confirmar. Las notas del anclaje se muestran aparte, como el «por qué». */
export function questionsFor(log: GymLog): Question[] {
  const out: Question[] = [];
  log.exercises.forEach((ex, i) => {
    if (ex.confidence === 'doubtful') out.push({ kind: 'doubtful', exercise: i, text: `¿Fue ${exerciseName(ex.exercise_id)}?` });
    if (ex.sets.length === 0) out.push({ kind: 'no_sets', exercise: i, text: `¿Cuántas series de ${exerciseName(ex.exercise_id)}?` });
  });
  log.unknown.forEach((u, k) =>
    out.push({ kind: 'unknown', unknown: k, text: `Dijiste «${u.text}». ¿Qué ejercicio era?`, ...(u.guess ? { guess: u.guess } : {}) }),
  );
  return out;
}

// ---------- edición ----------

export const emptyLog = (): GymLog => ({ exercises: [], unknown: [] });

const withExercises = (log: GymLog, exercises: GymExerciseEntry[]): GymLog => ({ ...log, exercises });

function mapExercise(log: GymLog, i: number, f: (ex: GymExerciseEntry) => GymExerciseEntry): GymLog {
  return withExercises(log, log.exercises.map((ex, k) => (k === i ? f(ex) : ex)));
}

export function addExercise(log: GymLog, exerciseId: string): GymLog {
  return withExercises(log, [...log.exercises, { exercise_id: exerciseId, sets: [] }]);
}

export function removeExercise(log: GymLog, i: number): GymLog {
  return withExercises(log, log.exercises.filter((_, k) => k !== i));
}

/** Cambia el ejercicio y lo da por seguro: lo eligió la persona. */
export function replaceExercise(log: GymLog, i: number, exerciseId: string): GymLog {
  return mapExercise(log, i, (ex) => ({ ...withoutConfidence(ex), exercise_id: exerciseId }));
}

/** «Sí, fue ese»: el ejercicio dudoso queda como seguro. */
export function markSure(log: GymLog, i: number): GymLog {
  return mapExercise(log, i, withoutConfidence);
}

function withoutConfidence(ex: GymExerciseEntry): GymExerciseEntry {
  const { confidence: _, ...rest } = ex;
  return rest;
}

/** Agrega una serie igual a la última (lo normal en el gym), o vacía si no hay ninguna. */
export function addSet(log: GymLog, i: number): GymLog {
  return mapExercise(log, i, (ex) => ({ ...ex, sets: [...ex.sets, { ...(ex.sets.at(-1) ?? {}) }] }));
}

export function removeSet(log: GymLog, i: number, j: number): GymLog {
  return mapExercise(log, i, (ex) => ({ ...ex, sets: ex.sets.filter((_, k) => k !== j) }));
}

/** Cambia campos de una serie. Un campo en `undefined` se quita. */
export function updateSet(log: GymLog, i: number, j: number, patch: Partial<GymSet>): GymLog {
  return mapExercise(log, i, (ex) => ({
    ...ex,
    sets: ex.sets.map((s, k) => {
      if (k !== j) return s;
      const next: Record<string, unknown> = { ...s, ...patch };
      for (const key of Object.keys(next)) if (next[key] === undefined) delete next[key];
      return next as GymSet;
    }),
  }));
}

/**
 * En lo que se cuenta en total (la barra, la prensa): si el peso de todas las series es el de un lado (los discos)
 * o el total. En mancuernas y a una mano no cambia nada: ahí el peso siempre es el de una.
 */
export function setPerSide(log: GymLog, i: number, perSide: boolean): GymLog {
  return mapExercise(log, i, (ex) => ({
    ...ex,
    sets: ex.sets.map((s) => {
      if (s.weight === undefined) return s;
      const { per_side: _, ...rest } = s;
      return perSide ? { ...rest, per_side: true } : rest;
    }),
  }));
}

/** Cambia la unidad de todas las series con peso de un ejercicio: casi nunca se mezclan kilos y libras. */
export function setUnit(log: GymLog, i: number, unit: 'kg' | 'lb'): GymLog {
  return mapExercise(log, i, (ex) => ({ ...ex, sets: ex.sets.map((s) => (s.weight !== undefined ? { ...s, unit } : s)) }));
}

/** Lo más que cabe en una serie. Más que esto es un dedazo: la nube lo rechaza, o queda como tu récord para siempre. */
export const MAX_SET = { reps: 999, weight: 2000, duration_s: 7200 } as const;

export type StepField = 'reps' | 'weight' | 'duration_s';

/** Cuánto sube o baja un toque de ±: una rep, un disco chico (2.5 kg o 5 lb) o cinco segundos. */
export function stepFor(field: StepField, unit?: 'kg' | 'lb'): number {
  if (field === 'reps') return 1;
  if (field === 'duration_s') return 5;
  return unit === 'lb' ? 5 : 2.5;
}

/** Un toque de ±. Sin valor, «+» empieza en un paso. Llegar a cero lo deja vacío. */
export function nudge(value: number | undefined, dir: 1 | -1, step: number): number | undefined {
  const next = Math.round(((value ?? 0) + dir * step) * 100) / 100;
  return next > 0 ? next : undefined;
}

/** Cambia la sesión (RPE y duración). Un campo en `undefined` se quita. */
export function updateSession(log: GymLog, patch: { session_rpe?: number; duration_min?: number }): GymLog {
  const next: Record<string, unknown> = { ...log, ...patch };
  for (const key of ['session_rpe', 'duration_min']) if (next[key] === undefined) delete next[key];
  return next as GymLog;
}

export interface LearnedAlias {
  /** Lo que se dijo, normalizado como lo guarda `user_aliases`. */
  term: string;
  exercise_id: string;
}

/**
 * La persona dice qué ejercicio era algo que no se entendió: entra al registro y se aprende como alias suyo.
 * El alias se devuelve aparte para guardarlo en `user_aliases` al confirmar.
 */
export function resolveUnknown(log: GymLog, k: number, exerciseId: string): { log: GymLog; alias: LearnedAlias | null } {
  const mention = log.unknown[k];
  if (!mention) return { log, alias: null };
  const next = { ...addExercise(log, exerciseId), unknown: log.unknown.filter((_, n) => n !== k) };
  const term = normalizeTerm(mention.text).replace(/\s+/g, ' ');
  // Una frase larga no es cómo le dices a un ejercicio, y la nube no la acepta (80 letras): se resuelve igual, sin aprenderla.
  return { log: next, alias: term && term.length <= 80 ? { term, exercise_id: exerciseId } : null };
}

export function dismissUnknown(log: GymLog, k: number): GymLog {
  return { ...log, unknown: log.unknown.filter((_, n) => n !== k) };
}

// ---------- confirmar ----------

export type Prepared = { ok: true; log: GymLog } | { ok: false; problems: string[] };

/**
 * Lo que se guarda al confirmar: sin marcas de duda (lo confirmó la persona) y sin series vacías.
 * Se niega si queda algo sin resolver o el registro no es válido, y dice qué falta en palabras.
 */
export function prepareConfirmation(log: GymLog): Prepared {
  const problems: string[] = [];
  if (log.unknown.length) problems.push('Quedan cosas que no se entendieron: elige qué ejercicio eran o descártalas.');
  const exercises = log.exercises.map((ex) => ({
    ...withoutConfidence(ex),
    sets: ex.sets.filter((s) => Object.keys(s).length > 0),
  }));
  if (exercises.length === 0) problems.push('El registro no tiene ningún ejercicio.');
  exercises.forEach((ex, i) => {
    if (!BY_ID.has(ex.exercise_id) && !/^u_[a-z0-9_]+$/.test(ex.exercise_id)) {
      problems.push(`El ejercicio ${i + 1} no está en el catálogo.`);
    }
    ex.sets.forEach((s, j) => {
      if (s.weight !== undefined && !s.unit) problems.push(`${exerciseName(ex.exercise_id)}, serie ${j + 1}: falta la unidad del peso.`);
      for (const k of ['reps', 'weight', 'duration_s'] as const) if ((s[k] ?? 0) > MAX_SET[k]) problems.push(`${exerciseName(ex.exercise_id)}, serie ${j + 1}: revisa ${{ reps: 'las reps', weight: 'el peso', duration_s: 'los segundos' }[k]}, parece de más.`);
    });
  });
  if (problems.length) return { ok: false, problems };
  const parsed = GymLog.safeParse({ ...log, exercises });
  if (!parsed.success) return { ok: false, problems: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) };
  return { ok: true, log: parsed.data };
}

// ---------- mostrar ----------

const sameSet = (a: GymSet, b: GymSet) =>
  a.reps === b.reps && a.weight === b.weight && a.unit === b.unit && a.duration_s === b.duration_s && !!a.per_side === !!b.per_side;

function oneSet(s: GymSet, exerciseId?: string): string {
  const what = s.duration_s !== undefined ? `${s.duration_s} s` : s.reps !== undefined ? `${s.reps}` : s.to_failure ? 'al fallo' : '?';
  const label = loadLabel(s, exerciseId);
  // «8 con 0 kg» es 8 sin peso.
  const load = s.weight ? ` con ${s.weight} ${s.unit ?? ''}`.trimEnd() + (label ? ` ${label}` : '') : '';
  return what + load;
}

/**
 * Las series como se dicen en el gym: «4 de 10 con 60 kg», agrupando las seguidas que son iguales.
 * Con el ejercicio, dice cómo se cuenta el peso: «3 de 12 con 20 kg por mano».
 */
export function summarizeSets(sets: GymSet[], exerciseId?: string): string {
  if (sets.length === 0) return 'sin series';
  const groups: { set: GymSet; n: number }[] = [];
  for (const s of sets) {
    const last = groups.at(-1);
    if (last && sameSet(last.set, s)) last.n++;
    else groups.push({ set: s, n: 1 });
  }
  // Una serie suelta de solo reps («10») no se entiende sola: lleva «reps». En grupo («3 de 10») ya se entiende.
  const alone = (s: GymSet) => oneSet(s, exerciseId) + (s.reps !== undefined && !s.weight && s.duration_s === undefined ? ' reps' : '');
  // «3 al fallo», no «3 de al fallo».
  const many = (g: { set: GymSet; n: number }) => {
    const one = oneSet(g.set, exerciseId);
    return one.startsWith('al fallo') ? `${g.n} ${one}` : `${g.n} de ${one}`;
  };
  return groups.map((g) => (g.n > 1 ? many(g) : alone(g.set))).join(' · ');
}
