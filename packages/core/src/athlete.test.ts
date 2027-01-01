import { describe, expect, it } from 'vitest';

import { addDays } from './dates';
import {
  bodyLimitOf,
  currentTrend,
  DIVISIONS,
  divisionById,
  divisionForWeight,
  divisionNow,
  divisionsFor,
  kgIn,
  latestMeasures,
  mergeAthleteDays,
  limitOf,
  navyBodyFat,
  relativeStrength,
  rulesetOf,
  toKg,
  weeklyRate,
  weighInsOf,
  weightTrend,
  type WeighIn, readBornYear } from './athlete';

/** Pesajes diarios desde `start`, con `kg(i)`. */
const daily = (start: string, n: number, kg: (i: number) => number): WeighIn[] => Array.from({ length: n }, (_, i) => ({ day: addDays(start, i), kg: kg(i) }));

describe('categorías', () => {
  it('ids únicos, sin acentos y permanentes', () => {
    const ids = DIVISIONS.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => /^[a-z_]+$/.test(id))).toBe(true);
    expect(divisionById('gi_m_medio')?.limit_kg).toBe(82.3);
    expect(divisionById('gi_m_pesadisimo')?.limit_kg).toBeNull();
    expect(divisionById('mma_welter')?.limit_kg).toBe(77.1);
  });

  it('cada lista va de menos a más y solo la última es sin límite', () => {
    for (const r of ['gi', 'nogi'] as const)
      for (const s of ['male', 'female'] as const) {
        const list = divisionsFor(s, r);
        const limits = list.map((d) => d.limit_kg ?? Infinity);
        expect(limits).toEqual([...limits].sort((a, b) => a - b));
        expect(list.filter((d) => d.limit_kg === null)).toHaveLength(1);
      }
  });

  it('con kimono, el cuerpo tiene que dar el límite menos el kimono', () => {
    expect(bodyLimitOf({ division: 'gi_m_ligero', custom_limit_kg: null })).toBe(74);
    expect(bodyLimitOf({ division: 'nogi_m_ligero', custom_limit_kg: null })).toBe(73.5);
    expect(limitOf({ division: 'custom', custom_limit_kg: 80 })).toBe(80);
    expect(bodyLimitOf({ division: null, custom_limit_kg: null })).toBeNull();
  });

  it('en qué categoría caes', () => {
    expect(divisionForWeight(74, 'male', 'gi')?.name).toBe('Ligero');
    expect(divisionForWeight(74.5, 'male', 'gi')?.name).toBe('Medio');
    expect(divisionForWeight(70, null, 'mma')?.name).toBe('Ligero');
    expect(divisionForWeight(130, 'male', 'nogi')?.name).toBe('Pesadísimo');
  });
});

describe('la tendencia del peso', () => {
  it('un día alto no la mueve mucho', () => {
    const t = weightTrend([...daily('2026-11-01', 10, () => 80), { day: '2026-11-11', kg: 83 }], '2026-11-11');
    expect(currentTrend(t)).toBeCloseTo(80.3, 2);
  });

  it('los días sin pesaje se queda igual y llega hasta hoy', () => {
    const t = weightTrend([{ day: '2026-11-01', kg: 80 }], '2026-11-04');
    expect(t.map((p) => p.trend)).toEqual([80, 80, 80, 80]);
    expect(t.map((p) => p.kg)).toEqual([80, null, null, null]);
  });

  it('ignora lo que no puede ser y lo que aún no pasa', () => {
    expect(weightTrend([{ day: '2026-11-01', kg: 8 }], '2026-11-02')).toEqual([]);
    expect(weightTrend([{ day: '2026-12-01', kg: 80 }], '2026-11-02')).toEqual([]);
  });

  it('cuánto baja por semana; con pocos datos, no se sabe', () => {
    const t = weightTrend(daily('2026-10-01', 40, (i) => 82 - i * 0.1), '2026-11-09');
    expect(weeklyRate(t)).toBeLessThan(-0.5);
    expect(weeklyRate(t)).toBeGreaterThan(-0.8);
    expect(weeklyRate(weightTrend(daily('2026-11-01', 3, () => 80), '2026-11-03'))).toBeNull();
  });
});

describe('lo demás', () => {
  it('grasa con la cuenta de la Marina, solo con todas las medidas', () => {
    const m = navyBodyFat('male', { height_cm: 178, neck_cm: 38, waist_cm: 84 });
    expect(m).toBeGreaterThan(12);
    expect(m).toBeLessThan(18);
    expect(navyBodyFat('female', { height_cm: 165, neck_cm: 32, waist_cm: 70 })).toBeNull();
    expect(navyBodyFat('female', { height_cm: 165, neck_cm: 32, waist_cm: 70, hips_cm: 96 })).toBeGreaterThan(20);
    expect(navyBodyFat(null, { height_cm: 178, neck_cm: 38, waist_cm: 84 })).toBeNull();
  });

  it('la última medida de cada cosa', () => {
    const last = latestMeasures([
      { day: '2026-11-02', body: { waist_cm: 84 } },
      { day: '2026-11-01', body: { waist_cm: 86, arm_cm: 36 } },
    ]);
    expect(last.waist_cm).toEqual({ day: '2026-11-02', value: 84 });
    expect(last.arm_cm).toEqual({ day: '2026-11-01', value: 36 });
  });

  it('kilos y libras', () => {
    expect(kgIn(80, 'lb')).toBe(176.4);
    expect(toKg(176.4, 'lb')).toBeCloseTo(80, 1);
  });
});

