// La rutina del día: 4 a 6 ejercicios del grupo que toca, primero los que tú ya haces, con lo de la última vez.
// Lo que carga una articulación que duele no entra. En un día suave, menos series y ninguna al fallo.
import { EXERCISES, type CatalogItem, type GymSet, type Joint, type Muscle } from '@rolar/catalog';

import type { GymActivity, Intensity } from './activity';
import { catalogItem, FOCI, FOCUS, type Focus } from './body';
import { summarizeSets } from './confirm';
import { daysBetween, localDate, relativeDay } from './dates';
import { avoidedJoints, type Pain } from './health';
import { bodyParts, partOf, partOfMuscle, partsOf, type Part } from './panel';
import { GOAL_REPS, type Fit, type TrainingGoal, type TrainingStyle } from './profile';
import { BARE, feelOf, gainedOn, HARDER, isPlateau, oneMoreRep, progressionFor, rangeOf, repRange, stallFor, weightStep, type Progression } from './training';

export interface PlannedExercise {
  exercise_id: string;
  /** Las series a hacer: las de la última vez o, si nunca lo hiciste, unas de partida. */
  sets: GymSet[];
  /** «4 de 8 con 85 kg, el lunes», o null si es la primera vez. */
  last: string | null;
  /** Si toca subir el peso respecto de la última vez. Nunca en un día suave ni si molesta algo que carga. */
  progression: Progression | null;
  /** Trabaja una parte que viene cargada: dos series a lo más y sin fallo (decisión 0086). */
  care?: Part;
  /** Si va en superserie con sus vecinos (solo en las rutinas guardadas). */
  superset_group?: number;
  /** Es fuerza para el tapete (matwork.ts) y qué trabaja. */
  mat?: 'grip' | 'neck' | 'hip' | 'trunk';
  /** Su lugar en la rutina tuya de donde salió (keep.ts). */
  place?: number;
}

export interface Routine {
  /** Null en una rutina guardada de una sesión a mano. */
  focus: Focus | null;
  /** Es de cuerpo completo; `focus` es por dónde empieza. */
  whole?: true;
  intensity: Intensity;
  exercises: PlannedExercise[];
  /** Lo que venía cargado al armarla (DayOption.care). */
  care?: Part[];
  /** Lo que hoy no entró por falta de tiempo (una rutina tuya, en corto). */
  cut?: string[];
  /** La rutina tuya de donde salió, entera (keep.ts). */
  base?: { exercise_id: string; sets: GymSet[]; superset_group?: number }[];
}

const SIZE: Record<Intensity, number> = { train: 5, light: 4 };
/** Lo más que cabe en un día, aunque haya tiempo de sobra. */
const MAX_SIZE = 6;
/** Sin decir el tiempo: el atleta hace menos ejercicios y quien vive del jiu jitsu, todavía menos. */
const STYLE_SIZE: Record<TrainingStyle, number | undefined> = { bodybuilding: undefined, athlete: 4, bjj_only: 3 };
/**
 * Un básico mueve varias articulaciones (press, sentadilla, remo); lo demás es aislado. Lo dice el libro (`mechanic`);
 * sin él (lo de antes del catálogo 5), dos articulaciones o más.
 */
const isCompound = (e: CatalogItem) => (e.mechanic ? e.mechanic === 'compound' : (e.joints?.length ?? 0) >= 2);
/** Cuántos ejercicios de un mismo grupo, como máximo. La espalda aguanta más variedad. */
const capFor = (muscle: string) => (muscle === 'back' ? 3 : 2);
/** Solo cuenta lo que hiciste en este tiempo para saber qué ejercicios son «los tuyos». */
const USUAL_DAYS = 60;
/** Lo que descansa un ejercicio que cambiaste porque ya no mejorabas. */
const REST_DAYS = 42;
/** Las series de trabajo de algo que viene cargado: lo mínimo para no perder el paso. */
const CARE_SETS = 2;
/** Cuánta técnica pide cada nivel del libro, para compararlos. */
const LEVEL_RANK = { beginner: 0, intermediate: 1, advanced: 2 } as const;

/**
 * Los ejercicios del catálogo que entran en un día, sin los que cargan algo que se debe evitar ni los que no te gustan
 * (`exclude`, «No me gusta» al tocar un ejercicio).
 */
export function candidates(focus: Focus, avoid: Set<Joint>, exclude: ReadonlySet<string> = new Set(), fit: Fit = {}): CatalogItem[] {
  const muscles = FOCUS[focus].muscles;
  return EXERCISES.filter(
    (e) =>
      e.muscle &&
      muscles.includes(e.muscle) &&
      !exclude.has(e.id) &&
      !(e.joints ?? []).some((j) => avoid.has(j)) &&
      fits(e, fit),
  );
}

/** Lo que un menor de edad no hace con Rolar, ni aunque ya lo haya hecho: nada de cuello, ni peso que lo cargue. */
export const tooYoungFor = (e: CatalogItem | null, fit: Fit = {}): boolean =>
  !!fit.young && !!e && (e.muscle === 'neck' || (e.tracking === 'weight' && (e.joints ?? []).includes('neck')));

/**
 * Las repeticiones de un menor de edad: un peso que se mueva de 10 a 15 veces sin llegar al fallo, y se sube al completar 15 (Dahab y McCambridge,
 * 2009, PMC3445252; Lloyd y otros, 2014).
 */
const YOUNG_REPS: [number, number] = [10, 15];
const YOUNG_START = { compound: 10, isolation: 12 };
/** Lo menos que se le propone: lo que ya hace de 8 se queda en 8. */
const YOUNG_LEAST = 8;

