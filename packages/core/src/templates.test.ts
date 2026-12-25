import type { GymLog } from '@rolar/catalog';
import { describe, expect, it } from 'vitest';

import type { GymActivity } from './activity';
import { draftFromRoutine } from './guided';
import { PROGRAMS } from '@rolar/catalog';

import { catalogItem, sessionFocus } from './body';
import {
  addTemplates,
  adoptProgram,
  MAX_TEMPLATES,
  moveTemplate,
  nextInPlan,
  programTemplates,
  putTemplate,
  removeTemplate,
  routineFromTemplate,
  sameRoutine,
  shortCut,
  saveTemplate,
  templateFromLog,
  templateName,
  templateShare,
  withPlan,
  type Template,
} from './templates';

const TODAY = '2026-11-17';
const LOG: GymLog = {
  exercises: [
    { exercise_id: 'bench_press', superset_group: 1, sets: [{ reps: 8, weight: 80, unit: 'kg', rpe: 9 }, { reps: 8, weight: 80, unit: 'kg', to_failure: true }] },
    { exercise_id: 'barbell_row', superset_group: 1, sets: [{ reps: 10, weight: 60, unit: 'kg' }] },
    { exercise_id: 'back_squat', sets: [] },
  ],
  unknown: [],
};
const make = (id: string, log = LOG) => templateFromLog(log, { id, focus: 'push', savedAt: '2026-11-17T10:00:00Z' })!;

describe('templateFromLog', () => {
  it('guarda ejercicios, orden y superseries, sin lo que no se planea', () => {
    const t = make('a');
    expect(t.exercises.map((e) => e.exercise_id)).toEqual(['bench_press', 'barbell_row']);
    expect(t.exercises[0]!.superset_group).toBe(1);
    expect(t.exercises[0]!.sets).toEqual([
      { reps: 8, weight: 80, unit: 'kg' },
      { reps: 8, weight: 80, unit: 'kg' },
    ]);
    expect(t.name).toBe('Press banca y Remo con barra');
  });

  it('sin series no hay rutina', () => {
    expect(templateFromLog({ exercises: [{ exercise_id: 'bench_press', sets: [] }], unknown: [] }, { id: 'x', focus: null, savedAt: '' })).toBeNull();
  });

  it('el nombre resume los demás', () => {
    expect(templateName(['bench_press', 'barbell_row', 'back_squat', 'deadlift'].map((exercise_id) => ({ exercise_id })))).toBe(
      'Press banca, Remo con barra y 2 más',
    );
  });
});

