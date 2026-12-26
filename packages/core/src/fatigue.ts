// Fatiga por zona: cuánto carga cada sesión a pierna, empuje, espalda, agarre, abdomen y cuello, y cuánto queda
// con las horas. Es una estimación para decidir qué entrenar, no una medida: por eso solo dice fresca, recuperándose
// o cargada, nunca un número.
//
// Unidad: «series duras». Una serie al esfuerzo 10 es 1; al 7, 0.7. Un día fuerte de un grupo son unas 10 a 15.
import { BodyRegion, type GymSet } from '@rolar/catalog';

import { activityTitle, type Activity, type BjjKind, type Intensity } from './activity';
import { parseBjjNote } from './bjjlog';
import { catalogItem } from './body';
import { futureDay, localDate, relativeDay } from './dates';
import { ownExercise } from './own';

export type Zone = BodyRegion;
export const ZONES: Zone[] = BodyRegion.options;
export type ZoneLoad = Record<Zone, number>;

const zero = (): ZoneLoad => ({ legs: 0, push: 0, pull: 0, grip: 0, core: 0, neck: 0 });

/** Si no se dijo el esfuerzo, se supone uno normal de gym. */
export const DEFAULT_GYM_RPE = 7;
/** Y en un día que la app propuso suave, uno suave: contarlo como normal te dejaba «cargado» por descansar. */
export const LIGHT_GYM_RPE = 5;
/** El esfuerzo que se supone si no lo dijiste. */
export const assumedGymRpe = (a: { intensity?: Intensity | null }) => (a.intensity === 'light' ? LIGHT_GYM_RPE : DEFAULT_GYM_RPE);
/** Si se mencionó un ejercicio sin series, se suponen tres. */
const DEFAULT_SETS = 3;
/** Las zonas que no son la principal de un ejercicio cargan la mitad (el agarre en un remo). */
const SECONDARY = 0.5;

/**
 * Jiu jitsu por hora al esfuerzo típico de cada tipo. Rolar carga sobre todo agarre, espalda, abdomen y cuello;
 * la pierna también trabaja, menos.
 */
const BJJ_PER_HOUR: Record<BjjKind, { rpe: number; minutes: number; load: ZoneLoad }> = {
  technique: { rpe: 5, minutes: 90, load: { grip: 3, pull: 2, core: 2, neck: 1, legs: 1.5, push: 1 } },
  mixed: { rpe: 7, minutes: 90, load: { grip: 6, pull: 4.5, core: 4, neck: 3, legs: 3, push: 2 } },
  sparring: { rpe: 8, minutes: 90, load: { grip: 8, pull: 6, core: 5, neck: 5, legs: 4, push: 3 } },
  competition: { rpe: 9, minutes: 60, load: { grip: 9, pull: 7, core: 6, neck: 6, legs: 5, push: 3.5 } },
};

/**
 * Sin kimono no hay tela de donde colgarse: el agarre carga menos. Cuánto menos es estimación nuestra (decisión 0038); no
 * encontramos un estudio que compare el agarre de una clase con y sin kimono.
 */
const NO_GI_GRIP = 0.7;

/**
 * En un torneo se lucha pocos minutos y se espera horas: quien anota las seis horas del evento no cargó seis veces más. Para la
 * cuenta de la carga, una competencia pesa como mucho una hora (decisión 0077; el tope es criterio nuestro). Lo anotado no se toca.
 */
const COMPETITION_MINUTES = 60;
export const loadMinutes = (kind: BjjKind, minutes: number): number => (kind === 'competition' ? Math.min(minutes, COMPETITION_MINUTES) : minutes);

export const bjjDefaults = (kind: BjjKind) => ({ rpe: BJJ_PER_HOUR[kind].rpe, minutes: BJJ_PER_HOUR[kind].minutes });

/** Horas en que se recupera la mitad. Pierna tarda más; agarre y abdomen, menos. */
const HALF_LIFE_H: ZoneLoad = { legs: 30, push: 24, pull: 24, grip: 20, core: 20, neck: 24 };