/** Una serie pesada vuelta de 8: con el peso que daría para eso, redondeado hacia abajo al disco. */
function youngSet(s: GymSet, id: string): GymSet {
  if (s.reps === undefined || s.set_type === 'warmup') return s;
  if (s.reps > YOUNG_REPS[1] && s.weight) return { ...s, reps: YOUNG_REPS[1] };
  if (s.reps >= YOUNG_LEAST) return s;
  if (!s.weight || !s.unit) return { ...s, reps: YOUNG_LEAST };
  const step = weightStep(id, s.unit);
  const weight = Math.floor((s.weight * (1 + s.reps / 30)) / (1 + YOUNG_LEAST / 30) / step) * step;
  return { ...s, reps: YOUNG_LEAST, weight: weight > 0 ? weight : s.weight };
}

/** Si un ejercicio cabe en tu experiencia (tope de técnica) y en lo que tienes para entrenar. */
export function fits(e: CatalogItem, fit: Fit): boolean {
  if (tooYoungFor(e, fit) || (fit.first && e.muscle === 'neck')) return false;
  if (fit.level && e.level && LEVEL_RANK[e.level] > LEVEL_RANK[fit.level]) return false;
  if (fit.equipment && e.equipment && !fit.equipment.includes(e.equipment)) return false;
  return true;
}

/**
 * Qué tanto se parece un ejercicio a otro del mismo músculo: primero el que hace el mismo movimiento (un press por otro
 * press, no por unas aperturas), luego el que también es básico o aislado, el que se anota igual y el que casi todos hacen.
 */
function likeness(base: CatalogItem, e: CatalogItem): number {
  // Lo que pide más técnica va al final: un reemplazo (sobre todo por dolor) no debe ser más difícil.
  const harder = e.level && base.level && LEVEL_RANK[e.level] > LEVEL_RANK[base.level] ? 5 : 0;
  return (e.pattern === base.pattern ? 4 : 0) + (e.mechanic === base.mechanic ? 2 : 0) + (e.tracking === base.tracking ? 1 : 0) + (e.common ? 1 : 0) - harder;
}

/**
 * Ejercicios parecidos a uno del catálogo, para cambiarlo en el gym cuando la máquina está ocupada o algo duele:
 * el mismo músculo, primero los que hacen el mismo movimiento. Sin los que cargan una articulación que duele ni los que
 * no te gustan. Vacío si no es del catálogo.
 */
export function similarExercises(
  exerciseId: string,
  avoid: Set<Joint> = new Set(),
  limit = 6,
  exclude: ReadonlySet<string> = new Set(),
  fit: Fit = {},
): CatalogItem[] {
  const base = EXERCISES.find((e) => e.id === exerciseId);
  if (!base?.muscle) return [];
  return EXERCISES.filter(
    (e) => e.id !== exerciseId && e.muscle === base.muscle && !exclude.has(e.id) && !(e.joints ?? []).some((j) => avoid.has(j)) && fits(e, fit),
  )
    .sort((a, b) => likeness(base, b) - likeness(base, a))
    .slice(0, limit);
}

/** Lo que se ofrece al tocar «Cambiar»: los parecidos y, si no hay (sin pesas, el curl con liga no tiene), otros del mismo día que sí puedas hacer. */
export function swapsFor(exerciseId: string, exclude: ReadonlySet<string> = new Set(), fit: Fit = {}, limit = 6): CatalogItem[] {
  const alike = similarExercises(exerciseId, new Set(), limit, exclude, fit);
  const muscle = catalogItem(exerciseId)?.muscle;
  const focus = alike.length || !muscle ? undefined : FOCI.find((f) => FOCUS[f].muscles.includes(muscle));
  return focus ? candidates(focus, new Set(), exclude, fit).filter((e) => e.id !== exerciseId).slice(0, limit) : alike;
}

/** Qué parte de un día queda si se apartan las articulaciones que duelen: 1 si nada cambia, 0 si no queda nada. */
export function remainingShare(focus: Focus, avoid: Set<Joint>): number {
  const all = candidates(focus, new Set()).length;
  return all ? candidates(focus, avoid).length / all : 0;
}

const orderIndex = (focus: Focus, id: string) => {
  const i = FOCUS[focus].order.indexOf(id);
  return i === -1 ? FOCUS[focus].order.length : i;
};

/**
 * Las series de partida de un ejercicio nuevo: 3 de 8 en los básicos (que mueven varias articulaciones), 3 de 12 en los
 * demás; o las de tu meta (`GOAL_REPS`). Lo que va por tiempo empieza en 30 segundos.
 */
function startingSets(e: CatalogItem, goal?: TrainingGoal, young = false): GymSet[] {
  // Siendo menor se empieza con dos series: es lo que piden las guías para quien empieza.
  if (young) return Array.from({ length: 2 }, () => (e.tracking === 'time' ? { duration_s: 20 } : { reps: YOUNG_START[isCompound(e) ? 'compound' : 'isolation'] }));
  if (e.tracking === 'time') return [{ duration_s: 30 }, { duration_s: 30 }, { duration_s: 30 }];
  const reps = GOAL_REPS[goal ?? 'muscle'][isCompound(e) ? 'compound' : 'isolation'];
  return [{ reps }, { reps }, { reps }];
}

/** Las series de partida de un ejercicio que agregas a una rutina tuya: las de tu meta, o por tiempo si va por tiempo. */
export function startingSetsFor(exerciseId: string, goal?: TrainingGoal): GymSet[] {
  const item = catalogItem(exerciseId);
  return item ? startingSets(item, goal) : [{ reps: 10 }, { reps: 10 }, { reps: 10 }];
}

