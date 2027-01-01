// El entreno que se va marcando en el gym (rutina guiada) o que se escribe a mano. Es un borrador: vive en el teléfono
// hasta que se guarda, y solo entonces se vuelve un registro (GymLog) que se manda por el buzón de salida.
// Funciones puras: reciben un borrador y devuelven otro, nunca lo modifican.
import { partOf, TIRED, type Part } from './panel';
import type { GymLog, GymSet } from '@rolar/catalog';

import type { Intensity } from './activity';
import { FOCUS, WHOLE_TITLE, type Focus } from './body';
import { localDate } from './dates';
import {
  addExercise,
  addSet,
  emptyLog,
  prepareConfirmation,
  removeExercise,
  removeSet,
  replaceExercise,
  updateSession,
  updateSet,
  type Prepared,
} from './confirm';
import { MAT_NEEDS } from './matwork';
import type { PlannedExercise, Routine } from './routine';
import { isWork, setKind, withSetKind } from './sets';
import { groupOf, normalizeSupersets, partnersOf, toggleSuperset } from './supersets';
import type { Template } from './templates';
import { feelOf, withFeel, type Feel, type Progression } from './training';

export type DraftSource = 'guided' | 'manual';

export interface Draft {
  /** El id de la sesión: lo pone el teléfono. Guardar otra vez con él reemplaza, no duplica. */
  id: string;
  source: DraftSource;
  /** Null si se escribe a mano. */
  focus: Focus | null;
  /** Cuerpo completo; `focus` es por dónde empieza. */
  whole?: true;
  /** ISO 8601: cuándo empezó. Si es una sesión que ya existía, cuándo fue. */
  started_at: string;
  /** Si se está corrigiendo una sesión ya guardada: no se le suma el tiempo de ahora. */
  editing: boolean;
  log: GymLog;
  /** Qué series ya se hicieron, por ejercicio. En una escrita a mano todas cuentan. */
  done: boolean[][];
  /** «4 de 8 con 85 kg, el lunes» por ejercicio, o null. */
  last: (string | null)[];
  /** Si toca subir el peso, por ejercicio. Falta en los borradores de antes de que existiera. */
  hints?: (Progression | null)[];
  /** Los que son fuerza para el tapete, con su porqué, por ejercicio (matwork.ts). */
  mat?: Record<string, string>;
  /** Un día suave: se descansa un poco menos y no cuenta como tu medida. Falta si no se sabe (a mano, o de antes). */
  light?: boolean;
  /** Las partes que venían cargadas al abrirla: sus ejercicios se cuidan y la hoja lo dice (decisión 0086). Falta en los de antes. */
  care?: Part[];
  /** La rutina tuya de donde salió (decisión 0018): al guardar, tu plan sigue con la siguiente. */
  template?: string;
  /** Si va en corto: lo de tu rutina que hoy no entró. */
  cut?: string[];
  /** Ya terminaste y estás corrigiendo («Cambió algo»): lo que agregas ya lo hiciste (decisión 0088). */
  correcting?: true;
  /** Las marcas de antes de «Cambió algo», mientras no corrijas nada: con ellas se regresa a la hoja. */
  before?: boolean[][];
  /** Cuándo tocaste «Iniciar entreno» (decisión 0093). Falta si no lo has tocado, aunque ya le hayas movido algo. */
  begun_at?: string;
  /** La guardaste sin iniciarla: no se sabe cuánto tardaste, y desde que la abriste no es (pudo ser para verla). */
  untimed?: true;
  /** La hoja como abrió, para saber qué le cambiaste tú (keep.ts). Falta en los de antes y en lo escrito a mano. */
  opened?: OpenedSheet;
  /** De qué renglón de `opened` viene cada ejercicio; null, lo agregaste tú. */
  from?: (number | null)[];
}

export interface OpenedSheet {
  /** Los ejercicios de tu rutina en ese momento, enteros. Falta si la hoja la armó Rolar. */
  base?: Template['exercises'];
  rows: OpenedRow[];
  /** Todo lo que decía, para saber si la has tocado (`isUntouched`). Falta en los de antes. */
  as?: string;
}

