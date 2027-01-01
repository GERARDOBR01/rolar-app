import type { GymLog } from '@rolar/catalog';
import { describe, expect, it } from 'vitest';

import { nudge, recentExercises, setUnit, stepFor } from './confirm';
import {
  draftAddExercise,
  draftAddPlanned,
  draftAddSet,
  draftApplyHint,
  draftFromRoutine,
  draftFromSession,
  draftMove,
  draftRemoveExercise,
  draftRemoveSet,
  draftReplaceExercise,
  draftSetFeel,
  draftSwap,
  draftSwapOut,
  draftToggleSuperset,
  draftToLog,
  markAllDone,
  elapsedMinutes,
  hasStarted,
  isLeftOpen,
  isUntouched,
  begin,
  isUnderway,
  reopened,
  draftUpdateSet,
  emptyDraft,
  feelAt,
  hintOf,
  spareSet,
  startCorrecting,
  stopCorrecting,
  corrected,
  intensityOf,
  nextPending,
  progressOf,
  toggleDone,
  type Draft,
} from './guided';
import { buildRoutine } from './routine';
import { at, gym, NOW, PUSH_DAY, sets, TODAY } from './test-helpers';

const START = at(TODAY, 16);
const routine = buildRoutine({ focus: 'push', intensity: 'train', history: [PUSH_DAY(3)], pains: [], today: TODAY });

describe('rutina guiada', () => {
  it('empieza con todo sin marcar y con lo de la última vez', () => {
    const d = draftFromRoutine(routine, 's1', START);
    expect(d.source).toBe('guided');
    expect(progressOf(d)).toEqual({ done: 0, total: routine.exercises.flatMap((e) => e.sets).length });
    expect(d.last[0]).toBe('4 de 8 con 80 kg, el lunes');
    expect(nextPending(d)).toBe(0);
  });

  it('solo se guarda lo que marcaste, y la duración sale del tiempo que pasó', () => {
    let d = draftFromRoutine(routine, 's1', START);
    d = toggleDone(toggleDone(d, 0, 0), 0, 1);
    d = toggleDone(d, 1, 0);
    const r = draftToLog(d, NOW);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.log.exercises.map((e) => [e.exercise_id, e.sets.length])).toEqual([
      ['bench_press', 2],
      ['overhead_press', 1],
    ]);
    expect(r.log.duration_min).toBe(60);
  });

  it('guardado a los pocos minutos de abrir (anotarlo después), la duración queda sin decir, no «1 minuto»', () => {
    const d = markAllDone(draftFromRoutine(routine, 's1', new Date(NOW - 2 * 60_000).toISOString()));
    const r = draftToLog(d, NOW);
    expect(r.ok && r.log.duration_min).toBeUndefined();
    const long = draftToLog(markAllDone(begin(draftFromRoutine(routine, 's1', new Date(NOW - 50 * 60_000).toISOString()), NOW - 45 * 60_000)), NOW);
    expect(long.ok && long.log.duration_min).toBe(45);
  });

  it('marcar dos veces desmarca, y el siguiente pendiente avanza', () => {
    let d = draftFromRoutine(routine, 's1', START);
    for (let j = 0; j < d.done[0]!.length; j++) d = toggleDone(d, 0, j);
    expect(nextPending(d)).toBe(1);
    d = toggleDone(d, 0, 0);
    expect(nextPending(d)).toBe(0);
  });

  it('sin nada marcado no se guarda y dice qué hacer', () => {
    const r = draftToLog(draftFromRoutine(routine, 's1', START), NOW);
    expect(r).toEqual({ ok: false, problems: ['Marca al menos una serie hecha.'] });
  });

  it('agregar y quitar mantiene las marcas en su lugar', () => {
    let d = draftFromRoutine(routine, 's1', START);
    d = toggleDone(d, 1, 0);
    d = draftRemoveExercise(d, 0);
    expect(d.done[0]![0]).toBe(true);
    d = draftAddSet(d, 0);
    expect(d.done[0]!.at(-1)).toBe(false);
    expect(d.log.exercises[0]!.sets.at(-1)).toEqual(d.log.exercises[0]!.sets.at(-2));
    d = draftRemoveSet(d, 0, 0);
    expect(d.done[0]![0]).toBe(false);
    d = draftAddExercise(d, 'dips');
    expect(d.log.exercises.at(-1)).toEqual({ exercise_id: 'dips', sets: [{}] });
    expect(d.done.at(-1)).toEqual([false]);
    expect(d.last.at(-1)).toBeNull();
  });
});