/** Una serie de tu rutina con el peso de tu última vez (si lo hubo y si la serie no va por tiempo). */
function withLastWeight(s: GymSet, last: GymSet | undefined): GymSet {
  if (!last || !last.weight || s.duration_s !== undefined) return s;
  const { per_side: _p, ...rest } = s;
  return { ...rest, weight: last.weight, unit: last.unit ?? 'kg', ...(last.per_side ? { per_side: true } : {}) };
}

/** Lo que se repite de una serie anterior: reps, peso, tiempo y si era de calentamiento. El esfuerzo o el fallo se deciden hoy. */
function plannedSet(s: GymSet): GymSet {
  const { reps, weight, unit, per_side, duration_s } = s;
  return {
    ...(s.set_type === 'warmup' ? { set_type: 'warmup' as const } : {}),
    ...(reps !== undefined ? { reps } : {}),
    ...(weight ? { weight, unit: unit ?? 'kg' } : {}),
    ...(per_side ? { per_side } : {}),
    ...(duration_s !== undefined ? { duration_s } : {}),
  };
}

/**
 * La intensidad de cada serie, como en una hoja de gym: el calentamiento es ligero, las demás pesadas y, en un día
 * fuerte, la última al fallo en los aislados (decisión 0077): ahí el músculo es lo que se acaba y fallar no te pone nada encima.
 * En un básico (press, prensa, dominadas) llegar cerca ya da casi lo mismo y cansa mucho menos para el tapete.
 * Un ejercicio tuyo, que no se sabe cuál es, tampoco. Nunca al fallo en un día suave, en lo que va por tiempo ni en lo que carga la espalda baja.
 */
function prescribe(sets: GymSet[], intensity: Intensity, item: CatalogItem | null, style: TrainingStyle): GymSet[] {
  const clean = sets.map(({ to_failure: _f, ...s }) => s);
  const last = clean.map((s) => s.set_type !== 'warmup').lastIndexOf(true);
  const risky = (item?.joints ?? []).includes('lower_back');
  // El atleta deja reps en reserva: llega fresco a lo suyo.
  if (intensity === 'light' || style !== 'bodybuilding' || last === -1 || risky || !item || isCompound(item) || clean[last]!.duration_s !== undefined) return clean;
  return clean.map((s, k) => (k === last ? { ...s, to_failure: true } : s));
}

/** Sin hacer un ejercicio: desde cuántos días no se propone cambiar el peso, y desde cuántos se vuelve con 10% menos. */
const STALE_DAYS = 21;
const RUSTY_DAYS = 28;

/** Una serie con 10% menos, redondeado hacia abajo al disco. Lo que ya es muy ligero se queda igual. */
function eased(s: GymSet, id: string): GymSet {
  if (!s.weight || !s.unit) return s;
  const step = weightStep(id, s.unit);
  const weight = Math.floor((s.weight * 0.9) / step) * step;
  return weight > 0 ? { ...s, weight } : s;
}

/** «Sin equipo»: ni mancuernas. */
const noGear = (fit: Fit | undefined): boolean => !!fit?.equipment && !fit.equipment.includes('dumbbell');

interface PlanContext {
  /** El historial, lo más nuevo primero. */
  newest: GymActivity[];
  intensity: Intensity;
  /** Un día suave en que sí puede tocar subir (DayOption.grow). */
  grow?: boolean;
  /** Cuánto se quita en un día suave: la mitad, o un tercio (DayOption.trim). */
  trim?: 'third';
  /** Las partes que hoy vienen cargadas (DayOption.care). */
  care?: readonly Part[];
  pains: Pain[];
  today: string;
  style: TrainingStyle;
  goal?: TrainingGoal;
  exclude?: ReadonlySet<string>;
  fit?: Fit;
  /** Los demás ejercicios del día: no se propone cambiar por uno que ya está. */
  taken?: ReadonlySet<string>;
}

/**
 * Un día suave (descarga, puesta a punto antes de competir, cansado o antes de rolar): los calentamientos y la mitad de
 * las series de trabajo, al menos dos. Con el tope de ejercicios del día suave, el volumen baja entre 40 y 50%, lo que
 * piden la descarga y la puesta a punto; en el campamento (`trim`), un tercio (docs/research/fuerza-para-competir.md). El peso no baja: la fuerza se cuida.
 */
export function lighter(sets: GymSet[], trim?: 'third'): GymSet[] {
  const warm = sets.filter((s) => s.set_type === 'warmup');
  const work = sets.filter((s) => s.set_type !== 'warmup');
  return [...warm, ...work.slice(0, Math.min(work.length, Math.max(2, Math.ceil(work.length * (trim ? 2 / 3 : 1 / 2)))))];
}

/**
 * Las series completas de un ejercicio que solo has hecho en días suaves: las que hiciste, y las que faltan para llegar
 * a las de partida, iguales a la última.
 */
function wholeAgain(light: GymSet[], item: CatalogItem | null, goal?: TrainingGoal, young = false): GymSet[] {
  const last = light.filter((s) => s.set_type !== 'warmup').at(-1);
  if (!item || !last) return light;
  const missing = startingSets(item, goal, young).length - light.filter((s) => s.set_type !== 'warmup').length;
  return [...light, ...Array.from({ length: Math.max(0, missing) }, () => ({ ...last }))];
}

/** Si dos ejercicios son el mismo movimiento con otra cosa: press banca y press con mancuernas. */
const sameMove = (a: CatalogItem | null, b: CatalogItem | null) =>
  !!a && !!b && a.id !== b.id && a.muscle === b.muscle && a.pattern === b.pattern && a.mechanic === b.mechanic && a.tracking === b.tracking;

