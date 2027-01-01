// «Cómo estás»: el panel de Diario > Tu cuerpo (decisión 0043). Cada parte del cuerpo con su barra, de fresca a cargada, y tu
// fuerza contra tu mejor marca. Pierna, espalda, agarre, abdomen y cuello son las mismas zonas con que se decide qué toca
// (fatigue.ts), así la barra nunca contradice a Hoy. El empuje se abre en pecho, hombro y brazo, que es como lo siente la gente.
// Es una estimación con lo que anotas: la barra es para ver de un vistazo, y siempre va con su palabra.
import type { Joint, Muscle } from '@rolar/catalog';

import { activityTitle, type Activity, type GymActivity } from './activity';
import { catalogItem, sessionFocus, type Focus } from './body';
import { addDays, capitalize, futureDay, localDate, relativeDay } from './dates';
import { activityLoad, assumedGymRpe, hardSets, LOADED, RECOVERING, zoneState, type ZoneState } from './fatigue';
import type { Pain } from './health';
import { exerciseHistory, recordsOf } from './records';

export const PARTS = ['legs', 'chest', 'shoulder', 'back', 'arm', 'grip', 'core', 'neck'] as const;
export type Part = (typeof PARTS)[number];

export const PART_NAME: Record<Part, string> = {
  legs: 'Pierna',
  chest: 'Pecho',
  shoulder: 'Hombro',
  back: 'Espalda',
  arm: 'Brazo',
  grip: 'Agarre',
  core: 'Abdomen',
  neck: 'Cuello',
};

/** Qué dolor se ve en qué barra. */
const PART_JOINTS: Record<Part, Joint[]> = {
  legs: ['knee', 'hip', 'ankle'],
  chest: [],
  shoulder: ['shoulder'],
  back: ['lower_back'],
  arm: ['elbow'],
  grip: ['wrist', 'hand'],
  core: [],
  neck: ['neck'],
};

/** Horas en que se recupera la mitad: las mismas de las zonas; pecho, hombro y brazo, las del empuje. */
const HALF_LIFE_H: Record<Part, number> = { legs: 30, chest: 24, shoulder: 24, back: 24, arm: 24, grip: 20, core: 20, neck: 24 };

/** «Espalda cargada»: así empieza la nota de la hoja. */
export const TIRED: Record<Part, string> = {
  legs: 'Pierna cargada',
  chest: 'Pecho cargado',
  shoulder: 'Hombro cargado',
  back: 'Espalda cargada',
  arm: 'Brazo cargado',
  grip: 'Agarre cargado',
  core: 'Abdomen cargado',
  neck: 'Cuello cargado',
};

const SPLIT: Record<'chest' | 'shoulder' | 'arm', Muscle[]> = { chest: ['chest'], shoulder: ['shoulders'], arm: ['triceps', 'biceps'] };

/** Cuánto cargó una sesión a cada parte, en series duras. */
export function partLoad(a: Activity): Record<Part, number> {
  const z = activityLoad(a);
  const out: Record<Part, number> = { legs: z.legs, back: z.pull, grip: z.grip, core: z.core, neck: z.neck, chest: 0, shoulder: 0, arm: 0 };
  if (a.type === 'bjj') {
    // En el tapete el hombro y el pecho empujan parejo (marcos, pasar); el brazo también jala. Estimación nuestra.
    out.chest = z.push;
    out.shoulder = z.push;
    out.arm = Math.max(z.push, z.pull / 2);
    return out;
  }
  for (const e of a.exercises) {
    const item = catalogItem(e.exercise_id);
    if (!item?.muscle) continue;
    const hard = hardSets(e, a.rpe ?? assumedGymRpe(a));
    for (const p of ['chest', 'shoulder', 'arm'] as const) {
      if (SPLIT[p].includes(item.muscle)) out[p] += hard;
      else if (item.secondary?.some((m) => SPLIT[p].includes(m))) out[p] += hard / 2;
    }
  }
  return out;
}

const left = (load: number, at: string, part: Part, now: number) => {
  if (!load) return 0;
  const hours = (now - Date.parse(at)) / 3_600_000;
  return hours < 0 ? 0 : load * 0.5 ** (hours / HALF_LIFE_H[part]);
};

/** Lo que llena la barra, de 0 a 1: un tercio es donde deja de estar fresca y dos tercios, donde ya está cargada. */
export function levelOf(fatigue: number): number {
  if (fatigue <= 0) return 0;
  if (fatigue < LOADED) return fatigue < RECOVERING ? fatigue / RECOVERING / 3 : 1 / 3 + (fatigue - RECOVERING) / (LOADED - RECOVERING) / 3;
  return Math.min(1, 2 / 3 + (fatigue - LOADED) / LOADED / 3);
}

