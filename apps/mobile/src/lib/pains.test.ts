import { describe, expect, it, vi } from 'vitest';

import { putPain, withCheck } from './pains';

// vitest lo sube antes de los import: así `pains.ts` recibe este randomUUID.
vi.mock('expo-crypto', () => ({ randomUUID: () => 'nuevo' }));

describe('putPain', () => {
  const open = { id: 'p1', joint: 'knee' as const, level: 2 as const, started_on: '2026-11-20', ended_on: null };

  it('al quitar uno del historial solo sube lo de la tabla, no lo calculado', () => {
    const put = vi.fn();
    putPain(put, { ...open, open: true, days: 7 } as never, 'knee', 0, '2026-11-26');
    expect(put).toHaveBeenCalledWith('pain', 'pain:p1', { ...open, ended_on: '2026-11-26' });
  });

  it('uno nuevo empieza hoy, y cambiar el nivel conserva desde cuándo', () => {
    const put = vi.fn();
    expect(putPain(put, undefined, 'shoulder', 2, '2026-11-26')).toEqual({ id: 'nuevo', joint: 'shoulder', level: 2, started_on: '2026-11-26', ended_on: null });
    expect(putPain(put, open, 'knee', 3, '2026-11-26')).toEqual({ ...open, level: 3 });
  });

  it('si empezó después de hoy (fecha mal puesta), se cierra el día en que empezó', () => {
    const put = vi.fn();
    putPain(put, { ...open, started_on: '2026-11-30' }, 'knee', 0, '2026-11-26');
    expect(put.mock.calls[0]![2].ended_on).toBe('2026-11-30');
  });
});

describe('withCheck', () => {
  it('marca hoy el que sigue y olvida los que ya se quitaron', () => {
    expect(withCheck({ viejo: '2026-11-01', p2: '2026-11-20' }, 'p1', '2026-11-26', ['p1', 'p2'])).toEqual({ p1: '2026-11-26', p2: '2026-11-20' });
  });

  it('«Ya no» después de días sin saber cierra el último día que se supo', () => {
    const put = vi.fn();
    const open = { id: 'p1', joint: 'lower_back' as const, level: 2 as const, started_on: '2026-11-19', ended_on: null };
    putPain(put, open, 'lower_back', 0, '2026-11-27', '2026-11-19');
    expect(put.mock.calls[0]![2].ended_on).toBe('2026-11-19');
  });
});