/** El parecido por el que se cambia uno en que topaste: el mismo movimiento, también con peso, que puedas hacer hoy. */
const alternative = (id: string, pains: Pain[], exclude?: ReadonlySet<string>, fit?: Fit, taken?: ReadonlySet<string>): CatalogItem | null =>
  similarExercises(id, avoidedJoints(pains), 20, exclude, fit).find((e) => sameMove(catalogItem(id), e) && !taken?.has(e.id)) ?? null;

/**
 * Un ejercicio de la rutina: las series de tu última vez en un día fuerte (o las que se dan, o unas de partida), en un
 * día suave la mitad, y si toca subir. Un día suave no cambia tu medida: si la siguiente vez saliera de él, cada descarga
 * te dejaría con la mitad de las series para siempre (decisión 0034). Lo que sí se queda es lo que ganaste en él: si
 * subiste el peso un día antes de rolar, de ahí se sigue (decisión 0035).
 */
function planExercise(id: string, ctx: PlanContext, given?: GymSet[], swap = true): PlannedExercise {
  const part = partOf(id);
  if (!part || !ctx.care?.length) return planFresh(id, ctx, given, swap);
  const own = ctx.care.includes(part);
  // Lo que ayuda también cuenta: el peso muerto es de femoral, pero con la espalda cargada hoy no sube ni va al fallo.
  if (!own && !partsOf(id).some((p) => ctx.care!.includes(p))) return planFresh(id, ctx, given, swap);
  // Si lo que la cargó fue el tapete y no el gym, van pocas series pero sí puede tocar subir: quien rueda diario siempre trae algo cargado y
  // no avanzaría nunca (decisiones 0035 y 0086). Que puedes lo dicen tus reps.
  const noon = Date.parse(`${ctx.today}T12:00:00`);
  const fromGym = bodyParts(ctx.newest, noon).some((p) => p.state !== 'fresh' && (own ? p.part === part : ctx.care!.includes(p.part) && partsOf(id).includes(p.part)));
  const due = (ctx.intensity === 'train' || !!ctx.grow) && !fromGym;
  // Lo que solo ayuda conserva su salida si se estancó: bajar o cambiar por uno parecido.
  const { sets: all, last, progression } = planFresh(id, { ...ctx, grow: due }, given, !own && swap);
  const calm = all.map(({ to_failure: _f, ...s }): GymSet => s);
  const bare = (p: Progression) => ({ ...p, sets: p.sets.map(({ to_failure: _f, ...s }): GymSet => s) });
  const up = due && progression?.kind === 'up' ? progression : null;
  const out = progression && (progression.kind !== 'up' || progression.plateau);
  if (!own) return { exercise_id: id, sets: calm, last, progression: up || out ? bare(progression!) : null };
  // En una rutina tuya las series son tuyas; en la que arma Rolar, pocas.
  const trim = (sets: GymSet[]) => (given ? sets : least(sets));
  return { exercise_id: id, sets: trim(calm), last, progression: up && { ...up, sets: trim(up.sets) }, care: part };
}

const isWork = (s: GymSet) => s.set_type !== 'warmup';

/** Las series de calentamiento y las primeras de trabajo. */
function least(sets: GymSet[]): GymSet[] {
  let n = 0;
  return sets.filter((s) => !isWork(s) || ++n <= CARE_SETS);
}

/**
 * Un intento de máximo, que sí es como lo hiciste: mucho más peso que la vez anterior (lo recortado lleva el mismo o un escalón o dos más),
 * muchas menos reps que tu última sesión larga o, sin nada antes, tres o menos.
 */
const TRY_REPS = 3;
const TRY_SHARE = 0.6;
const TRY_STEPS = 2;
const fewest = (sets: GymSet[]) => Math.min(...sets.filter(isWork).map((s) => s.reps ?? Infinity));
/** La serie de trabajo más pesada: máximo contra máximo, para no confundir una pirámide. */
const heaviest = (sets: GymSet[]) => sets.filter((s) => isWork(s) && s.weight).sort((a, b) => b.weight! - a.weight!)[0];
function isTry(id: string, sets: GymSet[], older: GymSet[][]): boolean {
  const now = heaviest(sets);
  const was = older[0] && heaviest(older[0]);
  if (now && was && (now.unit ?? 'kg') === (was.unit ?? 'kg') && !!now.per_side === !!was.per_side && now.weight! - was.weight! > TRY_STEPS * weightStep(id, now.unit ?? 'kg') + 1e-9) return true;
  const long = older.find((x) => x.filter(isWork).length > CARE_SETS);
  return long ? fewest(sets) < fewest(long) * TRY_SHARE : fewest(sets) <= TRY_REPS;
}

/**
 * Si ese día el ejercicio fue recortado porque su parte venía cargada (`GymActivity.cared`). Se trata como un día suave: lo que ganaste se
 * queda, pero no es tu medida. Sin esto, cada día cuidado dejaba dos series para siempre (decisiones 0034 y 0086).
 */
const trimmedDay = (id: string, cared: readonly Part[] | undefined, part: Part | null, sets: GymSet[], older: GymSet[][]): boolean =>
  !!part && !!cared?.includes(part) && sets.filter(isWork).length <= CARE_SETS && !isTry(id, sets, older);

/** Dónde, antes de `strong`, está la primera sesión después de la última pausa de un mes o más; -1 si no hubo. Lo más nuevo va primero. */
const backAt = (sessions: GymActivity[], strong: number): number =>
  sessions.findIndex((s, k) => k < strong && daysBetween(localDate(new Date(sessions[k + 1]!.at)), localDate(new Date(s.at))) >= RUSTY_DAYS);