describe('la lista', () => {
  it('la nueva va primero, la igual se actualiza en su lugar y hay un tope', () => {
    let list: Template[] = [];
    list = saveTemplate(list, make('a'));
    list = saveTemplate(list, make('b', { ...LOG, exercises: LOG.exercises.slice(1) }));
    list = saveTemplate(list, make('c'));
    expect(list.map((t) => t.id)).toEqual(['b', 'a']);
    for (let n = 0; n < MAX_TEMPLATES + 5; n++) list = saveTemplate(list, make(`n${n}`, { exercises: [{ exercise_id: 'bench_press', sets: [{ reps: n + 1 }] }, ...Array(n).fill({ exercise_id: 'barbell_row', sets: [{ reps: 5 }] })], unknown: [] }));
    expect(list).toHaveLength(MAX_TEMPLATES);
    expect(removeTemplate(list, list[0]!.id)).toHaveLength(MAX_TEMPLATES - 1);
  });

  it('subir y bajar se mueve entre las de tu plan, aunque haya guardadas en medio', () => {
    const list = [tpl('p1', ['bench_press'], { in_plan: true }), tpl('g1', ['back_squat']), tpl('p2', ['deadlift'], { in_plan: true })];
    expect(moveTemplate(list, 'p2', -1).map((t) => t.id)).toEqual(['p2', 'g1', 'p1']);
    expect(moveTemplate(list, 'p1', 1).map((t) => t.id)).toEqual(['p2', 'g1', 'p1']);
    expect(moveTemplate(list, 'p1', -1)).toBe(list);
    expect(moveTemplate(list, 'g1', 1)).toBe(list);
  });

  it('guardar como rutina una que ya está en tu plan la actualiza: no se sale del plan ni pierde su nombre', () => {
    const plan = tpl('dia-a', ['bench_press', 'barbell_row'], { name: 'Día A', in_plan: true, source: 'book', used_at: '2026-11-19T10:00:00Z' });
    const other = tpl('otra', ['back_squat']);
    const fresh = { ...tpl('nueva', ['bench_press', 'barbell_row']), saved_at: '2026-11-21T10:00:00Z' };
    fresh.exercises[0]!.sets = [{ reps: 6, weight: 90, unit: 'kg' }];
    const list = saveTemplate([other, plan], fresh);
    expect(list.map((t) => t.id)).toEqual(['otra', 'dia-a']);
    expect(list[1]).toMatchObject({ name: 'Día A', in_plan: true, source: 'book', saved_at: '2026-11-21T10:00:00Z' });
    expect(list[1]!.exercises[0]!.sets).toEqual([{ reps: 6, weight: 90, unit: 'kg' }]);
    expect(sameRoutine(list, fresh)?.name).toBe('Día A');
  });

  it('al llegar al tope se van las guardadas más viejas, nunca las de tu plan', () => {
    const plan = Array.from({ length: 5 }, (_, k) => tpl(`p${k}`, ['bench_press'], { in_plan: true, saved_at: '2026-01-01T00:00:00Z' }));
    const saved = Array.from({ length: MAX_TEMPLATES - 5 }, (_, k) => tpl(`s${k}`, ['back_squat'], { saved_at: `2026-11-${String(k % 28 + 1).padStart(2, '0')}T00:00:00Z` }));
    const list = putTemplate([...plan, ...saved], tpl('nueva', ['deadlift'], { saved_at: '2026-12-01T00:00:00Z' }));
    expect(list).toHaveLength(MAX_TEMPLATES);
    expect(list.filter((t) => t.in_plan)).toHaveLength(5);
    expect(list.at(-1)!.id).toBe('nueva');
    expect(list.some((t) => t.id === 's0')).toBe(false);
  });
});

describe('routineFromTemplate', () => {
  const past: GymActivity = {
    type: 'gym',
    at: '2026-11-14T10:00:00Z',
    exercises: [{ exercise_id: 'bench_press', sets: [8, 8, 8].map((reps) => ({ reps, weight: 85, unit: 'kg' as const })) }],
  };

  it('toma lo de tu última vez y, si nunca lo hiciste, lo de la rutina', () => {
    const r = routineFromTemplate({ template: make('a'), intensity: 'train', history: [past], pains: [], today: TODAY });
    expect(r.focus).toBe('push');
    expect(r.exercises[0]!.sets.every((s) => s.weight === 85)).toBe(true);
    expect(r.exercises[0]!.last).toContain('85 kg');
    expect(r.exercises[1]!.sets).toEqual([{ reps: 10, weight: 60, unit: 'kg' }]);
    expect(r.exercises[1]!.last).toBeNull();
  });

  it('el borrador conserva las superseries', () => {
    const d = draftFromRoutine(routineFromTemplate({ template: make('a'), intensity: 'train', history: [], pains: [], today: TODAY }), 's', '2026-11-17T10:00:00Z');
    expect(d.log.exercises.map((e) => e.superset_group)).toEqual([1, 1]);
    expect(d.source).toBe('guided');
  });

  it('en un día suave, una serie menos (nunca menos de dos)', () => {
    const r = routineFromTemplate({ template: make('a'), intensity: 'light', history: [past], pains: [], today: TODAY });
    expect(r.exercises[0]!.sets).toHaveLength(2);
    expect(r.exercises[0]!.progression).toBeNull();
  });
});