export interface OpenedRow {
  exercise_id: string;
  /** Su lugar en tu rutina. El id no basta: un ejercicio puede ir dos veces. */
  place?: number;
  /** Cuántas series traía la hoja. */
  sets: number;
  superset_group?: number;
  /** Entró en lugar de otro, o se apartó, por un dolor o por gusto: no dice nada de tu rutina. */
  aside?: true;
}

/** Los arreglos por ejercicio cambian juntos: lo que se hace con uno se hace con los demás. */
function perExercise(d: Draft, log: GymLog, f: <T>(row: T[], blank: T) => T[], done = d.done.length ? f(d.done, [] as boolean[]) : d.done): Draft {
  return { ...d, log, done, last: f(d.last, null), ...(d.hints ? { hints: f(d.hints, null) } : {}), ...(d.from ? { from: f<number | null>(d.from, null) } : {}) };
}

export function draftFromRoutine(r: Routine, id: string, startedAt: string): Draft {
  const d: Draft = {
    id,
    source: 'guided',
    focus: r.focus,
    ...(r.whole ? { whole: true as const } : {}),
    started_at: startedAt,
    editing: false,
    log: {
      exercises: r.exercises.map((e) => ({
        exercise_id: e.exercise_id,
        ...(e.superset_group !== undefined ? { superset_group: e.superset_group } : {}),
        sets: e.sets.map((s) => ({ ...s })),
      })),
      unknown: [],
    },
    done: r.exercises.map((e) => e.sets.map(() => false)),
    last: r.exercises.map((e) => e.last),
    hints: r.exercises.map((e) => e.progression),
    light: r.intensity === 'light',
    ...(r.care?.length ? { care: r.care } : {}),
    ...(r.cut?.length ? { cut: r.cut } : {}),
    opened: {
      ...(r.base ? { base: r.base } : {}),
      rows: r.exercises.map((e) => ({
        exercise_id: e.exercise_id,
        sets: e.sets.length,
        ...(e.superset_group !== undefined ? { superset_group: e.superset_group } : {}),
        ...(e.place !== undefined ? { place: e.place } : {}),
        ...(r.base && e.place !== undefined && r.base[e.place]?.exercise_id !== e.exercise_id ? { aside: true as const } : {}),
      })),
    },
    from: r.exercises.map((_, k) => k),
    ...(r.exercises.some((e) => e.mat) ? { mat: Object.fromEntries(r.exercises.flatMap((e) => (e.mat ? [[e.exercise_id, MAT_NEEDS[e.mat].why]] : []))) } : {}),
  };
  return { ...d, opened: { ...d.opened!, as: JSON.stringify(d.log) } };
}

/** La hoja que solo miraste: sin marcas, sin cambios contra cómo abrió y sin «Cambió algo». Mirarla no es empezar (decisión 0091). */
export const isUntouched = (d: Draft): boolean => marksSets(d) && !d.begun_at && !d.correcting && !d.done.some((row) => row.some(Boolean)) && d.opened?.as === JSON.stringify(d.log);

/** «Iniciar entreno»: desde aquí corre el tiempo, no desde que abriste la hoja. Uno que ya iba, o el de otro día, conserva su hora. */
export const begin = (d: Draft, now: number): Draft => (isUnderway(d) || isLeftOpen(d, now) ? d : { ...d, begun_at: new Date(now).toISOString(), started_at: new Date(now).toISOString() });

/** Ya estás entrenando: lo iniciaste, marcaste una serie o ya lo estás corrigiendo. Una hoja con cambios, sin más, todavía no. Los de antes de «Iniciar» cuentan como empezados. */
export const isUnderway = (d: Draft): boolean => !marksSets(d) || d.opened?.as === undefined || !!d.begun_at || !!d.correcting || d.done.some((row) => row.some(Boolean));

/** Un entreno de verdad empezado, o uno de otro día por contestar: eso sí ocupa Hoy. La hoja que solo miraste hoy, no. */
export const hasStarted = (d: Draft, now: number): boolean => !isUntouched(d) || isLeftOpen(d, now);