/**
 * Tus series de la última vez fuerte, con el peso con que volviste. Las que la hoja suave quitó son como la última que hiciste si antes iban al
 * mismo peso; si no (las pesadas de una pirámide), las de antes con 10% menos, o menos si volviste con menos. Nunca más que antes.
 */
function resumed(id: string, strong: GymSet[], back: GymSet[]): GymSet[] {
  const was = strong.filter(isWork);
  const did = back.filter((s) => isWork(s) && s.set_type !== 'drop').slice(-was.length);
  const [ref, like] = [did.at(-1)!, was[did.length - 1]!];
  const alike = (a: GymSet, b: GymSet) => (a.unit ?? 'kg') === (b.unit ?? 'kg') && !!a.per_side === !!b.per_side;
  const share = ref.weight && like.weight && alike(ref, like) ? Math.min(1, ref.weight / eased(like, id).weight!) : 1;
  // Un máximo suelto al volver no dice con cuántas repeticiones sigues.
  const single = did.length === 1 && (ref.reps ?? Infinity) <= TRY_REPS && ref.reps! < (like.reps ?? 0);
  const missing = was.slice(did.length).map((s): GymSet => {
    if (!single && (s.weight ?? 0) === (like.weight ?? 0)) return { ...ref };
    const less = eased(s, id);
    if (!less.weight || share === 1) return less;
    const step = weightStep(id, less.unit ?? 'kg');
    return { ...less, weight: Math.max(Math.min(step, less.weight), Math.floor((less.weight * share) / step + 1e-9) * step) };
  });
  return [...back.filter((s) => !isWork(s)), ...did, ...missing];
}

/** Si una sesión sirve para saber con cuánto volviste: trae series de trabajo y, si antes llevaba peso, lo dice. */
const tells = (strong: GymSet[], sets: GymSet[], item: CatalogItem | null): boolean => {
  const work = sets.filter((s) => isWork(s) && s.set_type !== 'drop');
  const bare = item?.equipment === 'bodyweight' || item?.equipment === 'band';
  return work.length > 0 && strong.some(isWork) && (bare || !heaviest(strong) || work.every((s) => s.weight));
};