describe('escrita a mano', () => {
  it('todo lo escrito cuenta; las series vacías no', () => {
    let d = emptyDraft('s2', START);
    d = draftAddExercise(d, 'back_squat');
    expect(d.done).toEqual([[true]]);
    expect(draftToLog(d, NOW)).toEqual({ ok: false, problems: ['Agrega al menos un ejercicio con una serie.'] });
    d = { ...d, log: { ...d.log, exercises: [{ exercise_id: 'back_squat', sets: [{ reps: 5, weight: 100, unit: 'kg' }] }] } };
    const r = draftToLog(d, NOW);
    expect(r.ok && r.log.exercises[0]!.sets).toEqual([{ reps: 5, weight: 100, unit: 'kg' }]);
  });

  it('sin nada no se guarda', () => {
    expect(draftToLog(emptyDraft('s2', START), NOW)).toEqual({ ok: false, problems: ['Agrega al menos un ejercicio con una serie.'] });
  });

  it('corregir una sesión guardada no le cambia la duración', () => {
    const log: GymLog = { exercises: [{ exercise_id: 'bench_press', sets: [{ reps: 8 }] }], unknown: [] };
    const d = draftFromSession({ id: 's3', performed_at: at('2026-11-09'), source: 'guided', log });
    const r = draftToLog(d, NOW);
    expect(r.ok && r.log.duration_min).toBeUndefined();
    expect(d.editing).toBe(true);
  });
});

describe('± y unidades', () => {
  it('un toque: una rep, 2.5 kg, 5 lb, 5 s', () => {
    expect(stepFor('reps')).toBe(1);
    expect(stepFor('weight', 'kg')).toBe(2.5);
    expect(stepFor('weight', 'lb')).toBe(5);
    expect(stepFor('duration_s')).toBe(5);
    expect(nudge(80, 1, 2.5)).toBe(82.5);
    expect(nudge(undefined, 1, 1)).toBe(1);
    expect(nudge(1, -1, 1)).toBeUndefined();
    expect(nudge(0.1, 1, 0.2)).toBe(0.3);
  });

  it('cambiar la unidad toca solo las series con peso', () => {
    const log: GymLog = { exercises: [{ exercise_id: 'dips', sets: [{ reps: 10 }, { reps: 8, weight: 10, unit: 'kg' }] }], unknown: [] };
    expect(setUnit(log, 0, 'lb').exercises[0]!.sets).toEqual([{ reps: 10 }, { reps: 8, weight: 10, unit: 'lb' }]);
  });

  it('una hoja que se quedó abierta de otro día se pregunta, y no se guarda como cuatro horas de entreno', () => {
    const hora = (d: number, h: number) => new Date(2026, 11, d, h).getTime();
    const d = { started_at: new Date(hora(14, 10)).toISOString() };
    expect(isLeftOpen({ ...d, editing: false }, hora(14, 23))).toBe(false);
    expect(isLeftOpen({ ...d, editing: false }, hora(15, 8))).toBe(true);
    expect(isLeftOpen({ ...d, editing: true }, hora(15, 8))).toBe(false);
    // Empezó a las once de la noche: a la una sigue entrenando.
    expect(isLeftOpen({ started_at: new Date(hora(14, 23)).toISOString(), editing: false }, hora(15, 1))).toBe(false);
    const borrador = draftAddExercise(emptyDraft('x', d.started_at), 'bench_press');
    const r = draftToLog(draftUpdateSet(borrador, 0, 0, { reps: 8 }), hora(15, 8));
    expect(r.ok && r.log.duration_min).toBeUndefined();
  });

  it('elapsedMinutes queda entre 1 y 240', () => {
    expect(elapsedMinutes(START, Date.parse(START))).toBe(1);
    expect(elapsedMinutes(START, Date.parse(START) + 10 * 3_600_000)).toBe(240);
  });
});