/** Hasta cuánto después sigue siendo la misma visita: mirarla a las 8 y entrenar a las 7 de la tarde no empezó a las 8. */
const SAME_VISIT_MS = 2 * 3_600_000;
/** Abrir otra vez una hoja sin tocar: vale la recién armada, por si cambió tu día. Si salió igual y fue hace poco, sigue con su hora. */
export const reopened = (was: Draft, fresh: Draft): Draft =>
  (was.opened?.as === fresh.opened?.as && Date.parse(fresh.started_at) - Date.parse(was.started_at) <= SAME_VISIT_MS ? { ...fresh, id: was.id, started_at: was.started_at } : fresh);

export function emptyDraft(id: string, startedAt: string): Draft {
  return { id, source: 'manual', focus: null, started_at: startedAt, editing: false, log: emptyLog(), done: [], last: [] };
}

/** Una sesión ya guardada (guiada o escrita), para corregirla: todas sus series cuentan. */
export function draftFromSession(
  s: { id: string; performed_at: string; source: DraftSource; log: GymLog; intensity?: Intensity | null },
): Draft {
  return {
    id: s.id,
    source: s.source,
    focus: null,
    started_at: s.performed_at,
    editing: true,
    log: s.log,
    done: s.log.exercises.map((e) => e.sets.map(() => true)),
    last: s.log.exercises.map(() => null),
    ...(s.intensity ? { light: s.intensity === 'light' } : {}),
  };
}

/** La intensidad con que se guarda, o null si no se sabe (una sesión a mano). Corregir una sesión no la cambia. */
export const intensityOf = (d: Pick<Draft, 'light'>): Intensity | null => (d.light === undefined ? null : d.light ? 'light' : 'train');

/** En una rutina guiada se marca cada serie; en una escrita a mano todas cuentan desde que se escriben. */
export const marksSets = (d: Draft) => d.source === 'guided' && !d.editing;

/** Lo que se agrega nace hecho a mano, al corregir y después de «Cambió algo»; a media sesión guiada, sin marcar. */
export const bornDone = (d: Draft) => !marksSets(d) || !!d.correcting;

export function toggleDone(d: Draft, i: number, j: number): Draft {
  return { ...d, done: d.done.map((row, k) => (k === i ? row.map((v, n) => (n === j ? !v : v)) : row)) };
}

export function draftAddExercise(d: Draft, exerciseId: string): Draft {
  const i = d.log.exercises.length;
  return perExercise(d, addSet(addExercise(d.log, exerciseId), i), (row, blank) => [...row, blank], [...d.done, [bornDone(d)]]);
}

export function draftReplaceExercise(d: Draft, i: number, exerciseId: string): Draft {
  const next = perExercise(d, replaceExercise(d.log, i, exerciseId), (row, blank) => row.map((v, k) => (k === i ? blank : v)), d.done);
  return d.from ? { ...next, from: d.from } : next;
}

/** Agrega un ejercicio ya planeado (`planWith`): con las series y el peso de su última vez, sin marcar (o hecho, si ya estás corrigiendo). Solo en una rutina guiada. */
export const draftAddPlanned = (d: Draft, planned: PlannedExercise): Draft => draftReplaceWithPlan(draftAddExercise(d, planned.exercise_id), d.log.exercises.length, planned);

/**
 * Cambia el ejercicio i por otro ya planeado (`planWith`): con sus propias series, lo de su última vez y si toca subir.
 * Lo usa «Me duele» o «No me gusta» al tocar un ejercicio: las series del que se fue no le sirven al que llega.
 * La superserie se conserva; lo marcado de ese ejercicio se borra.
 */