const tpl = (id: string, ids: string[], extra: Partial<Template> = {}): Template => ({
  id,
  name: id,
  focus: null,
  exercises: ids.map((exercise_id) => ({ exercise_id, sets: [{ reps: 8 }, { reps: 8 }] })),
  saved_at: '2026-11-20T10:00:00Z',
  ...extra,
});

describe('tus rutinas: el editor', () => {
  it('guardar una que existe la deja en su lugar; una nueva va al final; nunca borra otra igual', () => {
    const A = tpl('a', ['bench_press']);
    const B = tpl('b', ['bench_press']);
    let list = putTemplate([], A);
    list = putTemplate(list, B);
    expect(list.map((t) => t.id)).toEqual(['a', 'b']);
    list = putTemplate(list, { ...A, name: 'Día A' });
    expect(list.map((t) => t.name)).toEqual(['Día A', 'b']);
    expect(addTemplates([], [A, B]).map((t) => t.id)).toEqual(['a', 'b']);
  });

  it('subir y bajar cambia el orden de tu plan; en las orillas no hace nada', () => {
    const list = [tpl('a', ['bench_press']), tpl('b', ['back_squat']), tpl('c', ['pull_up'])];
    expect(moveTemplate(list, 'c', -1).map((t) => t.id)).toEqual(['a', 'c', 'b']);
    expect(moveTemplate(list, 'a', -1)).toBe(list);
    expect(moveTemplate(list, 'c', 1)).toBe(list);
  });
});

describe('tu plan: la rutina que sigue', () => {
  const A = tpl('a', ['bench_press', 'overhead_press', 'triceps_pushdown'], { in_plan: true });
  const B = tpl('b', ['back_squat', 'romanian_deadlift', 'leg_press'], { in_plan: true });
  const C = tpl('c', ['pull_up', 'barbell_row', 'barbell_curl'], { in_plan: true });
  const loose = tpl('suelta', ['bench_press']);

  it('sin haber empezado ninguna, la primera; luego, la que sigue a la última que hiciste, y da la vuelta', () => {
    expect(nextInPlan([loose, A, B, C])!.id).toBe('a');
    expect(nextInPlan([A, { ...B, used_at: '2026-11-20T10:00:00Z' }, C])!.id).toBe('c');
    expect(nextInPlan([A, B, { ...C, used_at: '2026-11-21T10:00:00Z' }])!.id).toBe('a');
    expect(nextInPlan([{ ...A, used_at: '2026-11-22T10:00:00Z' }, { ...B, used_at: '2026-11-20T10:00:00Z' }, C])!.id).toBe('b');
  });

  it('si lo que duele deja menos de la mitad de la que sigue, salta a la que sí se puede', () => {
    const knee = [{ joint: 'knee' as const, level: 2 as const, since: '2026-11-20' }];
    expect(templateShare(B, new Set(['knee']))).toBeLessThan(0.5);
    expect(nextInPlan([A, B, C].map((t) => (t.id === 'a' ? { ...t, used_at: '2026-11-20T10:00:00Z' } : t)), knee)!.id).toBe('c');
  });

  it('sin rutinas en tu plan, nada', () => {
    expect(nextInPlan([loose])).toBeNull();
    expect(nextInPlan([])).toBeNull();
  });
});

