import { describe, expect, it } from 'vitest';

import type { Part } from './panel';
import {
  draftAddPlanned,
  draftAddSet,
  draftApplyHint,
  draftFromRoutine,
  draftFromSession,
  draftMove,
  draftRemoveExercise,
  draftRemoveSet,
  draftSwap,
  draftSwapOut,
  draftToggleSuperset,
  draftUpdateSet,
  emptyDraft,
  markAllDone,
  startCorrecting,
  toggleDone,
  type Draft,
} from './guided';
import { changesText, isRolarSheet, keepAsNew, keepChanges, keepLabel, keepSession, sheetChanges, swapsText, undoKeep, type FullSets } from './keep';
import { exerciseName } from './confirm';
import { buildRoutine } from './routine';
import { routineFromTemplate, type Template } from './templates';
import { at, PUSH_DAY, sets, TODAY } from './test-helpers';

const START = at(TODAY, 16);
const SAVED = at(TODAY, 18);
const A = 'bench_press', B = 'overhead_press', C = 'chest_fly', D = 'triceps_pushdown', X = 'barbell_curl';

const rutina = (ids: string[], grupos: (number | null)[] = [], n = 4): Template => ({
  id: 'dia-a',
  name: 'Día A',
  focus: 'push',
  exercises: ids.map((exercise_id, k) => ({ exercise_id, sets: sets(n, 8), ...(grupos[k] ? { superset_group: grupos[k] } : {}) })),
  saved_at: '2026-11-01T10:00:00Z',
  in_plan: true,
});
type Dia = Partial<Parameters<typeof routineFromTemplate>[0]>;
const abre = (t: Template, dia: Dia = {}): Draft => {
  const r = routineFromTemplate({ template: t, intensity: 'train', history: [PUSH_DAY(3)], pains: [], today: TODAY, ...dia });
  return { ...draftFromRoutine({ ...r, ...(dia.care ? { care: [...dia.care] } : {}) }, 's1', START), template: t.id };
};
const plan = (exercise_id: string, n = 2) => ({ exercise_id, sets: sets(n, 10, 30), last: null, progression: null });
const FULL: FullSets = { [X]: sets(3, 10, 30) };
const t = rutina([A, B, C, D]);
/** Cómo quedaría: «id x series (superserie)». */
const queda = (d: Draft, tpl = t) => sheetChanges(markAllDone(d), tpl, FULL)!.exercises.map((e) => `${e.exercise_id} ${e.sets.length}${e.superset_group ? ` s${e.superset_group}` : ''}`);
const cambios = (d: Draft, tpl = t) => sheetChanges(markAllDone(d), tpl, FULL)?.changes.map((c) => c.kind) ?? null;
const en = (d: Draft, id: string) => d.log.exercises.findIndex((e) => e.exercise_id === id);

const DIAS: [string, Dia][] = [
  ['normal', {}],
  ['suave', { intensity: 'light' }],
  ['tercio', { intensity: 'light', trim: 'third' }],
  ['corto', { size: 2 }],
  ['dolor', { pains: [{ joint: 'shoulder', level: 2, since: TODAY }] }],
  ['«No me gusta»', { exclude: new Set([B, D]) }],
  ['zona cargada', { care: ['chest', 'shoulders'] as Part[] }],
  ['sin equipo', { fit: { equipment: ['bodyweight'] }, pains: [{ joint: 'elbow', level: 3, since: TODAY }] }],
];