describe('subir el peso en la rutina', () => {
  const strong = buildRoutine({
    focus: 'push',
    intensity: 'train',
    history: [gym(3, [['bench_press', sets(3, 8, 80)], ['lateral_raise', [{ reps: 12, weight: 10, unit: 'kg' }, { reps: 10, weight: 10, unit: 'kg' }]]])],
    pains: [],
    today: TODAY,
  });

  it('la rutina sugiere subir donde llegaste a lo alto en todas', () => {
    const bench = strong.exercises.find((e) => e.exercise_id === 'bench_press')!;
    expect(bench.progression?.sets[0]).toEqual({ reps: 6, weight: 82.5, unit: 'kg' });
    expect(strong.exercises.find((e) => e.exercise_id === 'lateral_raise')!.progression?.sets[0]?.weight).toBe(strong.exercises.find((e) => e.exercise_id === 'lateral_raise')!.sets[0]!.weight);
  });

  it('en un día suave o con molestia en lo que carga, no sugiere subir', () => {
    const light = buildRoutine({ focus: 'push', intensity: 'light', history: [gym(3, [['bench_press', sets(3, 8, 80)]])], pains: [], today: TODAY });
    expect(light.exercises.find((e) => e.exercise_id === 'bench_press')!.progression).toBeNull();
    const sore = buildRoutine({
      focus: 'push',
      intensity: 'train',
      history: [gym(3, [['bench_press', sets(3, 8, 80)]])],
      pains: [{ joint: 'wrist', level: 1, since: TODAY }],
      today: TODAY,
    });
    expect(sore.exercises.find((e) => e.exercise_id === 'bench_press')!.progression).toBeNull();
  });

  it('aceptarla cambia solo las series que faltan y se quita', () => {
    let d = draftFromRoutine(strong, 's1', START);
    const i = d.log.exercises.findIndex((e) => e.exercise_id === 'bench_press');
    d.log.exercises[i]!.sets.at(-1)!.to_failure = true;
    d = toggleDone(d, i, 0);
    d = draftApplyHint(d, i);
    expect(d.log.exercises[i]!.sets).toEqual([
      { reps: 8, weight: 80, unit: 'kg' },
      { reps: 6, weight: 82.5, unit: 'kg' },
      // La que iba al fallo sigue al fallo.
      { reps: 6, weight: 82.5, unit: 'kg', to_failure: true },
    ]);
    expect(d.hints![i]).toBeNull();
  });

  it('las sugerencias siguen a su ejercicio al quitar, cambiar o agregar', () => {
    let d = draftFromRoutine(strong, 's1', START);
    const i = d.log.exercises.findIndex((e) => e.exercise_id === 'bench_press');
    const hint = d.hints![i]!;
    d = draftRemoveExercise(d, i === 0 ? 1 : 0);
    expect(d.hints!).toContain(hint);
    d = draftAddExercise(d, 'dips');
    expect(d.hints!).toHaveLength(d.log.exercises.length);
    expect(d.hints![d.hints!.length - 1]).toBeNull();
    const j = d.hints!.indexOf(hint);
    d = draftReplaceExercise(d, j, 'dumbbell_bench_press');
    expect(d.hints![j]).toBeNull();
    expect(d.done).toHaveLength(d.log.exercises.length);
    expect(d.last).toHaveLength(d.log.exercises.length);
  });
});