describe('las rutinas del libro', () => {
  it('un programa da una rutina por día de gym, en tu plan, con sus series', () => {
    const ppl = PROGRAMS.find((p) => p.id === 'ppl_bjj')!;
    let n = 0;
    const ts = programTemplates(ppl, { newId: () => `t${n++}`, savedAt: '2026-11-26T10:00:00Z' });
    expect(ts.map((t) => t.name)).toEqual(['Empuje y hombro sano', 'Jalón y agarre', 'Pierna y cadera']);
    expect(ts.map((t) => t.focus)).toEqual(['push', 'pull', 'legs']);
    expect(ts.every((t) => t.in_plan && t.source === 'book')).toBe(true);
    expect(ts[0]!.exercises[0]).toEqual({ exercise_id: 'bench_press', sets: Array(4).fill({ reps: 6 }) });
  });

  it('el día que dice ser empuje, jalón o pierna lo es también para las reglas (lo que trae manda en Hoy)', () => {
    for (const p of PROGRAMS) {
      for (const t of programTemplates(p, { newId: () => 'x', savedAt: '' })) {
        if (t.focus) expect(sessionFocus(t.exercises), `${p.id}/${t.name}`).toBe(t.focus);
      }
    }
  });

  it('usar otra vez el mismo programa cambia solo las copias idénticas; la que editaste se queda, fuera del plan', () => {
    const ppl = PROGRAMS.find((p) => p.id === 'ppl_bjj')!;
    let n = 0;
    const newId = () => `t${n++}`;
    const first = adoptProgram([], programTemplates(ppl, { newId, savedAt: '2026-11-26T10:00:00Z' }));
    // Usaste el empuje, y al jalón le cambiaste las reps de las dominadas.
    const used = first.map((t, k) =>
      k === 0 ? { ...t, used_at: '2026-11-27' } : k === 1 ? { ...t, exercises: t.exercises.map((e, i) => (i === 0 ? { ...e, sets: e.sets.map(() => ({ reps: 5 })) } : e)) } : t,
    );
    const again = adoptProgram(used, programTemplates(ppl, { newId, savedAt: '2026-12-05T10:00:00Z' }));
    expect(again).toHaveLength(4);
    const plan = again.filter((t) => t.in_plan);
    expect(plan.map((t) => t.name)).toEqual(['Empuje y hombro sano', 'Jalón y agarre', 'Pierna y cadera']);
    expect(plan[0]!.used_at).toBe('2026-11-27');
    const edited = again.find((t) => !t.in_plan)!;
    expect(edited.id).toBe('t1');
    expect(edited.exercises[0]!.sets[0]).toEqual({ reps: 5 });
  });

  it('una copia que volvió de la nube (con las llaves en otro orden) sigue contando como idéntica', () => {
    const ppl = PROGRAMS.find((p) => p.id === 'ppl_bjj')!;
    let n = 0;
    const newId = () => `t${n++}`;
    const first = adoptProgram([], programTemplates(ppl, { newId, savedAt: '2026-11-26T10:00:00Z' }));
    // jsonb guarda las llaves ordenadas a su modo: «sets» antes que «exercise_id».
    const fromCloud = first.map((t) => ({ ...t, exercises: t.exercises.map((e) => ({ sets: e.sets, exercise_id: e.exercise_id })) }));
    const again = adoptProgram(fromCloud, programTemplates(ppl, { newId, savedAt: '2026-12-05T10:00:00Z' }));
    expect(again).toHaveLength(3);
    expect(again.every((t) => t.in_plan)).toBe(true);
  });

  it('todos los programas se pueden usar: cada día con ejercicios del catálogo', () => {
    for (const p of PROGRAMS) {
      const ts = programTemplates(p, { newId: () => 'x', savedAt: '' });
      expect(ts.length, p.id).toBeGreaterThan(0);
      for (const t of ts) for (const e of t.exercises) expect(catalogItem(e.exercise_id), `${p.id}/${e.exercise_id}`).not.toBeNull();
    }
  });
});

