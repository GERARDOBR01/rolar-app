import type { Joint } from '@rolar/catalog';
import { describe, expect, it } from 'vitest';

import { catalogItem, FOCI } from './body';
import { coachPlan } from './coach';
import { addDays, weekday } from './dates';
import { PLACES, trainingFit, type Place, type TrainingAnswers } from './profile';
import { recommend, type DayContext } from './recommend';
import { matWork } from './matwork';
import { foodDayName } from './nutrition';
import { buildRoutine } from './routine';
import { routineFromTemplate, type Template } from './templates';
import { at, bjj, gym, LEG_DAY, NOW, PUSH_DAY, sets, TODAY } from './test-helpers';
import { dayOptions, trainingToday } from './today';

const ctx = (over: Partial<DayContext> = {}): DayContext => ({ now: NOW, today: TODAY, activities: [], nextBjj: null, energy: null, pains: [], ...over });
const JOINTS: Joint[] = ['neck', 'shoulder', 'elbow', 'wrist', 'hand', 'lower_back', 'hip', 'knee', 'ankle'];
const hurt = (joints: Joint[], level: 2 | 3 = 2) => joints.map((joint) => ({ joint, level, since: TODAY }));
const SUNDAY = '2026-11-15';
const sunday = (over: Partial<DayContext> = {}) => ctx({ now: Date.parse(at(SUNDAY, 11)), today: SUNDAY, gymDays: [1, 3, 5], ...over });
/** Cómo llama Comida al día, con lo que Hoy propone primero. */
const food = (c: DayContext, o = dayOptions({ ctx: c })) =>
  foodDayName(trainingToday(c, o, null));

describe('cuenta nueva', () => {
  it('en domingo no le quedó nada pendiente: Hoy y Comida dicen descanso', () => {
    const c = sunday({ startedOn: SUNDAY });
    const options = dayOptions({ ctx: c });
    expect(options[0]).toMatchObject({ kind: 'rest', title: 'Descanso' });
    expect(options.flatMap((o) => o.reasons).join(' ')).not.toContain('pendiente');
    expect(food(c)).toBe('Descanso');
  });
  it('si llegó el jueves, solo cuenta el viernes', () => {
    expect(recommend(sunday({ startedOn: '2026-11-12' }))[0]!.reasons.join(' ')).toContain('pendiente');
    expect(recommend(sunday({ startedOn: '2026-11-14' }))[0]!.kind).toBe('rest');
  });
  it('quien ya estaba sigue viendo su día pendiente, y Comida lo sabe', () => {
    const c = sunday({ startedOn: '2026-01-10' });
    expect(recommend(c)).toEqual(recommend(sunday()));
    expect(recommend(c)[0]!.reasons.join(' ')).toContain('pendiente');
    expect(food(c)).toBe('Día de gym');
  });
  it('si ya hiciste los días de la semana, ninguna de las dos dice gym', () => {
    const c = ctx({ today: TODAY, gymDays: [1, 4], activities: [PUSH_DAY(2), LEG_DAY(3)] });
    expect(weekday(TODAY)).toBe(4);
    expect(food(c)).toBe('Descanso');
  });
});

describe('la comida del día', () => {
  const mat = (over: Partial<DayContext> = {}) => ctx({ nextBjj: { date: TODAY, kind: 'mixed' }, matDays: [2, 4], ...over });
  it('un día de clase que no es de gym es de jiu jitsu; si también es de gym, los dos', () => {
    expect(food(mat({ gymDays: [1, 3, 5] }))).toBe('Día de jiu jitsu');
    const both = mat({ gymDays: [1, 4] });
    expect(food(both)).toBe(dayOptions({ ctx: both })[0]!.focus ? 'Gym y jiu jitsu' : 'Día de jiu jitsu');
  });
  it('con una señal de alarma o nueve zonas, ni la clase cuenta', () => {
    expect(food(mat({ alarm: { day: TODAY, kind: 'chest', level: 'now' } }))).toBe('Descanso');
    expect(food(mat({ pains: hurt(JOINTS) }))).toBe('Descanso');
  });
});

