// Cómo entrenas, lo que contestas al empezar (app/bienvenida.tsx) y se cambia en Tú: tu estilo, cuánto tiempo tienes
// y tus días fijos de jiu jitsu. Las reglas lo usan para armar el día; nada de esto se adivina.
import type { Equipment, Joint, Level } from '@rolar/catalog';

import type { Activity, BjjKind, GymActivity } from './activity';
import { dateOf } from './activity';
import { mayLose } from './athlete';
import { catalogItem, JOINT } from './body';
import { addDays, capitalize, dayName, mondayIndex, weekday } from './dates';
import { goesWhole, type NextBjj } from './recommend';

/**
 * Cómo es tu gym. El jiu jitsu va aparte (tus días fijos): las reglas ya cuidan pierna y agarre antes de rolar.
 * - bodybuilding: el físico; pocas series duras, la última al fallo (Bumstead).
 * - athlete: mixto, tipo atleta; primero los básicos pesados, poco aislado, sin llegar al fallo (Makhachev).
 * - bjj_only: lo tuyo es el jiu jitsu; el gym, corto y de complemento, como el atleta.
 */
export type TrainingStyle = 'bodybuilding' | 'athlete' | 'bjj_only';

export const STYLE_NAME: Record<TrainingStyle, string> = {
  bodybuilding: 'Bodybuilding',
  athlete: 'Mixto, tipo atleta',
  bjj_only: 'Lo mío es el jiu jitsu',
};

/** Tu cinta: la persona del dibujo la lleva puesta y se ve en Tú. No cambia ninguna regla. */
export type Belt = 'white' | 'blue' | 'purple' | 'brown' | 'black';
export const BELTS: Belt[] = ['white', 'blue', 'purple', 'brown', 'black'];
export const BELT_NAME: Record<Belt, string> = { white: 'Blanca', blue: 'Azul', purple: 'Morada', brown: 'Café', black: 'Negra' };

/** Cuántos ejercicios caben en el tiempo que tienes. Sin tiempo, los de siempre. */
export function sizeForMinutes(minutes: number | null | undefined): number | undefined {
  if (!minutes) return undefined;
  if (minutes <= 30) return 3;
  if (minutes <= 45) return 4;
  if (minutes <= 60) return 5;
  return 6;
}

export interface BjjSchedule {
  /** 0 = domingo … 6 = sábado. */
  days: number[];
  kind: BjjKind;
}

/**
 * Tu próximo jiu jitsu, hoy incluido: el que marcaste a mano o el de tus días fijos, el que llegue primero (si caen el
 * mismo día, el marcado, que dice qué tipo es). Nunca una fecha que ya pasó: lo que pasó y no anotaste lo pregunta
 * `bjjToAsk`. Antes, un viernes sin contestar tapaba el sábado: Hoy proponía pierna el día de la clase.
 */
export function scheduledBjj(
  marked: NextBjj | null,
  schedule: BjjSchedule | null | undefined,
  activities: Activity[],
  today: string,
): NextBjj | null {
  const logged = (date: string) => activities.some((a) => a.type === 'bjj' && dateOf(a) === date);
  let fixed: NextBjj | null = null;
  if (schedule?.days.length) {
    for (let k = 0; k < 14 && !fixed; k++) {
      const date = addDays(today, k);
      if (schedule.days.includes(weekday(date)) && !(k === 0 && logged(date))) fixed = { date, kind: schedule.kind };
    }
  }
  const ahead = marked && marked.date >= today ? marked : null;
  if (!ahead) return fixed;
  if (!fixed) return ahead;
  return fixed.date < ahead.date ? fixed : ahead;
}

/**
 * El jiu jitsu que ya pasó y no se anotó, para preguntarte «¿Fuiste ayer?»: el que marcaste a mano, o el de ayer si era
 * de tus días fijos y no contestaste (`answered`). Null si no hay nada que preguntar.
 */