/** La parte del panel que trabaja un músculo. */
const MUSCLE_PART: Record<Muscle, Part> = {
  chest: 'chest',
  shoulders: 'shoulder',
  triceps: 'arm',
  biceps: 'arm',
  back: 'back',
  traps: 'back',
  lower_back: 'back',
  forearms: 'grip',
  quads: 'legs',
  hamstrings: 'legs',
  glutes: 'legs',
  calves: 'legs',
  adductors: 'legs',
  abs: 'core',
  neck: 'neck',
};
export const partOfMuscle = (m: Muscle): Part => MUSCLE_PART[m];
/** La parte que más trabaja un ejercicio, o null si no se sabe. */
export const partOf = (id: string): Part | null => {
  const muscle = catalogItem(id)?.muscle;
  return muscle ? MUSCLE_PART[muscle] : null;
};

/** Todas las que trabaja: la principal y las que ayudan (la espalda en un peso muerto). */
export const partsOf = (id: string): Part[] => {
  const e = catalogItem(id);
  return e?.muscle ? [...new Set([e.muscle, ...(e.secondary ?? [])].map(partOfMuscle))] : [];
};

export interface PartState {
  part: Part;
  name: string;
  /** Cuánto se llena la barra, de 0 (fresca) a 1 (a tope). */
  level: number;
  state: ZoneState;
  /** Tienes un dolor abierto ahí. */
  hurts: boolean;
}

export function bodyParts(activities: Activity[], now: number, pains: Pick<Pain, 'joint'>[] = []): PartState[] {
  const loads = activities.map((a) => ({ at: a.at, load: loadOf(a) }));
  return PARTS.map((part) => {
    const fatigue = loads.reduce((n, a) => n + left(a.load[part], a.at, part, now), 0);
    return { part, name: PART_NAME[part], level: levelOf(fatigue), state: zoneState(fatigue), hurts: pains.some((p) => PART_JOINTS[part].includes(p.joint)) };
  });
}

/** Las partes que el panel marca «Necesita descanso»: las mismas que Hoy y la hoja cuidan (decisión 0086). */
export const tiredParts = (activities: Activity[], now: number): Part[] => bodyParts(activities, now).flatMap((p) => (p.state === 'loaded' ? [p.part] : []));

/** Al tocar una barra: qué la cargó («Pierna, ayer») y qué día vuelve a estar fresca. */
export function partDetail(activities: Activity[], part: Part, now: number, today: string): { sources: string[]; freshOn: string | null } {
  const loads = activities.map((a) => ({ a, load: partLoad(a)[part] }));
  const at = (t: number) => loads.reduce((n, { a, load }) => n + left(load, a.at, part, t), 0);
  const sources = loads
    .map(({ a, load }) => ({ a, w: left(load, a.at, part, now) }))
    .filter((x) => x.w >= 0.5)
    .sort((x, y) => y.w - x.w)
    .slice(0, 3)
    .map(({ a }) => `${activityTitle(a)}, ${relativeDay(localDate(new Date(a.at)), today)}`);
  if (at(now) < RECOVERING) return { sources, freshOn: null };
  for (let h = 3; h <= 168; h += 3) {
    const t = now + h * 3_600_000;
    if (at(t) < RECOVERING) return { sources, freshOn: futureDay(localDate(new Date(t)), today) };
  }
  return { sources, freshOn: null };
}

