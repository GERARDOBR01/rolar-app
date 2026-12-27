import { describe, expect, it } from 'vitest';

import { addDays } from './dates';
import { nextScene, sceneKind, sceneOfDay, type SceneTurn, partOfDay, untilNextPart } from './scene';

describe('nextScene', () => {
  it('la primera vez empieza por la fecha', () => {
    expect(nextScene(null, '2026-12-01', 3)).toEqual({ date: '2026-12-01', index: sceneOfDay('2026-12-01', 3) });
  });

  it('es la misma todo el día', () => {
    const first = nextScene(null, '2026-12-01', 3);
    expect(nextScene(first, '2026-12-01', 3)).toEqual(first);
  });

  it('cada día que sale, la siguiente: lunes, miércoles, viernes y lunes nunca repiten la anterior', () => {
    let last: SceneTurn | null = null;
    const seen: number[] = [];
    for (const day of ['2026-11-30', '2026-12-02', '2026-12-04', '2026-12-07', '2026-12-09']) {
      last = nextScene(last, day, 3);
      seen.push(last.index);
    }
    for (let k = 1; k < seen.length; k++) expect(seen[k]).not.toBe(seen[k - 1]);
    // En tres días de gym se ven los tres lugares.
    expect([...new Set(seen.slice(0, 3))]).toHaveLength(3);
  });

  it('no importa cuántos días pasen en medio', () => {
    const last = { date: '2026-12-01', index: 1 };
    expect(nextScene(last, '2026-12-03', 3).index).toBe(2);
    expect(nextScene(last, '2027-02-01', 3).index).toBe(2);
  });

  it('da la vuelta al final de la lista', () => {
    expect(nextScene({ date: '2026-12-01', index: 2 }, '2026-12-02', 3).index).toBe(0);
  });

  it('si la lista se acorta (una escena menos), el índice guardado sigue cayendo dentro', () => {
    expect(nextScene({ date: '2026-12-01', index: 2 }, '2026-12-01', 2).index).toBe(0);
    expect(nextScene({ date: '2026-12-01', index: 2 }, '2026-12-02', 2).index).toBe(1);
  });

  it('sin escenas es un error del programa, no un día sin dibujo', () => {
    expect(() => nextScene(null, '2026-12-01', 0)).toThrow(RangeError);
    expect(() => sceneOfDay('2026-12-01', 1.5)).toThrow(RangeError);
  });
});

describe('sceneOfDay', () => {
  it('solo depende de la fecha y cae dentro de la lista, también antes del primer día de la cuenta', () => {
    for (let k = -5; k < 10; k++) {
      const i = sceneOfDay(addDays('2026-01-01', k), 3);
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(3);
    }
    expect(sceneOfDay('2026-12-01', 1)).toBe(0);
  });
});

describe('sceneKind', () => {
  it('el tapete manda, aunque también toque gym', () => {
    expect(sceneKind({ mat: true, gym: true })).toBe('bjj');
  });
  it('gym si toca gym; si no, descanso', () => {
    expect(sceneKind({ mat: false, gym: true })).toBe('gym');
    expect(sceneKind({ mat: false, gym: false })).toBe('rest');
  });
});

describe('la hora del lugar', () => {
  const at = (h: number, m = 0) => new Date(2026, 11, 14, h, m);
  it('cambia a las 6, a las 9, a las 5 de la tarde y a las 8 de la noche', () => {
    expect([0, 5, 6, 8, 9, 16, 17, 19, 20, 23].map((h) => partOfDay(at(h, 59)))).toEqual([
      'noche', 'noche', 'amanecer', 'amanecer', 'dia', 'dia', 'tarde', 'tarde', 'noche', 'noche',
    ]);
  });
  it('dice cuánto falta para el siguiente cambio, también de noche a amanecer', () => {
    expect(untilNextPart(at(16, 30))).toBe(30 * 60_000);
    expect(untilNextPart(at(2))).toBe(4 * 3_600_000);
    expect(untilNextPart(at(23))).toBe(7 * 3_600_000);
  });
  it('al llegar ese momento, la luz ya es otra', () => {
    for (let h = 0; h < 24; h++) expect(partOfDay(new Date(at(h).getTime() + untilNextPart(at(h))))).not.toBe(partOfDay(at(h)));
  });
});
