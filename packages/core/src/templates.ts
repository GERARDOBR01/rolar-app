// Tus rutinas: las tuyas (de un entreno o desde cero), las del libro y las de tu entrenador (pegadas como texto).
// Se guardan los ejercicios, su orden, sus superseries y sus series. Las que están «en tu plan» Hoy te las propone en
// orden (`nextInPlan`). Al empezar una, cada ejercicio toma lo de tu última vez y dice si toca subir; lo que carga algo
// que duele se cambia por un parecido (decisión 0018). Funciones puras; dónde se guardan lo decide la app.
import type { GymLog, GymSet, Joint, Program } from '@rolar/catalog';

import type { GymActivity, Intensity } from './activity';
import type { Part } from './panel';
import { catalogItem, FOCI, FOCUS, isWhole, JOINT, sessionFocus, type Focus } from './body';
import { exerciseName } from './confirm';
import { avoidedJoints, type Pain } from './health';
import type { Fit } from './profile';
import { CARE_END, CARE_OWN, matWithPain, type DayOption } from './recommend';
import { planWith, similarExercises, tooYoungFor, withoutTwins, type Routine } from './routine';
import { isCompound } from './training';

export interface Template {
  id: string;
  name: string;
  /** El día de la rutina de donde salió, o null si fue a mano. */
  focus: Focus | null;
  exercises: { exercise_id: string; sets: GymSet[]; superset_group?: number }[];
  /** ISO 8601. */
  saved_at: string;
  /** De dónde salió: tuya, del libro o de tu entrenador (pegada). Sin esto, tuya. */
  source?: TemplateSource;
  /** En tu plan: Hoy te las propone una tras otra, en el orden de la lista. */
  in_plan?: boolean;
  /** La última vez que la empezaste, ISO 8601. */
  used_at?: string | null;
}

export type TemplateSource = 'mine' | 'book' | 'coach';

/** Cuántas se guardan como máximo. */
export const MAX_TEMPLATES = 40;

/** Si ya no cabe otra. */
export const isFull = (list: Template[]): boolean => list.length >= MAX_TEMPLATES;

/** Lo que se guarda de una serie: lo que se planea, no cómo salió (sin esfuerzo ni fallo). */
export function plainSet(s: GymSet): GymSet {
  const { rpe: _r, rir: _i, to_failure: _f, ...rest } = s;
  return rest;
}

/** «Press banca, Press militar y 3 más». */
export function templateName(exercises: { exercise_id: string }[]): string {
  const names = [...new Set(exercises.map((e) => exerciseName(e.exercise_id)))];
  if (names.length <= 2) return names.join(' y ');
  return `${names.slice(0, 2).join(', ')} y ${names.length - 2} más`;
}

export function templateFromLog(log: GymLog, opts: { id: string; focus: Focus | null; savedAt: string; name?: string }): Template | null {
  const exercises = log.exercises
    .filter((e) => e.sets.length > 0)
    .map((e) => ({
      exercise_id: e.exercise_id,
      sets: e.sets.map(plainSet),
      ...(e.superset_group !== undefined ? { superset_group: e.superset_group } : {}),
    }));
  if (exercises.length === 0) return null;
  const name = opts.name?.trim() || templateName(exercises);
  return { id: opts.id, name, focus: opts.focus, exercises, saved_at: opts.savedAt };
}

const exerciseKey = (x: Pick<Template, 'exercises'>) => x.exercises.map((e) => e.exercise_id).join(',');

/** La rutina guardada con los mismos ejercicios en el mismo orden, si la hay. */
export const sameRoutine = (list: Template[], t: Pick<Template, 'exercises'>): Template | undefined =>
  list.find((x) => exerciseKey(x) === exerciseKey(t));

/**
 * Por encima del tope se van las más viejas que solo están guardadas; las de tu plan no se tocan. Antes se cortaba la
 * lista por un extremo y se podía ir una de tu plan sin avisar.
 */
function capped(list: Template[]): Template[] {
  if (list.length <= MAX_TEMPLATES) return list;
  const extra = list.length - MAX_TEMPLATES;
  const out = new Set(
    list
      .filter((t) => !t.in_plan)
      .sort((a, b) => a.saved_at.localeCompare(b.saved_at))
      .slice(0, extra)
      .map((t) => t.id),
  );
  return list.filter((t) => !out.has(t.id));
}