function planFresh(id: string, { newest, intensity, grow, trim, pains, today, style: wanted, goal, exclude, fit, taken }: PlanContext, given?: GymSet[], swap = true): PlannedExercise {
  const young = !!fit?.young;
  const style = young && wanted === 'bodybuilding' ? 'athlete' : wanted;
  const item = catalogItem(id);
  const setsIn = (s: GymActivity) => s.exercises.filter((x) => x.exercise_id === id).flatMap((x) => x.sets);
  // Sin equipo, unos desplantes se planean de cuando los hiciste sin peso, no de cuando tenías mancuernas.
  const bareOnly = !given && noGear(fit) && !!item?.equipment && !fit!.equipment!.includes(item.equipment);
  const sessions = newest.filter((s) => setsIn(s).length > 0 && (!bareOnly || setsIn(s).every((x) => !x.weight)));
  const part = partOf(id);
  const strong = sessions.filter((s, k) => s.intensity !== 'light' && !trimmedDay(id, s.cared, part, setsIn(s), sessions.slice(k + 1).map(setsIn)));
  // Lo que se enseña es tu última vez, haya sido como haya sido; lo que se planea sale de la última fuerte.
  const session = sessions[0];
  // Si desde el último fuerte hubo una pausa de un mes o más, cuenta desde la primera vez que volviste (decisión 0090).
  const pause = strong[0] ? backAt(sessions, sessions.indexOf(strong[0])) : -1;
  const old = strong[0] ? setsIn(strong[0]) : null;
  let back = pause;
  while (back >= 0 && !tells(old!, setsIn(sessions[back]!), item)) back--;
  // Volviste, pero no dijiste con cuánto: lo de antes con 10% menos, sin proponer subir.
  const unsaid = pause >= 0 && back < 0;
  const strongSets = back >= 0 ? resumed(id, old!, setsIn(sessions[back]!)) : unsaid ? old!.map((s) => eased(s, id)) : old;
  // Los días suaves después del último fuerte (o de volver), del más nuevo al más viejo: el primero en que ganaste algo.
  const since = strong[0] && !unsaid ? sessions.slice(0, back >= 0 ? back : sessions.indexOf(strong[0])) : [];
  let gained: GymSet[] | null = null;
  let from = back >= 0 ? sessions[back] : (strong[0] ?? session);
  for (const s of since) {
    gained = gainedOn(strongSets!, setsIn(s));
    if (gained) {
      from = s;
      break;
    }
  }
  // La vez anterior a esa, para saber si ya esperaste con el mismo peso.
  const older = from ? sessions.indexOf(from) + 1 : 0;
  const before = from && older - 1 !== back ? sessions[older] : undefined;
  const done = gained ?? strongSets ?? (session ? wholeAgain(setsIn(session), item, goal, young) : []);
  const lastSets = young ? done.map((s) => youngSet(s, id)) : done;
  // En una rutina tuya (`given`) mandan sus series y repeticiones; de tu última vez sale el peso. Sin rutina, lo de tu
  // última vez entero; sin nada, las de partida.
  const base = given?.length
    ? given.map((s, k) => withLastWeight(plannedSet(young ? youngSet(s, id) : s), lastSets[Math.min(k, lastSets.length - 1)]))
    : lastSets.length
      ? lastSets.map(plannedSet)
      : item
        ? startingSets(item, goal, young)
        : [{ reps: 10 }];
  // Lo que nunca has hecho no va al fallo: la primera vez se aprende el movimiento.
  // Tras un mes o más sin hacerlo se vuelve con un poco menos de peso, y no se propone subir si pasaron tres semanas.
  const gap = session ? daysBetween(localDate(new Date(session.at)), today) : 0;
  const ready = gap >= RUSTY_DAYS ? base.map((s) => eased(s, id)) : base;
  // Un día fuerte con clase después (`trim` en día fuerte): todas las series, ninguna al fallo.
  const sets = prescribe(intensity === 'light' ? lighter(ready, trim) : ready, intensity, item, trim ? 'athlete' : style).map(({ to_failure, ...s }): GymSet => (to_failure && session ? { ...s, to_failure } : s));
  const last = session ? `${summarizeSets(setsIn(session), id)}, ${relativeDay(localDate(new Date(session.at)), today)}` : null;
  const sore = (item?.joints ?? []).some((j) => pains.some((p) => p.joint === j));
  // El rango: el de tu rutina si lo escribiste; si no, el que vienes siguiendo, también en tus días suaves (llevan las mismas reps).
  const written = given?.find((s) => s.set_type !== 'warmup')?.reps;
  const range = young ? YOUNG_REPS : written !== undefined ? repRange(written) : rangeOf(sessions.map((x) => ({ date: localDate(new Date(x.at)), sets: setsIn(x) })), id);
  // Si toca subir; si no, si llevas tres veces igual (tus últimos tres días fuertes: uno suave trae menos reps a propósito).
  const recent = strong.slice(0, 3).map(setsIn);
  const up = !sore && !unsaid && gap < STALE_DAYS && lastSets.length && (intensity === 'train' || grow) ? progressionFor(lastSets, id, before && setsIn(before), range, young) : null;
  // Bajar por estancado, solo en un día fuerte, si no ganaste nada desde entonces y no se te hizo fácil.
  // En una rutina tuya, hacer justo lo que pide no es estancarse: toca buscar una más.
  const kept = written !== undefined && lastSets.filter(isWork).every((s) => (s.reps ?? 0) >= written);
  const stall = !sore && !kept && gap < STALE_DAYS && !up && !gained && pause < 0 && intensity === 'train' && feelOf(lastSets) !== 'easy' ? stallFor(recent, id, range) : null;
  // Si ya topaste ahí por semanas, bajar otra vez da lo mismo: se cambia por uno parecido un tiempo (decisión 0066).
  const other = stall && swap && isPlateau(strong.map((s) => ({ date: localDate(new Date(s.at)), sets: setsIn(s) })), id) ? alternative(id, pains, exclude, fit, taken) : null;
  if (other) {
    const fresh = planExercise(other.id, { newest, intensity, ...(grow ? { grow } : {}), ...(trim ? { trim } : {}), pains, today, style, ...(goal ? { goal } : {}), ...(young ? { fit } : {}) }, undefined, false);
    const text = `Seis semanas sin mejorar: cambia a ${other.names.es.toLowerCase()}.`;
    return { exercise_id: id, sets, last, progression: { text, kind: 'up', to: other.id, plateau: true, sets: fresh.sets } };
  }
  // Ni subir el peso ni bajarlo: una rep más con el mismo.
  const rep = !up && !stall && !sore && !unsaid && gap < STALE_DAYS && lastSets.length && (intensity === 'train' || grow) ? oneMoreRep(lastSets, sets, before && setsIn(before), range) : null;
  const progress = up && intensity === 'light' ? { ...up, sets: lighter(up.sets, trim) } : (up ?? stall ?? rep);
  // La variante que sigue no entra si carga algo que te duele o si no te gusta.
  const to = progress?.to;
  const avoid = avoidedJoints(pains);
  // Una variante que se empieza con cinco reps tampoco es para un menor.
  const barred = !!to && (exclude?.has(to) || (young && ((progress?.sets[0]?.reps ?? YOUNG_LEAST) < YOUNG_LEAST || tooYoungFor(catalogItem(to), fit))) || (catalogItem(to)?.joints ?? []).some((j) => avoid.has(j)));
  return { exercise_id: id, sets, last, progression: barred ? null : progress };
}

/** Para planear ejercicios sueltos con el mismo historial (lo usan las rutinas guardadas). */
export function planWith(ctx: { history: GymActivity[]; intensity: Intensity; grow?: boolean; trim?: 'third'; care?: readonly Part[]; pains: Pain[]; today: string; style?: TrainingStyle; goal?: TrainingGoal; exclude?: ReadonlySet<string>; fit?: Fit; taken?: ReadonlySet<string> }) {
  const newest = [...ctx.history].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return (id: string, given?: GymSet[]) => planExercise(id, { ...ctx, newest, style: ctx.style ?? 'bodybuilding' }, given);
}

export interface RoutineInput {
  focus: Focus;
  /** Cuerpo completo (DayOption.whole): de empuje, espalda y pierna, empezando por `focus`. */
  whole?: boolean;
  intensity: Intensity;
  /** Un día suave en que sí puede tocar subir (DayOption.grow). */
  grow?: boolean;
  /** Cuánto se quita en un día suave: la mitad, o un tercio (DayOption.trim). */
  trim?: 'third';
  /** Las partes que hoy vienen cargadas (DayOption.care): entran una vez, con pocas series. */
  care?: readonly Part[];
  /** Tus sesiones de gym, en cualquier orden. */
  history: GymActivity[];
  pains: Pain[];
  today: string;
  /** Cuántos ejercicios, según el tiempo que hay (`sizeForMinutes`). Sin esto, los de siempre. */
  size?: number;
  /** Uno más o uno menos (misses.ts, «Muy largo» o «Muy corto»). */
  nudge?: -1 | 0 | 1;
  /** Tu estilo (Tú > Cómo entrenas). Sin esto, bodybuilding. */
  style?: TrainingStyle;
  /** Lo que no te gusta («No me gusta» al tocar un ejercicio): no entra aunque sea de los tuyos. */
  exclude?: ReadonlySet<string>;
  /** Para qué entrenas: las repeticiones de partida de lo nuevo. */
  goal?: TrainingGoal;
  /** Tu experiencia y dónde entrenas: lo que no cabe no entra, salvo que ya sea de los tuyos. */
  fit?: Fit;
}

