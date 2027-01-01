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
import { daysBetween } from './dates';
import { setKg } from './weight';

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

/** Pasado esto entre una vez y otra, el rango se vuelve a leer de lo último que hiciste. */
const RANGE_GAP_DAYS = 28;

/**
 * El rango que vienes siguiendo en un ejercicio (decisión 0077), de lo más nuevo a lo más viejo. Al subir el peso se vuelve a lo
 * bajo del rango; si solo se leyera la última vez, 8 reps después de 12 parecerían un rango de 6 a 8, y volverías a subir enseguida,
 * cada vez con menos reps. Se conserva el de antes mientras el cambio de peso sea de los que propone Rolar: uno o dos saltos después
 * de llegar a lo alto (o de que se te hizo fácil), o bajar un poco por estancado. Si cambiaste a propósito (de 12 con 60 a 5 con 80), manda lo nuevo.
 */
export function rangeOf(sessions: { date: string; sets: GymSet[] }[], exerciseId: string): [number, number] | null {
  // Una sesión con pesos mezclados no dice el rango: se salta, no lo corta.
  const loads = sessions.map((s) => ({ ...s, load: steadyLoad(s.sets) })).filter((s) => s.load);
  const now = loads[0]?.load;
  if (!now) return null;
  let range = repRange(now.work[0]!.reps!);
  for (let k = 1; k < loads.length; k++) {
    const [cur, prev] = [loads[k - 1]!, loads[k]!];
    if (!cur.load || !prev.load || cur.load.unit !== prev.load.unit || !!cur.load.work[0]!.per_side !== !!prev.load.work[0]!.per_side) break;
    if (daysBetween(prev.date, cur.date) > RANGE_GAP_DAYS) break;
    const [reps, before] = [cur.load.work[0]!.reps!, prev.load.work[0]!.reps!];
    const jump = (cur.load.weight - prev.load.weight) / weightStep(exerciseId, cur.load.unit);
    const was = repRange(before);
    const up = jump > 0 && jump <= EASY_STEPS && (prev.load.work.every((s) => s.reps! >= was[1]) || feelOf(prev.sets) === 'easy');
    const reset = jump < 0 && cur.load.weight >= prev.load.weight * 0.85;
    if (!(jump === 0 || ((up || reset) && reps < before))) break;
    if (was[1] > range[1]) range = was;
  }
  return range;
}

