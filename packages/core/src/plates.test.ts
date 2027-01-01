import { describe, expect, it } from 'vitest';

import { barPlates, plateTone, PLATES, plateLoad, platesFor, platesLine, plateStacks } from './plates';

describe('discos', () => {
  it('arma el peso con los discos más grandes primero', () => {
    expect(platesFor(100, 'kg')).toEqual({ side: [25, 15], left: 0 });
    expect(platesFor(82.5, 'kg')).toEqual({ side: [25, 5, 1.25], left: 0 });
    expect(platesFor(135, 'lb')).toEqual({ side: [45], left: 0 });
    expect(platesFor(225, 'lb')).toEqual({ side: [45, 45], left: 0 });
  });
  it('dice lo que no se puede armar', () => {
    expect(platesFor(81, 'kg')).toEqual({ side: [25, 5], left: 1 });
  });
  it('menos que la barra no aplica', () => {
    expect(platesFor(15, 'kg')).toBeNull();
    expect(platesLine(15, 'kg')).toBe('');
    expect(platesLine(undefined, 'kg')).toBe('');
  });
  it('lo dice en una línea', () => {
    expect(platesLine(20, 'kg')).toBe('Solo la barra.');
    expect(platesLine(82.5, 'kg')).toBe('Por lado: 25 + 5 + 1.25.');
    expect(platesLine(81, 'kg')).toBe('Por lado: 25 + 5. Sobran 1 kg que no se arman con discos.');
  });
});

describe('con tu barra y tus discos', () => {
  it('sin discos de 25 ni de 1,25', () => {
    expect(platesLine(100, 'kg', { plates: [20, 10, 5, 2.5] })).toBe('Por lado: 20 + 20.');
    // Sin discos de 1,25 por lado, 72,5 no se arma exacto: se dice cuánto falta.
    expect(platesLine(72.5, 'kg', { plates: [5, 20, 10, 2.5] })).toBe('Por lado: 20 + 5. Sobran 2.5 kg que no se arman con discos.');
  });
  it('con una barra de 15', () => {
    expect(platesLine(15, 'kg', { bar: 15 })).toBe('Solo la barra.');
    expect(platesLine(65, 'kg', { bar: 15 })).toBe('Por lado: 25.');
  });
});

describe('para dibujarlos', () => {
  it('sale de la misma cuenta que el texto, aunque tus discos estén en desorden', () => {
    const gear = { plates: [5, 20, 10, 2.5] };
    expect(plateLoad(72.5, 'kg', gear)).toEqual({ side: [20, 5], left: 2.5 });
    expect(platesLine(72.5, 'kg', gear)).toContain('20 + 5');
    expect(plateLoad(undefined, 'kg')).toBeNull();
    expect(plateLoad(10, 'lb')).toBeNull();
  });
  it('junta los iguales', () => {
    expect(plateStacks(plateLoad(225, 'lb')!)).toEqual({ stacks: [{ plate: 45, n: 2 }], each: true });
    expect(plateStacks(plateLoad(20, 'kg')!)).toEqual({ stacks: [], each: true });
  });
  it('con demasiados, uno por peso y cuántos son', () => {
    expect(plateStacks(plateLoad(200, 'kg', { plates: [2.5] })!)).toEqual({ stacks: [{ plate: 2.5, n: 36 }], each: false });
  });
});

describe('los discos de una serie', () => {
  const set = { reps: 8, weight: 70, unit: 'kg' as const };
  it('solo en lo que va en barra y con el peso total', () => {
    expect(barPlates(set, 'bench_press')?.line).toBe('Por lado: 25.');
    expect(barPlates(set, 'dumbbell_bench_press')).toBeNull();
    expect(barPlates({ ...set, per_side: true }, 'bench_press')).toBeNull();
    expect(barPlates({ reps: 8 }, 'bench_press')).toBeNull();
    expect(barPlates({ ...set, weight: 10 }, 'bench_press')).toBeNull();
    expect(barPlates(undefined, 'bench_press')).toBeNull();
  });
  it('con tu barra y tus discos', () => {
    expect(barPlates(set, 'bench_press', { kg: { bar: 15, plates: [2.5, 20, 5] } })?.load).toEqual({ side: [20, 5, 2.5], left: 0 });
  });
});

it('los cuatro discos más pesados llevan cada uno su color', () => {
  for (const unit of ['kg', 'lb'] as const) {
    expect(PLATES[unit].slice(0, 4).map((p) => plateTone(p, unit))).toEqual([0, 1, 2, 3]);
    expect(PLATES[unit].slice(4).every((p) => plateTone(p, unit) === 4)).toBe(true);
  }
});