export const joinParts = (names: string[]) => (names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} y ${names.at(-1)}`);

/** El panel en una frase: «Espalda y agarre piden descanso. Lo demás, para entrenar.» */
export function bodyLine(parts: PartState[]): string {
  const named = (s: ZoneState) => parts.filter((p) => p.state === s).map((p) => p.name.toLowerCase());
  const loaded = named('loaded');
  const recovering = named('recovering');
  if (loaded.length === parts.length) return 'Todo pide descanso.';
  if (loaded.length > 4) return 'Casi todo pide descanso.';
  if (loaded.length) return `${capitalize(joinParts(loaded))} ${loaded.length === 1 ? 'pide' : 'piden'} descanso.${named('fresh').length ? ' Hay partes listas para entrenar.' : ''}`;
  if (recovering.length > 4) return 'Casi todo se está recuperando.';
  if (recovering.length) return `${capitalize(joinParts(recovering))} todavía se ${recovering.length === 1 ? 'recupera' : 'recuperan'}. Lo demás, para entrenar.`;
  return 'Todo listo para entrenar.';
}

/** Lo mismo en dos palabras, para la fila de Hoy: «Pierna, con descanso», «4 partes cargadas», «Todo listo». */
export function bodyShort(parts: PartState[]): string {
  const loaded = parts.filter((p) => p.state === 'loaded');
  if (loaded.length > 1) return `${loaded.length} partes cargadas`;
  if (loaded[0]) return `${loaded[0].name}, con descanso`;
  return parts.some((p) => p.state === 'recovering') ? 'Recuperándote' : 'Todo listo';
}

// ============ TU FUERZA ============

export interface Strength {
  focus: Focus;
  /** «Pierna», «Empuje», «Espalda». */
  name: string;
  exercise_id: string;
  /** Lo mejor de tus últimas semanas entre tu mejor marca de siempre, de 0 a 1. */
  ratio: number;
}

/** Cuánto cuenta como «ahora» y desde cuántas sesiones se puede comparar. */
const NOW_DAYS = 28;
const MIN_SESSIONS = 3;
const STRENGTH_NAME: Record<Focus, string> = { legs: 'Pierna', push: 'Empuje', pull: 'Espalda' };

/**
 * Qué tan cerca estás de tu mejor marca, con el básico que más haces de cada día: tu 1RM estimado o, sin peso, tus
 * repeticiones. Solo lo que hiciste en cuatro semanas y al menos tres veces; con menos no hay con qué comparar.
 */
export function strengthNow(activities: Activity[], today: string): Strength[] {
  const gym = activities.filter((a): a is GymActivity => a.type === 'gym');
  const from = addDays(today, -NOW_DAYS);
  const best = new Map<Focus, Strength & { times: number }>();
  for (const id of new Set(gym.flatMap((s) => s.exercises.map((e) => e.exercise_id)))) {
    if (catalogItem(id)?.mechanic !== 'compound') continue;
    const focus = sessionFocus([{ exercise_id: id, sets: [{}] }]);
    const history = exerciseHistory(gym, id);
    if (!focus || history.length < MIN_SESSIONS || history.length <= (best.get(focus)?.times ?? 0)) continue;
    const all = recordsOf(history);
    const lately = recordsOf(history.filter((h) => h.date >= from));
    const [top, now] = all.best1rm !== null ? [all.best1rm, lately.best1rm] : [all.maxReps, lately.maxReps];
    if (!top || !now) continue;
    best.set(focus, { focus, name: STRENGTH_NAME[focus], exercise_id: id, ratio: Math.min(1, now / top), times: history.length });
  }
  return (['legs', 'push', 'pull'] as const).flatMap((f) => {
    const s = best.get(f);
    if (!s) return [];
    const { times: _t, ...rest } = s;
    return [rest];
  });
}

/** «En tu mejor marca», «Cerca de tu mejor marca» o «Volviendo». */
export const strengthWord = (ratio: number): string => (ratio >= 0.985 ? 'En tu mejor marca' : ratio >= 0.9 ? 'Cerca de tu mejor marca' : 'Volviendo a tu nivel');

// ============ QUÉ VENÍA CARGADO CUANDO ENTRENASTE ============

/** Cuánto antes pudiste abrir la hoja: lo que venía cargado en la mañana cuenta aunque entrenes en la tarde. */
const OPENED_BEFORE_H = 8;
/** Cuántas sesiones y clases trae el teléfono. Si vienen completas, de las más viejas ya no se sabe qué hubo antes. */
const ON_PHONE = { gym: 40, bjj: 30 } as const;

/** La carga de una sesión no cambia: se calcula una vez. */
const LOADS = new WeakMap<Activity, Record<Part, number>>();
function loadOf(a: Activity): Record<Part, number> {
  const known = LOADS.get(a);
  if (known) return known;
  const load = partLoad(a);
  LOADS.set(a, load);
  return load;
}

/**
 * Tus sesiones de gym, cada una con las partes que venían cargadas ese día (`cared`). Se recalcula con lo que entrenaste antes de ella, así no
 * hay nada nuevo que guardar y vale también para lo de antes (decisión 0086). De lo que ya no se sabe, se supone que sí.
 */
export function markCared(activities: Activity[]): GymActivity[] {
  const all = activities.map((a) => ({ a, t: Date.parse(a.at) })).sort((x, y) => x.t - y.t);
  const since = (type: 'gym' | 'bjj') => {
    const own = all.filter(({ a }) => a.type === type);
    return own.length >= ON_PHONE[type] ? own[0]!.t + 48 * 3_600_000 : -Infinity;
  };
  const known = Math.max(since('gym'), since('bjj'));
  const tired = (before: typeof all, now: number) => PARTS.filter((p) => before.reduce((n, { a }) => n + left(loadOf(a)[p], a.at, p, now), 0) >= LOADED);
  const cared = new Map<Activity, Part[]>();
  all.forEach(({ a, t }, k) => {
    if (a.type !== 'gym') return;
    // Lo de hace más de diez días ya no pesa.
    const before = all.slice(0, k).filter((x) => t - x.t < 240 * 3_600_000);
    cared.set(a, t < known ? [...PARTS] : [...new Set([...tired(before, t), ...tired(before, t - OPENED_BEFORE_H * 3_600_000)])]);
  });
  return activities.flatMap((a) => {
    if (a.type !== 'gym') return [];
    const parts = cared.get(a)!;
    return [parts.length ? { ...a, cared: parts } : a];
  });
}