describe('abrir y cerrar sin tocar no cambia tu rutina', () => {
  const casos = { simple: t, 'con uno repetido': rutina([A, B, A, D]), 'en superserie': rutina([A, B, C, D], [1, 1, 2, 2]), 'con tres juntos': rutina([A, B, C, D], [1, 1, 1, null]) };
  for (const [nombre, tpl] of Object.entries(casos))
    it.each(DIAS)(`${nombre}, día %s`, (_, dia) => {
      const d = abre(tpl, dia);
      expect(d.log.exercises.length).toBeGreaterThan(0);
      for (const fin of [markAllDone(d), startCorrecting(d), d, toggleDone(d, 0, 0)]) expect(sheetChanges(fin, tpl, FULL)).toEqual({ exercises: tpl.exercises, changes: [] });
      expect(keepChanges([tpl], markAllDone(d), FULL, SAVED)).toEqual([tpl]);
    });
  it('los días de la prueba sí traen menos que la rutina', () => {
    expect(abre(t, { intensity: 'light' }).log.exercises[0]!.sets).toHaveLength(2);
    expect(abre(t, { size: 2 }).log.exercises.length).toBeLessThan(4);
    expect(abre(t, { pains: [{ joint: 'shoulder', level: 2, since: TODAY }] }).opened!.rows.some((r) => r.aside) || abre(t, { pains: [{ joint: 'shoulder', level: 2, since: TODAY }] }).log.exercises.length < 4).toBe(true);
    expect(abre(t, { exclude: new Set([B]) }).opened!.rows[1]!.aside).toBe(true);
  });
});

describe('lo que cambiaste se aplica a la rutina entera', () => {
  it('agregar en un día suave: entra con sus series completas y las demás no se recortan', () => {
    const d = draftAddPlanned(abre(t, { intensity: 'light' }), plan(X));
    expect(d.log.exercises[0]!.sets).toHaveLength(2);
    expect(queda(d)).toEqual([`${A} 4`, `${B} 4`, `${C} 4`, `${D} 4`, `${X} 3`]);
    expect(cambios(d)).toEqual(['add']);
  });
  it('en un día normal, lo agregado entra con las series que le pusiste', () => {
    expect(queda(draftAddPlanned(abre(t), plan(X))).at(-1)).toBe(`${X} 2`);
  });
  it('las series cambian solo si no venían recortadas; el peso y las repeticiones no cuentan', () => {
    const normal = abre(t);
    expect(queda(draftAddSet(normal, 0))[0]).toBe(`${A} 5`);
    expect(queda(draftRemoveSet(normal, 1, 3))[1]).toBe(`${B} 3`);
    expect(cambios(draftUpdateSet(normal, 0, 0, { reps: 3, weight: 200, unit: 'kg' }))).toEqual([]);
    const suave = abre(t, { intensity: 'light' });
    expect(cambios(draftAddSet(suave, 0))).toEqual([]);
    expect(cambios(draftRemoveSet(suave, 0, 0))).toEqual([]);
  });
  it('quitar y mover en un día corto deja en su lugar lo que no entró', () => {
    const d = abre(t, { size: 2 });
    const [uno, dos] = d.log.exercises.map((e) => e.exercise_id) as [string, string];
    const sin = queda(draftRemoveExercise(d, 0));
    expect(sin).toEqual([A, B, C, D].filter((id) => id !== uno).map((id) => `${id} 4`));
    const orden = [A, B, C, D].map((id) => (id === uno ? dos : id === dos ? uno : id));
    expect(queda(draftMove(d, 0, 1).draft)).toEqual(orden.map((id) => `${id} 4`));
  });
  it('volver a agregar lo que hoy no entró, o lo que quitaste, no lo pone dos veces', () => {
    const d = abre(t, { size: 2 });
    const fuera = [A, B, C, D].find((id) => en(d, id) < 0)!;
    expect(cambios(draftAddPlanned(d, plan(fuera)))).toEqual([]);
    const todo = abre(t);
    expect(cambios(draftAddPlanned(draftRemoveExercise(todo, 3), plan(D)))).toEqual([]);
    expect(queda(draftAddPlanned(draftRemoveExercise(todo, 0), plan(A)))).toEqual([`${B} 4`, `${C} 4`, `${D} 4`, `${A} 4`]);
  });
  it('un ejercicio repetido: se quita el que quitaste, no el otro', () => {
    const doble = rutina([A, B, A, D]);
    expect(queda(draftRemoveExercise(abre(doble), 2), doble)).toEqual([`${A} 4`, `${B} 4`, `${D} 4`]);
    expect(queda(draftRemoveExercise(abre(doble), 0), doble)).toEqual([`${B} 4`, `${A} 4`, `${D} 4`]);
  });
  it('«Cambiar» y aceptar «cambia a X» cuentan como tuyos', () => {
    expect(queda(draftSwap(abre(t), 1, plan(X)))).toEqual([`${A} 4`, `${X} 2`, `${C} 4`, `${D} 4`]);
    const d = abre(t);
    const con = { ...d, hints: d.hints!.map((h, k) => (k === 2 ? { text: 'cambia', to: X, sets: sets(3, 8) } : h)) };
    expect(sheetChanges(markAllDone(draftApplyHint(con, 2)), t, FULL)!.changes).toEqual([{ kind: 'swap', exercise_id: X, was: C }]);
  });
});

