import { describe, expect, it } from 'vitest';

import { coachPlan, readByRules } from './coach';
import { addDays } from './dates';
import { recommend, type DayContext } from './recommend';
import { saysSick, sickLines, sickPhase } from './sick';
import { gym, NOW, sets, TODAY } from './test-helpers';

const ctx = (over: Partial<DayContext> = {}): DayContext => ({ now: NOW, today: TODAY, activities: [], nextBjj: null, energy: null, pains: [], ...over });
const ago = (n: number) => addDays(TODAY, -n);
const PRESS = (n: number) => gym(n, [['bench_press', sets(3, 8)]]);

describe('cuando te enfermas', () => {
  it('ni gym ni tapete, aunque hoy haya clase, y dice cuándo ir al médico', () => {
    const out = recommend(ctx({ sick: { since: TODAY, until: null }, nextBjj: { date: TODAY, kind: 'sparring' }, energy: 'high' }));
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ kind: 'rest', focus: null });
    expect(out[0]!.reasons.join(' ')).toContain('médico');
    expect(sickLines(8)[1]).toBe('Llevas 8 días así: que te vea un médico.');
    // El entrenador no se cae con una sola opción.
    expect(coachPlan(ctx({ sick: { since: TODAY, until: null } }), readByRules('tengo 30 minutos', TODAY)).options[0]!.kind).toBe('rest');
  });
  it('al volver, suave: una sesión tras un par de días, dos tras casi una semana, tres si fue más', () => {
    const back = (days: number, done: number) =>
      sickPhase({ since: ago(5 + days - 1), until: ago(5) }, Array.from({ length: done }, (_, k) => PRESS(k + 1)), TODAY);
    expect([back(2, 0), back(2, 1)].map((p) => p?.phase)).toEqual(['back', undefined]);
    expect([back(5, 1), back(5, 2)].map((p) => p?.phase)).toEqual(['back', undefined]);
    expect([back(9, 2), back(9, 3)].map((p) => p?.phase)).toEqual(['back', undefined]);
    const out = recommend(ctx({ sick: { since: ago(4), until: ago(1) }, activities: [PRESS(8)] }));
    for (const o of out.filter((x) => x.focus)) {
      expect(o.kind).toBe('light');
      expect(o.grow).toBeUndefined();
      expect(o.reasons.join(' ')).toContain('Vienes de enfermarte');
    }
  });
  it('dos semanas después ya no se habla de eso', () => {
    expect(sickPhase({ since: ago(20), until: ago(15) }, [], TODAY)).toBeNull();
    expect(sickPhase(null, [], TODAY)).toBeNull();
  });
  it('entiende que te enfermaste, y no cuando ya pasó', () => {
    for (const t of ['me enfermé', 'Ando enferma y mañana hay clase', 'tengo gripa', 'amanecí con fiebre', 'estoy medio enfermo']) expect(saysSick(t), t).toBe(true);
    for (const t of ['ya no estoy enfermo', 'no tengo fiebre', 'estuve con gripa la semana pasada', 'vengo cansado', 'me duele la rodilla']) expect(saysSick(t), t).toBe(false);
  });
});