describe('la intensidad con que se guarda', () => {
  const log: GymLog = { exercises: [{ exercise_id: 'bench_press', sets: sets(2, 8, 80) }], unknown: [] };
  it('la de la rutina; a mano no se sabe', () => {
    expect(intensityOf(draftFromRoutine(routine, 's1', START))).toBe('train');
    expect(intensityOf(draftFromRoutine({ ...routine, intensity: 'light' }, 's1', START))).toBe('light');
    expect(intensityOf(emptyDraft('s1', START))).toBeNull();
  });
  it('corregir una sesión no la cambia', () => {
    const s = { id: 's1', performed_at: START, source: 'guided' as const, log };
    expect(intensityOf(draftFromSession({ ...s, intensity: 'light' }))).toBe('light');
    expect(intensityOf(draftFromSession({ ...s, intensity: null }))).toBeNull();
  });
});

describe('preguntar cómo se sintió', () => {
  const finish = (d: ReturnType<typeof draftFromRoutine>, i: number) => d.done[i]!.reduce((n, _, j) => toggleDone(n, i, j), d);
  const start = draftFromRoutine(routine, 's1', START);
  it('al terminar un ejercicio, y deja de preguntar al empezar el que sigue', () => {
    expect(feelAt(start)).toBeNull();
    expect(feelAt(toggleDone(start, 0, 0))).toBeNull();
    const one = finish(start, 0);
    expect(feelAt(one)).toBe(0);
    expect(feelAt(toggleDone(one, 1, 0))).toBeNull();
    expect(feelAt(finish(one, 1))).toBe(1);
  });
  it('contestar se guarda en el registro; tocar lo mismo lo quita', () => {
    const d = draftSetFeel(finish(start, 0), 0, 'easy');
    const log = draftToLog(d, Date.parse(START) + 3_600_000);
    expect(log.ok && log.log.exercises[0]!.sets.at(-1)!.rir).toBe(3);
    expect(draftSetFeel(d, 0, 'easy').log.exercises[0]!.sets.at(-1)!.rir).toBeUndefined();
  });
  it('en una sesión a mano o al corregir, no pregunta', () => {
    expect(feelAt({ ...finish(start, 0), editing: true })).toBeNull();
  });
});

describe('agregar un ejercicio a tu rutina', () => {
  const planned = { exercise_id: 'lat_pulldown', sets: [{ reps: 10, weight: 60 }, { reps: 9, weight: 60 }], last: '10 y 9 con 60 kg, el lunes', progression: null };

  it('llega con lo de tu última vez y sin marcar: nada cuenta como hecho hasta que lo marcas', () => {
    const d: Draft = { ...emptyDraft('x', '2026-12-26T10:00:00Z'), source: 'guided' };
    const next = draftAddPlanned(draftAddPlanned(d, { ...planned, exercise_id: 'bench_press' }), planned);
    expect(next.log.exercises.map((e) => e.exercise_id)).toEqual(['bench_press', 'lat_pulldown']);
    expect(next.log.exercises[1]!.sets).toEqual(planned.sets);
    expect(next.done).toEqual([[false, false], [false, false]]);
    expect(next.last[1]).toBe(planned.last);
  });

  it('los recientes salen del más nuevo al más viejo y sin repetir', () => {
    const at = (day: number, ...ids: string[]) => ({ at: `2026-12-${day}T10:00:00Z`, exercises: ids.map((exercise_id) => ({ exercise_id })) });
    expect(recentExercises([at(10, 'squat', 'bench_press'), at(20, 'lat_pulldown', 'bench_press')]).map((e) => e.id)).toEqual(['lat_pulldown', 'bench_press', 'squat']);
  });
  it('los recientes no traen lo que no te gusta', () => {
    expect(recentExercises([{ at: '2026-12-20T10:00:00Z', exercises: [{ exercise_id: 'squat' }, { exercise_id: 'bench_press' }] }], new Set(['squat'])).map((e) => e.id)).toEqual(['bench_press']);
  });
});