export function draftReplaceWithPlan(d: Draft, i: number, planned: PlannedExercise): Draft {
  const old = d.log.exercises[i];
  if (!old) return d;
  const exercises = d.log.exercises.map((e, k) =>
    k === i
      ? { exercise_id: planned.exercise_id, ...(old.superset_group !== undefined ? { superset_group: old.superset_group } : {}), sets: planned.sets.map((s) => ({ ...s })) }
      : e,
  );
  return {
    ...d,
    log: { ...d.log, exercises },
    done: d.done.map((row, k) => (k === i ? planned.sets.map(() => bornDone(d)) : row)),
    last: d.last.map((v, k) => (k === i ? planned.last : v)),
    ...(d.hints ? { hints: d.hints.map((v, k) => (k === i ? planned.progression : v)) } : {}),
  };
}

/**
 * «Cambiar» el ejercicio i por otro. Si no has hecho nada de él, llega planeado, con lo de tu última vez. Si ya marcaste alguna
 * serie, se quedan tus series y tus marcas y solo cambia el nombre: lo hecho no se borra (decisión 0075). Después de «Cambió algo»
 * todo está marcado sin que lo hayas marcado tú: el nuevo llega con su propio peso, no con el del otro (decisión 0088).
 */
export const draftSwap = (d: Draft, i: number, planned: PlannedExercise): Draft =>
  !d.correcting && d.done[i]?.some(Boolean) ? draftReplaceExercise(d, i, planned.exercise_id) : draftReplaceWithPlan(d, i, planned);

/**
 * «Me duele» o «No me gusta» a medio ejercicio: lo que ya hiciste se queda y se guarda, lo que faltaba se va, y el otro entra después
 * (o ninguno, si no hay parecido). Sin nada hecho, se cambia o se quita entero. Si ya terminaste, no entra ni sale nada: nunca
 * se inventa un ejercicio que no hiciste.
 */
export function draftSwapOut(was: Draft, i: number, planned: PlannedExercise | null): Draft {
  const old = was.log.exercises[i];
  const d = old ? setAside(was, i) : was;
  if (d.correcting) return d;
  const done = d.done[i];
  if (!old || !done?.some(Boolean)) return planned ? draftReplaceWithPlan(d, i, planned) : draftRemoveExercise(d, i);
  const exercises = d.log.exercises.map((e, k) => (k === i ? { ...e, sets: e.sets.filter((_, j) => done[j]) } : e));
  const kept: Draft = { ...d, log: { ...d.log, exercises }, done: d.done.map((row, k) => (k === i ? row.filter(Boolean) : row)) };
  if (!planned) return kept;
  const entra = { ...old, exercise_id: planned.exercise_id, sets: [] };
  const room = perExercise(kept, { ...kept.log, exercises: [...exercises.slice(0, i + 1), entra, ...exercises.slice(i + 1)] }, (row, blank) => [...row.slice(0, i + 1), blank, ...row.slice(i + 1)]);
  return setAside(draftReplaceWithPlan(room, i + 1, planned), i + 1);
}

/** El renglón i es cosa de hoy (un dolor, el gusto): lo que le pase no cambia tu rutina. */
function setAside(d: Draft, i: number): Draft {
  if (!d.opened || !d.from) return d;
  const r = d.from[i];
  if (r != null) return { ...d, opened: { ...d.opened, rows: d.opened.rows.map((row, k) => (k === r ? { ...row, aside: true as const } : row)) } };
  const { exercise_id, sets } = d.log.exercises[i]!;
  const rows = [...d.opened.rows, { exercise_id, sets: sets.length, aside: true as const }];
  return { ...d, opened: { ...d.opened, rows }, from: d.from.map((v, k) => (k === i ? rows.length - 1 : v)) };
}

export function draftRemoveExercise(d: Draft, i: number): Draft {
  const log = removeExercise(d.log, i);
  return perExercise(d, { ...log, exercises: normalizeSupersets(log.exercises) }, (row) => row.filter((_, k) => k !== i));
}

/** Une el ejercicio i con el que sigue (superserie), o los separa. */
export function draftToggleSuperset(d: Draft, i: number): Draft {
  return { ...d, log: toggleSuperset(d.log, i) };
}

/**
 * Sube (-1) o baja (+1) el ejercicio i, con sus marcas, su última vez, su sugerencia y su lugar en tu rutina. Dentro de su superserie
 * cambia con el de junto; al salir de ella va solo, y a la de otros la salta entera: no se mete en medio. Dice también dónde quedó.
 */