describe('lo de hoy no es de tu rutina', () => {
  it('quitar, cambiar o mover un sustituto no toca el original', () => {
    const d = abre(t, { exclude: new Set([B]) });
    for (const otro of [draftRemoveExercise(d, 1), draftSwap(d, 1, plan(X)), draftMove(d, 1, 1).draft]) expect(cambios(otro)).toEqual([]);
  });
  it('«Me duele» y «No me gusta» durante el entreno, con o sin parecido, empezado o no', () => {
    const d = abre(t);
    for (const planned of [plan(X), null]) for (const antes of [d, toggleDone(d, 1, 0), startCorrecting(d)]) expect(cambios(draftSwapOut(antes, 1, planned))).toEqual([]);
    // Lo que agregaste y luego te dolió tampoco se ofrece.
    expect(cambios(draftSwapOut(draftAddPlanned(d, plan(X)), 4, plan('hammer_curl')))).toEqual([]);
    expect(cambios(draftSwapOut(startCorrecting(draftAddPlanned(d, plan(X))), 4, null))).toEqual([]);
  });
  it('dejar series sin marcar no es quitarlas, y lo agregado que no hiciste no se ofrece', () => {
    const d = draftAddPlanned(toggleDone(abre(t), 0, 0), plan(X));
    expect(sheetChanges(d, t, FULL)!.changes).toEqual([]);
    expect(sheetChanges(toggleDone(d, 4, 0), t, FULL)!.changes).toEqual([{ kind: 'add', exercise_id: X }]);
    expect(sheetChanges(toggleDone(draftSwap(abre(t), 1, plan(X)), 0, 0), t, FULL)!.changes).toEqual([]);
  });
});

describe('superseries', () => {
  const par = rutina([A, B, C, D], [1, 1, null, null]);
  it('unir y separar', () => {
    expect(queda(draftToggleSuperset(abre(par), 0), par)).toEqual([`${A} 4`, `${B} 4`, `${C} 4`, `${D} 4`]);
    expect(queda(draftToggleSuperset(abre(par), 2), par)).toEqual([`${A} 4 s1`, `${B} 4 s1`, `${C} 4 s2`, `${D} 4 s2`]);
    expect(cambios(draftToggleSuperset(abre(par), 2), par)).toEqual(['superset']);
  });
  it('si su pareja no entró hoy, sigue siendo su pareja', () => {
    const d = abre(par, { exclude: new Set([B]) });
    const con = draftAddPlanned(draftRemoveExercise(d, 1), plan(X));
    expect(queda(con, par)).toEqual([`${A} 4 s1`, `${B} 4 s1`, `${C} 4`, `${D} 4`, `${X} 2`]);
  });
  it('partir una de tres: salir por la orilla deja juntos a los otros dos', () => {
    const tres = rutina([A, B, C, D], [1, 1, 1, null]);
    expect(queda(draftToggleSuperset(abre(tres), 1), tres)).toEqual([`${A} 4 s1`, `${B} 4 s1`, `${C} 4`, `${D} 4`]);
    expect(queda(draftRemoveExercise(abre(tres), 1), tres)).toEqual([`${A} 4 s1`, `${C} 4 s1`, `${D} 4`]);
  });
  it('partir una de cuatro en dos pares', () => {
    const cuatro = rutina([A, B, C, D], [1, 1, 1, 1]);
    expect(queda(draftToggleSuperset(abre(cuatro), 1), cuatro)).toEqual([`${A} 4 s1`, `${B} 4 s1`, `${C} 4 s2`, `${D} 4 s2`]);
  });
});

