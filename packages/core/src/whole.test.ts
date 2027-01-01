import { describe, expect, it } from 'vitest';

import { catalogItem, focusOfMuscle, FOCI, isWhole, sessionTitle } from './body';
import { avoidedJoints } from './health';
import { missOf, withMisses } from './misses';
import { planSummary } from './profile';
import { recommend, type DayContext } from './recommend';
import { buildRoutine, type RoutineInput } from './routine';
import { withPlan } from './templates';
import { addDays, weekday } from './dates';
import { gym, LEG_DAY, NOW, PULL_DAY, PUSH_DAY, TODAY } from './test-helpers';

const D = weekday(TODAY);
const ctx = (over: Partial<DayContext> = {}): DayContext => ({ now: NOW, today: TODAY, activities: [], nextBjj: null, energy: null, pains: [], gymDays: [D], ...over });
const build = (over: Partial<RoutineInput> = {}) => buildRoutine({ focus: 'push', whole: true, intensity: 'train', history: [], pains: [], today: TODAY, ...over });
const foci = (r: ReturnType<typeof build>) => new Set(r.exercises.map((e) => focusOfMuscle(catalogItem(e.exercise_id)!.muscle!)));
const muscles = (r: ReturnType<typeof build>) => r.exercises.map((e) => catalogItem(e.exercise_id)!.muscle);

describe('cuerpo completo (decisión 0063)', () => {
  it('con uno o dos días de gym va primero; con tres o sin decir, no', () => {
    expect(recommend(ctx())[0]).toMatchObject({ whole: true, title: 'Cuerpo completo', kind: 'train' });
    expect(recommend(ctx({ gymDays: [D, (D + 3) % 7] }))[0]!.whole).toBe(true);
    expect(recommend(ctx({ gymDays: [D, (D + 2) % 7, (D + 4) % 7] })).some((o) => o.whole)).toBe(false);
    expect(recommend(ctx({ gymDays: null })).some((o) => o.whole)).toBe(false);
    // Los días sueltos siguen a un toque.
    expect(recommend(ctx()).filter((o) => o.focus && !o.whole)).toHaveLength(3);
  });
  it('siempre lleva empuje, espalda y pierna, aunque solo quepan tres', () => {
    for (const focus of FOCI) for (const size of [3, 4, 5, 6]) {
      const r = build({ focus, size });
      expect(r.exercises).toHaveLength(size);
      expect(foci(r).size).toBe(3);
      expect(new Set(r.exercises.map((e) => e.exercise_id)).size).toBe(size);
    }
  });
  it('dos sesiones seguidas se completan: cambia pecho por hombro y cuádriceps por femoral', () => {
    const one = build({ size: 3 });
    const two = build({ size: 3, history: [gym(3, one.exercises.map((e) => [e.exercise_id, e.sets]))] });
    expect(muscles(one).sort()).toEqual(['back', 'chest', 'quads']);
    expect(muscles(two).sort()).toEqual(['back', 'hamstrings', 'shoulders']);
  });
  it('lo que duele no entra, y su lugar lo toma otra parte', () => {
    for (const joint of ['knee', 'shoulder', 'lower_back', 'wrist'] as const) {
      const pains = [{ joint, level: 2 as const, since: TODAY }];
      const r = build({ pains });
      const avoid = avoidedJoints(pains);
      expect(r.exercises.length).toBeGreaterThanOrEqual(4);
      expect(r.exercises.some((e) => (catalogItem(e.exercise_id)!.joints ?? []).some((j) => avoid.has(j)))).toBe(false);
    }
  });
  it('si mañana hay rolas va suave, con un tercio menos, y lo dice', () => {
    const o = recommend(ctx({ nextBjj: { date: addDays(TODAY, 1), kind: 'sparring' } }))[0]!;
    expect(o).toMatchObject({ whole: true, kind: 'light', trim: 'third', grow: true });
    expect(o.reasons[0]).toContain('menos series y sin llegar al fallo');
    const tired = recommend(ctx({ energy: 'low' }))[0]!;
    expect(tired.kind).toBe('light');
    expect(tired.grow).toBeUndefined();
  });
  it('una sesión así cuenta para las tres partes y se llama por su nombre', () => {
    const r = build({ size: 3 });
    const done = gym(3, r.exercises.map((e) => [e.exercise_id, e.sets]));
    expect(sessionTitle(done.exercises)).toBe('Cuerpo completo');
    for (const o of recommend(ctx({ activities: [done, LEG_DAY(30)] }))) expect(o.reasons.join(' ')).not.toContain('Hace 30');
    for (const d of [PUSH_DAY(1), PULL_DAY(1), LEG_DAY(1)]) expect(isWhole(d.exercises)).toBe(false);
  });
  it('«No tocaba esto» lo manda al final sin llevarse el día suelto, y tu plan manda', () => {
    const options = recommend(ctx());
    const after = withMisses(options, [missOf(options[0]!, 'other_day', TODAY)], TODAY);
    expect(after[0]!.whole).toBeUndefined();
    expect(after.at(-1)!.whole).toBe(true);
    const mine = { id: 'A', name: 'La mía', focus: null, exercises: [{ exercise_id: 'bench_press', sets: [{ reps: 8 }] }], saved_at: '', in_plan: true };
    expect(withPlan(options, mine, []).some((o) => o.whole)).toBe(false);
  });
  it('la bienvenida lo dice', () => {
    expect(planSummary({ goal: null, gymDays: [1, 4], bjjDays: [2], experience: null, place: null, minutes: null, pains: [] }).lines.join(' ')).toContain('Cada día de gym lleva de todo');
  });
});
