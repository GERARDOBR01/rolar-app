import type { GymLog } from '@rolar/catalog';
import { describe, expect, it } from 'vitest';

import {
  addExercise,
  addSet,
  dismissUnknown,
  emptyLog,
  exactExercise,
  exerciseName,
  markSure,
  prepareConfirmation,
  questionsFor,
  removeExercise,
  removeSet,
  replaceExercise,
  MAX_SET,
  resolveUnknown,
  searchExercises,
  setPerSide,
  summarizeSets,
  updateSession,
  updateSet,
} from './confirm';

const LOG: GymLog = {
  exercises: [
    { exercise_id: 'bench_press', sets: [{ reps: 8, weight: 80, unit: 'kg' }] },
    { exercise_id: 'back_squat', sets: [], confidence: 'doubtful' },
  ],
  unknown: [{ text: 'la polea rara', guess: 'jalón' }],
};

describe('nombres y búsqueda', () => {
  it('da el nombre en español o el id legible de un ejercicio propio', () => {
    expect(exerciseName('back_squat')).toBe('Sentadilla con barra');
    expect(exerciseName('u_curl_raro')).toBe('curl raro');
  });

  it('busca por nombre o alias sin importar acentos', () => {
    expect(searchExercises('sentadilla').map((e) => e.id)).toContain('back_squat');
    expect(searchExercises('SQUAT').map((e) => e.id)).toContain('back_squat');
    expect(searchExercises('zzzz')).toEqual([]);
  });

  it('lo dicho tal cual va primero, y no se ofrece crear un ejercicio que ya existe', () => {
    expect(searchExercises('sentadilla')[0]!.id).toBe('back_squat');
    expect(exactExercise('Sentadilla')).toBe('back_squat');
    expect(exactExercise('sentadilla con barra')).toBe('back_squat');
    expect(exactExercise('sentadilla de pistola mutante')).toBeNull();
    expect(exactExercise('  ')).toBeNull();
  });
});

describe('questionsFor', () => {
  it('pregunta lo dudoso, lo que no tiene series y lo que no se entendió', () => {
    const q = questionsFor(LOG);
    expect(q.map((x) => x.kind)).toEqual(['doubtful', 'no_sets', 'unknown']);
    expect(q[0]?.text).toBe('¿Fue Sentadilla con barra?');
    expect(q[2]).toMatchObject({ unknown: 0, guess: 'jalón' });
  });

  it('un registro limpio no pregunta nada', () => {
    expect(questionsFor({ exercises: [LOG.exercises[0]!], unknown: [] })).toEqual([]);
  });
});

describe('edición', () => {
  it('no modifica el registro original', () => {
    const copy = structuredClone(LOG);
    addSet(LOG, 0);
    removeExercise(LOG, 1);
    updateSet(LOG, 0, 0, { reps: 10 });
    expect(LOG).toEqual(copy);
  });

  it('agrega una serie igual a la última', () => {
    expect(addSet(LOG, 0).exercises[0]?.sets).toEqual([
      { reps: 8, weight: 80, unit: 'kg' },
      { reps: 8, weight: 80, unit: 'kg' },
    ]);
    expect(addSet(LOG, 1).exercises[1]?.sets).toEqual([{}]);
  });

  it('cambia y quita campos de una serie', () => {
    const log = updateSet(LOG, 0, 0, { reps: 10, weight: undefined, unit: undefined });
    expect(log.exercises[0]?.sets[0]).toEqual({ reps: 10 });
  });

  it('quita series y ejercicios', () => {
    expect(removeSet(LOG, 0, 0).exercises[0]?.sets).toEqual([]);
    expect(removeExercise(LOG, 0).exercises.map((e) => e.exercise_id)).toEqual(['back_squat']);
  });

  it('cambiar o aceptar un ejercicio dudoso lo deja seguro', () => {
    expect(markSure(LOG, 1).exercises[1]?.confidence).toBeUndefined();
    const r = replaceExercise(LOG, 1, 'front_squat').exercises[1];
    expect(r).toEqual({ exercise_id: 'front_squat', sets: [] });
  });

  it('resolver algo no entendido lo agrega y devuelve el alias aprendido', () => {
    const { log, alias } = resolveUnknown(LOG, 0, 'lat_pulldown');
    expect(log.unknown).toEqual([]);
    expect(log.exercises.at(-1)).toEqual({ exercise_id: 'lat_pulldown', sets: [] });
    expect(alias).toEqual({ term: 'la polea rara', exercise_id: 'lat_pulldown' });
  });

  it('una frase larga se resuelve igual, pero no se aprende: la nube no acepta más de 80 letras', () => {
    const long = { ...LOG, unknown: [{ text: 'luego hice una cosa en la maquina esa que esta junto a la ventana y que casi nadie usa los lunes' }] } as GymLog;
    const r = resolveUnknown(long, 0, 'lat_pulldown');
    expect(r.log.exercises.at(-1)?.exercise_id).toBe('lat_pulldown');
    expect(r.alias).toBeNull();
  });

  it('descartar algo no entendido lo quita', () => {
    expect(dismissUnknown(LOG, 0).unknown).toEqual([]);
  });

  it('cambia la sesión', () => {
    const log = updateSession(emptyLog(), { session_rpe: 8, duration_min: 75 });
    expect(log).toMatchObject({ session_rpe: 8, duration_min: 75 });
    expect('session_rpe' in updateSession(log, { session_rpe: undefined })).toBe(false);
  });

  it('se puede capturar todo a mano desde cero', () => {
    let log = addExercise(emptyLog(), 'deadlift');
    log = addSet(log, 0);
    log = updateSet(log, 0, 0, { reps: 5, weight: 140, unit: 'kg' });
    log = addSet(log, 0);
    expect(log.exercises[0]?.sets).toHaveLength(2);
    expect(prepareConfirmation(log).ok).toBe(true);
  });
});