/** Cambiar a otro no se ofrece si ya está en la misma rutina; y por haber topado, uno a la vez, el primero. */
export const withoutTwins = (list: PlannedExercise[]): PlannedExercise[] => {
  const first = list.findIndex((e) => e.progression?.plateau);
  return list.map((e, k) => {
    const to = e.progression?.to;
    return (to && list.some((x) => x.exercise_id === to)) || (e.progression?.plateau && k !== first) ? { ...e, progression: null } : e;
  });
};

/** Los dos grupos de cada parte que se alternan de una sesión a otra. */
const PAIR: Record<Focus, readonly [string, string]> = { push: ['chest', 'shoulders'], pull: ['back', 'biceps'], legs: ['quads', 'hamstrings'] };

/**
 * Los ejercicios de un día de cuerpo completo (decisión 0063): uno de cada parte, empezando por `lead`, y otra vuelta si
 * caben más. En empuje y pierna va primero el grupo que llevas más tiempo sin trabajar, así dos sesiones seguidas se
 * completan solas (pecho y femoral, luego hombro y cuádriceps); la espalda va siempre, una vez jalando y otra remando
 * (decisión 0072): antes eran dominadas todos los días.
 */
function wholeBody(lead: Focus, poolOf: (f: Focus) => CatalogItem[], newest: GymActivity[], size: number, care: readonly Part[] = []): CatalogItem[] {
  const lastOf = (m: string) => {
    const s = newest.findIndex((a) => a.exercises.some((e) => catalogItem(e.exercise_id)?.muscle === m));
    return s === -1 ? Infinity : s;
  };
  const isBack = (id: string) => catalogItem(id)?.muscle === 'back';
  const lastBack = newest.flatMap((a) => a.exercises.filter((e) => isBack(e.exercise_id)))[0];
  const turn = lastBack && catalogItem(lastBack.exercise_id)?.pattern === 'pull_vertical' ? 'pull_horizontal' : 'pull_vertical';
  const done = new Set(newest.flatMap((a) => a.exercises.map((e) => e.exercise_id)));
  /** El de espalda que toca: el tuyo de ese lado o, si no tienes, uno que no cargue la espalda baja, que ya trabaja en el tapete. */
  const backOf = (left: CatalogItem[]) => {
    const side = left.filter((e) => e.muscle === 'back' && e.pattern === turn);
    return side.find((e) => done.has(e.id)) ?? side.find((e) => !(e.joints ?? []).includes('lower_back')) ?? side[0];
  };
  const parts = [lead, ...FOCI.filter((f) => f !== lead)].map((f) => {
    const [a, b] = PAIR[f];
    return { pool: poolOf(f), muscles: f !== 'pull' && lastOf(b) > lastOf(a) ? [b, a] : [a, b] };
  });
  // Lo que viene cargado entra una vez y al final; las otras vueltas son de lo que está listo.
  const tired = ({ muscles: [m] }: { muscles: readonly string[] }) => care.some((p) => p === partOfMuscle(m as Muscle));
  parts.sort((a, b) => Number(tired(a)) - Number(tired(b)));
  const out: CatalogItem[] = [];
  // Si a una parte ya no le queda nada (por un dolor, o sin equipo), su lugar lo toman las otras. Nunca cuello ni antebrazo: son del tapete.
  // Con algo cargado, la hoja se queda en dos por parte: rellenar con lo demás terminaba en cuatro de empuje.
  const rounds = parts.some(tired) ? 2 : MAX_SIZE;
  const least = Math.min(size, 3);
  for (let round = 0; round < MAX_SIZE && out.length < (round < rounds ? size : least); round++) {
    for (const { pool, muscles } of parts) {
      if (out.length >= size) break;
      const left = pool.filter((e) => !out.includes(e) && (round === 0 || !care.includes(partOf(e.id)!)));
      const next = (round === 0 && muscles[0] === 'back' ? backOf(left) : undefined) ?? left.find((e) => e.muscle === muscles[round % 2]) ?? left.find((e) => muscles.includes(e.muscle!)) ?? (round < 2 ? undefined : left.find((e) => e.muscle !== 'neck' && e.muscle !== 'forearms'));
      if (next) out.push(next);
    }
  }
  return out;
}

