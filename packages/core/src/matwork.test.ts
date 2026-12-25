import { describe, expect, it } from 'vitest';

import type { Activity } from './activity';
import { catalogItem } from './body';
import { addDays } from './dates';
import { activityLoad } from './fatigue';
import { MAT_NEEDS, matWork, withMatWork, type MatWorkContext } from './matwork';
import type { Routine } from './routine';
import { bjj, gym, NOW, sets, TODAY } from './test-helpers';

const routine = (n = 5, intensity: 'train' | 'light' = 'train'): Routine => ({
  focus: 'push',
  intensity,
  exercises: ['bench_press', 'overhead_press', 'dips', 'lateral_raise', 'triceps_pushdown'].slice(0, n).map((exercise_id) => ({ exercise_id, sets: sets(3, 8), last: null, progression: null })),
});
const ctx = (over: Partial<MatWorkContext> = {}): MatWorkContext => ({ activities: [bjj(5, 'mixed')], pains: [], today: TODAY, now: NOW, nextBjj: null, ...over });
const needs = (c: MatWorkContext, r = routine()) => matWork(r, c, 4).map((w) => w.need);

describe('fuerza para el tapete', () => {
  it('cada ejercicio existe en el libro', () => {
    for (const n of Object.values(MAT_NEEDS)) for (const id of n.work) expect(catalogItem(id), id).toBeDefined();
  });
  it('sin jiu jitsu, o en un día suave, no hay', () => {
    expect(needs(ctx({ activities: [] }))).toEqual([]);
    expect(needs(ctx({ activities: [bjj(40, 'mixed')] }))).toEqual([]);
    expect(needs(ctx(), routine(5, 'light'))).toEqual([]);
  });
  it('primero lo que llevas más tiempo sin trabajar', () => {
    const activities: Activity[] = [bjj(5, 'mixed'), gym(3, [['dead_hang', sets(3, 1)]]), gym(8, [['neck_isometric', sets(3, 1)]])];
    expect(needs(ctx({ activities }))).toEqual(['hip', 'trunk', 'neck', 'grip']);
  });
  it('suave solo por el jiu jitsu, entra uno', () => {
    expect(withMatWork(routine(5, 'light'), ctx({ mild: true })).exercises).toHaveLength(6);
    expect(withMatWork(routine(5, 'light'), ctx()).exercises).toHaveLength(5);
  });
  it('un día antes de rolar, el cuello en isométrico si llevas una semana sin él; el mismo día, no', () => {
    const on = (n: number, activities: Activity[]) => matWork(routine(), ctx({ activities, nextBjj: { date: addDays(TODAY, n), kind: 'mixed' } }), 4).map((w) => w.id);
    expect(on(1, [bjj(5, 'mixed')])).toContain('neck_isometric');
    expect(on(0, [bjj(5, 'mixed')])).not.toContain('neck_isometric');
    expect(on(1, [bjj(5, 'mixed'), gym(4, [['neck_isometric', sets(3, 1)]])])).not.toContain('neck_isometric');
  });
  it('si ruedas hoy o mañana, lo demás es solo tronco y puente', () => {
    const activities: Activity[] = [bjj(5, 'mixed'), gym(4, [['neck_isometric', sets(3, 1)]])];
    for (const n of [0, 1]) {
      const work = matWork(routine(), ctx({ activities, nextBjj: { date: addDays(TODAY, n), kind: 'mixed' } }), 4);
      expect(work.map((w) => w.id).sort()).toEqual(['glute_bridge', 'pallof_press']);
    }
    expect(needs(ctx({ nextBjj: { date: addDays(TODAY, 2), kind: 'mixed' } }))).toContain('grip');
  });
  it('recién rolado, el agarre y el cuello descansan', () => {
    const n = needs(ctx({ activities: [bjj(1, 'sparring')] }));
    expect(n).not.toContain('grip');
    expect(n).not.toContain('neck');
  });
  it('nada que cargue lo que duele, no te guste o no puedas hacer ahí', () => {
    const work = matWork(routine(), ctx({ pains: [{ joint: 'neck', level: 2, since: TODAY }], exclude: new Set(['dead_hang']), fit: { equipment: ['bodyweight'] } }), 4);
    expect(work.map((w) => w.need)).not.toContain('neck');
    expect(work.map((w) => w.need)).not.toContain('grip');
    expect(work.map((w) => w.id)).toContain('side_plank');
  });
  it('dos al final de una rutina larga, uno en una corta, y dice qué trabaja', () => {
    expect(withMatWork(routine(5), ctx()).exercises).toHaveLength(7);
    const short = withMatWork(routine(3), ctx()).exercises;
    expect(short).toHaveLength(4);
    expect(short[3]).toMatchObject({ mat: 'grip', exercise_id: 'dead_hang' });
    expect(short[3]!.sets.some((s) => s.to_failure)).toBe(false);
  });
});

it('sin kimono, el agarre carga menos y lo demás igual', () => {
  const base = bjj(1, 'mixed');
  const [gi, noGi] = [activityLoad({ ...base, note: 'Con kimono.' }), activityLoad({ ...base, note: 'Sin kimono.' })];
  expect(gi).toEqual(activityLoad(base));
  expect(noGi.grip).toBeLessThan(gi.grip);
  expect({ ...noGi, grip: 0 }).toEqual({ ...gi, grip: 0 });
});
