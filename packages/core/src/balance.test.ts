import { describe, expect, it } from 'vitest';

import type { Activity } from './activity';
import { gymBalance } from './balance';
import { addDays } from './dates';

const TODAY = '2026-11-27';
const gym = (back: number, ids: string[], sets = 4): Activity => ({
  type: 'gym', at: `${addDays(TODAY, -back)}T18:00:00`, exercises: ids.map((exercise_id) => ({ exercise_id, sets: Array.from({ length: sets }, () => ({ reps: 8, weight: 50, unit: 'kg' as const })) })),
});

describe('qué tan parejo va el gym', () => {
  it('con pocas sesiones no dice nada', () => {
    expect(gymBalance([gym(1, ['bench_press']), gym(3, ['back_squat'])], TODAY)).toBeNull();
  });
  it('dice lo que va más corto contra lo que más trabajas', () => {
    const b = gymBalance([2, 9, 16, 23].flatMap((d) => [gym(d, ['bench_press', 'incline_bench_press', 'back_squat']), gym(d + 2, ['bench_press', 'lat_pulldown'], 2)]), TODAY)!;
    expect(b.groups.find((g) => g.muscle === 'chest')!.short).toBe(false);
    expect(b.groups.find((g) => g.muscle === 'back')!.short).toBe(true);
    expect(b.line).toContain('Pecho');
  });
  it('dos semanas de datos no se dividen entre cuatro', () => {
    const b = gymBalance([0, 3, 7, 13].map((d) => gym(d, ['bench_press'], 5)), TODAY)!;
    expect(b.groups.find((g) => g.muscle === 'chest')!.sets).toBe(10);
    expect(b.line).toMatch(/casi no lo trabajas/);
  });
  it('parejo lo dice', () => {
    const b = gymBalance([1, 8, 15, 22].flatMap((d) => [gym(d, ['bench_press', 'lat_pulldown', 'overhead_press']), gym(d + 1, ['back_squat', 'romanian_deadlift'])]), TODAY)!;
    expect(b.line).toBe('Vas parejo.');
  });
});