describe('sobre la rutina de ese momento', () => {
  const d = markAllDone(draftAddPlanned(abre(t), plan(X)));
  it('si cambió, se borró o el borrador es de antes, no se ofrece nada', () => {
    const otra = { ...t, exercises: t.exercises.slice(1) };
    expect(sheetChanges(d, otra, FULL)).toBeNull();
    expect(keepChanges([otra], d, FULL, SAVED)).toEqual([otra]);
    expect(sheetChanges(d, undefined, FULL)).toBeNull();
    const { opened: _o, from: _f, ...viejo } = d;
    expect(sheetChanges(viejo, t, FULL)).toBeNull();
    expect(isRolarSheet(viejo)).toBe(false);
  });
  it('un nombre nuevo no estorba; quedan el plan, el nombre y las demás', () => {
    const lista = [rutina([B]), { ...t, id: 'otra' }, { ...t, name: 'Empuje', used_at: START }].map((x, k) => (k ? x : { ...x, id: 'b' }));
    const con = keepChanges(lista, d, FULL, SAVED);
    expect(con.map((x) => x.id)).toEqual(['b', 'otra', 'dia-a']);
    expect(con.slice(0, 2)).toEqual(lista.slice(0, 2));
    expect(con[2]).toMatchObject({ name: 'Empuje', in_plan: true, used_at: START, focus: 'push', saved_at: SAVED });
    expect(con[2]!.exercises).toHaveLength(5);
    // El segundo toque ya no aplica: no entra dos veces.
    expect(keepChanges(con, d, FULL, SAVED)).toEqual(con);
  });
});

describe('la línea al terminar', () => {
  const dice = (d: Draft) => changesText(sheetChanges(markAllDone(d), t, FULL)!.changes);
  it('un cambio por su nombre, varios por cuántos', () => {
    const d = abre(t);
    expect(dice(d)).toBe('');
    expect(dice(draftAddPlanned(d, plan(X)))).toBe('Agregaste curl con barra.');
    expect(dice(draftRemoveExercise(d, 1))).toMatch(/^Quitaste /);
    const boton = (x: Draft) => keepLabel(sheetChanges(markAllDone(x), t, FULL)!.changes, 'Día A');
    expect(boton(draftAddPlanned(d, plan(X)))).toBe('Dejarlo en Día A');
    expect(boton(draftRemoveExercise(d, 1))).toBe('Quitarlo también de Día A');
    expect(boton(draftMove(d, 1, 1).draft)).toBe('Dejarlo así en Día A');
    expect(boton(draftRemoveExercise(draftAddPlanned(d, plan(X)), 1))).toBe('Dejarlo así en Día A');
    expect(dice(draftMove(draftAddSet(draftAddPlanned(d, plan(X)), 0), 1, 1).draft)).toBe('Cambiaste 3 cosas.');
  });
});