function setEffort(s: GymSet, sessionRpe: number): number {
  // El calentamiento prepara, no carga.
  if (s.set_type === 'warmup') return 0;
  if (s.rpe !== undefined) return s.rpe / 10;
  if (s.to_failure) return 1;
  if (s.rir !== undefined) return Math.max(0.5, (10 - s.rir) / 10);
  return sessionRpe / 10;
}

/** Las series duras de un ejercicio: cada una según su esfuerzo. */
export const hardSets = (e: { sets: GymSet[] }, rpe: number): number =>
  e.sets.length ? e.sets.reduce((n, s) => n + setEffort(s, rpe), 0) : DEFAULT_SETS * (rpe / 10);

/** Cuánto cargó una sesión a cada zona, recién terminada. */
export function activityLoad(a: Activity): ZoneLoad {
  const out = zero();
  if (a.type === 'bjj') {
    const p = BJJ_PER_HOUR[a.kind];
    const scale = (loadMinutes(a.kind, a.minutes ?? p.minutes) / 60) * ((a.rpe ?? p.rpe) / p.rpe);
    for (const z of ZONES) out[z] = p.load[z] * scale;
    if (a.note && parseBjjNote(a.note).gi === false) out.grip *= NO_GI_GRIP;
    return out;
  }
  const rpe = a.rpe ?? assumedGymRpe(a);
  for (const e of a.exercises) {
    // Los propios (u_*) cargan las zonas que les pusiste al crearlos; si no se conocen, no suman.
    const regions = catalogItem(e.exercise_id)?.regions ?? ownExercise(e.exercise_id)?.regions ?? [];
    const hard = hardSets(e, rpe);
    regions.forEach((z, i) => (out[z] += hard * (i === 0 ? 1 : SECONDARY)));
  }
  return out;
}

/** La fatiga que queda en cada zona en `now` (milisegundos), sumando lo que dejó cada sesión anterior. */
export function fatigueAt(activities: Activity[], now: number): ZoneLoad {
  const out = zero();
  for (const a of activities) {
    const hours = (now - Date.parse(a.at)) / 3_600_000;
    if (hours < 0) continue;
    const load = activityLoad(a);
    for (const z of ZONES) out[z] += load[z] * 0.5 ** (hours / HALF_LIFE_H[z]);
  }
  return out;
}

export type ZoneState = 'fresh' | 'recovering' | 'loaded';

export const LOADED = 6;
export const RECOVERING = 3;

export function zoneState(fatigue: number): ZoneState {
  return fatigue >= LOADED ? 'loaded' : fatigue >= RECOVERING ? 'recovering' : 'fresh';
}

export interface ZoneDetail {
  /** Lo que más la cargó, de lo que aún pesa: «Pierna, ayer». Hasta tres. */
  sources: string[];
  /** «hoy», «mañana», «el jueves»: cuándo vuelve a estar fresca. Null si ya lo está. */
  freshOn: string | null;
}

/** Al tocar una zona: qué la cargó y cuándo se recupera. En palabras, sin números (decisión 0010). */
export function zoneDetail(activities: Activity[], zone: Zone, now: number, today: string): ZoneDetail {
  const weighed = activities
    .map((a) => {
      const hours = (now - Date.parse(a.at)) / 3_600_000;
      return { a, w: hours < 0 ? 0 : activityLoad(a)[zone] * 0.5 ** (hours / HALF_LIFE_H[zone]) };
    })
    .filter((x) => x.w >= 0.5)
    .sort((x, y) => y.w - x.w)
    .slice(0, 3);
  const sources = weighed.map(({ a }) => `${activityTitle(a)}, ${relativeDay(localDate(new Date(a.at)), today)}`);
  let freshOn: string | null = null;
  if (zoneState(fatigueAt(activities, now)[zone]) !== 'fresh') {
    // Se busca de 3 en 3 horas, hasta una semana: la caída es suave y no hace falta más precisión para decir un día.
    for (let h = 3; h <= 168; h += 3) {
      const t = now + h * 3_600_000;
      if (fatigueAt(activities, t)[zone] < RECOVERING) {
        freshOn = futureDay(localDate(new Date(t)), today);
        break;
      }
    }
  }
  return { sources, freshOn };
}
