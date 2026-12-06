import { describe, expect, it } from 'vitest';

import { addDays } from './dates';
import { EMPTY_ATHLETE, weightTrend, type AthleteProfile } from './athlete';
import { dayEnergy, dayTargets, foodDayName, foodLogged, trainingFor, learnedEnergy, macrosOf, portionsFor, restingEnergy, waterGlasses, type FoodEntry } from './nutrition';

const ME: AthleteProfile = { ...EMPTY_ATHLETE, height_cm: 178, born_year: 1996, sex: 'male' };
const TODAY = '2026-12-06';

describe('lo que gastas', () => {
  it('Mifflin-St Jeor con tus datos; sin ellos, 22 kcal por kilo', () => {
    // 10·80 + 6.25·178 − 5·30 + 5
    expect(restingEnergy(80, ME, TODAY)).toBe(1768);
    expect(restingEnergy(80, EMPTY_ATHLETE, TODAY)).toBe(1760);
  });

  it('el jiu jitsu gasta más que el gym, y el descanso menos', () => {
    const rest = dayEnergy(80, ME, TODAY, []);
    const gym = dayEnergy(80, ME, TODAY, [{ kind: 'gym', minutes: 60 }]);
    const bjj = dayEnergy(80, ME, TODAY, [{ kind: 'bjj', minutes: 90 }]);
    expect(rest).toBeLessThan(gym);
    expect(gym).toBeLessThan(bjj);
    expect(bjj - rest).toBe(720);
  });
});

describe('lo que toca comer', () => {
  it('más en día de jiu jitsu que en descanso; la proteína no cambia', () => {
    const rest = dayTargets({ kg: 80, profile: ME, today: TODAY, training: [] });
    const bjj = dayTargets({ kg: 80, profile: ME, today: TODAY, training: [{ kind: 'bjj', minutes: 90 }] });
    expect(bjj.kcal).toBeGreaterThan(rest.kcal);
    expect(bjj.carbs).toBeGreaterThan(rest.carbs);
    expect(bjj.protein).toBe(rest.protein);
    expect(rest.protein).toBe(160);
  });

  it('bajar quita energía y sube la proteína; nunca menos que el reposo', () => {
    const keep = dayTargets({ kg: 80, profile: ME, today: TODAY, training: [] });
    const lose = dayTargets({ kg: 80, profile: ME, today: TODAY, training: [], goal: 'lose' });
    expect(lose.kcal).toBeLessThan(keep.kcal);
    expect(lose.protein).toBe(176);
    expect(dayTargets({ kg: 80, profile: ME, today: TODAY, training: [], kcal: 900 }).kcal).toBe(1770);
  });

  it('las porciones dan más o menos lo que toca', () => {
    for (const training of [[], [{ kind: 'bjj' as const, minutes: 90 }], [{ kind: 'gym' as const, minutes: 60 }]]) {
      const t = dayTargets({ kg: 80, profile: ME, today: TODAY, training });
      const got = macrosOf(portionsFor(t));
      expect(Math.abs(got.kcal - t.kcal) / t.kcal).toBeLessThan(0.08);
      expect(Math.abs(got.protein - t.protein)).toBeLessThanOrEqual(7);
    }
  });

  it('agua: más con entreno', () => {
    expect(waterGlasses(80, [])).toBe(11);
    expect(waterGlasses(80, [{ kind: 'bjj', minutes: 90 }])).toBe(14);
  });
});

describe('lo que de verdad gastas', () => {
  const food: FoodEntry = { portions: { proteina: 10, cereales: 10, verduras: 4, frutas: 2, grasas: 5 } };
  const kcal = macrosOf(food.portions).kcal;

  it('si comes lo mismo y tu peso no se mueve, eso gastas', () => {
    const days = Array.from({ length: 21 }, (_, i) => ({ day: addDays('2026-11-16', i), food }));
    const trend = weightTrend(days.map((d) => ({ day: d.day, kg: 80 })), TODAY);
    expect(learnedEnergy(days, trend, TODAY)).toBe(Math.round(kcal / 10) * 10);
  });

  it('si bajas, gastas más de lo que comes', () => {
    const days = Array.from({ length: 21 }, (_, i) => ({ day: addDays('2026-11-16', i), food }));
    const trend = weightTrend(days.map((d, i) => ({ day: d.day, kg: 80 - i * 0.07 })), TODAY);
    expect(learnedEnergy(days, trend, TODAY)!).toBeGreaterThan(kcal + 200);
  });

  it('con menos de 14 días de comida, no se sabe', () => {
    const days = Array.from({ length: 10 }, (_, i) => ({ day: addDays('2026-11-27', i), food }));
    const trend = weightTrend(days.map((d) => ({ day: d.day, kg: 80 })), TODAY);
    expect(learnedEnergy(days, trend, TODAY)).toBeNull();
    expect(foodLogged({ portions: { proteina: 2 } })).toBe(false);
  });
});

describe('qué entrenas el día', () => {
  const dateOf = (at: string) => at.slice(0, 10);
  it('lo que anotaste manda; si no, lo que te toca', () => {
    const base = { day: '2026-12-07', dateOf, gymDays: [1, 3, 5], gymMinutes: 45 };
    expect(trainingFor({ ...base, activities: [], matDay: false })).toEqual([{ kind: 'gym', minutes: 45 }]);
    expect(trainingFor({ ...base, activities: [], matDay: true })).toEqual([
      { kind: 'bjj', minutes: 90 },
      { kind: 'gym', minutes: 45 },
    ]);
    expect(trainingFor({ ...base, activities: [{ type: 'bjj', at: '2026-12-07T20:00:00Z', minutes: 75 }], matDay: true })).toEqual([{ kind: 'bjj', minutes: 75 }]);
    expect(trainingFor({ ...base, day: '2026-12-06', activities: [], matDay: false })).toEqual([]);
    expect(foodDayName([])).toBe('Descanso');
    expect(foodDayName([{ kind: 'bjj', minutes: 90 }])).toBe('Día de jiu jitsu');
  });
});