describe('cambiar un ejercicio de tu rutina', () => {
  const START = '2026-12-26T10:00:00Z';
  const planned = { exercise_id: 'lat_pulldown', sets: [{ reps: 10, weight: 60, unit: 'kg' as const }], last: '10 con 60 kg, el lunes', progression: null };
  const bench = { exercise_id: 'bench_press', sets: [{ reps: 8, weight: 80, unit: 'kg' as const }, { reps: 8, weight: 80, unit: 'kg' as const }], last: null, progression: null };
  const start = draftAddPlanned({ ...emptyDraft('x', START), source: 'guided' }, bench);

  it('sin nada hecho, llega con lo de su última vez y sin marcar', () => {
    const d = draftSwap(start, 0, planned);
    expect(d.log.exercises[0]).toMatchObject({ exercise_id: 'lat_pulldown', sets: planned.sets });
    expect(d.done).toEqual([[false]]);
  });

  it.each([['una serie marcada', toggleDone(start, 0, 0), [true, false], 1], ['todo marcado a media sesión', markAllDone(start), [true, true], 2]] as const)('con %s, lo hecho se queda y se guarda con el nombre nuevo', (_, before, done, sets) => {
    const d = draftSwap(before, 0, planned);
    expect(d.done).toEqual([done]);
    const log = draftToLog(d, Date.parse(START) + 3_600_000);
    expect(log.ok && log.log.exercises.map((e) => [e.exercise_id, e.sets.length, e.sets[0]!.weight])).toEqual([['lat_pulldown', sets, 80]]);
  });
});

describe('«Me duele» a medio ejercicio', () => {
  const START = '2026-12-26T10:00:00Z';
  const con = (exercise_id: string, n: number) => ({ exercise_id, sets: Array.from({ length: n }, () => ({ reps: 8, weight: 60, unit: 'kg' as const })), last: null, progression: null });
  const start = draftAddPlanned(draftAddPlanned({ ...emptyDraft('x', START), source: 'guided' }, con('bench_press', 3)), con('squat', 2));
  const ids = (d: Draft) => d.log.exercises.map((e) => [e.exercise_id, e.sets.length]);

  it('lo hecho se queda, lo que faltaba se va y el otro entra después, sin marcar', () => {
    const d = draftSwapOut(toggleDone(start, 0, 0), 0, con('lat_pulldown', 3));
    expect(ids(d)).toEqual([['bench_press', 1], ['lat_pulldown', 3], ['squat', 2]]);
    expect(d.done).toEqual([[true], [false, false, false], [false, false]]);
    expect(d.last).toHaveLength(3);
    const log = draftToLog(d, Date.parse(START) + 3_600_000);
    expect(log.ok && log.log.exercises.map((e) => e.exercise_id)).toEqual(['bench_press']);
  });

  it('sin parecido, lo hecho también se queda', () => {
    const d = draftSwapOut(toggleDone(start, 0, 1), 0, null);
    expect(ids(d)).toEqual([['bench_press', 1], ['squat', 2]]);
    expect(d.done).toEqual([[true], [false, false]]);
  });

  it('sin nada hecho, se cambia o se quita entero', () => {
    expect(ids(draftSwapOut(start, 0, con('lat_pulldown', 3)))).toEqual([['lat_pulldown', 3], ['squat', 2]]);
    expect(ids(draftSwapOut(start, 0, null))).toEqual([['squat', 2]]);
  });
});

