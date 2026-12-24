// Meses simulados: cada día se hace lo primero que Rolar recomienda, tal cual, y se guarda con su intensidad, como la app.
// Cuida lo que tres semanas no ven (auditoría del 23-dic-2026): que la descarga termine y que el volumen vuelva después
// de un día suave. Antes, con jiu jitsu en la semana, todo quedaba suave para siempre y con la mitad de las series.
import { describe, expect, it } from 'vitest';

import type { Activity, BjjKind, GymActivity } from './activity';
import { addDays, weekday } from './dates';
import { recommend, type DayOption } from './recommend';
import { buildRoutine } from './routine';
import { at, sets } from './test-helpers';

const MONDAY = '2026-08-03';
const WEEKS = 16;
/** Lo que ya hacía antes de Rolar: tres semanas de cuatro series por ejercicio. */
const BEFORE = {
  push: ['bench_press', 'overhead_press', 'incline_dumbbell_press', 'lateral_raise'],
  pull: ['lat_pulldown', 'barbell_row', 'seated_cable_row', 'barbell_curl'],
  legs: ['back_squat', 'leg_press', 'romanian_deadlift', 'leg_curl'],
};

interface Day {
  week: number;
  option: DayOption;
  /** Series de trabajo del día. */
  work: number;
  /** Cuántos ejercicios propusieron subir el peso. */
  ups: number;
  /** El peso de cada ejercicio que ya hacías. */
  weights: Record<string, number>;
}

function months(bjjDays: number[], gymDays: number[], kind: BjjKind, marked = true): Day[] {
  const acts: Activity[] = [];
  const roll = (date: string) => bjjDays.includes(weekday(date)) && acts.push({ type: 'bjj', at: at(date, 20), kind, minutes: 90 });
  let n = 0;
  for (let i = -21; i < 0; i++) {
    const date = addDays(MONDAY, i);
    if (gymDays.includes(weekday(date))) {
      const focus = (['push', 'pull', 'legs'] as const)[n++ % 3]!;
      acts.push({ type: 'gym', at: at(date), rpe: 7, minutes: 60, exercises: BEFORE[focus].map((exercise_id) => ({ exercise_id, sets: sets(4, 8, 60) })) });
    }
    roll(date);
  }
  const out: Day[] = [];
  for (let i = 0; i < WEEKS * 7; i++) {
    const today = addDays(MONDAY, i);
    const until = [0, 1, 2, 3, 4, 5, 6].find((k) => bjjDays.includes(weekday(addDays(today, k))));
    const nextBjj = until === undefined ? null : { date: addDays(today, until), kind };
    const option = recommend({ now: Date.parse(at(today, 17)), today, activities: acts, nextBjj, energy: null, pains: [], gymDays })[0]!;
    if (option.focus) {
      const intensity = option.kind === 'light' ? 'light' : 'train';
      const history = acts.filter((a): a is GymActivity => a.type === 'gym');
      const r = buildRoutine({ focus: option.focus, intensity, grow: !!option.grow, history, pains: [], today });
      // Como alguien que avanza: si toca subir, sube; si no, saca una rep más en cada serie.
      const done = r.exercises.map((e) => ({
        exercise_id: e.exercise_id,
        sets: (e.progression?.sets ?? e.sets).map(({ to_failure: _f, ...s }) => (e.progression || s.reps === undefined ? s : { ...s, reps: Math.min(s.reps + 1, 8) })),
      }));
      out.push({ week: Math.floor(i / 7), option, work: r.exercises.flatMap((e) => e.sets).filter((s) => s.set_type !== 'warmup').length, ups: r.exercises.filter((e) => e.progression?.kind === 'up').length, weights: Object.fromEntries(done.map((e) => [e.exercise_id, e.sets.at(-1)!.weight ?? 0])) });
      acts.push({ type: 'gym', at: at(today), rpe: 7, minutes: 60, exercises: done, ...(marked ? { intensity } : {}) });
    }
    roll(today);
  }
  return out;
}

const isDeload = (d: Day) => d.option.reasons.some((r) => r.includes('de descarga'));
const deloadWeeks = (days: Day[]) => [...new Set(days.filter(isDeload).map((d) => d.week))];

const WEEKLY: [string, number[], number[], BjjKind][] = [
  ['sin jiu jitsu', [], [1, 3, 5], 'mixed'],
  ['rolas el sábado', [6], [1, 3, 5], 'sparring'],
  ['jiu jitsu martes y jueves', [2, 4], [1, 3, 5], 'mixed'],
  ['jiu jitsu lunes, miércoles y viernes', [1, 3, 5], [2, 4, 6], 'mixed'],
];

describe.each(WEEKLY)('dieciséis semanas, %s', (_name, bjj, gymDays, kind) => {
  it('la descarga dura una semana, nunca dos seguidas', () => {
    const weeks = deloadWeeks(months(bjj, gymDays, kind));
    for (const w of weeks) expect(weeks, `semanas de descarga: ${weeks.join(', ')}`).not.toContain(w + 1);
  });

  it('los días fuertes no pierden volumen: al final se hacen tantas series como al principio', () => {
    const strong = months(bjj, gymDays, kind).filter((d) => d.option.kind === 'train');
    const late = strong.filter((d) => d.week >= WEEKS / 2);
    expect(late.length, 'días fuertes en la segunda mitad').toBeGreaterThan(0);
    // El primero trae lo que ya hacías, más lo nuevo que completa el día.
    for (const d of late) expect(d.work, `semana ${d.week + 1}`).toBeGreaterThanOrEqual(15);
  });

  it('aunque las sesiones no digan su intensidad (contadas con la voz), la descarga termina', () => {
    const weeks = deloadWeeks(months(bjj, gymDays, kind, false));
    for (const w of weeks) expect(weeks, `semanas de descarga: ${weeks.join(', ')}`).not.toContain(w + 1);
  });

  it('la fuerza avanza en los tres días, también en los que siempre caen antes de rolar', () => {
    const days = months(bjj, gymDays, kind);
    for (const id of ['bench_press', 'lat_pulldown', 'back_squat']) {
      const w = days.flatMap((d) => (d.weights[id] ? [d.weights[id]] : []));
      expect(w.at(-1), `${id}: ${w.join(' ')}`).toBeGreaterThan(60);
      // Nunca regresa: lo ganado en un día suave no se olvida.
      expect(w, id).toEqual([...w].sort((a, b) => a - b));
    }
  });

  it('en la descarga no se propone subir', () => {
    expect(months(bjj, gymDays, kind).filter(isDeload).reduce((n, d) => n + d.ups, 0)).toBe(0);
  });
});