export function draftMove(d: Draft, i: number, dir: -1 | 1): { draft: Draft; at: number } {
  const list = d.log.exercises;
  const near = i + dir;
  if (!list[i] || !list[near]) return { draft: d, at: i };
  const group = groupOf(list, near);
  const at = group.includes(i) ? near : dir === 1 ? group.at(-1)! : group[0]!;
  const shift = <T>(row: T[]): T[] => {
    const out = [...row];
    out.splice(at, 0, ...out.splice(i, 1));
    return out;
  };
  return { draft: perExercise(d, { ...d.log, exercises: normalizeSupersets(shift(list)) }, shift), at };
}

/**
 * Una serie más, igual a la anterior pero sin su «al fallo» ni cómo se sintió. Si la última va al fallo y falta por hacer, entra antes:
 * el fallo cierra. Sin marcar si se van marcando.
 */
export function draftAddSet(d: Draft, i: number): Draft {
  const sets = d.log.exercises[i]?.sets;
  if (!sets) return d;
  const last = sets.length - 1;
  const at = sets[last]?.to_failure && !d.done[i]?.[last] ? last : last + 1;
  const { to_failure: _f, rir: _i, ...same } = sets[last] ?? {};
  const put = <T>(row: T[], v: T): T[] => [...row.slice(0, at), v, ...row.slice(at)];
  return {
    ...d,
    log: { ...d.log, exercises: d.log.exercises.map((e, k) => (k === i ? { ...e, sets: put(sets, same) } : e)) },
    done: d.done.map((row, k) => (k === i ? put(row, bornDone(d)) : row)),
  };
}

/** La serie que se va con «una serie menos»: la última de trabajo. Null si solo hay una, o si a media sesión ya las hiciste todas. */
export function spareSet(d: Draft, i: number): number | null {
  const work = (d.log.exercises[i]?.sets ?? []).flatMap((s, j) => (isWork(s) ? [j] : []));
  if (work.length < 2) return null;
  return (bornDone(d) ? work : work.filter((j) => !d.done[i]?.[j])).at(-1) ?? null;
}

export function draftRemoveSet(d: Draft, i: number, j: number): Draft {
  return { ...d, log: removeSet(d.log, i, j), done: d.done.map((row, k) => (k === i ? row.filter((_, n) => n !== j) : row)) };
}

/** Cómo se sintió el ejercicio i; tocar lo mismo otra vez lo quita. */
export function draftSetFeel(d: Draft, i: number, feel: Feel): Draft {
  const exercises = d.log.exercises.map((e, k) => (k === i ? { ...e, sets: withFeel(e.sets, feelOf(e.sets) === feel ? null : feel) } : e));
  return { ...d, log: { ...d.log, exercises } };
}

/** Si se puede preguntar cómo se sintió: lo que se hace por repeticiones. */
export const canFeel = (e: { sets: GymSet[] }) => e.sets.some((s) => s.set_type !== 'warmup' && s.reps !== undefined);

/**
 * El ejercicio que acabas de terminar, para preguntar cómo se sintió sin estorbar: el último completo, mientras no
 * empieces el que sigue. En una superserie, primero el que falte por contestar.
 */
export function feelAt(d: Draft): number | null {
  if (!marksSets(d)) return null;
  const complete = (i: number) => !!d.done[i]?.length && d.done[i]!.every(Boolean) && canFeel(d.log.exercises[i]!);
  const at = d.log.exercises.map((_, i) => complete(i)).lastIndexOf(true);
  if (at === -1) return null;
  const next = nextPending(d);
  if (next !== null && d.done[next]!.some(Boolean)) return null;
  const round = [...partnersOf(d.log.exercises, at).filter(complete), at].sort((a, b) => a - b);
  return round.find((i) => feelOf(d.log.exercises[i]!.sets) === null) ?? at;
}