describe('una rutina tuya con algo que duele', () => {
  it('lo que carga el hombro se cambia por un parecido que no lo carga; lo demás se queda', () => {
    const t = tpl('a', ['bench_press', 'leg_press']);
    const shoulder = [{ joint: 'shoulder' as const, level: 2 as const, since: TODAY }];
    const r = routineFromTemplate({ template: t, intensity: 'train', history: [], pains: shoulder, today: TODAY });
    const ids = r.exercises.map((e) => e.exercise_id);
    expect(ids).toContain('leg_press');
    expect(ids).not.toContain('bench_press');
    for (const id of ids) expect(catalogItem(id)!.joints, id).not.toContain('shoulder');
  });

  it('una molestia (nivel 1) no cambia nada', () => {
    const t = tpl('a', ['bench_press']);
    const r = routineFromTemplate({ template: t, intensity: 'train', history: [], pains: [{ joint: 'shoulder', level: 1, since: TODAY }], today: TODAY });
    expect(r.exercises.map((e) => e.exercise_id)).toEqual(['bench_press']);
  });

  it('el cambio cabe en tu equipo', () => {
    const t = tpl('a', ['back_squat']);
    const knee = [{ joint: 'lower_back' as const, level: 2 as const, since: TODAY }];
    const r = routineFromTemplate({ template: t, intensity: 'train', history: [], pains: knee, today: TODAY, fit: { equipment: ['bodyweight', 'band'] } });
    for (const e of r.exercises) expect(['bodyweight', 'band']).toContain(catalogItem(e.exercise_id)!.equipment);
  });
});


describe('Hoy con tu plan (withPlan)', () => {
  const legs = tpl('pierna', ['back_squat', 'leg_press', 'leg_curl'], { in_plan: true, focus: 'legs' });
  const options = [
    { kind: 'train' as const, focus: 'push' as const, title: 'Pecho, hombro y tríceps', reasons: ['Ayer fue espalda, esfuerzo 8.'] },
    { kind: 'light' as const, focus: 'legs' as const, title: 'Pierna', reasons: ['Mañana hay rolas: suave y sin llegar al fallo.'] },
    { kind: 'rest' as const, focus: null, title: 'Descanso', reasons: ['Si el cuerpo lo pide, descansar también cuenta.'] },
  ];

  it('la rutina que sigue toma el lugar del gym, con la intensidad y las razones de su día', () => {
    const out = withPlan(options, legs, []);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ kind: 'light', focus: 'legs', title: 'pierna', template: 'pierna', reasons: ['Mañana hay rolas: suave y sin llegar al fallo.'] });
    expect(out[1]!.focus).toBeNull();
  });

  it('si hoy toca descanso primero, el descanso sigue primero y tu rutina a un toque', () => {
    const restFirst = [options[2]!, options[0]!, options[1]!];
    expect(withPlan(restFirst, legs, []).map((o) => o.template ?? 'descanso')).toEqual(['descanso', 'pierna']);
  });

  it('con algo que duele, dice qué se cambia', () => {
    const knee = [{ joint: 'knee' as const, level: 2 as const, since: TODAY }];
    expect(withPlan(options, legs, knee)[0]!.reasons[0]).toBe('Lo que carga la rodilla se cambia por un parecido.');
  });

  it('sin plan, las opciones de siempre', () => {
    expect(withPlan(options, null, [])).toBe(options);
  });
});