export function bjjToAsk(
  marked: NextBjj | null,
  schedule: BjjSchedule | null | undefined,
  activities: Activity[],
  today: string,
  answered?: string | null,
): NextBjj | null {
  const logged = (date: string) => activities.some((a) => a.type === 'bjj' && dateOf(a) === date);
  if (marked && marked.date < today && !logged(marked.date)) return marked;
  const yesterday = addDays(today, -1);
  if (schedule?.days.includes(weekday(yesterday)) && answered !== yesterday && !logged(yesterday)) return { date: yesterday, kind: schedule.kind };
  return null;
}

// ============ LO QUE CONTESTAS AL EMPEZAR (decisión 0017) ============
// Siete preguntas y cada una cambia algo de verdad: para qué entrenas, tu semana, tu experiencia, dónde entrenas,
// cuánto tiempo tienes, qué te duele y la unidad. Lo que no se contesta se queda como antes.

/** Para qué entrenas. Decide el estilo (`styleFor`) y las repeticiones de partida (`GOAL_REPS`). */
export type TrainingGoal = 'mat' | 'strength' | 'muscle' | 'health';
export const GOALS: TrainingGoal[] = ['mat', 'strength', 'muscle', 'health'];
export const GOAL_NAME: Record<TrainingGoal, string> = {
  mat: 'Rendir en el tapete',
  strength: 'Más fuerza',
  muscle: 'Más músculo',
  health: 'Cuidarme y estar en forma',
};
export const GOAL_HELP: Record<TrainingGoal, string> = {
  mat: 'Fuerza útil y sin llegar al fallo, para llegar fresco a rolar.',
  strength: 'Los básicos pesados primero, con pocas repeticiones.',
  muscle: 'Más series y repeticiones; en los aislados, la última al fallo.',
  health: 'Todo el cuerpo, sin llegar al fallo, cuidando las articulaciones.',
};

/** Repeticiones de partida de un ejercicio que nunca has hecho: en los básicos y en los aislados. */
export const GOAL_REPS: Record<TrainingGoal, { compound: number; isolation: number }> = {
  mat: { compound: 6, isolation: 12 },
  strength: { compound: 5, isolation: 10 },
  muscle: { compound: 8, isolation: 12 },
  health: { compound: 10, isolation: 12 },
};

/** Tu estilo sale de tu meta: el físico va al fallo; lo demás deja reps en reserva. Con poco gym y mucho tapete, gym corto. */
export function styleFor(goal: TrainingGoal, gymDays: number): TrainingStyle {
  if (goal === 'muscle') return 'bodybuilding';
  if (goal === 'mat' && gymDays > 0 && gymDays <= 2) return 'bjj_only';
  return 'athlete';
}

/** Cuánto llevas entrenando. Pone un tope a la técnica de lo que la app propone sola. */
export type Experience = 'new' | 'some' | 'years';
export const EXPERIENCES: Experience[] = ['new', 'some', 'years'];
export const EXPERIENCE_NAME: Record<Experience, string> = {
  new: 'Voy empezando',
  some: 'De 1 a 3 años',
  years: 'Más de 3 años',
};
export const EXPERIENCE_HELP: Record<Experience, string> = {
  new: 'Solo ejercicios fáciles de aprender. Los técnicos, cuando los domines.',
  some: 'Lo de siempre, sin lo que pide mucha técnica.',
  years: 'Todo el libro, también lo más técnico.',
};

/** Dónde entrenas. Solo salen ejercicios que puedes hacer ahí. */
export type Place = 'gym' | 'dumbbells' | 'bodyweight';
export const PLACES: Place[] = ['gym', 'dumbbells', 'bodyweight'];
export const PLACE_NAME: Record<Place, string> = {
  gym: 'En un gym',
  dumbbells: 'En casa, con mancuernas',
  bodyweight: 'Sin pesas',
};

