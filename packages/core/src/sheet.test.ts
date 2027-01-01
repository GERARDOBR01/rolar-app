import { describe, expect, it } from 'vitest';

import { begin, draftFromRoutine, draftToLog, markAllDone, sessionClock } from './guided';
import { buildRoutine } from './routine';
import { sheetLines } from './sheet';
import { NOW, TODAY } from './test-helpers';

describe('sheetLines', () => {
  it('cada grupo de series en una línea, con su intensidad', () => {
    expect(
      sheetLines({
        exercise_id: 'overhead_press',
        sets: [
          { reps: 10, weight: 20, unit: 'kg', set_type: 'warmup' },
          { reps: 8, weight: 40, unit: 'kg' },
          { reps: 8, weight: 40, unit: 'kg' },
          { reps: 8, weight: 40, unit: 'kg', to_failure: true },
        ],
      }),
    ).toEqual(['10 con 20 kg, ligera', '2 de 8 con 40 kg, pesadas', '8 con 40 kg, al fallo']);
  });

  it('dice cómo se cuenta el peso del ejercicio', () => {
    expect(sheetLines({ exercise_id: 'dumbbell_curl', sets: [{ reps: 12, weight: 14, unit: 'kg' }] })).toEqual(['12 con 14 kg por mano, pesada']);
  });
});

describe('Salió como en la hoja', () => {
  it('marca todas las series y se guarda tal cual', () => {
    const r = buildRoutine({ focus: 'pull', intensity: 'train', history: [], pains: [], today: TODAY });
    const d = markAllDone(begin(draftFromRoutine(r, 's1', new Date(NOW - 75 * 60_000).toISOString()), NOW - 60 * 60_000));
    expect(d.done.flat().every(Boolean)).toBe(true);
    const saved = draftToLog(d, NOW);
    expect(saved.ok && saved.log.exercises.map((e) => e.sets.length)).toEqual(r.exercises.map((e) => e.sets.length));
    expect(saved.ok && saved.log.duration_min).toBe(60);
  });
});

describe('sessionClock', () => {
  it('la hora en que empezaste y cuánto llevas', () => {
    const start = new Date(2026, 10, 19, 7, 5);
    expect(sessionClock(start.toISOString(), start.getTime() + 42 * 60_000)).toBe('Empezaste a las 7:05 · 42 min');
    // Recién empezado no dice «0 min».
    expect(sessionClock(start.toISOString(), start.getTime() + 20_000)).toBe('Empezaste a las 7:05');
    expect(sessionClock(start.toISOString(), start.getTime() + 75 * 60_000)).toBe('Empezaste a las 7:05 · 1 h 15 min');
    expect(sessionClock(start.toISOString(), start.getTime() + 120 * 60_000)).toBe('Empezaste a las 7:05 · 2 h');
    // Uno que se quedó abierto desde ayer: sin reloj.
    expect(sessionClock(start.toISOString(), start.getTime() + 26 * 60 * 60_000)).toBe('');
  });
});