describe('nada sale de tu rutina sin decirlo', () => {
  const dice = (d: Draft) => changesText(sheetChanges(markAllDone(d), t, FULL)!.changes);
  it('lo que quitaste va por su nombre, junto con lo demás', () => {
    const d = draftRemoveExercise(abre(t), 1);
    expect(dice(draftAddPlanned(d, plan(X)))).toBe('Agregaste curl con barra y quitaste press militar.');
    expect(dice(draftAddPlanned(draftAddPlanned(d, plan(X)), plan('hammer_curl')))).toBe('Agregaste 2 y quitaste press militar.');
    expect(dice(draftSwap(d, 0, plan(X)))).toBe('Quitaste press militar y cambiaste press banca por curl con barra.');
  });
  it('en cualquier combinación', () => {
    type Paso = (d: Draft) => Draft;
    const con = (id: string, f: (d: Draft, i: number) => Draft): Paso => (d) => (en(d, id) < 0 ? d : f(d, en(d, id)));
    const pasos: Paso[] = [
      ...[A, B, C, D].map((id) => con(id, draftRemoveExercise)),
      con(A, (d, i) => draftSwap(d, i, plan('hammer_curl'))),
      con(C, (d, i) => draftSwap(d, i, plan('preacher_curl'))),
      (d) => draftAddPlanned(d, plan(X)),
      (d) => draftAddPlanned(d, plan('pull_up')),
      (d) => (d.log.exercises.length > 1 ? draftMove(d, 0, 1).draft : d),
      con(B, draftAddSet),
      (d) => draftToggleSuperset(d, 0),
    ];
    let vistos = 0;
    for (const [, dia] of DIAS)
      for (let m = 0; m < 2 ** pasos.length; m++) {
        const d = markAllDone(pasos.reduce((x, f, k) => (m & (1 << k) ? f(x) : x), abre(t, dia)));
        const r = sheetChanges(d, t, FULL);
        if (!r) continue;
        const quedan = r.exercises.map((e) => e.exercise_id);
        const texto = changesText(r.changes).toLowerCase();
        for (const e of t.exercises)
          if (!quedan.includes(e.exercise_id)) {
            vistos++;
            if (!new RegExp(`(quitaste|cambiaste) .*${exerciseName(e.exercise_id).toLowerCase()}`).test(texto)) expect.fail(`sale ${e.exercise_id} y dice «${texto}»`);
          }
      }
    expect(vistos).toBeGreaterThan(1000);
  }, 60_000);
  it('«Deshacer» la regresa como estaba, sin tocar las demás ni pisar un cambio nuevo', () => {
    const lista = [t, { ...rutina([B]), id: 'b' }];
    const con = keepChanges(lista, markAllDone(draftAddPlanned(draftRemoveExercise(abre(t), 1), plan(X))), FULL, SAVED);
    expect(con[0]!.exercises.map((e) => e.exercise_id)).toEqual([A, C, D, X]);
    expect(undoKeep(con, t, con[0]!)).toEqual(lista);
    const otra = con.map((x) => (x.id === t.id ? { ...x, exercises: x.exercises.slice(1) } : x));
    expect(undoKeep(otra, t, con[0]!)).toEqual(otra);
  });
});