/** Lo que filtra la rutina automática: hasta qué nivel de técnica y con qué equipo. Vacío: todo. */
export interface Fit {
  level?: Level;
  equipment?: readonly Equipment[];
  /** Menor de edad (decisión 0085): de 10 a 15 reps, nunca al fallo, sin peso en el cuello y subiendo más despacio. */
  young?: true;
  /** Primeras hojas de quien no dijo su experiencia: nada de cuello todavía. */
  first?: true;
}

const LEVEL_CAP: Record<Experience, Level | undefined> = { new: 'beginner', some: 'intermediate', years: undefined };
const PLACE_EQUIPMENT: Record<Place, readonly Equipment[] | undefined> = {
  gym: undefined,
  dumbbells: ['dumbbell', 'bodyweight', 'band'],
  bodyweight: ['bodyweight', 'band'],
};

export function fitFor(experience: Experience | null | undefined, place: Place | null | undefined): Fit {
  const level = experience ? LEVEL_CAP[experience] : undefined;
  const equipment = place ? PLACE_EQUIPMENT[place] : undefined;
  return { ...(level ? { level } : {}), ...(equipment ? { equipment } : {}) };
}

/** Con tantas sesiones ya hay costumbre: a partir de ahí, lo de siempre aunque no digas tu experiencia. */
const FIRST_SHEETS = 8;

/** Lo que se sabe de ti para armar la hoja. */
export interface TrainingAnswers {
  goal: TrainingGoal | null;
  /** El de antes de la bienvenida nueva. Si hay meta, manda la meta. */
  style: TrainingStyle | null;
  experience: Experience | null;
  place: Place | null;
  gymDays: number[] | null;
  bornYear: number | null;
}

/** Si se entrena como menor de edad: de 13 a 17, y el año en que cumple 18, porque solo se sabe el año. */
export const trainsYoung = (bornYear: number | null, today: string): boolean => mayLose(bornYear, today) === 'minor';

/** Con quién entrenar siendo menor: el consenso internacional pide a alguien que sepa enseñar y mirar la técnica (Lloyd y otros, 2014). */
export const YOUNG_LINE = 'Entrena con alguien que sepa y te vea la técnica.';

/**
 * Tu estilo, tu meta y lo que cabe en tu hoja (decisión 0085). Quien no dijo su experiencia y no tiene historia empieza con ejercicios fáciles
 * de aprender: antes, saltarse la bienvenida daba dominadas y sentadilla con barra. Si en tu historia ya hay algo más técnico, nada cambia.
 * Un menor de edad nunca va al fallo ni recibe lo más técnico del libro.
 */
export function trainingFit(p: TrainingAnswers, gym: GymActivity[], today: string): { style?: TrainingStyle; goal?: TrainingGoal; fit: Fit } {
  const young = trainsYoung(p.bornYear, today);
  const known = gym.length >= FIRST_SHEETS || gym.some((s) => s.exercises.some((e) => (catalogItem(e.exercise_id)?.level ?? 'beginner') !== 'beginner'));
  const first = !p.experience && !known;
  const chosen = p.goal ? styleFor(p.goal, p.gymDays?.length ?? 0) : p.style;
  const style = young && chosen !== 'bjj_only' ? 'athlete' : chosen;
  const fit = fitFor(p.experience ?? (first ? 'new' : null), p.place);
  return {
    ...(style ? { style } : {}),
    ...(p.goal ? { goal: p.goal } : {}),
    fit: { ...fit, ...(young && !fit.level ? { level: 'intermediate' as const } : {}), ...(young ? { young: true as const } : {}), ...(first ? { first: true as const } : {}) },
  };
}

/** Lo contestado, para armar «Tu plan». */
export interface PlanAnswers {
  goal: TrainingGoal | null;
  /** 0 = domingo … 6 = sábado. */
  gymDays: number[];
  bjjDays: number[];
  experience: Experience | null;
  place: Place | null;
  minutes: number | null;
  /** Lo que duele (y la rutina aparta). */
  pains: Joint[];
  /** Menor de edad: sin llegar al fallo y con alguien que sepa. */
  young?: boolean;
}