/** La sugerencia de un ejercicio, o null. En lo que ya hiciste no hay qué subir. Cambiar a otra variante solo se ofrece antes de empezarlo y si no está ya en la hoja. */
export function hintOf(d: Draft, i: number): Progression | null {
  const hint = d.hints?.[i] ?? null;
  if (d.correcting || (d.done[i]?.length && d.done[i]!.every(Boolean))) return null;
  if (hint?.to && (d.done[i]?.some(Boolean) || d.log.exercises.some((e) => e.exercise_id === hint.to))) return null;
  return hint;
}

/** Acepta la sugerencia de subir: cambia las series que faltan por hacer, las hechas se quedan como fueron. */
export function draftApplyHint(d: Draft, i: number): Draft {
  const hint = hintOf(d, i);
  if (!hint) return d;
  // Otro ejercicio trae sus propias series: las marcas del anterior (como «al fallo») no le sirven.
  if (hint.to) {
    return {
      ...d,
      log: { ...d.log, exercises: d.log.exercises.map((ex, k) => (k === i ? { ...ex, exercise_id: hint.to!, sets: hint.sets.map((s) => ({ ...s })) } : ex)) },
      done: d.done.map((row, k) => (k === i ? hint.sets.map(() => false) : row)),
      last: d.last.map((l, k) => (k === i ? null : l)),
      hints: d.hints!.map((h, k) => (k === i ? null : h)),
    };
  }
  const exercises = d.log.exercises.map((ex, k) =>
    k !== i
      ? ex
      : { ...ex, sets: ex.sets.map((s, j) => (d.done[i]?.[j] ? s : withSetKind({ ...(hint.sets[j] ?? hint.sets[hint.sets.length - 1]!) }, setKind(s)))) },
  );
  return { ...d, log: { ...d.log, exercises }, hints: d.hints!.map((h, k) => (k === i ? null : h)) };
}

export function draftUpdateSet(d: Draft, i: number, j: number, patch: Partial<GymSet>): Draft {
  return { ...d, log: updateSet(d.log, i, j, patch) };
}

export function draftUpdateSession(d: Draft, patch: { session_rpe?: number; duration_min?: number }): Draft {
  return { ...d, log: updateSession(d.log, patch) };
}

/** La hoja: salió como estaba. Todas las series quedan hechas, tal cual. */
export function markAllDone(d: Draft): Draft {
  return { ...d, ...(isUnderway(d) ? {} : { untimed: true as const }), done: d.log.exercises.map((ex) => ex.sets.map(() => true)) };
}

/** La hoja: cambió algo. Todo queda hecho y desde aquí lo que agregas también. Solo se enciende una vez: no vuelve a marcar lo que desmarcaste. */
export const startCorrecting = (d: Draft): Draft => (d.correcting ? d : { ...markAllDone(d), correcting: true, before: d.done });

/** La hoja como estaba antes de «Cambió algo», o null si ya corregiste algo. */
export function stopCorrecting(d: Draft): Draft | null {
  const { before, correcting: _, untimed: __, ...sheet } = d;
  return before ? { ...sheet, done: before } : null;
}

/** El borrador después de un cambio: si corregiste algo, regresar a la hoja lo borraría y ya no se ofrece. Anotar un dolor no corrige nada. */
export function corrected(was: Draft, next: Draft): Draft {
  if (!was.before || !next.before || (next.log === was.log && next.done === was.done)) return next;
  const { before: _, ...rest } = next;
  return rest;
}

/** Cuántas series van hechas de cuántas. */
export function progressOf(d: Draft): { done: number; total: number } {
  const all = d.done.flat();
  return { done: all.filter(Boolean).length, total: all.length };
}

/** El primer ejercicio con series por hacer, o null si ya no queda ninguno. */
export function nextPending(d: Draft): number | null {
  const i = d.done.findIndex((row) => row.length === 0 || row.some((v) => !v));
  return i === -1 ? null : i;
}

/**
 * El reloj del entreno, para verlo sin que estorbe: «Empezaste a las 7:10 · 42 min». Con la hora del teléfono.
 * Vacío si pasaron más de 4 horas (un entreno que se quedó abierto): ahí el reloj ya no dice nada útil.
 */
