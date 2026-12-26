import type { GymExerciseEntry } from '@rolar/catalog';
import { describe, expect, it } from 'vitest';

import { sheetText } from './sheet-weight';

const set = (reps: number, weight?: number, more = {}) => ({ reps, ...(weight ? { weight, unit: 'kg' as const } : {}), ...more });
const ex = (exercise_id: string, sets: object[]) => ({ exercise_id, sets }) as GymExerciseEntry;

describe('el peso aparte en la hoja', () => {
  it('el mismo peso en todas sale una vez y se quita de las líneas', () => {
    const t = sheetText(ex('bench_press', [set(8, 70), set(8, 70), set(8, 70, { to_failure: true })]));
    expect(t.weight).toEqual({ value: '70', unit: 'kg', label: '' });
    expect(t.lines).toEqual(['2 de 8, pesadas', '8, al fallo']);
  });
  it('dice por mano, y en día suave tampoco lo repite', () => {
    const t = sheetText(ex('incline_dumbbell_press', [set(10, 24), set(10, 24)]), true);
    expect(t.weight).toEqual({ value: '24', unit: 'kg', label: 'por mano' });
    expect(t.lines).toEqual(['2 de 10']);
  });
  it('la aproximación conserva su peso', () => {
    const t = sheetText(ex('bench_press', [set(10, 20, { set_type: 'warmup' }), set(8, 70)]));
    expect(t.weight?.value).toBe('70');
    expect(t.lines[0]).toContain('con 20 kg');
    expect(t.lines[1]).toBe('8, pesada');
  });
  it('con pesos distintos, o sin peso, nada cambia', () => {
    const drop = sheetText(ex('bench_press', [set(8, 70), set(8, 50, { set_type: 'drop' })]));
    expect(drop.weight).toBeNull();
    expect(drop.lines[0]).toContain('con 70 kg');
    expect(sheetText(ex('pull_up', [set(8), set(8)])).weight).toBeNull();
  });
});