describe('tus días: teléfono y nube', () => {
  const day = (d: string, at: string, kg: number) => ({ day: d, body: { weight_kg: kg }, food: {}, updated_at: at });

  it('gana lo más nuevo; lo que espera en el buzón es del teléfono', () => {
    const phone = [day('2026-12-01', '2026-12-01T08:00:00Z', 80), day('2026-12-02', '2026-12-02T09:00:00Z', 79.8)];
    const cloud = [day('2026-12-01', '2026-12-01T10:00:00Z', 80.2), day('2026-12-02', '2026-12-02T10:00:00Z', 79.5)];
    const { days, push } = mergeAthleteDays(phone, cloud, new Set(['2026-12-02']));
    expect(days.map((d) => d.body.weight_kg)).toEqual([80.2, 79.8]);
    expect(push).toEqual([]);
  });

  it('lo que solo está aquí y no espera se sube otra vez; lo de la nube llega', () => {
    const { days, push } = mergeAthleteDays([day('2026-12-03', '2026-12-03T08:00:00Z', 79)], [day('2026-12-01', '2026-12-01T08:00:00Z', 80)], new Set());
    expect(days.map((d) => d.day)).toEqual(['2026-12-01', '2026-12-03']);
    expect(push.map((d) => d.day)).toEqual(['2026-12-03']);
    expect(weighInsOf(days)).toEqual([
      { day: '2026-12-01', kg: 80 },
      { day: '2026-12-03', kg: 79 },
    ]);
  });
});

describe('fuerza por tu peso', () => {
  it('el 1RM entre tu tendencia, con un decimal', () => {
    expect(relativeStrength(120, 80)).toBe(1.5);
    expect(relativeStrength(100, 76)).toBe(1.3);
  });
  it('sin récord o sin peso: nada', () => {
    expect(relativeStrength(null, 80)).toBeNull();
    expect(relativeStrength(100, null)).toBeNull();
    expect(relativeStrength(100, 5)).toBeNull();
  });
});

describe('límite propio y la categoría de hoy', () => {
  it('un límite propio con kimono también resta el kimono', () => {
    expect(bodyLimitOf({ division: 'custom', custom_limit_kg: 80, custom_ruleset: 'gi' })).toBe(78);
    expect(bodyLimitOf({ division: 'custom', custom_limit_kg: 80, custom_ruleset: 'nogi' })).toBe(80);
    expect(rulesetOf({ division: 'custom', custom_ruleset: 'mma' })).toBe('mma');
    expect(rulesetOf({ division: 'gi_m_ligero' })).toBe('gi');
    expect(rulesetOf({ division: null })).toBeNull();
  });
  it('en qué categoría caes con tu tendencia', () => {
    expect(divisionNow({ division: 'gi_m_ligero', sex: 'male' }, 75)?.name).toBe('Medio');
    expect(divisionNow({ division: 'gi_m_ligero', sex: 'male' }, 73)?.name).toBe('Ligero');
    expect(divisionNow({ division: 'gi_m_ligero', sex: 'male' }, null)).toBeNull();
    expect(divisionNow({ division: 'custom', custom_ruleset: 'gi', sex: 'male' }, 75)).toBeNull();
  });
});

describe('juntar días: lo viejo no se vuelve a subir', () => {
  it('un día del teléfono anterior a la ventana leída no se sube', () => {
    const old = { day: '2025-01-01', body: { weight_kg: 80 }, food: {}, updated_at: '2025-01-01T08:00:00Z' };
    const fresh = { day: '2026-12-01', body: { weight_kg: 79 }, food: {}, updated_at: '2026-12-01T08:00:00Z' };
    const { push } = mergeAthleteDays([old, fresh], [], new Set(), '2025-11-01');
    expect(push.map((d) => d.day)).toEqual(['2026-12-01']);
  });
});

describe('en qué año naciste', () => {
  const read = (x: string | number | null) => readBornYear(x, '2026-12-26');
  // Con 18 de mínimo (decisión 0097) no hay menores: quien aún no asegura los 18 no entra.
  it.each([['2007', 'adult'], ['2008', 'young'], ['2012', 'young'], ['2026', 'young'], ['1950', 'adult'], [1998, 'adult'], [' 1998 ', 'adult']] as const)('%s: %s', (x, what) => expect(read(x)).toBe(what));
  // El camino del permiso de quien cuida se sigue probando: es el que vuelve si la edad mínima baja a 13.
  it.each([['2007', 'adult'], ['2008', 'minor'], ['2012', 'minor'], ['2013', 'young']] as const)('con 13 de mínimo, %s: %s', (x, what) =>
    expect(readBornYear(x, '2026-12-26', 13)).toBe(what));
  it.each(['', null, '98', '19988', '2027', '1900', 'mil', '19.8'])('%s no es un año', (x) => expect(read(x)).toBe('empty'));
});