/**
 * «Guardar como rutina» al terminar un entreno: la pone primero. Si ya había una con los mismos ejercicios en el mismo
 * orden, esa se actualiza en su lugar con las series nuevas: conserva su nombre, si va en tu plan y de dónde salió
 * (antes se borraba y la de tu plan se salía del plan).
 */
export function saveTemplate(list: Template[], t: Template): Template[] {
  const same = list.find((x) => x.id === t.id) ?? sameRoutine(list, t);
  if (same) return list.map((x) => (x.id === same.id ? { ...same, exercises: t.exercises, saved_at: t.saved_at } : x));
  return capped([t, ...list]);
}

/**
 * Guardar desde el editor: si ya existe se queda en su lugar (editarla no la mueve en tu plan); si es nueva, va al final.
 * Nunca borra otra, aunque tenga los mismos ejercicios (el día A y el B de tu entrenador pueden repetirlos).
 */
export function putTemplate(list: Template[], t: Template): Template[] {
  const i = list.findIndex((x) => x.id === t.id);
  if (i >= 0) return list.map((x, k) => (k === i ? t : x));
  return capped([...list, t]);
}

/** Varias nuevas de una vez (las del libro o las de tu entrenador), al final y en su orden. */
export const addTemplates = (list: Template[], ts: Template[]): Template[] => ts.reduce(putTemplate, list);

export const removeTemplate = (list: Template[], id: string): Template[] => list.filter((t) => t.id !== id);

/**
 * El texto de un valor con las llaves en orden: la nube (jsonb) las guarda en otro, y lo idéntico debe seguir siéndolo.
 * Lo que vale undefined no cuenta (al subir y bajar se pierde).
 */
export const canonical = (v: unknown): string =>
  JSON.stringify(v, (_, x: unknown) =>
    x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : x,
  );

/**
 * Usar un programa del libro: sus días entran a tu plan, al final, y las que estaban en tu plan se quedan guardadas, fuera
 * de él. Usar otra vez el mismo programa no lo duplica: una copia del libro idéntica (mismo nombre, mismos ejercicios y
 * mismas series) se cambia por la nueva, que hereda cuándo la usaste. Si le cambiaste algo, se queda: nada tuyo se borra.
 */
export function adoptProgram(list: Template[], ts: Template[]): Template[] {
  const same = (a: Template, b: Template) => a.name === b.name && canonical(a.exercises) === canonical(b.exercises);
  const replaced = new Set<string>();
  const fresh = ts.map((n) => {
    const old = list.find((t) => t.source === 'book' && !replaced.has(t.id) && same(t, n));
    if (!old) return n;
    replaced.add(old.id);
    return old.used_at ? { ...n, used_at: old.used_at } : n;
  });
  const kept = list.filter((t) => !replaced.has(t.id)).map((t) => (t.in_plan ? { ...t, in_plan: false } : t));
  return addTemplates(kept, fresh);
}

/**
 * Sube (-1) o baja (+1) una rutina entre las de su grupo (tu plan o las guardadas): es el orden de tu plan. Se cambia
 * con la vecina de su mismo grupo; antes, con una guardada en medio, la flecha no hacía nada.
 */
export function moveTemplate(list: Template[], id: string, dir: -1 | 1): Template[] {
  const i = list.findIndex((t) => t.id === id);
  if (i < 0) return list;
  const group = !!list[i]!.in_plan;
  let j = i + dir;
  while (j >= 0 && j < list.length && !!list[j]!.in_plan !== group) j += dir;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
}

/** Si un ejercicio carga algo que se debe evitar. Lo propio (u_*) no dice qué carga: no se aparta. */
const loads = (id: string, avoid: Set<Joint>) => (catalogItem(id)?.joints ?? []).some((j) => avoid.has(j));

/** Qué parte de una rutina queda si se aparta lo que duele: 1 si nada cambia. */
export function templateShare(t: Template, avoid: Set<Joint>): number {
  if (!t.exercises.length) return 0;
  return t.exercises.filter((e) => !loads(e.exercise_id, avoid)).length / t.exercises.length;
}

