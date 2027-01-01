import { describe, expect, it } from 'vitest';

import { addDays } from './dates';
import { bodyLimitOf, EMPTY_ATHLETE, lastBornYear, weightTrend, type AthleteProfile } from './athlete';
import { divisionAbove, foodPlan, weighInLines, weighInPlan } from './weigh-in';

const TODAY = '2026-12-06';
const flat = (kg: number, n = 21) => weightTrend(Array.from({ length: n }, (_, i) => ({ day: addDays(TODAY, i - n + 1), kg })), TODAY);
const ME: AthleteProfile = { ...EMPTY_ATHLETE, height_cm: 178, born_year: 1996, sex: 'male', division: 'gi_m_ligero' };
const plan = (trendKg: number, daysAhead: number, profile = ME) =>
  weighInPlan({ profile, trend: flat(trendKg), tournamentOn: addDays(TODAY, daysAhead), today: TODAY, energy: 2800 });

describe('llegar a tu peso', () => {
  it('sin torneo, sin categoría o sin pesajes: nada', () => {
    expect(weighInPlan({ profile: ME, trend: flat(76), tournamentOn: null, today: TODAY, energy: 2800 })).toBeNull();
    expect(plan(76, 30, { ...ME, division: null })).toBeNull();
    expect(plan(76, 30, { ...ME, division: 'gi_m_pesadisimo' })).toBeNull();
    expect(weighInPlan({ profile: ME, trend: [], tournamentOn: addDays(TODAY, 30), today: TODAY, energy: 2800 })).toBeNull();
  });

  it('ligero con kimono es 76: el cuerpo tiene que dar 74', () => {
    expect(plan(73.5, 30)!.status).toBe('made');
    expect(plan(73.5, 30)!.deficit).toBe(0);
  });

  it('poco por bajar y tiempo de sobra: tranquilo, con un déficit moderado', () => {
    const p = plan(76, 63)!;
    expect(p.status).toBe('easy');
    expect(p.toLose).toBe(2);
    expect(p.weeklyNeeded).toBe(0.3);
    // 2 kg en 8 semanas: 0.25 por semana, sin redondear a 0.3.
    expect(p.deficit).toBe(280);
  });

  it('más de 1 % por semana no se planea: dice la categoría de arriba', () => {
    const p = plan(80, 28)!;
    expect(p.status).toBe('unsafe');
    expect(p.deficit).toBe(0);
    expect(p.above?.name).toBe('Medio');
  });

  it('la última semana ya no se baja', () => {
    const p = plan(75, 5)!;
    expect(p.status).toBe('late');
    expect(weighInLines(p, { unit: 'kg', tournamentOn: addDays(TODAY, 5), today: TODAY, ruleset: 'gi' }).join(' ')).toMatch(/no recortes agua/);
  });

  it('el déficit nunca pasa del 25 % de lo que gastas', () => {
    const p = weighInPlan({ profile: ME, trend: flat(76.6), tournamentOn: addDays(TODAY, 35), today: TODAY, energy: 2000 })!;
    expect(p.status).toBe('tight');
    expect(p.deficit).toBe(500);
  });

  it('las líneas, cortas y con la unidad que usas', () => {
    const p = plan(76, 63)!;
    const lines = weighInLines(p, { unit: 'lb', tournamentOn: addDays(TODAY, 63), today: TODAY, ruleset: 'gi' });
    expect(lines[0]).toMatch(/^Te faltan 4\.4 lb/);
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(lines.join(' ')).not.toMatch(/[¡!]/);
  });

  it('la categoría de arriba; la última no tiene', () => {
    expect(divisionAbove({ division: 'mma_ligero', sex: null })?.name).toBe('Wélter');
    expect(divisionAbove({ division: 'gi_m_pesadisimo', sex: 'male' })).toBeNull();
    expect(divisionAbove({ division: 'custom', sex: 'male' })).toBeNull();
  });
});

