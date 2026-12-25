import type { Joint } from '@rolar/catalog';
import { describe, expect, it } from 'vitest';

import { catalogItem, FOCI, JOINT } from './body';
import { COMEBACK, guideMinutes, guidePhases, guideWithout, MAT_WARMUP, rampFor, rampSets, RECOVERY, STRETCHES, stretchesFor, WARMUP, warmupFor } from './guide';
import type { Pain } from './health';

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

describe('con lo que te duele', () => {
  const hurts = (...joints: Joint[]): Pain[] => joints.map((joint) => ({ joint, level: 2, since: '2026-11-10' }));
  const DAYS = [...FOCI, 'bjj'] as const;

  it('nada carga la zona que duele, y siempre queda qué hacer', () => {
    for (const j of Object.keys(JOINT) as Joint[])
      for (const d of DAYS) {
        const warm = warmupFor(d, hurts(j));
        const stretch = stretchesFor(d, hurts(j));
        for (const s of [...warm, ...stretch]) expect(s.joints ?? [], `${j}, ${d}: ${s.name}`).not.toContain(j);
        expect(warm.length, `calentar, ${j}, ${d}`).toBeGreaterThanOrEqual(3);
        expect(stretch.length, `estirar, ${j}, ${d}`).toBeGreaterThanOrEqual(3);
        expect(new Set(warm.map((s) => s.name)).size).toBe(warm.length);
        for (const s of [...warm, ...stretch]) expect(s.art, s.name).toBeTruthy();
      }
  });
  it('con una molestia, o sin dolor, va completa', () => {
    expect(warmupFor('push', [{ joint: 'shoulder', level: 1, since: '2026-11-10' }])).toBe(WARMUP.push);
    expect(guideWithout([])).toBeNull();
  });
  it('con la rodilla no manda trotar, y antes de rolar manda avisar', () => {
    const mat = warmupFor('bjj', hurts('knee'));
    expect(mat[0]!.how).toContain('Sin saltar');
    expect(mat.at(-1)!.how).toContain('Dile a tu compañero');
    expect(guideWithout(hurts('shoulder', 'knee'))).toBe('Sin lo que carga el hombro ni la rodilla.');
  });
  it('cada paso dice qué carga, menos entrar en calor y la primera rola', () => {
    for (const s of [...Object.values(WARMUP).flat(), ...MAT_WARMUP, ...STRETCHES]) if (s.art !== 'cardio' && s.art !== 'roll') expect(s.joints?.length, s.name).toBeGreaterThan(0);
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

describe('el paso a paso', () => {
  it('calentar y estirar traen dibujo en cada paso, y cada día tiene los suyos', () => {
    for (const d of [...FOCI, 'bjj'] as const) {
      expect(warmupFor(d).every((s) => s.art), d).toBe(true);
      expect(stretchesFor(d).length, d).toBeGreaterThanOrEqual(3);
      expect(stretchesFor(d).every((s) => s.art), d).toBe(true);
    }
    expect(stretchesFor(null)).toBe(STRETCHES);
  });
  it('el reloj dice lo mismo que el texto', () => {
    for (const s of all.filter((x) => x.seconds)) {
      expect(s.dose, s.name).toContain(s.seconds! >= 60 ? String(s.seconds! / 60) : `${s.seconds} s`);
      expect(s.dose.includes('por lado'), s.name).toBe(!!s.sides);
      expect(s.dose.includes('2 veces'), s.name).toBe(s.times === 2);
    }
  });
  it('va lado y lado, y luego la segunda vez', () => {
    expect(guidePhases([STRETCHES[0]!]).map((p) => p.label)).toEqual(['Un lado · 1 de 2', 'El otro lado · 1 de 2', 'Un lado · 2 de 2', 'El otro lado · 2 de 2']);
    expect(guidePhases([WARMUP.push[1]!])).toEqual([{ step: WARMUP.push[1], label: '', seconds: null }]);
    expect(guideMinutes(stretchesFor('legs'))).toBe(8);
  });
});