describe('dolor en demasiadas zonas', () => {
  it('con las nueve propone solo descanso, y dice cuándo ver a alguien', () => {
    const options = dayOptions({ ctx: ctx({ pains: hurt(JOINTS) }) });
    expect(options).toHaveLength(1);
    expect(options[0]).toMatchObject({ kind: 'rest', focus: null, stop: true });
    expect(options[0]!.reasons.join(' ')).toMatch(/9 zonas.*médico/);
  });
  it('con cinco zonas, o tres fuertes, también; con cuatro se sigue entrenando lo que se puede', () => {
    expect(recommend(ctx({ pains: hurt(JOINTS.slice(0, 5)) }))[0]!.stop).toBe(true);
    expect(recommend(ctx({ pains: hurt(['knee', 'hip', 'ankle'], 3) }))[0]!.stop).toBe(true);
    expect(recommend(ctx({ pains: hurt(['neck', 'hand', 'knee', 'ankle']) }))[0]!.focus).not.toBeNull();
  });
  it('una rutina tuya de la que no queda nada no se propone', () => {
    const neck: Template = { id: 'r1', name: 'Cuello', focus: 'pull', exercises: [{ exercise_id: 'neck_flexion', sets: sets(3, 12, 5) }], saved_at: '2026-11-01T00:00:00.000Z', in_plan: true };
    expect(dayOptions({ ctx: ctx(), templates: [neck] })[0]!.template).toBe('r1');
    expect(dayOptions({ ctx: ctx({ pains: hurt(['neck']) }), templates: [neck] }).some((o) => o.template)).toBe(false);
  });
  it('ninguna combinación de hasta cuatro zonas, en ningún lugar, abre una hoja vacía', () => {
    const empty: string[] = [];
    for (const place of PLACES as Place[])
      for (let mask = 0; mask < 512; mask++) {
        const pains = hurt(JOINTS.filter((_, k) => mask & (1 << k)));
        const fit = trainingFit({ ...ANSWERS, place }, [], TODAY).fit;
        for (const mat of [[], [2, 4]])
          for (const o of dayOptions({ ctx: ctx({ pains, matDays: mat }), sheet: { fit } }))
            if (o.focus && !buildRoutine({ focus: o.focus, whole: !!o.whole, intensity: o.kind === 'light' ? 'light' : 'train', history: [], pains, today: TODAY, fit }).exercises.length) empty.push(`${place} ${pains.map((p) => p.joint)} ${o.title}`);
      }
    expect(empty).toEqual([]);
  });
});

describe('una señal de alarma', () => {
  const alarm = { day: TODAY, kind: 'chest' as const, level: 'now' as const };
  it('ese día no se propone entreno, ni tu rutina ni lo que pidas; al otro día, sí', () => {
    const mine: Template = { id: 'r1', name: 'Mía', focus: 'push', exercises: [{ exercise_id: 'bench_press', sets: sets(3, 8, 60) }], saved_at: '2026-11-01T00:00:00.000Z', in_plan: true };
    expect(dayOptions({ ctx: ctx({ alarm }), templates: [mine], minutes: 30 })).toEqual([expect.objectContaining({ kind: 'rest', focus: null, stop: true })]);
    expect(coachPlan(ctx({ alarm }), { kind: 'checkin', wants: 'legs' }).options.every((o) => !o.focus)).toBe(true);
    expect(dayOptions({ ctx: ctx({ alarm: { ...alarm, day: addDays(TODAY, -1) } }) })[0]!.focus).not.toBeNull();
  });
});

const ANSWERS: TrainingAnswers = { goal: null, style: null, experience: null, place: null, gymDays: null, bornYear: 1995 };
const YOUNG = { ...ANSWERS, bornYear: 2013 };
const sheet = (answers: TrainingAnswers, history = [] as ReturnType<typeof gym>[], over = {}) =>
  FOCI.map((focus) => buildRoutine({ focus, intensity: 'train', history, pains: [], today: TODAY, ...trainingFit(answers, history, TODAY), ...over }));
const ids = (list: ReturnType<typeof sheet>) => list.flatMap((r) => r.exercises.map((e) => e.exercise_id));

describe('quien no dijo su experiencia', () => {
  it('la primera hoja es de ejercicios fáciles de aprender, sin cuello', () => {
    for (const id of ids(sheet(ANSWERS))) {
      expect(catalogItem(id)!.level, id).toBe('beginner');
      expect(catalogItem(id)!.muscle).not.toBe('neck');
    }
    expect(ids(sheet(ANSWERS)).length).toBeGreaterThan(11);
    expect(ids(sheet(ANSWERS))).not.toContain('pull_up');
  });
  it('un adulto con historia no ve ningún cambio', () => {
    const history = [PUSH_DAY(3), LEG_DAY(5)];
    expect(trainingFit(ANSWERS, history, TODAY)).toEqual({ fit: {} });
    expect(sheet(ANSWERS, history)).toEqual(FOCI.map((focus) => buildRoutine({ focus, intensity: 'train', history, pains: [], today: TODAY })));
    expect(trainingFit({ ...ANSWERS, goal: 'muscle', experience: 'years' }, [], TODAY)).toEqual({ style: 'bodybuilding', goal: 'muscle', fit: {} });
  });
});