describe('prepareConfirmation', () => {
  it('no deja confirmar con cosas sin resolver', () => {
    const r = prepareConfirmation(LOG);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.problems[0]).toMatch(/no se entendieron/);
  });

  it('quita las marcas de duda y las series vacías', () => {
    const log: GymLog = { exercises: [{ exercise_id: 'back_squat', sets: [{}, { reps: 5 }], confidence: 'doubtful' }], unknown: [] };
    const r = prepareConfirmation(log);
    expect(r.ok && r.log.exercises[0]).toEqual({ exercise_id: 'back_squat', sets: [{ reps: 5 }] });
  });

  it('pide la unidad si hay peso', () => {
    const log: GymLog = { exercises: [{ exercise_id: 'back_squat', sets: [{ reps: 5, weight: 100 }] }], unknown: [] };
    const r = prepareConfirmation(log);
    expect(!r.ok && r.problems[0]).toMatch(/unidad/);
  });

  it('un dedazo enorme se dice, y lo más que cabe pasa', () => {
    const one = (set: object) => prepareConfirmation({ exercises: [{ exercise_id: 'back_squat', sets: [set] }], unknown: [] });
    expect(one({ reps: MAX_SET.reps, weight: MAX_SET.weight, unit: 'lb' }).ok).toBe(true);
    for (const set of [{ reps: 1000 }, { reps: 5, weight: 2001, unit: 'kg' }, { duration_s: 7201 }]) expect(one(set)).toMatchObject({ ok: false, problems: [expect.stringMatching(/serie 1: revisa/)] });
  });

  it('no deja confirmar un registro vacío ni ids inventados', () => {
    expect(prepareConfirmation(emptyLog()).ok).toBe(false);
    const r = prepareConfirmation({ exercises: [{ exercise_id: 'Press Banca', sets: [] }], unknown: [] });
    expect(!r.ok && r.problems[0]).toMatch(/catálogo/);
  });
});

describe('summarizeSets', () => {
  it('agrupa las series iguales seguidas como se dice en el gym', () => {
    const s = { reps: 10, weight: 60, unit: 'kg' as const };
    expect(summarizeSets([s, s, s, s])).toBe('4 de 10 con 60 kg');
    expect(summarizeSets([s, { reps: 8, weight: 70, unit: 'kg' }])).toBe('10 con 60 kg · 8 con 70 kg');
    expect(summarizeSets([{ reps: 12, weight: 20, unit: 'kg', per_side: true }])).toBe('12 con 20 kg por lado');
    expect(summarizeSets([{ duration_s: 60 }, { duration_s: 60 }])).toBe('2 de 60 s');
    expect(summarizeSets([{ reps: 10 }, { reps: 8 }])).toBe('10 reps · 8 reps');
    expect(summarizeSets([{ reps: 12 }, { reps: 12 }, { reps: 12 }])).toBe('3 de 12');
    expect(summarizeSets([])).toBe('sin series');
  });

  it('con el ejercicio, dice cómo se cuenta el peso', () => {
    const s = { reps: 12, weight: 20, unit: 'kg' as const };
    expect(summarizeSets([s, s, s], 'dumbbell_curl')).toBe('3 de 12 con 20 kg por mano');
    expect(summarizeSets([s], 'dumbbell_row')).toBe('12 con 20 kg por lado');
    expect(summarizeSets([s], 'bench_press')).toBe('12 con 20 kg');
    // Lo de un lado y el total no se juntan.
    expect(summarizeSets([s, { ...s, per_side: true }], 'bench_press')).toBe('12 con 20 kg · 12 con 20 kg por lado');
  });
});

describe('setPerSide', () => {
  it('marca o quita «por lado» en las series con peso del ejercicio', () => {
    const log: GymLog = { exercises: [{ exercise_id: 'leg_press', sets: [{ reps: 10, weight: 60, unit: 'kg' }, { reps: 10 }] }], unknown: [] };
    const on = setPerSide(log, 0, true);
    expect(on.exercises[0]!.sets).toEqual([{ reps: 10, weight: 60, unit: 'kg', per_side: true }, { reps: 10 }]);
    expect(setPerSide(on, 0, false)).toEqual(log);
  });
});

describe('summarizeSets: al fallo sin número', () => {
  it('«3 al fallo», y una sola «al fallo»', () => {
    expect(summarizeSets([{ to_failure: true }, { to_failure: true }, { to_failure: true }])).toBe('3 al fallo');
    expect(summarizeSets([{ to_failure: true }])).toBe('al fallo');
  });
});