describe('una rutina tuya manda en sus series', () => {
  it('las series y repeticiones son las de tu rutina; el peso, el de tu última vez', () => {
    const t = tpl('coach', ['romanian_deadlift']);
    t.exercises[0]!.sets = [{ reps: 10 }, { reps: 10 }, { reps: 10 }];
    const past: GymActivity = { type: 'gym', at: '2026-11-14T10:00:00Z', exercises: [{ exercise_id: 'romanian_deadlift', sets: [8, 8].map((reps) => ({ reps, weight: 80, unit: 'kg' as const })) }] };
    const r = routineFromTemplate({ template: t, intensity: 'train', history: [past], pains: [], today: TODAY });
    expect(r.exercises[0]!.sets).toEqual(Array(3).fill({ reps: 10, weight: 80, unit: 'kg' }));
  });

  it('sin historia, el peso que diga la rutina; lo que va por tiempo no toma peso', () => {
    const t = tpl('coach', ['bench_press', 'plank']);
    t.exercises[0]!.sets = [{ reps: 6, weight: 80, unit: 'kg' }];
    t.exercises[1]!.sets = [{ duration_s: 45 }];
    const r = routineFromTemplate({ template: t, intensity: 'train', history: [], pains: [], today: TODAY });
    // (Con el estilo de siempre, la última serie va al fallo: eso lo decide el día, no la rutina.)
    expect(r.exercises[0]!.sets).toMatchObject([{ reps: 6, weight: 80, unit: 'kg' }]);
    expect(r.exercises[1]!.sets).toEqual([{ duration_s: 45 }]);
  });

  it('con dolor, Hoy no repite la razón: dice el cambio una vez', () => {
    const legs = tpl('pierna', ['back_squat', 'plank'], { in_plan: true, focus: 'legs' });
    const options = [{ kind: 'train' as const, focus: 'legs' as const, title: 'Pierna', reasons: ['Sin ejercicios que carguen el hombro.', 'Mañana hay rolas.'] }];
    const out = withPlan(options, legs, [{ joint: 'shoulder', level: 2, since: TODAY }]);
    expect(out[0]!.reasons).toEqual(['Lo que carga el hombro se cambia por un parecido.', 'Mañana hay rolas.']);
  });
});

describe('tu rutina en corto', () => {
  const three = [{ reps: 8 }, { reps: 8 }, { reps: 8 }];
  const push = tpl('empuje', ['lateral_raise', 'bench_press', 'chest_fly', 'overhead_press', 'triceps_pushdown', 'incline_bench_press']);
  push.exercises.forEach((e) => (e.sets = three));
  const run = (size?: number, t = push, history: GymActivity[] = []) => routineFromTemplate({ template: t, intensity: 'train', history, pains: [], today: TODAY, ...(size ? { size } : {}) });
  const ids = (r: ReturnType<typeof run>) => r.exercises.map((e) => e.exercise_id);

  it('quedan los básicos y un grupo de cada uno, en tu orden, y dice qué salió', () => {
    const r = run(3);
    expect(ids(r)).toEqual(['bench_press', 'overhead_press', 'triceps_pushdown']);
    expect(r.cut).toEqual(['lateral_raise', 'chest_fly', 'incline_bench_press']);
    expect(draftFromRoutine(r, 's', '2026-11-17T10:00:00Z').cut).toEqual(r.cut);
  });
  it('no toca las series: la próxima vez vuelve entera', () => {
    const short = run(3);
    for (const e of short.exercises) expect(e.sets).toHaveLength(3);
    const done: GymActivity = { type: 'gym', at: '2026-11-15T10:00:00Z', intensity: 'train', exercises: short.exercises.map((e) => ({ exercise_id: e.exercise_id, sets: e.sets })) };
    const next = run(undefined, push, [done]);
    expect(ids(next)).toHaveLength(6);
    for (const e of next.exercises) expect(e.sets).toHaveLength(3);
    expect(next.cut).toBeUndefined();
  });
  it('si cada ejercicio lleva muchas series, caben menos, nunca menos de dos', () => {
    const five = tpl('5x5', ['back_squat', 'bench_press', 'barbell_row', 'overhead_press']);
    five.exercises.forEach((e) => (e.sets = Array(5).fill({ reps: 5 })));
    expect(ids(run(3, five))).toHaveLength(2);
    expect(shortCut(five.exercises, 1)).toHaveLength(2);
  });
  it('si ya cabe, no cambia', () => {
    const t = tpl('corta', ['back_squat', 'leg_curl']);
    expect(ids(run(3, t))).toEqual(['back_squat', 'leg_curl']);
    expect(run(3, t).cut).toBeUndefined();
  });
  it('una superserie sin su pareja va sola', () => {
    const t = { ...push, exercises: push.exercises.map((e, k) => (k < 2 ? { ...e, superset_group: 1 } : e)) };
    expect(run(3, t).exercises.every((e) => e.superset_group === undefined)).toBe(true);
  });
});