describe('guardar como rutina tuya', () => {
  const hoja = (intensity: 'train' | 'light') => markAllDone(draftFromRoutine(buildRoutine({ focus: 'push', intensity, history: [PUSH_DAY(3)], pains: [], today: TODAY }), 's1', START));
  const opts = { id: 'nueva', savedAt: SAVED };
  const todas = (d: Draft): FullSets => Object.fromEntries(d.log.exercises.map((e) => [e.exercise_id, sets(4, 8, 80)]));

  it('un día suave la guarda completa, aparte y fuera del plan', () => {
    const d = hoja('light');
    expect(isRolarSheet(d)).toBe(true);
    expect(Math.max(...d.log.exercises.map((e) => e.sets.length))).toBeLessThan(4);
    const r = keepAsNew([t], d, todas(d), opts)!;
    expect(r.had).toBe(false);
    expect(r.list.find((x) => x.id === 'dia-a')).toEqual(t);
    const nueva = r.list.find((x) => x.id === 'nueva')!;
    expect(nueva.in_plan).toBe(false);
    expect(nueva.exercises.every((e) => e.sets.length === 4)).toBe(true);
  });
  it('si coincide con una de tu plan, no la pisa: dice que ya la tienes', () => {
    const d = hoja('light');
    const mia = rutina(d.log.exercises.map((e) => e.exercise_id));
    const r = keepAsNew([mia], d, todas(d), opts)!;
    expect([r.had, r.saved.name]).toEqual([true, 'Día A']);
    expect(r.list).toEqual([mia]);
  });
  it('en un día fuerte valen las series que dejaste, y lo que agregaste y no hiciste no va', () => {
    const d = draftAddPlanned(draftRemoveSet(hoja('train'), 0, 3), plan(X));
    const r = keepAsNew([], d, todas(d), opts)!;
    expect(r.saved.exercises[0]!.sets).toHaveLength(3);
    expect(r.saved.exercises.map((e) => e.exercise_id)).not.toContain(X);
  });
  it('lo que dejaste a la primera serie porque dolió se guarda con sus series completas', () => {
    const abierta = toggleDone({ ...hoja('train'), done: hoja('train').done.map((r) => r.map(() => false)) }, 0, 0);
    const d = draftSwapOut(abierta, 0, plan(X));
    expect(d.log.exercises[0]!.sets).toHaveLength(1);
    expect(keepAsNew([], d, todas(d), opts)!.saved.exercises[0]!.sets).toHaveLength(4);
  });
  it('si no cabe, lo dice y no borra ninguna, del plan o suelta', () => {
    const muchas = (n: number, plan: boolean) => Array.from({ length: n }, (_, k) => ({ ...rutina([A]), id: `r${k}`, in_plan: plan }));
    const d = hoja('train');
    for (const lista of [muchas(40, true), [...muchas(39, true), { ...rutina([B]), id: 'suelta', in_plan: false }]]) expect(keepAsNew(lista, d, todas(d), opts)).toMatchObject({ full: true, had: false, list: lista });
    expect(keepAsNew(muchas(39, true), d, todas(d), opts)).toMatchObject({ full: false });
    const mano: Draft = { ...emptyDraft('m', START), log: { exercises: [{ exercise_id: B, sets: sets(2, 5) }], unknown: [] }, done: [[true, true]] };
    expect(keepSession(muchas(40, false), mano, FULL, opts)).toMatchObject({ full: true, list: muchas(40, false) });
  });
  it('corregir desde el Diario una sesión suave nunca recorta una rutina tuya', () => {
    const log = { exercises: t.exercises.map((e) => ({ exercise_id: e.exercise_id, sets: sets(2, 8, 60) })), unknown: [] };
    const vieja = draftFromSession({ id: 's', performed_at: START, source: 'guided', log, intensity: 'light' });
    expect(keepSession([t], vieja, {}, opts)).toMatchObject({ had: true, list: [t] });
    expect(keepSession([], vieja, todas(vieja), opts)!.saved.exercises[0]!.sets).toHaveLength(4);
  });
  it('la que escribes a mano se guarda como siempre', () => {
    const mano: Draft = { ...emptyDraft('m', START), log: { exercises: [{ exercise_id: A, sets: sets(2, 5, 100) }], unknown: [] }, done: [[true, true]] };
    expect(keepSession([], mano, FULL, opts)!.list).toMatchObject([{ id: 'nueva', exercises: [{ sets: sets(2, 5, 100) }] }]);
    const mia = rutina([A]);
    expect(keepSession([mia], mano, FULL, opts)).toMatchObject({ had: true, list: [{ id: 'dia-a', in_plan: true, exercises: [{ sets: sets(2, 5, 100) }] }] });
  });
});

describe('lo que sale de la hoja por un dolor o por gusto se dice', () => {
  const fuera = { was: 'back_squat', to: null, started: false };
  const cambio = { was: 'back_squat', to: 'hip_thrust', started: false };
  it('con parecido, por cuál; sin él, por qué no', () => {
    expect(swapsText([cambio], 'knee')).toBe('Cambié sentadilla con barra por empuje de cadera.');
    expect(swapsText([fuera], 'knee')).toBe('Sentadilla con barra sale de hoy: no hay otro que no cargue la rodilla.');
    expect(swapsText([fuera], 'pains')).toBe('Sentadilla con barra sale de hoy: no hay otro que no cargue lo que te duele.');
    expect(swapsText([fuera], null)).toBe('Sentadilla con barra sale de hoy: no hay otro para hoy.');
  });
  it('si ya llevabas series, dice que es lo que faltaba', () => {
    expect(swapsText([{ ...cambio, started: true }], 'knee')).toBe('Cambié lo que faltaba de sentadilla con barra por empuje de cadera.');
    expect(swapsText([{ ...fuera, started: true }], 'knee')).toMatch(/^Lo que faltaba de sentadilla con barra sale de hoy/);
  });
  it('varios de una vez, cada uno por su nombre', () => {
    expect(swapsText([cambio, { ...fuera, was: 'leg_press' }, { ...fuera, was: 'leg_extension' }], 'knee')).toMatch(/^Cambié sentadilla con barra por empuje de cadera\. .+ y .+ salen de hoy: no hay otro que no cargue la rodilla\.$/);
  });
});
