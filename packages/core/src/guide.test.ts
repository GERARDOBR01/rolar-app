import { describe, expect, it } from 'vitest';

import { catalogItem, FOCI, JOINT } from './body';
import { COMEBACK, MAT_WARMUP, rampFor, rampSets, RECOVERY, STRETCHES, WARMUP } from './guide';

const all = [...Object.values(WARMUP).flat(), ...MAT_WARMUP, ...STRETCHES, ...Object.values(COMEBACK).flat()];

describe('la guía', () => {
  it('cubre cada día de gym y cada articulación', () => {
    for (const f of FOCI) expect(WARMUP[f].length).toBeGreaterThanOrEqual(3);
    for (const j of Object.keys(JOINT)) expect(COMEBACK[j as keyof typeof COMEBACK]?.length, j).toBeGreaterThanOrEqual(2);
  });
  it('sus ejercicios existen en el libro, y todo dice cuánto y cómo', () => {
    for (const s of all) {
      if (s.exercise) expect(catalogItem(s.exercise), s.exercise).toBeTruthy();
      expect(s.name && s.dose && s.how).toBeTruthy();
    }
  });
  it('habla como la app: sin signos de admiración', () => {
    expect(JSON.stringify([all, RECOVERY])).not.toMatch(/[¡!]/);
  });
});

describe('las series de aproximación', () => {
  it('suben hasta cerca de tu peso, en pesos que se pueden poner', () => {
    expect(rampSets(100, 'kg', true)).toEqual([{ weight: 50, reps: 8 }, { weight: 70, reps: 5 }, { weight: 85, reps: 2 }]);
  });
  it('nunca menos que la barra, ni repetidas, ni tu peso de trabajo', () => {
    for (const unit of ['kg', 'lb'] as const)
      for (const barbell of [true, false])
        for (let w = 1; w <= 400; w += 1.5) {
          const sets = rampSets(w, unit, barbell);
          sets.forEach((s, k) => {
            expect(s.weight).toBeLessThan(w);
            if (barbell) expect(s.weight).toBeGreaterThanOrEqual(unit === 'kg' ? 20 : 45);
            if (k) expect(s.weight).toBeGreaterThan(sets[k - 1]!.weight);
          });
        }
    expect(rampSets(20, 'kg', true)).toEqual([]);
    expect(rampSets(Number.NaN, 'kg', true)).toEqual([]);
  });
  it('van en el primer básico con peso', () => {
    const lift = (exercise_id: string, weight?: number) => ({ exercise_id, sets: [{ weight, unit: 'kg' as const }] });
    expect(rampFor([lift('lateral_raise', 10), lift('push_up'), lift('bench_press', 80)])?.exercise_id).toBe('bench_press');
    expect(rampFor([lift('push_up')])).toBeNull();
  });
});
