// Atletas inventados que entrenan meses lo que Rolar les diga, tal cual: el mismo camino que la app (qué toca, tus
// «No me tocaba», tu tiempo y la rutina). Lo usan las pruebas de la oficina Técnica (docs/oficinas/tecnica.md) para
// buscar lo que un preparador no dejaría pasar. No entra en la app: index.ts no lo exporta.
import type { Joint } from '@rolar/catalog';

import type { Activity, BjjKind, GymActivity } from './activity';
import { withTime } from './coach';
import { addDays, daysBetween, weekday } from './dates';
import type { Pain } from './health';
import { withMatWork } from './matwork';
import { markCared } from './panel';
import { fitFor, sizeForMinutes, type Experience, type Place, type TrainingGoal, type TrainingStyle } from './profile';
import { recommend, type DayContext, type DayOption, type Energy } from './recommend';
import { buildRoutine, type Routine } from './routine';
import { at } from './test-helpers';

export interface Atleta {
  nombre: string;
  /** Días de la semana, 0 = domingo. */
  gym: number[] | null;
  tapete: number[];
  clase: BjjKind;
  estilo?: TrainingStyle;
  meta?: TrainingGoal;
  nivel?: Experience;
  lugar?: Place;
  minutos?: number;
  /** Le duele desde la semana `de` hasta la `a`. */
  dolor?: { joint: Joint; level: 1 | 2 | 3; de: number; a: number };
  /** Semanas en que no entrena nada (vacaciones, trabajo). */
  pausa?: [number, number];
  /** Se enferma ese día y mejora ese otro. */
  enfermo?: [number, number];
  /** El día del torneo, contado desde el inicio. */
  torneo?: number;
  /** Solo para comparar: como si Rolar no cuidara lo cargado (decisión 0086). */
  sinCuidar?: boolean;
  /** Cada cuántos días llega con poca energía. */
  cansado?: number;
}

export interface Jornada {
  i: number;
  semana: number;
  hoy: string;
  opciones: DayOption[];
  opcion: DayOption;
  /** Lo que se entrenó; null si tocó descanso o estaba en pausa. */
  rutina: Routine | null;
  tapete: boolean;
  dolores: Pain[];
  pausa: boolean;
  /** Lo que la app sabía al abrirla ese día. */
  sabia: () => DayContext;
}

export const LUNES = '2026-08-03';