/** Si queda algo que hacer de esa rutina con lo que duele: lo que no lo carga o un parecido. Si no, abriría una hoja vacía. */
const leavesSomething = (t: Template, pains: Pain[]): boolean => {
  const avoid = avoidedJoints(pains);
  return t.exercises.some((e) => !loads(e.exercise_id, avoid) || similarExercises(e.exercise_id, avoid, 1).length > 0);
};

/**
 * La rutina de tu plan que sigue: la que va después de la última que empezaste (en el orden de la lista), o la primera.
 * Si lo que duele deja menos de la mitad de esa, se salta a la siguiente que sí se pueda; si ninguna, la que toca.
 * Null si no tienes rutinas en tu plan.
 */
export function nextInPlan(list: Template[], pains: Pain[] = []): Template | null {
  const plan = list.filter((t) => t.in_plan && t.exercises.length > 0);
  if (!plan.length) return null;
  let last = -1;
  plan.forEach((t, k) => {
    if (t.used_at && (last === -1 || t.used_at > plan[last]!.used_at!)) last = k;
  });
  const order = [...plan.slice(last + 1), ...plan.slice(0, last + 1)];
  const avoid = avoidedJoints(pains);
  return order.find((t) => templateShare(t, avoid) >= 0.5) ?? order[0]!;
}

/** Las rutinas de un programa del libro, una por día de gym, ya en tu plan. */
export function programTemplates(program: Program, opts: { newId: () => string; savedAt: string }): Template[] {
  return program.plan.days.flatMap((d) => {
    if (d.type !== 'gym') return [];
    const focus = (FOCI as readonly string[]).includes(d.id) ? (d.id as Focus) : null;
    const exercises = d.exercises.map((e) => ({
      exercise_id: e.exercise_id,
      sets: Array.from({ length: e.sets }, (): GymSet => (e.seconds !== undefined ? { duration_s: e.seconds } : { reps: e.reps ?? 10 })),
    }));
    return [{ id: opts.newId(), name: d.name, focus, exercises, saved_at: opts.savedAt, source: 'book' as const, in_plan: true, used_at: null }];
  });
}

/** Series de trabajo por ejercicio que caben en el tiempo que da `sizeFor`: más que esto y el ejercicio ocupa lugar de otro. */
const SETS_EACH = 3;
/** Por corta que sea, queda algo que valga la pena. */
const MIN_SHORT = 2;

/**
 * Qué ejercicios quedan en una versión corta (sus lugares): los básicos primero, de grupos distintos, y luego lo demás en
 * tu orden. Se quitan ejercicios enteros y no series: si no, la próxima vez la sesión corta sería tu medida.
 */
export function shortCut(exercises: { exercise_id: string; sets: GymSet[] }[], size: number): number[] {
  const work = (k: number) => exercises[k]!.sets.filter((s) => s.set_type !== 'warmup').length;
  const muscle = (k: number) => catalogItem(exercises[k]!.exercise_id)?.muscle ?? exercises[k]!.exercise_id;
  const left = exercises.map((_, k) => k);
  const kept: number[] = [];
  let sets = 0;
  while (left.length && kept.length < Math.max(MIN_SHORT, size)) {
    const seen = new Set(kept.map(muscle));
    const rank = (k: number) => (seen.has(muscle(k)) ? 2 : 0) + (isCompound(exercises[k]!.exercise_id) ? 0 : 1);
    const k = left.reduce((a, b) => (rank(b) < rank(a) ? b : a));
    left.splice(left.indexOf(k), 1);
    // Uno de más por si no da exacto: tres de tres y uno de cuatro sí caben.
    if (kept.length >= MIN_SHORT && sets + work(k) > size * SETS_EACH + 1) continue;
    kept.push(k);
    sets += work(k);
  }
  return kept.sort((a, b) => a - b);
}

/** La rutina en su versión corta, con lo que se quitó (`cut`). Una superserie que pierde a su pareja va sola. */
function shorten(r: Routine, size: number): Routine {
  const keep = new Set(shortCut(r.exercises, size));
  if (keep.size === r.exercises.length) return r;
  const exercises = r.exercises.filter((_, k) => keep.has(k));
  const mates = (g: number) => exercises.filter((e) => e.superset_group === g).length;
  return {
    ...r,
    exercises: exercises.map(({ superset_group: g, ...e }) => (g !== undefined && mates(g) > 1 ? { ...e, superset_group: g } : e)),
    cut: r.exercises.filter((_, k) => !keep.has(k)).map((e) => e.exercise_id),
  };
}