export interface Progression {
  /** «Llegaste a 12 en todas: sube a 32.5 kg y vuelve a 8.» */
  text: string;
  /** Subir el peso, o bajarlo un poco porque te estancaste. Sin esto, subir. */
  kind?: 'up' | 'reset';
  /** Sin peso, al llegar a lo alto: la variante más difícil que sigue (decisión 0064). */
  to?: string;
  /** Se cambia porque ya no mejorabas (decisión 0066), no porque ya te quedó fácil. */
  plateau?: true;
  /** El mismo peso con una rep más (`oneMoreRep`): no sube el peso. */
  rep?: true;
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

/** Sin peso no hay disco que sumar: la variante que sigue y con cuántas reps se empieza (decisión 0064). */
export const HARDER: Record<string, readonly [id: string, reps: number]> = {
  incline_push_up: ['push_up', 8],
  push_up: ['decline_push_up', 8],
  bodyweight_squat: ['lunge', 8],
  lunge: ['bulgarian_split_squat', 8],
  glute_bridge: ['single_leg_hip_thrust', 8],
  inverted_row: ['chin_up', 5],
  bench_dips: ['dips', 5],
  reverse_crunch: ['lying_leg_raise', 8],
  hanging_knee_raise: ['hanging_leg_raise', 8],
};
/** Las variantes a las que se llega sin peso. El libro trae algunas con mancuernas, pero sin ellas también se hacen. */
export const BARE = new Set(Object.values(HARDER).map(([id]) => id));
/** Hasta dónde se suma sin peso: con 15 ya toca una variante; si no hay, hasta 20. Aguantando, hasta un minuto. */
const HARDER_AT = 15;
const MAX_REPS = 20;
const MAX_HOLD = 60;
const HOLD_STEP = 5;

const noLoad = (x: GymSet) => !x.weight;

/** Lo mismo que `progressionFor`, para lo que se hace con el puro cuerpo o con liga: una rep más, cinco segundos más, o la variante que sigue. */
function bareProgression(work: GymSet[], feel: Feel | null, id: string, before: GymSet[]): Progression | null {
  const item = catalogItem(id);
  // El cuello no se aprieta solo. Y una mancuerna sin peso anotado es un dato que falta, no un ejercicio sin peso.
  if (!item || item.muscle === 'neck' || !(item.equipment === 'bodyweight' || item.equipment === 'band' || BARE.has(id))) return null;
  const amount = (s: GymSet) => s.reps ?? s.duration_s ?? 0;
  const first = work[0]!;
  const did = amount(first);
  const timed = first.reps === undefined;
  const reached = (x: GymSet[]) => x.length > 0 && x.every((s) => noLoad(s) && (s.reps === undefined) === timed && amount(s) >= did);
  if (!did || !reached(work)) return null;
  if (feel === 'limit' && !work.at(-1)!.to_failure && !reached(before.filter((s) => s.set_type !== 'warmup'))) return null;
  if (timed) {
    if (did >= MAX_HOLD) return null;
    const next = Math.min(MAX_HOLD, did + HOLD_STEP);
    return { text: `Aguantaste ${did} s en todas: busca ${next}.`, kind: 'up', sets: work.map(() => ({ duration_s: next })) };
  }
  const harder = HARDER[id];
  if (harder && did >= HARDER_AT) {
    const [to, reps] = harder;
    return { text: `Ya haces ${did} en todas: prueba ${catalogItem(to)!.names.es.toLowerCase()}.`, kind: 'up', to, sets: work.map(() => ({ reps })) };
  }
  if (item.equipment === 'band' && did >= MAX_REPS) return { text: `Ya haces ${did} en todas: usa una liga más dura y vuelve a 12.`, kind: 'up', sets: work.map(() => ({ reps: 12 })) };
  const next = Math.min(MAX_REPS, did + (feel === 'easy' ? 2 : 1));
  return next > did ? { text: `Hiciste ${did} en todas: busca ${next}.`, kind: 'up', sets: work.map(() => ({ reps: next })) } : null;
}

/** Lo que podrías una sola vez (Epley), contando las que te sobraban. Solo para comparar pesos: nunca se enseña. */
const oneRep = (weight: number, reps: number) => weight * (1 + reps / 30);

/**
 * Si toca subir el peso, a partir de las series de la última vez. Null si no: falta llegar a lo alto del rango en
 * todas, las series no tienen el mismo peso, o no llevan peso.
 * Cómo se sintió lo afina (decisión 0036): fácil sube antes, o dos saltos; al límite espera una vez más con el mismo peso
 * `slow` es para menores de edad (decisión 0085): un solo salto, el más chico, y nunca antes de llegar a lo alto aunque se sienta fácil.
 * (`before`, las series de la vez anterior, dice si ya esperó). `range` es el rango que vienes siguiendo (`rangeOf`). Una serie planeada al fallo no espera: ahí es lo normal.
 */
export function progressionFor(last: GymSet[], exerciseId?: string, before?: GymSet[], range?: [number, number] | null, slow = false): Progression | null {
  const work = last.filter((s) => s.set_type !== 'warmup');
  if (!work.length) return null;
  const first = work[0]!;
  if (exerciseId && noLoad(first)) return bareProgression(work, feelOf(last), exerciseId, before ?? []);
  if (first.reps === undefined || first.weight === undefined || !first.unit || first.weight === 0) return null;
  const sameLoad = (x: GymSet) => x.weight === first.weight && x.unit === first.unit && !!x.per_side === !!first.per_side;
  if (!work.every(sameLoad)) return null;
  const [low, high] = range ?? repRange(first.reps);
  const full = (x: GymSet[]) => x.length > 0 && x.every((s) => (s.reps ?? 0) >= high);
  const top = full(work);
  const said = feelOf(last);
  const feel = slow && said === 'easy' ? 'right' : said;
  const usual = exerciseId ? weightStep(exerciseId, first.unit) : stepFor('weight', first.unit);
  const step = slow ? Math.min(usual, stepFor('weight', first.unit)) : usual;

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

/**
 * Lo que sigue si todavía no toca subir el peso: una rep más con el mismo, hasta lo alto del rango (decisión 0091). Sin esto, quien hace justo
 * lo que dice la hoja no avanzaba nunca, y a las tres veces se le proponía bajar. `planned` son las series de hoy, ya con lo de un día suave.
 * Al límite espera una vez, como al subir el peso.
 */
export function oneMoreRep(last: GymSet[], planned: GymSet[], before?: GymSet[], range?: [number, number] | null): Progression | null {
  const now = steadyLoad(last);
  const today = steadyLoad(planned);
  if (!now || !today || today.weight !== now.weight || today.unit !== now.unit || !!today.work[0]!.per_side !== !!now.work[0]!.per_side) return null;
  const [, high] = range ?? repRange(now.work[0]!.reps!);
  const least = Math.min(...now.work.map((s) => s.reps!));
  const next = least + 1;
  // De una o dos reps es un máximo o casi: ahí no se pide más.
  if (least < 3 || next > high || today.work.every((s) => s.reps! >= next)) return null;
  if (feelOf(last) === 'limit' && !now.work.at(-1)!.to_failure) {
    const prior = before ? steadyLoad(before) : null;
    if (!(prior && prior.weight === now.weight && prior.unit === now.unit && prior.work.every((s) => s.reps! >= least))) return null;
  }
  return { text: `Con ${num(now.weight)} ${now.unit}, busca ${next} en todas.`, kind: 'up', rep: true, sets: today.work.map((s) => ({ ...s, reps: Math.max(s.reps!, next) })) };
}

/** Lo que dice el botón de la sugerencia: subir, cambiar a la variante que sigue, o bajar para salir del estancamiento. */
export const progressionVerb = (p: Pick<Progression, 'kind' | 'to'> | null | undefined): string => (p?.to ? 'Cambiar' : p?.kind === 'reset' ? 'Bajar' : 'Subir');

/**
 * Lo que ganaste en un día suave sobre tu último día fuerte: más peso, o el mismo con más reps en todas. Devuelve tus
 * series fuertes con ese peso y esas reps (los calentamientos y cuántas son no cambian), o null si no ganaste nada.
 * Menos peso o menos reps no cuentan: en un día suave no se mide lo que puedes.
 */
export function gainedOn(strong: GymSet[], light: GymSet[]): GymSet[] | null {
  const bare = (x: GymSet[]) => {
    const work = x.filter((s) => s.set_type !== 'warmup');
    return work.length && work.every(noLoad) ? work : null;
  };
  const [a, b] = [bare(strong), bare(light)];
  if (a && b) {
    const key = a[0]!.reps !== undefined ? 'reps' : 'duration_s';
    const least = Math.min(...b.map((s) => s[key] ?? 0));
    if (least <= Math.max(...a.map((s) => s[key] ?? 0))) return null;
    return withFeel(strong.map((s) => (s.set_type === 'warmup' ? s : { ...s, [key]: least })), feelOf(light));
  }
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

/** Seis semanas, y al menos seis veces, para decir que un ejercicio ya no da más por ahora. */
const PLATEAU_DAYS = 42;
const PLATEAU_TIMES = 6;

/**
 * Si llevas unas seis semanas con un ejercicio sin mejorar tu mejor serie (decisión 0066): lo mejor de las últimas tres
 * no pasa lo mejor de las tres anteriores. Lo más nuevo primero, y solo días fuertes. Sin peso no aplica.
 */
export function isPlateau(sessions: { date: string; sets: GymSet[] }[], exerciseId: string): boolean {
  const newest = sessions[0]?.date;
  if (!newest) return false;
  const best = (list: { sets: GymSet[] }[]) => Math.max(0, ...list.flatMap((s) => s.sets.filter((x) => x.set_type !== 'warmup').map((x) => oneRep(setKg(x, exerciseId), Math.min(20, x.reps ?? 0)))));
  const near = sessions.map((s) => ({ ...s, ago: daysBetween(s.date, newest) })).filter((s) => s.ago < PLATEAU_DAYS);
  if (near.length < PLATEAU_TIMES || near.at(-1)!.ago < PLATEAU_DAYS - 10) return false;
  const [late, early] = [near.filter((s) => s.ago < PLATEAU_DAYS / 2), near.filter((s) => s.ago >= PLATEAU_DAYS / 2)];
  return early.length >= 2 && late.length >= 2 && best(early) > 0 && best(late) <= best(early);
}

/**
 * Si te estancaste: las últimas tres veces (lo más nuevo primero) con el mismo peso y sin una rep más que la primera de
 * ellas. Propone bajar un 10% (redondeado al disco) con lo bajo del rango, para volver a subir desde ahí. Null si no.
 */
export function stallFor(recent: GymSet[][], exerciseId: string, range?: [number, number] | null): Progression | null {
  if (recent.length < 3) return null;
  const loads = recent.slice(0, 3).map(steadyLoad);
  if (loads.some((l) => l === null)) return null;
  const [newest, , oldest] = loads as NonNullable<ReturnType<typeof steadyLoad>>[];
  if (!loads.every((l) => l!.weight === newest!.weight && l!.unit === newest!.unit)) return null;
  if (newest!.reps > oldest!.reps) return null;
  const step = weightStep(exerciseId, newest!.unit);
  const weight = Math.min(newest!.weight - step, Math.round((newest!.weight * 0.9) / step) * step);
  if (weight <= 0) return null;
  const [low] = range ?? repRange(newest!.work[0]!.reps!);
  const sets = newest!.work.map((s): GymSet => ({ reps: low, weight, unit: newest!.unit, ...(s.per_side ? { per_side: true } : {}) }));
  return {
    text: `Tres veces igual con ${num(newest!.weight)} ${newest!.unit}: baja a ${num(weight)} ${newest!.unit} y vuelve a subir desde ahí.`,
    kind: 'reset',
    sets,
  };
}