describe('después de «Cambió algo»', () => {
  const curl = { exercise_id: 'barbell_curl', sets: [{ reps: 10, weight: 30, unit: 'kg' as const }, { reps: 10, weight: 30, unit: 'kg' as const }], last: null, progression: null };
  const hoja = draftFromRoutine(routine, 's1', START);
  const listo = startCorrecting(hoja);
  const guardado = (d: Draft) => {
    const r = draftToLog(d, NOW);
    return r.ok ? r.log.exercises.map((e) => [e.exercise_id, e.sets.length, e.sets[0]!.weight]) : r.problems;
  };
  const antes = guardado(listo) as unknown[][];

  it('lo que agregas ya lo hiciste: se guarda con su peso', () => {
    expect(guardado(draftAddPlanned(listo, curl))).toEqual([...antes, ['barbell_curl', 2, 30]]);
    const otra = guardado(draftAddSet(listo, 0)) as unknown[][];
    expect(otra[0]![1]).toBe((antes[0]![1] as number) + 1);
  });
  it('«Cambiar» trae el peso del nuevo, no el del que se fue', () => {
    expect((guardado(draftSwap(listo, 0, curl)) as unknown[][])[0]).toEqual(['barbell_curl', 2, 30]);
  });
  it('a media sesión guiada sigue naciendo sin marcar', () => {
    const media = toggleDone(hoja, 0, 0);
    expect(draftAddPlanned(media, curl).done.at(-1)).toEqual([false, false]);
    expect(draftAddSet(media, 0).done[0]!.at(-1)).toBe(false);
    expect(draftSwap(media, 0, curl).done[0]![0]).toBe(true);
    expect(draftSwap(media, 1, curl).done[1]).toEqual([false, false]);
  });
  it('«Me duele» y «No me gusta» no meten ni sacan nada', () => {
    for (const planned of [curl, null]) {
      const d = draftSwapOut(listo, 0, planned);
      expect(d.log).toEqual(listo.log);
      expect(d.done).toEqual(listo.done);
    }
  });
  it('encenderlo otra vez no vuelve a marcar lo que desmarcaste', () => {
    const d = toggleDone(listo, 0, 0);
    expect(startCorrecting(d)).toBe(d);
  });
  it('se puede regresar a la hoja mientras no corrijas nada, con sus marcas', () => {
    const marcada = toggleDone(hoja, 0, 0);
    expect(stopCorrecting(startCorrecting(marcada))).toEqual(marcada);
    // También al reabrir la app, y después de anotar un dolor.
    const d = JSON.parse(JSON.stringify(startCorrecting(marcada))) as Draft;
    expect(stopCorrecting(d)).toEqual(marcada);
    const duele = stopCorrecting(corrected(d, draftSwapOut(d, 0, null)))!;
    expect([duele.done, duele.correcting, duele.log]).toEqual([marcada.done, undefined, marcada.log]);
    expect(draftSwapOut(stopCorrecting(listo)!, 0, curl).log.exercises[0]!.exercise_id).toBe('barbell_curl');
    for (const cambio of [toggleDone(d, 0, 0), draftAddSet(d, 0), draftSwap(d, 0, curl)]) expect(stopCorrecting(corrected(d, cambio))).toBeNull();
    expect(stopCorrecting(hoja)).toBeNull();
  });
  it('en lo que ya hiciste no se sugiere subir, tampoco en lo que ya estaba', () => {
    const sube = { text: 'sube', sets: [{ reps: 6, weight: 85, unit: 'kg' as const }] };
    const con = { ...hoja, hints: hoja.hints!.map(() => sube) };
    expect(hintOf(con, 0)).toBe(sube);
    expect(hintOf(startCorrecting(con), 0)).toBeNull();
    expect(hintOf(toggleDone(startCorrecting(con), 0, 0), 0)).toBeNull();
    const d = draftAddPlanned(startCorrecting(con), { ...curl, progression: sube });
    expect(hintOf(d, d.log.exercises.length - 1)).toBeNull();
    // Guiado: terminado tampoco, a medias sí.
    expect(hintOf(con.done[0]!.reduce((n, _, j) => toggleDone(n, 0, j), con as Draft), 0)).toBeNull();
    expect(hintOf(toggleDone(con, 0, 0), 0)).toBe(sube);
  });
});