export function buildRoutine({ focus, whole = false, intensity, grow = false, trim, care = [], history, pains, today, size: wanted, nudge = 0, style = 'bodybuilding', exclude, goal, fit = {} }: RoutineInput): Routine {
  const newest = [...history].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const recent = newest.filter((s) => daysBetween(localDate(new Date(s.at)), today) <= USUAL_DAYS);
  // Los tuyos: los que más repites y, entre iguales, los más recientes.
  const uses = new Map<string, number>();
  const lastUsed = new Map<string, number>();
  for (const s of recent) {
    for (const id of new Set(s.exercises.map((e) => e.exercise_id))) {
      uses.set(id, (uses.get(id) ?? 0) + 1);
      if (!lastUsed.has(id)) lastUsed.set(id, Date.parse(s.at));
    }
  }

  // Si ya pasaste a la variante difícil, toma el lugar de la fácil: hereda sus veces.
  for (const [easy, [hard]] of Object.entries(HARDER)) {
    if (!uses.has(easy) || (lastUsed.get(hard) ?? 0) <= lastUsed.get(easy)!) continue;
    uses.set(hard, uses.get(hard)! + uses.get(easy)!);
    uses.delete(easy);
  }

  // Lo mismo si cambiaste uno en que topaste: el nuevo toma su lugar, y el de antes descansa seis semanas.
  const resting = new Set<string>();
  for (const old of [...uses.keys()]) {
    const since = lastUsed.get(old)!;
    if (daysBetween(localDate(new Date(since)), today) >= REST_DAYS) continue;
    const next = [...uses.keys()].find((id) => sameMove(catalogItem(old), catalogItem(id)) && lastUsed.get(id)! > since && !recent.some((s) => Date.parse(s.at) <= since && s.exercises.some((e) => e.exercise_id === id)));
    if (!next) continue;
    const strong = newest.flatMap((s) => {
      const sets = s.intensity === 'light' ? [] : s.exercises.filter((e) => e.exercise_id === old).flatMap((e) => e.sets);
      return sets.length ? [{ date: localDate(new Date(s.at)), sets }] : [];
    });
    if (!isPlateau(strong, old)) continue;
    uses.set(next, uses.get(next)! + uses.get(old)!);
    uses.delete(old);
    resting.add(old);
  }

  // Lo más fácil que algo que ya haces (lagartijas con manos elevadas, si ya haces las normales) entra solo si no hay más.
  const outgrown = (id: string): boolean => {
    if (resting.has(id)) return true;
    for (let next = HARDER[id]?.[0]; next; next = HARDER[next]?.[0]) if (uses.has(next)) return !uses.has(id);
    return false;
  };

  const canHere = (e: CatalogItem): boolean => {
    if (!noGear(fit) || !e.equipment || fit.equipment!.includes(e.equipment)) return true;
    // Una elevación con mancuernas sin peso anotado es un dato que falta, no algo que se haga sin equipo.
    if (!BARE.has(e.id)) return false;
    const did = newest.find((s) => s.exercises.some((x) => x.exercise_id === e.id));
    return !!did && did.exercises.filter((x) => x.exercise_id === e.id).every((x) => x.sets.every((set) => !set.weight));
  };

  // El atleta, primero los básicos; dentro de ellos, los tuyos.
  const compoundFirst = whole || style !== 'bodybuilding';
  // Lo de potencia (saltos, cargadas, burpees) no entra solo en un día de gym: solo si ya es de los tuyos.
  // Lo que ya haces entra aunque no quepa en tu experiencia o tu equipo: si lo haces, lo puedes hacer. Salvo «Sin equipo»: la barra de la
  // semana pasada hoy no está. Lo que hiciste sin peso (unos desplantes) sí entra, aunque el libro lo traiga con mancuernas (decisión 0090).
  // En un día suave de espalda, nada solo de antebrazo: suele ser suave porque ruedas, y el agarre se guarda para el tapete.
  const poolOf = (focus: Focus) => candidates(focus, avoidedJoints(pains), exclude)
    .filter((e) => !(intensity === 'light' && e.muscle === 'forearms'))
    .filter((e) => !tooYoungFor(e, fit))
    .filter((e) => (uses.has(e.id) && canHere(e)) || (e.pattern !== 'power' && fits(e, fit)))
    .sort(
    (a, b) =>
      Number(outgrown(a.id)) - Number(outgrown(b.id)) ||
      (compoundFirst ? Number(isCompound(b)) - Number(isCompound(a)) : 0) ||
      (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0) ||
      (lastUsed.get(b.id) ?? 0) - (lastUsed.get(a.id) ?? 0) ||
      orderIndex(focus, a.id) - orderIndex(focus, b.id),
  );

  // Primero uno por cada grupo principal del día; luego se llena en orden, sin cargar de más un mismo grupo.
  const base = Math.min(wanted ?? STYLE_SIZE[style] ?? SIZE[trim ? 'train' : intensity], intensity === 'light' && !trim ? SIZE.light : MAX_SIZE);
  const size = nudge ? Math.max(Math.min(2, base), Math.min(MAX_SIZE, base + nudge)) : base;
  const chosen: CatalogItem[] = [];
  const perMuscle = new Map<string, number>();
  const take = (e: CatalogItem) => {
    chosen.push(e);
    perMuscle.set(e.muscle!, (perMuscle.get(e.muscle!) ?? 0) + 1);
  };
  if (whole) {
    for (const e of wholeBody(focus, poolOf, newest, size, care)) take(e);
    const plan = planWith({ history, intensity, grow, ...(trim ? { trim } : {}), care, pains, today, style, ...(goal ? { goal } : {}), ...(exclude ? { exclude } : {}), fit, taken: new Set(chosen.map((e) => e.id)) });
    return { focus, whole: true, intensity, exercises: withoutTwins(chosen.map((e) => plan(e.id))) };
  }
  const pool = poolOf(focus);
  for (const m of FOCUS[focus].muscles.slice(0, 3)) {
    const first = pool.find((e) => e.muscle === m);
    if (first && chosen.length < size) take(first);
  }
  for (const e of pool) {
    if (chosen.length >= size) break;
    if (!chosen.includes(e) && (perMuscle.get(e.muscle!) ?? 0) < capFor(e.muscle!)) take(e);
  }
  chosen.sort((a, b) => orderIndex(focus, a.id) - orderIndex(focus, b.id));

  const plan = planWith({ history, intensity, grow, ...(trim ? { trim } : {}), care, pains, today, style, ...(goal ? { goal } : {}), ...(exclude ? { exclude } : {}), fit, taken: new Set(chosen.map((e) => e.id)) });
  const exercises = withoutTwins(chosen.map((e) => plan(e.id)));

  return { focus, intensity, exercises };
}