export function entrenar(a: Atleta, semanas = 16): Jornada[] {
  const acts: Activity[] = [];
  const out: Jornada[] = [];
  for (let i = 0; i < semanas * 7; i++) {
    const hoy = addDays(LUNES, i);
    const semana = Math.floor(i / 7);
    const pausa = !!a.pausa && semana >= a.pausa[0] && semana <= a.pausa[1];
    const enfermo = a.enfermo && i >= a.enfermo[0] ? { since: addDays(LUNES, a.enfermo[0]), until: i >= a.enfermo[1] ? addDays(LUNES, a.enfermo[1]) : null } : null;
    const enCama = !!enfermo && !enfermo.until;
    const dolores: Pain[] = a.dolor && semana >= a.dolor.de && semana <= a.dolor.a ? [{ joint: a.dolor.joint, level: a.dolor.level, since: addDays(LUNES, a.dolor.de * 7), checked: hoy }] : [];
    const torneo = a.torneo === undefined ? null : addDays(LUNES, a.torneo);
    const k = [0, 1, 2, 3, 4, 5, 6].find((n) => a.tapete.includes(weekday(addDays(hoy, n))));
    const nextBjj = torneo && torneo >= hoy && (k === undefined || daysBetween(hoy, torneo) <= k) ? { date: torneo, kind: 'competition' as const } : k === undefined ? null : { date: addDays(hoy, k), kind: a.clase };
    const energy: Energy | null = a.cansado && i % a.cansado === a.cansado - 1 ? 'low' : null;
    const ctx: DayContext = { now: Date.parse(at(hoy, 9)), today: hoy, activities: acts, nextBjj, energy, pains: dolores, gymDays: a.gym, matDays: a.tapete, tournamentOn: torneo, sick: enfermo };
    const base = recommend(ctx).map(({ care, ...o }): DayOption => (care && !a.sinCuidar ? { ...o, care } : o));
    const antes = acts.length;
    const opciones = withTime(base, a.minutos ?? null);
    const opcion = opciones[0]!;
    const entrena = !pausa && !enCama && opcion.focus !== null;
    let rutina: Routine | null = null;
    if (entrena) {
      const intensity = opcion.kind === 'light' ? 'light' : 'train';
      const size = opcion.size ?? sizeForMinutes(a.minutos);
      const armada = buildRoutine({
        focus: opcion.focus!,
        ...(opcion.whole ? { whole: true } : {}),
        intensity,
        grow: !!opcion.grow,
        ...(opcion.trim ? { trim: opcion.trim } : {}),
        ...(opcion.care ? { care: opcion.care } : {}),
        history: a.sinCuidar ? acts.filter((x): x is GymActivity => x.type === 'gym') : markCared(acts),
        pains: dolores,
        today: hoy,
        ...(size ? { size } : {}),
        ...(a.estilo ? { style: a.estilo } : {}),
        ...(a.meta ? { goal: a.meta } : {}),
        fit: fitFor(a.nivel, a.lugar),
      });
      rutina = withMatWork(armada, { ...(size ? { size } : {}), mild: !!opcion.matwork, ...(opcion.care ? { care: opcion.care } : {}), activities: acts, pains: dolores, today: hoy, now: Date.parse(at(hoy, 9)), nextBjj, fit: fitFor(a.nivel, a.lugar) });
      // Alguien que avanza: si toca subir, sube; si no, una rep más por serie. La primera vez escoge un peso.
      const exercises = rutina.exercises.map((e) => ({
        exercise_id: e.exercise_id,
        sets: (e.progression?.sets ?? e.sets).map(({ to_failure: _f, ...s }) => {
          const con = s.weight === undefined && s.reps !== undefined ? { ...s, weight: 40, unit: 'kg' as const } : s;
          return e.progression || con.reps === undefined ? con : { ...con, reps: con.reps + 1 };
        }),
      }));
      acts.push({ type: 'gym', at: at(hoy, 17), rpe: intensity === 'light' ? 6 : 8, minutes: a.minutos ?? 60, exercises, intensity } as GymActivity);
    }
    const tapete = !pausa && !enCama && (a.tapete.includes(weekday(hoy)) || hoy === torneo);
    if (tapete) acts.push({ type: 'bjj', at: at(hoy, 20), kind: hoy === torneo ? 'competition' : a.clase, minutes: 90 });
    out.push({ i, semana, hoy, opciones, opcion, rutina, tapete, dolores, pausa, sabia: () => ({ ...ctx, activities: acts.slice(0, antes) }) });
  }
  return out;
}

const SEMANAS_GYM: [string, number[] | null][] = [
  ['sin días fijos', null],
  ['1 de gym', [3]],
  ['2 de gym', [1, 4]],
  ['3 de gym', [1, 3, 5]],
  ['4 de gym', [1, 2, 4, 5]],
  ['5 de gym', [1, 2, 3, 4, 5]],
  ['6 de gym', [1, 2, 3, 4, 5, 6]],
];
const SEMANAS_TAPETE: [string, number[]][] = [
  ['sin tapete', []],
  ['sábado', [6]],
  ['martes y jueves', [2, 4]],
  ['lunes, miércoles y viernes', [1, 3, 5]],
  ['cinco de tapete', [1, 2, 3, 4, 5]],
];

/** Cada semana de gym con cada semana de tapete, y con cada tipo de clase. */
export const SEMANAS: Atleta[] = SEMANAS_GYM.flatMap(([g, gym]) =>
  SEMANAS_TAPETE.flatMap(([t, tapete]) =>
    (tapete.length ? (['technique', 'mixed', 'sparring'] as const) : (['mixed'] as const)).map((clase) => ({ nombre: `${g}, ${t}${tapete.length ? ` (${clase})` : ''}`, gym, tapete, clase })),
  ),
);