describe('lo que toca comer (Hoy y Comida)', () => {
  const bjj = [{ kind: 'bjj' as const, minutes: 90 }];
  it('sin pesajes no hay cuenta', () => {
    expect(foodPlan({ profile: ME, trend: [], today: TODAY, training: bjj, tournamentOn: null })).toBeNull();
  });
  it('sin torneo: tu meta, y más en día de jiu jitsu que en descanso', () => {
    const tapete = foodPlan({ profile: ME, trend: flat(76), today: TODAY, training: bjj, tournamentOn: null })!;
    const descanso = foodPlan({ profile: ME, trend: flat(76), today: TODAY, training: [], tournamentOn: null })!;
    expect(tapete.camp).toBeNull();
    expect(tapete.targets.kcal).toBeGreaterThan(descanso.targets.kcal);
  });
  it('en campamento con kilos por bajar: menos que mantener, nunca menos que el reposo', () => {
    const keep = foodPlan({ profile: { ...ME, division: null }, trend: flat(76), today: TODAY, training: bjj, tournamentOn: null })!;
    const camp = foodPlan({ profile: ME, trend: flat(76), today: TODAY, training: bjj, tournamentOn: addDays(TODAY, 63) })!;
    expect(camp.camp?.status).toBe('easy');
    expect(camp.targets.kcal).toBeLessThan(keep.targets.kcal);
    expect(camp.targets.protein).toBeGreaterThanOrEqual(keep.targets.protein);
  });
  it('si ya das el peso: mantener', () => {
    const p = foodPlan({ profile: { ...ME, weight_goal: 'lose' }, trend: flat(73), today: TODAY, training: bjj, tournamentOn: addDays(TODAY, 30) })!;
    expect(p.camp?.status).toBe('made');
    const keep = foodPlan({ profile: { ...ME, division: null, weight_goal: 'keep' }, trend: flat(73), today: TODAY, training: bjj, tournamentOn: null })!;
    expect(p.targets.kcal).toBe(keep.targets.kcal);
  });
});

describe('un menor de edad no baja de peso para competir (decisión 0075)', () => {
  const born = (age: number) => ({ ...ME, born_year: 2026 - age, height_cm: 170 });
  const training = [{ kind: 'bjj' as const, minutes: 90 }];

  it.each([13, 14, 17, 18])('a los %i, sin déficit: se le dice la categoría de arriba', (age) => {
    const p = plan(76, 63, born(age))!;
    expect(p).toMatchObject({ status: 'minor', deficit: 0 });
    const lines = weighInLines(p, { unit: 'kg', tournamentOn: addDays(TODAY, 63), today: TODAY, ruleset: 'gi' }).join(' ');
    expect(lines).toContain(`Ve en ${p.above!.name.toLowerCase()}`);
    expect(lines).not.toMatch(/por semana|bajar un poco más/);
  });

  it.each([13, 17])('a los %i come lo que gasta, con torneo, con meta de bajar o con las dos', (age) => {
    for (const tournamentOn of [null, addDays(TODAY, 63)])
      for (const weight_goal of ['lose', 'keep'] as const) {
        const args = { trend: flat(76), today: TODAY, training, tournamentOn };
        const keep = foodPlan({ ...args, tournamentOn: null, profile: { ...born(age), weight_goal: 'keep' } })!;
        expect(foodPlan({ ...args, profile: { ...born(age), weight_goal } })!.targets).toEqual(keep.targets);
      }
  });

  it('si le sobran varias categorías, se le dice la que sí da hoy, no la siguiente', () => {
    for (const kg of [76, 82, 88, 95]) {
      const p = plan(kg, 63, born(15))!;
      expect(p.above === null || (bodyLimitOf({ division: p.above.id, custom_limit_kg: null }) ?? Infinity) >= p.trend, `${kg} kg: ${p.above?.name}`).toBe(true);
    }
    expect(plan(76, 63, born(15))!.above!.id).not.toBe(plan(88, 63, born(15))!.above!.id);
  });

  it('un adulto que no llega: la primera a la que sí llega sin riesgo; a días del torneo, la que da hoy', () => {
    for (const [kg, days] of [[80, 28], [90, 28], [100, 40], [88, 5]] as const) {
      const p = plan(kg, days)!;
      const reach = days < 7 ? p.trend : p.trend * (1 - (0.01 * (days - 7)) / 7);
      expect((bodyLimitOf({ division: p.above!.id, custom_limit_kg: null }) ?? Infinity) + 0.1, `${kg} kg a ${days} días: ${p.above!.name}`).toBeGreaterThanOrEqual(reach);
    }
  });

  it('si ya da el peso, nada que decirle de más; y un adulto, como siempre', () => {
    expect(plan(73, 63, born(15))!.status).toBe('made');
    expect(plan(76, 63, born(25))!.status).toBe('easy');
  });

  it('sin saber la edad no se pide comer menos: primero se pregunta', () => {
    const who = { ...ME, born_year: null, weight_goal: 'lose' as const };
    const p = plan(76, 63, who)!;
    expect(p).toMatchObject({ status: 'age', deficit: 0 });
    expect(weighInLines(p, { unit: 'kg', tournamentOn: addDays(TODAY, 63), today: TODAY, ruleset: 'gi' })).toEqual([expect.stringMatching(/año en que naciste/)]);
    const args = { trend: flat(76), today: TODAY, training, tournamentOn: null };
    expect(foodPlan({ ...args, profile: who })!.targets).toEqual(foodPlan({ ...args, profile: { ...who, weight_goal: 'keep' } })!.targets);
  });

  it('el año más reciente que se acepta asegura la edad mínima cumplida', () => {
    expect(lastBornYear('2026-01-01')).toBe(2007);
    expect(lastBornYear('2026-01-01', 13)).toBe(2012);
  });
});