export function sessionClock(startedAt: string, now: number): string {
  const t = sessionTime(startedAt, now);
  return !t ? '' : t.mins ? `${t.from} · ${t.took}` : t.from;
}

/** Lo mismo en dos partes, para enseñar en grande cuánto llevas. */
export function sessionTime(startedAt: string, now: number): { from: string; took: string; mins: number } | null {
  const start = new Date(startedAt);
  const mins = Math.max(0, Math.floor((now - start.getTime()) / 60_000));
  if (mins > 240) return null;
  const took = mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h${mins % 60 ? ` ${mins % 60} min` : ''}`;
  return { from: `Empezaste a las ${start.getHours()}:${String(start.getMinutes()).padStart(2, '0')}`, took, mins };
}

/** Minutos desde que empezó, entre 1 y 240. */
/** Desde cuántos minutos entre abrir y guardar se toma como la duración del entreno. */
export const MIN_TIMED_MINUTES = 10;

export function elapsedMinutes(startedAt: string, now: number): number {
  return Math.min(240, Math.max(1, Math.round((now - Date.parse(startedAt)) / 60_000)));
}

/**
 * Lo que se guarda: solo las series hechas y los ejercicios que tuvieron alguna. Si no se dijo la duración y el
 * entreno fue de ahora, se usa el tiempo que pasó. Dice en palabras si falta algo.
 */
export function draftToLog(d: Draft, now: number): Prepared {
  const exercises = d.log.exercises
    .map((ex, i) => ({ ...ex, sets: ex.sets.filter((s, j) => (d.done[i]?.[j] ?? true) && Object.keys(s).length > 0) }))
    .filter((ex) => ex.sets.length > 0);
  if (exercises.length === 0) {
    return { ok: false, problems: [marksSets(d) ? 'Marca al menos una serie hecha.' : 'Agrega al menos un ejercicio con una serie.'] };
  }
  // Si de una pareja solo se hizo uno, ya no es superserie.
  const log: GymLog = { ...d.log, exercises: normalizeSupersets(exercises), unknown: [] };
  // Menos de 10 minutos entre abrir y guardar no es un entreno: es anotarlo después («Salió como en la hoja» al
  // llegar a casa). Entonces la duración queda sin decir, en vez de «1 minuto».
  if (log.duration_min === undefined && !d.editing && !d.untimed) {
    const minutes = (now - Date.parse(d.started_at)) / 60_000;
    // Más de cuatro horas es que se quedó abierto y se guarda después: antes quedaba como un entreno de 240 minutos.
    if (minutes >= MIN_TIMED_MINUTES && minutes <= 240) log.duration_min = elapsedMinutes(d.started_at, now);
  }
  return prepareConfirmation(log);
}

/**
 * Un entreno que se quedó abierto de otro día: abriste la hoja y no fuiste, o fuiste y no lo dijiste. Hoy lo pregunta en vez
 * de enseñarlo como «en curso» y tapar lo que toca (decisión 0071). Con menos de seis horas sigue: hay quien entrena a
 * medianoche.
 */
export const isLeftOpen = (d: Pick<Draft, 'started_at' | 'editing'>, now: number): boolean =>
  !d.editing && now - Date.parse(d.started_at) > 6 * 3_600_000 && localDate(new Date(d.started_at)) !== localDate(new Date(now));

/** El nombre del día de un entreno en curso, o null si es una sesión a mano o una rutina tuya. */
export const draftTitle = (d: Pick<Draft, 'focus' | 'whole'>): string | null => (d.whole ? WHOLE_TITLE : d.focus ? FOCUS[d.focus].title : null);

/** Lo que dice la hoja junto a un ejercicio de una parte que venía cargada. En tu rutina las series son tuyas: solo se deja de llegar al fallo. */
export function tiredNote(d: Draft, id: string): string | undefined {
  const part = partOf(id);
  return part && d.care?.includes(part) ? `${TIRED[part]}: ${d.template ? 'hoy, lejos del fallo' : 'hoy, pocas series'}.` : undefined;
}
