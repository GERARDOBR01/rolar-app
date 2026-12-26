import { describe, expect, it } from 'vitest';

import { draftApplyHint, draftFromRoutine } from './guided';
import { buildRoutine } from './routine';
import { gym, NOW, TODAY } from './test-helpers';
import { progressionVerb } from './training';

const kg = (weight: number, reps = 6) => Array.from({ length: 3 }, () => ({ reps, weight, unit: 'kg' as const }));
/** Banca dos veces por semana, del día 46 hacia acá, con el peso de cada vez (lo más nuevo primero). */
const bench = (weight: (k: number) => number, reps?: number) => Array.from({ length: 13 }, (_, k) => gym(3 + k * 3.5, [['bench_press', kg(weight(k), reps)]]));
const build = (history: ReturnType<typeof bench>, over = {}) => buildRoutine({ focus: 'push', intensity: 'train', history, pains: [], today: TODAY, ...over });
const hint = (r: ReturnType<typeof build>, id = 'bench_press') => r.exercises.find((e) => e.exercise_id === id)?.progression ?? null;

describe('cuando un ejercicio ya no da más (decisión 0066)', () => {
  it('seis semanas igual: propone cambiarlo por el mismo movimiento con otra cosa', () => {
    const p = hint(build(bench(() => 80)))!;
    expect(p.to).toBeTruthy();
    expect(p.text).toContain('Seis semanas sin mejorar: cambia a');
    expect(progressionVerb(p)).toBe('Cambiar');
    expect(p.sets.length).toBeGreaterThan(0);
  });
  it('estancado hace poco, o si venías subiendo: solo bajar, como siempre', () => {
    expect(hint(build(bench(() => 80).slice(0, 4)))!.kind).toBe('reset');
    const climbing = hint(build(bench((k) => (k < 3 ? 80 : 80 - k * 2.5))));
    expect(climbing?.to).toBeUndefined();
  });
  it('no ofrece uno que ya está en la rutina, que duele o que no te gusta', () => {
    const r = build(bench(() => 80));
    const to = hint(r)!.to!;
    expect(r.exercises.some((e) => e.exercise_id === to)).toBe(false);
    expect(hint(build(bench(() => 80), { exclude: new Set([to]) }))?.to).not.toBe(to);
    // Con dolor de hombro ya ni sale la banca.
    expect(hint(build(bench(() => 80), { pains: [{ joint: 'shoulder', level: 2, since: TODAY }] }))).toBeNull();
  });
  it('uno a la vez, aunque hayas topado en dos', () => {
    const history = bench(() => 80).map((s) => ({ ...s, exercises: [...s.exercises, { exercise_id: 'overhead_press', sets: kg(40) }] }));
    expect(build(history).exercises.filter((e) => e.progression?.to)).toHaveLength(1);
  });
  it('lo que nunca has hecho no va al fallo', () => {
    expect(build([]).exercises.some((e) => e.sets.some((s) => s.to_failure))).toBe(false);
    const raise = build([gym(3, [['lateral_raise', kg(10, 12)]])]);
    expect(raise.exercises.find((e) => e.exercise_id === 'lateral_raise')!.sets.at(-1)!.to_failure).toBe(true);
  });
  it('al cambiar, la próxima vez sigue el nuevo y el de antes descansa seis semanas', () => {
    const history = bench(() => 80);
    const r = build(history);
    const i = r.exercises.findIndex((e) => e.exercise_id === 'bench_press');
    const d = draftApplyHint(draftFromRoutine(r, 'x', new Date(NOW).toISOString()), i);
    const to = d.log.exercises[i]!.exercise_id;
    expect(to).toBe(hint(r)!.to);
    expect(d.log.exercises[i]!.sets.some((s) => s.to_failure)).toBe(false);
    expect(d.done[i]).toHaveLength(d.log.exercises[i]!.sets.length);
    const after = build([gym(1, [[to, kg(30, 8)]]), ...history], { size: 4 }).exercises.map((e) => e.exercise_id);
    expect(after).toContain(to);
    expect(after).not.toContain('bench_press');
  });
  it('si solo hiciste otro press sin haber topado, la banca se queda', () => {
    const history = [gym(1, [['dumbbell_bench_press', kg(30, 8)]]), ...bench((k) => 90 - k)];
    expect(build(history).exercises.map((e) => e.exercise_id)).toContain('bench_press');
  });
});