describe('«Acomodar»', () => {
  const ids = (d: Draft) => d.log.exercises.map((e) => e.exercise_id);
  const grupos = (d: Draft) => d.log.exercises.map((e) => e.superset_group ?? null);
  const uno = (exercise_id: string, n = 2) => ({ exercise_id, sets: sets(n, 8, 60), last: exercise_id, progression: { text: exercise_id, sets: [] } });
  const A = 'bench_press', B = 'overhead_press', C = 'dips', D = 'plank';
  const start = draftFromRoutine({ focus: 'push', intensity: 'train', exercises: [A, B, C, D].map((id) => uno(id)) }, 's1', START);
  const trio = draftToggleSuperset(draftToggleSuperset(start, 0), 1);

  it('mover lleva juntos las marcas, la última vez, la sugerencia y su lugar', () => {
    const { draft: d, at } = draftMove(toggleDone(start, 2, 1), 2, -1);
    expect(at).toBe(1);
    expect(ids(d)).toEqual([A, C, B, D]);
    expect(d.done).toEqual([[false, false], [false, true], [false, false], [false, false]]);
    expect(d.last).toEqual([A, C, B, D]);
    expect(d.hints!.map((h) => h?.text)).toEqual([A, C, B, D]);
    expect(d.from).toEqual([0, 2, 1, 3]);
    expect(draftMove(d, 1, 1).draft).toEqual(toggleDone(start, 2, 1));
  });
  it('en las orillas no hace nada', () => {
    expect(draftMove(start, 0, -1)).toEqual({ draft: start, at: 0 });
    expect(draftMove(start, 3, 1)).toEqual({ draft: start, at: 3 });
  });
  it('el de en medio de una superserie cambia con su pareja y sigue en ella', () => {
    const { draft: d } = draftMove(trio, 1, 1);
    expect(ids(d)).toEqual([A, C, B, D]);
    expect(grupos(d)).toEqual([1, 1, 1, null]);
  });
  it('salir de la superserie lo deja solo, y uno de fuera la salta entera', () => {
    const sale = draftMove(trio, 2, 1).draft;
    expect([ids(sale), grupos(sale)]).toEqual([[A, B, D, C], [1, 1, null, null]]);
    const salta = draftMove(trio, 3, -1);
    expect([salta.at, ids(salta.draft), grupos(salta.draft)]).toEqual([0, [D, A, B, C], [null, 1, 1, 1]]);
  });
  it('la serie de más no copia «al fallo», y el fallo se queda al final', () => {
    const fallo = draftUpdateSet(start, 0, 1, { to_failure: true });
    expect(draftAddSet(fallo, 0).log.exercises[0]!.sets.map((s) => !!s.to_failure)).toEqual([false, false, true]);
    const hecho = draftAddSet(startCorrecting(fallo), 0);
    expect(hecho.log.exercises[0]!.sets.map((s) => !!s.to_failure)).toEqual([false, true, false]);
    expect(hecho.done[0]).toEqual([true, true, true]);
  });
  it('con una sola serie no hay «menos», ni a media sesión si ya las hiciste todas', () => {
    expect(spareSet(start, 0)).toBe(1);
    expect(spareSet(draftRemoveSet(start, 0, 0), 0)).toBeNull();
    expect(spareSet(draftUpdateSet(start, 0, 0, { set_type: 'warmup' }), 0)).toBeNull();
    expect(spareSet(toggleDone(start, 0, 1), 0)).toBe(0);
    expect(spareSet(markAllDone(start), 0)).toBeNull();
    expect(spareSet(startCorrecting(start), 0)).toBe(1);
  });
});

