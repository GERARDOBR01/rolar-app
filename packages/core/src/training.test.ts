import { describe, expect, it } from 'vitest';

import { clock, feelOf, isCompound, progressionFor, repRange, restLeft, restSeconds, stallFor, weightStep, withFeel } from './training';
import { sets } from './test-helpers';

describe('descanso', () => {
  it('más en los básicos, menos en los aislados, el abdomen y un día suave', () => {
    expect(isCompound('back_squat')).toBe(true);
    expect(isCompound('bench_press')).toBe(true);
    expect(isCompound('barbell_curl')).toBe(false);
    expect(isCompound('lateral_raise')).toBe(false);
    expect(restSeconds('back_squat')).toBe(150);
    expect(restSeconds('back_squat', true)).toBe(120);
    expect(restSeconds('barbell_curl')).toBe(90);
    expect(restSeconds('plank')).toBe(60);
  });

  it('un ejercicio propio descansa lo de en medio', () => {
    expect(restSeconds('u_remo_landmine')).toBe(90);
  });

  it('lo que falta, en segundos, y como reloj', () => {
    expect(restLeft(10_500, 0)).toBe(11);
    expect(restLeft(0, 5_000)).toBe(0);
    expect(clock(95)).toBe('1:35');
    expect(clock(0)).toBe('0:00');
    expect(clock(150)).toBe('2:30');
  });
});

describe('cuándo subir el peso', () => {
  it('los rangos de reps', () => {
    expect(repRange(5)).toEqual([3, 5]);
    expect(repRange(8)).toEqual([6, 8]);
    expect(repRange(10)).toEqual([8, 12]);
    expect(repRange(15)).toEqual([12, 15]);
  });

  it('si llegaste a lo alto del rango en todas, sube el peso y vuelve a lo bajo', () => {
    const p = progressionFor(sets(3, 12, 30));
    expect(p?.sets).toEqual([
      { reps: 8, weight: 32.5, unit: 'kg' },
      { reps: 8, weight: 32.5, unit: 'kg' },
      { reps: 8, weight: 32.5, unit: 'kg' },
    ]);
    expect(p?.text).toBe('Llegaste a 12 en todas: sube a 32.5 kg y vuelve a 8.');
  });

  it('en libras sube de 5 en 5 y respeta el peso por lado', () => {
    const p = progressionFor([
      { reps: 8, weight: 50, unit: 'lb', per_side: true },
      { reps: 8, weight: 50, unit: 'lb', per_side: true },
    ]);
    expect(p?.sets[0]).toEqual({ reps: 6, weight: 55, unit: 'lb', per_side: true });
  });

  it('si una serie se quedó corta, todavía no', () => {
    expect(progressionFor([...sets(2, 12, 30), ...sets(1, 10, 30)])).toBeNull();
  });

  it('con pesos distintos, sin peso o vacío, no sugiere nada', () => {
    expect(progressionFor([...sets(1, 8, 80), ...sets(2, 8, 85)])).toBeNull();
    expect(progressionFor(sets(3, 15))).toBeNull();
    expect(progressionFor([])).toBeNull();
  });

  it('el calentamiento no cuenta', () => {
    const p = progressionFor([{ reps: 5, weight: 40, unit: 'kg', set_type: 'warmup' }, ...sets(3, 8, 80)]);
    expect(p?.sets).toHaveLength(3);
    expect(p?.sets[0]).toEqual({ reps: 6, weight: 82.5, unit: 'kg' });
  });
});

describe('cuánto subir, según el ejercicio', () => {
  it('pierna con barra o máquina sube más; mancuerna, a la siguiente; lo demás, el disco chico', () => {
    expect(weightStep('back_squat', 'kg')).toBe(5);
    expect(weightStep('leg_press', 'kg')).toBe(5);
    expect(weightStep('romanian_deadlift', 'lb')).toBe(10);
    expect(weightStep('incline_dumbbell_press', 'kg')).toBe(2);
    expect(weightStep('bench_press', 'kg')).toBe(2.5);
    expect(weightStep('lateral_raise', 'lb')).toBe(5);
    expect(weightStep('no_existe', 'kg')).toBe(2.5);
  });

  it('la sentadilla sube 5 kg al llegar a lo alto del rango', () => {
    const p = progressionFor(sets(3, 5, 100), 'back_squat');
    expect(p?.sets[0]).toEqual({ reps: 3, weight: 105, unit: 'kg' });
    expect(p?.kind).toBe('up');
  });
});