/**
 * La rutina para hoy a partir de una guardada: sus ejercicios con lo de tu última vez.
 * Lo que ya no te gusta (`exclude`) se cambia por su parecido más común; si no hay, se quita.
 */
export function routineFromTemplate(input: {
  template: Template;
  intensity: Intensity;
  /** Un día suave en que sí puede tocar subir (DayOption.grow). */
  grow?: boolean;
  /** Cuánto se quita en un día suave: la mitad, o un tercio (DayOption.trim). */
  trim?: 'third';
  /** Las partes que hoy vienen cargadas (DayOption.care): no van al fallo. Las series son tuyas y no se tocan. */
  care?: readonly Part[];
  history: GymActivity[];
  pains: Pain[];
  today: string;
  exclude?: ReadonlySet<string>;
  /** Tu experiencia y dónde entrenas: los cambios tienen que caber. La rutina en sí es tuya y no se filtra. */
  fit?: Fit;
  /** Con poco tiempo: cuántos ejercicios caben (`sizeFor`). Sin esto, entera. */
  size?: number;
}): Routine {
  const { template, exclude, fit, size, ...ctx } = input;
  const plan = planWith({ ...ctx, ...(exclude ? { exclude } : {}), ...(fit ? { fit } : {}), taken: new Set(template.exercises.map((e) => e.exercise_id)) });
  const avoid = avoidedJoints(ctx.pains);
  const inRoutine = template.exercises.map((e) => e.exercise_id);
  const exercises = template.exercises.flatMap((e, place) => {
    let id = e.exercise_id;
    // Lo que no te gusta o lo que carga algo que duele se cambia por un parecido que sí se pueda; si no hay, sale hoy.
    if (exclude?.has(id) || loads(id, avoid) || tooYoungFor(catalogItem(id), fit)) {
      const other = similarExercises(id, avoid, 20, exclude ?? new Set(), fit).find((x) => !inRoutine.includes(x.id));
      if (!other) return [];
      id = other.id;
      inRoutine.push(id);
    }
    // Las series guardadas eran de otro ejercicio: el cambio empieza con las suyas.
    const planned = plan(id, id === e.exercise_id ? e.sets : undefined);
    return [{ ...planned, place, ...(e.superset_group !== undefined ? { superset_group: e.superset_group } : {}) }];
  });
  // Las de tu entrenador no dicen su día: se deduce de lo que trae (para la persona y el color de Hoy).
  const hints = withoutTwins(exercises);
  const routine: Routine = { focus: template.focus ?? sessionFocus(template.exercises), intensity: ctx.intensity, base: template.exercises, exercises: exercises.map((e, k) => ({ ...e, progression: hints[k]!.progression })) };
  return size ? shorten(routine, size) : routine;
}

/**
 * Hoy con tu plan: la rutina que sigue toma el lugar del gym. Su intensidad y sus razones son las que las reglas dan a su
 * día (empuje, jalón o pierna): si mañana ruedas y es de pierna, va suave. Si hoy toca descanso primero (no es tu día, ya
 * entrenaste, vienes cargado), el descanso va primero y tu rutina queda a un toque. Sin plan, las opciones de siempre.
 */