describe('mirar la hoja no es empezar', () => {
  const hoja = draftFromRoutine(routine, 's1', START);
  const guardada = (d: Draft) => JSON.parse(JSON.stringify(d)) as Draft;

  it('recién abierta está sin tocar, también al reabrir la app', () => {
    expect(isUntouched(hoja)).toBe(true);
    expect(isUntouched(guardada(hoja))).toBe(true);
    expect(hasStarted(hoja, Date.parse(START) + 3_600_000)).toBe(false);
  });
  it('marcar, cambiar un peso, quitar, agregar, mover o decir cómo se sintió ya es tocarla', () => {
    const tocadas = [
      toggleDone(hoja, 0, 0),
      draftUpdateSet(hoja, 0, 0, { weight: 82.5 }),
      draftRemoveExercise(hoja, 0),
      draftAddExercise(hoja, 'plank'),
      draftAddSet(hoja, 0),
      draftMove(hoja, 0, 1).draft,
      draftSetFeel(hoja, 0, 'easy'),
      startCorrecting(hoja),
    ];
    for (const d of tocadas) expect([isUntouched(d), hasStarted(d, Date.parse(START))]).toEqual([false, true]);
  });
  it('si deshaces lo que hiciste, vuelve a estar sin tocar', () => {
    expect(isUntouched(toggleDone(toggleDone(hoja, 0, 0), 0, 0))).toBe(true);
    expect(isUntouched(stopCorrecting(guardada(startCorrecting(hoja)))!)).toBe(true);
  });
  it('«Iniciar entreno»: el tiempo corre desde ahí, queda guardado y un segundo toque no lo reinicia', () => {
    const at = Date.parse(START) + 25 * 60_000;
    const ya = begin(hoja, at);
    expect([ya.started_at, ya.begun_at]).toEqual([new Date(at).toISOString(), new Date(at).toISOString()]);
    expect([isUntouched(guardada(ya)), hasStarted(guardada(ya), at), isUnderway(guardada(ya))]).toEqual([false, true, true]);
    expect(begin(ya, at + 60_000)).toBe(ya);
    // Guardar mide desde que la iniciaste, no desde que la abriste.
    const r = draftToLog(markAllDone(ya), at + 40 * 60_000);
    expect(r.ok && r.log.duration_min).toBe(40);
  });
  it('iniciar no le cambia la hora a uno que ya iba, ni el día al de ayer', () => {
    const at = Date.parse(START) + 50 * 60_000;
    const { as: _, ...opened } = hoja.opened!;
    for (const d of [toggleDone(hoja, 0, 0), { ...hoja, opened }]) expect(begin(d, at)).toBe(d);
    expect(begin(hoja, Date.parse(START) + 24 * 3_600_000)).toBe(hoja);
  });
  it('sin iniciarla se guarda sin duración: abrirla a las 6 y guardarla a las 9 no fueron tres horas', () => {
    const at = Date.parse(START) + 180 * 60_000;
    for (const d of [markAllDone(hoja), startCorrecting(hoja)]) {
      const r = draftToLog(guardada(d), at);
      expect(r.ok && r.log.duration_min).toBeUndefined();
    }
    expect(stopCorrecting(startCorrecting(hoja))).not.toHaveProperty('untimed');
    // Serie por serie, sí: ahí se marcó mientras pasaba.
    const r = draftToLog(toggleDone(hoja, 0, 0), Date.parse(START) + 40 * 60_000);
    expect(r.ok && r.log.duration_min).toBe(40);
  });
  it('moverle algo no es entrenar; marcar una serie o corregir, sí', () => {
    expect([isUnderway(hoja), isUnderway(draftAddSet(hoja, 0)), isUnderway(draftSetFeel(hoja, 0, 'easy'))]).toEqual([false, false, false]);
    for (const d of [toggleDone(hoja, 0, 0), startCorrecting(hoja), emptyDraft('m', START)]) expect(isUnderway(d)).toBe(true);
  });
  it('a mano, corrigiendo una sesión o de una versión anterior, cuenta como empezado', () => {
    const { as: _, ...opened } = hoja.opened!;
    for (const d of [emptyDraft('m', START), { ...hoja, editing: true }, { ...hoja, opened }]) expect(isUntouched(d)).toBe(false);
  });
  it('al otro día sí se pregunta, aunque no la hayas tocado', () => {
    expect(hasStarted(hoja, Date.parse(START) + 20 * 3_600_000)).toBe(true);
  });
  it('reabrirla conserva su hora si salió igual, y si tu día cambió vale la nueva', () => {
    const mas = (h: number) => new Date(Date.parse(hoja.started_at) + h * 3_600_000).toISOString();
    const luego = mas(1);
    expect(reopened(hoja, draftFromRoutine(routine, 's2', luego))).toEqual(hoja);
    // Mirarla en la mañana y entrenar en la noche: empieza en la noche.
    expect(reopened(hoja, draftFromRoutine(routine, 's2', mas(11))).started_at).toBe(mas(11));
    const otra = draftFromRoutine({ ...routine, exercises: routine.exercises.slice(1) }, 's2', luego);
    expect(reopened(hoja, otra)).toBe(otra);
  });
});