describe('de 13 a 17 años', () => {
  const GOALS = ['mat', 'strength', 'muscle', 'health', null] as const;
  // Con y sin experiencia, con cada meta, y con historia de pesos altos, pocas reps y al fallo.
  const heavy = [gym(2, [['bench_press', sets(4, 3, 90)], ['triceps_pushdown', sets(3, 6, 40)]]), gym(4, [['back_squat', sets(4, 5, 100)], ['leg_extension', sets(3, 20, 30)]]), gym(6, [['neck_flexion', sets(3, 12, 10)], ['shrug', sets(3, 10, 40)], ['barbell_row', sets(3, 5, 60)]])];
  it('nunca menos de 8 ni más de 15 con peso, nunca al fallo y nada de cuello', () => {
    for (const goal of GOALS)
      for (const experience of ['new', 'some', 'years', null] as const)
        for (const history of [[], heavy])
          for (const e of sheet({ ...YOUNG, goal, experience }, history).flatMap((r) => r.exercises)) {
            for (const s of [...e.sets, ...(e.progression?.sets ?? [])]) {
              expect(s.to_failure, e.exercise_id).toBeUndefined();
              if (s.reps !== undefined) expect(s.reps, `${e.exercise_id} ${goal}`).toBeGreaterThanOrEqual(8);
              if (s.reps !== undefined && s.weight) expect(s.reps, e.exercise_id).toBeLessThanOrEqual(15);
            }
            const item = catalogItem(e.exercise_id)!;
            expect(item.muscle).not.toBe('neck');
            expect(item.level).not.toBe('advanced');
            expect(item.tracking === 'weight' && item.joints!.includes('neck'), e.exercise_id).toBe(false);
          }
  });
  it('lo pesado vuelve con menos peso, uno que dé para 8', () => {
    const bench = sheet(YOUNG, heavy)[0]!.exercises.find((e) => e.exercise_id === 'bench_press')!;
    expect(bench.sets[0]).toMatchObject({ reps: 8, weight: 77.5 });
  });
  it('sube más despacio: hasta completar 15, el salto más chico, y aunque se sienta fácil no se adelanta', () => {
    const leg = (reps: number, rir?: number) => [gym(3, [['leg_press', sets(3, reps, 60).map((s) => ({ ...s, ...(rir !== undefined ? { rir } : {}) }))]])];
    const up = (answers: TrainingAnswers, h: ReturnType<typeof gym>[]) => sheet(answers, h)[2]!.exercises.find((e) => e.exercise_id === 'leg_press')!.progression;
    expect(up(ANSWERS, leg(12))!.sets[0]!.weight).toBe(65);
    expect(up(YOUNG, leg(12))).toMatchObject({ rep: true, sets: [{ reps: 13, weight: 60 }, {}, {}] });
    expect(up(YOUNG, leg(12, 3))).toMatchObject({ rep: true, sets: [{ reps: 13, weight: 60 }, {}, {}] });
    expect(up(YOUNG, leg(15, 3))!.sets[0]).toMatchObject({ weight: 62.5, reps: 10 });
  });
  it('cuenta el año en que cumple 18; al que sigue, ya no', () => {
    expect(trainingFit({ ...ANSWERS, bornYear: 2008 }, heavy, TODAY).fit.young).toBe(true);
    expect(trainingFit({ ...ANSWERS, bornYear: 2007 }, heavy, TODAY).fit).toEqual({});
    expect(trainingFit({ ...ANSWERS, bornYear: null }, heavy, TODAY).fit).toEqual({});
  });
  it('en un día de jiu jitsu tampoco sale cuello', () => {
    const needs = (answers: TrainingAnswers) =>
      matWork(sheet(answers)[0]!, { activities: [bjj(5, 'mixed')], pains: [], today: TODAY, now: NOW, nextBjj: null, fit: trainingFit(answers, [], TODAY).fit }, 4).map((w) => w.need);
    expect(needs({ ...ANSWERS, experience: 'some' })).toContain('neck');
    expect(needs(YOUNG)).not.toContain('neck');
    expect(needs(ANSWERS)).not.toContain('neck');
  });
  it('una rutina pegada de 5 reps va de 8, y no baja de peso cada vez que la repite', () => {
    const template: Template = { id: 'r1', name: '5x5', focus: 'legs', exercises: [{ exercise_id: 'back_squat', sets: sets(5, 5, 60) }, { exercise_id: 'neck_flexion', sets: sets(3, 12, 5) }], saved_at: '2026-11-01T00:00:00.000Z' };
    const of = (history: ReturnType<typeof gym>[]) => routineFromTemplate({ template, intensity: 'train', history, pains: [], today: TODAY, fit: trainingFit(YOUNG, history, TODAY).fit }).exercises;
    expect(of([]).map((e) => e.exercise_id)).toEqual(['back_squat']);
    expect(of([])[0]!.sets[0]!.reps).toBe(8);
    expect(of([gym(3, [['back_squat', sets(5, 8, 50)]])])[0]!.sets[0]).toMatchObject({ reps: 8, weight: 50 });
  });
});