export function withPlan(options: DayOption[], next: Template | null, pains: Pain[]): DayOption[] {
  const gym = options.find((o) => o.focus);
  if (!next || !gym || !leavesSomething(next, pains)) return options;
  const focus = next.focus ?? sessionFocus(next.exercises) ?? gym.focus;
  // Una tuya de cuerpo completo va con la intensidad y las razones de ese día, si lo hay (0063).
  const same = (isWhole(next.exercises) && options.find((o) => o.whole)) || (options.find((o) => o.focus === focus && !o.whole) ?? gym);
  const avoid = avoidedJoints(pains);
  const hurt = [...avoid].filter((j) => next.exercises.some((e) => (catalogItem(e.exercise_id)?.joints ?? []).includes(j)));
  const swap = hurt.length ? [`Lo que carga ${hurt.map((j) => JOINT[j].the).join(' y ')} se cambia por un parecido.`] : [];
  // «Sin ejercicios que carguen…» diría lo mismo que el cambio: se queda solo uno.
  const reasons = (swap.length ? same.reasons.filter((r) => !r.startsWith('Sin ejercicios que carguen')) : same.reasons).map((r) => r.replace(CARE_END, CARE_OWN));
  // Si tu rutina sí trae pierna, no le decimos «pierna, mejor después» el mismo día.
  const legs = next.exercises.some((e) => FOCUS.legs.muscles.slice(0, 3).some((m) => m === catalogItem(e.exercise_id)?.muscle));
  const said = [...swap, ...reasons.map((r) => (legs ? r.replace(/: pierna(?: y agarre)?, mejor después\./, '.') : r))].slice(0, 2);
  // La rutina es tuya: si hoy sale con menos series, se dice. Nunca en lugar de lo que duele y la clase («no ruedes»).
  const mat = matWithPain(pains);
  const cut = same.kind === 'light' && !(mat && said.includes(mat)) && !said.some((r) => /menos|suave|pocas|corta|ligera|descarga|puesta a punto/i.test(r));
  const option: DayOption = { kind: same.kind, focus, title: next.name, reasons: cut ? [...said.slice(0, 1), 'Hoy, tu rutina con menos series.'] : said, template: next.id, ...(same.whole ? { ownWhole: true as const } : {}), ...(same.grow ? { grow: true as const } : {}), ...(same.trim ? { trim: same.trim } : {}), ...(same.care ? { care: same.care } : {}) };
  const rest = options.filter((o) => !o.focus);
  return options[0]!.focus ? [option, ...rest] : [...rest, option];
}


/**
 * Tu plan como un programa del libro (decisión 0031): lo que el dueño arma con el editor de siempre se publica para
 * todos. Los días de gym del programa se cambian, en orden, por tus rutinas; los de combate se quedan donde estaban; si
 * traes más rutinas, van al final, y si traes menos, sobran días de gym. Lo demás del programa (nombre, para quién, por
 * qué) no cambia. El resultado se valida antes de subirlo (validProgram en el catálogo).
 */
export function programFromPlan(program: Program, plan: Template[]): Program {
  const gym = plan
    .filter((t) => t.exercises.length > 0)
    .map((t) => ({
      focus: t.focus,
      name: t.name,
      exercises: t.exercises.map((e) => {
        const first = e.sets.find((s) => s.reps !== undefined || s.duration_s !== undefined);
        const sets = Math.min(10, Math.max(1, e.sets.length));
        return first?.duration_s !== undefined && first.reps === undefined
          ? { exercise_id: e.exercise_id, sets, seconds: Math.min(600, Math.max(5, Math.round(first.duration_s))) }
          : { exercise_id: e.exercise_id, sets, reps: Math.min(100, Math.max(1, Math.round(first?.reps ?? 10))) };
      }),
    }));
  // Un día que cambia conserva su id; uno nuevo toma el de su enfoque (o «dia_N») sin chocar con otro.
  const taken = new Set(program.plan.days.map((d) => d.id));
  const freshId = (focus: string | null, n: number) => {
    let id = focus ?? `dia_${n}`;
    for (let k = 2; taken.has(id); k++) id = `${focus ?? 'dia'}_${n}_${k}`;
    taken.add(id);
    return id;
  };
  const days: Program['plan']['days'] = [];
  let next = 0;
  for (const d of program.plan.days) {
    if (d.type !== 'gym') days.push(d);
    else if (next < gym.length) days.push({ type: 'gym', id: d.id, name: gym[next]!.name, exercises: gym[next++]!.exercises });
  }
  for (const g of gym.slice(next)) days.push({ type: 'gym', id: freshId(g.focus, days.length + 1), name: g.name, exercises: g.exercises });
  // Cuántas veces por semana: igual si son los mismos días; si cambian, en proporción (dos rutinas 4 veces → tres, 6).
  const before = program.plan.days.filter((d) => d.type === 'gym').length;
  const perWeek = gym.length === before ? program.plan.perWeek.gym : Math.min(7, Math.max(gym.length, Math.round((program.plan.perWeek.gym * gym.length) / Math.max(1, before))));
  return { ...program, plan: { ...program.plan, perWeek: { ...program.plan.perWeek, gym: perWeek }, days } };
}