const byWeek = (days: number[]) => [...new Set(days)].sort((a, b) => mondayIndex(a) - mondayIndex(b));
/** «lunes, miércoles y viernes». */
export const dayList = (days: number[]) => {
  const names = byWeek(days).map(dayName);
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} y ${names.at(-1)}`;
};
const COUNT = ['cero', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete'];
const days = (n: number) => `${COUNT[n] ?? n} ${n === 1 ? 'día' : 'días'}`;

const GOAL_PLAN: Record<TrainingGoal, string> = {
  mat: 'Básicos pesados, de 5 a 8 repeticiones y sin llegar al fallo.',
  strength: 'Los básicos primero, con pocas repeticiones y más descanso.',
  muscle: 'De 8 a 12 repeticiones, y al fallo solo la última serie de los aislados.',
  health: 'De 10 a 12 repeticiones, sin llegar al fallo.',
};

/**
 * «Tu plan», al terminar la bienvenida: lo que la app hará con lo que contestaste, en pocas frases.
 * Es lo que define a Rolar: tu semana, qué toca cada día y por qué, y que lo que duele no entra.
 */
export function planSummary(p: PlanAnswers): { title: string; lines: string[] } {
  const gym = byWeek(p.gymDays);
  const bjj = byWeek(p.bjjDays);
  const both = bjj.filter((d) => gym.includes(d));
  const rest = [0, 1, 2, 3, 4, 5, 6].filter((d) => !gym.includes(d) && !bjj.includes(d));
  const title =
    gym.length && bjj.length
      ? `${capitalize(days(gym.length))} de gym y ${bjj.length === 1 ? 'uno' : COUNT[bjj.length]} de jiu jitsu`
      : gym.length
        ? `${capitalize(days(gym.length))} de gym`
        : 'Tu plan';
  const lines: string[] = [];

  const week = [gym.length && `Gym el ${dayList(gym)}.`, bjj.length && `Jiu jitsu el ${dayList(bjj)}.`, rest.length && rest.length < 7 && `Descansas el ${dayList(rest)}.`];
  if (gym.length) lines.push(week.filter(Boolean).join(' '));
  else lines.push('Sin días fijos de gym: cada día te digo qué toca y tú decides si vas.');
  if (both.length) lines.push(`El ${dayList(both)} llevas los dos: el gym va antes y suave.`);

  lines.push(
    goesWhole(gym.length, bjj.length)
      ? `Cada día de gym lleva de todo: empuje, espalda y pierna.${bjj.length ? ' El día antes de rolar, más suave.' : ''}`
      : bjj.length
      ? 'Cada día de gym te digo qué toca: empuje, jalón o pierna, según cómo vienes. El día antes de rolar, nada pesado de pierna ni de agarre.'
      : 'Cada día de gym te digo qué toca: empuje, jalón o pierna, según cómo vienes.',
  );
  if (p.young) lines.push(`De 10 a 15 repeticiones, sin llegar al fallo y subiendo poco a poco. ${YOUNG_LINE}`);
  else if (p.goal) lines.push(GOAL_PLAN[p.goal]);

  const size = sizeForMinutes(p.minutes);
  const fit: string[] = [];
  if (size && p.minutes) fit.push(`${capitalize(COUNT[size] ?? String(size))} ejercicios por sesión, para ${p.minutes} minutos`);
  if (p.experience === 'new') fit.push('solo ejercicios fáciles de aprender');
  if (p.place === 'dumbbells') fit.push('con mancuernas o con tu peso');
  if (p.place === 'bodyweight') fit.push('con tu peso, una liga y una barra para colgarte');
  if (fit.length) lines.push(`${capitalize(fit.join('; '))}.`);

  if (p.pains.length) {
    const names = p.pains.map((j) => JOINT[j].the);
    lines.push(`Nada que cargue ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} ni ${names.at(-1)}`}, hasta que lo quites.`);
  }
  lines.push('Si algo te duele, dímelo en Hoy y cambio lo que lo carga.');
  return { title, lines };
}
