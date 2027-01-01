// El rango de repeticiones no se encoge al subir de peso (decisión 0077).
import type { GymSet } from '@rolar/catalog';
import { describe, expect, it } from 'vitest';

import { entrenar } from './atletas';
import { addDays } from './dates';
import { planWith } from './routine';
import { rangeOf } from './training';

const sets = (reps: number, weight: number, n = 3): GymSet[] => Array.from({ length: n }, () => ({ reps, weight, unit: 'kg' as const }));
/** Lo más nuevo primero, una vez por semana. */
const was = (...xs: [number, number][]) => xs.map(([r, w], k) => ({ date: addDays('2026-12-20', -7 * k), sets: sets(r, w) }));

describe('el rango que vienes siguiendo', () => {
  it('después de subir de 12, sigue siendo de 8 a 12', () => expect(rangeOf(was([8, 42], [12, 40]), 'lateral_raise')).toEqual([8, 12]));
  it('lo que ya se había encogido se recupera', () => expect(rangeOf(was([6, 44], [8, 42], [12, 40]), 'lateral_raise')).toEqual([8, 12]));
  it('repetir el mismo peso entre medio no lo pierde', () => expect(rangeOf(was([9, 42], [8, 42], [12, 40]), 'lateral_raise')).toEqual([8, 12]));
  it('una sesión con pesos mezclados en medio no lo corta', () => {
    const mixed = { date: '2026-12-10', sets: [...sets(8, 42, 2), ...sets(8, 40, 1)] };
    expect(rangeOf([{ date: '2026-12-20', sets: sets(8, 42) }, mixed, { date: '2026-12-06', sets: sets(8, 42) }, { date: '2026-12-01', sets: sets(12, 40) }], 'lateral_raise')).toEqual([8, 12]);
  });
  it('bajar por estancado tampoco', () => expect(rangeOf(was([8, 54], [10, 60], [10, 60]), 'bench_press')).toEqual([8, 12]));
  it('fuerza: 5 por 5 sigue de 3 a 5', () => expect(rangeOf(was([5, 105], [5, 100]), 'back_squat')).toEqual([3, 5]));
  it('cambiar a propósito se respeta', () => expect(rangeOf(was([5, 80], [12, 60]), 'bench_press')).toEqual([3, 5]));
  it('después de más de cuatro semanas, manda lo nuevo', () => expect(rangeOf([{ date: '2026-12-20', sets: sets(8, 42) }, { date: '2026-11-01', sets: sets(12, 40) }], 'lateral_raise')).toEqual([6, 8]));
  it('sin peso o con pesos distintos no se adivina', () => {
    expect(rangeOf([{ date: '2026-12-20', sets: [{ reps: 10 }] }], 'push_up')).toBeNull();
    expect(rangeOf([], 'bench_press')).toBeNull();
  });
});

it('en tu rutina manda lo que escribiste: con 3 de 12 nunca te pide 6', () => {
  const history = [{ type: 'gym' as const, at: '2026-12-18T18:00:00Z', exercises: [{ exercise_id: 'leg_extension', sets: sets(8, 42.5) }] }];
  const plan = planWith({ history, intensity: 'train', pains: [], today: '2026-12-21' })('leg_extension', Array(3).fill({ reps: 12 }));
  expect(plan.progression).toBeNull();
});

it('en diez semanas, ningún ejercicio pide menos reps al subir que la primera vez que subió', () => {
  for (const tapete of [[], [2, 4], [1, 2, 3, 4, 5, 6]]) {
    const low = new Map<string, number>();
    let ups = 0;
    for (const day of entrenar({ nombre: 'x', gym: [1, 3, 5], tapete, clase: 'mixed' }, 10)) {
      for (const { exercise_id: id, progression: p } of day.rutina?.exercises ?? []) {
        const reps = p?.kind === 'up' && !p.to && !p.rep && p.sets[0]?.weight ? p.sets[0].reps! : null;
        if (reps === null) continue;
        ups++;
        expect(reps, `${id}, semana ${day.semana}`).toBeGreaterThanOrEqual(low.get(id) ?? 0);
        low.set(id, Math.max(reps, low.get(id) ?? 0));
      }
    }
    expect(ups).toBeGreaterThan(0);
  }
});