describe('estancado: un paso atrás para seguir', () => {
  it('tres veces con el mismo peso y sin una rep más: baja 10% y vuelve a lo bajo del rango', () => {
    const p = stallFor([sets(3, 6, 80), sets(3, 7, 80).slice(0, 2).concat(sets(1, 4, 80)), sets(3, 6, 80)], 'bench_press');
    expect(p?.kind).toBe('reset');
    expect(p?.sets).toEqual([
      { reps: 6, weight: 72.5, unit: 'kg' },
      { reps: 6, weight: 72.5, unit: 'kg' },
      { reps: 6, weight: 72.5, unit: 'kg' },
    ]);
    expect(p?.text).toBe('Tres veces igual con 80 kg: baja a 72.5 kg y vuelve a subir desde ahí.');
  });

  it('si la última vez hiciste más reps que hace tres, vas avanzando: nada', () => {
    expect(stallFor([sets(3, 7, 80), sets(3, 6, 80), sets(3, 6, 80)], 'bench_press')).toBeNull();
  });

  it('con menos de tres veces, pesos distintos o sin peso: nada', () => {
    expect(stallFor([sets(3, 6, 80), sets(3, 6, 80)], 'bench_press')).toBeNull();
    expect(stallFor([sets(3, 6, 80), sets(3, 6, 77.5), sets(3, 6, 80)], 'bench_press')).toBeNull();
    expect(stallFor([sets(3, 10), sets(3, 10), sets(3, 10)], 'pull_up')).toBeNull();
  });

  it('baja al menos un paso aunque el 10% redondee al mismo peso', () => {
    const p = stallFor([sets(3, 10, 10), sets(3, 10, 10), sets(3, 10, 10)], 'lateral_raise');
    expect(p?.sets[0]?.weight).toBe(8);
  });
});

describe('cómo se sintió (decisión 0036)', () => {
  const up = (n: number, reps: number, weight: number, feel: 'easy' | 'right' | 'limit' | null, id = 'bench_press', before?: Parameters<typeof progressionFor>[2]) =>
    progressionFor(withFeel(sets(n, reps, weight), feel), id, before)?.sets[0]?.weight ?? null;

  it('se guarda en la última serie de trabajo y se lee igual; el esfuerzo dicho también cuenta', () => {
    for (const f of ['easy', 'right', 'limit'] as const) expect(feelOf(withFeel(sets(3, 8, 80), f))).toBe(f);
    expect(withFeel(sets(3, 8, 80), 'easy').map((s) => s.rir)).toEqual([undefined, undefined, 3]);
    expect(feelOf(withFeel(withFeel(sets(3, 8, 80), 'easy'), null))).toBeNull();
    expect(feelOf([{ reps: 8, rpe: 10 }])).toBe('limit');
    expect(feelOf([{ reps: 8, rpe: 7 }])).toBe('easy');
    expect(feelOf(sets(3, 8, 80))).toBeNull();
  });
  it('sin decirlo, o justo, sube como siempre: al llegar a lo alto del rango', () => {
    for (const f of [null, 'right'] as const) {
      expect(up(3, 8, 80, f)).toBe(82.5);
      expect(up(3, 7, 80, f)).toBeNull();
    }
  });
  it('fácil: dos saltos en lo alto del rango, y antes de llegar también sube', () => {
    expect(up(3, 8, 80, 'easy')).toBe(85);
    expect(up(3, 6, 80, 'easy')).toBe(82.5);
    expect(progressionFor(withFeel(sets(3, 7, 80), 'easy'), 'bench_press')!.text).toBe('Se te hizo fácil: sube a 85 kg y busca 6.');
  });
  it('fácil nunca da un salto grande con poco peso', () => {
    // De 10 a 12 kg es 20%: solo si ya llegaste a lo alto del rango.
    expect(up(3, 10, 10, 'easy', 'lateral_raise')).toBeNull();
    expect(up(3, 12, 10, 'easy', 'lateral_raise')).toBe(12);
    for (let w = 5; w <= 200; w += 2.5) for (let r = 3; r <= 15; r++) {
      const next = up(3, r, w, 'easy');
      if (next !== null) expect(next - w).toBeLessThanOrEqual(Math.max(2.5, w * 0.1));
    }
  });
  it('al límite espera una vez, no para siempre', () => {
    expect(up(3, 8, 80, 'limit')).toBeNull();
    expect(up(3, 8, 80, 'limit', 'bench_press', sets(3, 7, 80))).toBeNull();
    expect(up(3, 8, 80, 'limit', 'bench_press', sets(3, 8, 80))).toBe(82.5);
  });
  it('en una serie planeada al fallo, el límite es lo normal: no espera', () => {
    const planned = sets(3, 8, 80).map((s, k) => (k === 2 ? { ...s, to_failure: true } : s));
    expect(progressionFor(withFeel(planned, 'limit'), 'bench_press')!.sets[0]!.weight).toBe(82.5);
  });
});
