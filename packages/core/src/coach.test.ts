import { describe, expect, it } from 'vitest';

import { answerQuestion, cleanNote, coachPlan, isEmptyRead, readByRules, sizeFor, withTime } from './coach';
import { addDays } from './dates';
import type { DayContext } from './recommend';
import type { Template } from './templates';
import { bjj, gym, NOW, sets, TODAY } from './test-helpers';

const ctx = (over: Partial<DayContext> = {}): DayContext => ({ now: NOW, today: TODAY, activities: [], nextBjj: null, energy: null, pains: [], ...over });
// TODAY es jueves 12 de noviembre de 2026.

describe('readByRules', () => {
  it('lee energía, dolor y el jiu jitsu de mañana en una frase', () => {
    const r = readByRules('Vengo desvelado, me molesta la rodilla y mañana rolo', TODAY);
    expect(r).toMatchObject({
      kind: 'checkin',
      energy: 'low',
      pains: [{ joint: 'knee', level: 1 }],
      next_bjj: { date: addDays(TODAY, 1), kind: 'sparring' },
    });
  });

  it('«esta mañana» es hoy, no mañana', () => {
    expect(readByRules('Rolé esta mañana', TODAY).bjj_done).toEqual({ date: TODAY, kind: 'sparring' });
    expect(readByRules('Rolé esta mañana', TODAY).next_bjj).toBeUndefined();
  });

  it('distingue lo que ya pasó de lo que viene', () => {
    expect(readByRules('Ayer fui a jiu jitsu', TODAY).bjj_done).toEqual({ date: addDays(TODAY, -1), kind: 'mixed' });
    expect(readByRules('El sábado hay torneo', TODAY).next_bjj).toEqual({ date: addDays(TODAY, 2), kind: 'competition' });
    expect(readByRules('El martes rolé', TODAY).bjj_done).toEqual({ date: addDays(TODAY, -2), kind: 'sparring' });
  });

  it('gradúa el dolor y entiende que ya se quitó', () => {
    expect(readByRules('Me duele mucho el hombro', TODAY).pains).toEqual([{ joint: 'shoulder', level: 3 }]);
    expect(readByRules('Me duele la espalda baja', TODAY).pains).toEqual([{ joint: 'lower_back', level: 2 }]);
    expect(readByRules('El codo ya no me duele', TODAY).pains).toEqual([{ joint: 'elbow', level: 0 }]);
  });

  it('una zona nombrada sin dolor no es un dolor, y puede ser lo que quieres', () => {
    const r = readByRules('Dormí bien, quiero hacer pierna, tengo 40 minutos', TODAY);
    expect(r).toMatchObject({ energy: 'high', wants: 'legs', minutes: 40 });
    expect(r.pains).toBeUndefined();
  });

  it('una pregunta no se lee como contexto', () => {
    const r = readByRules('¿Cuándo fue la última vez que hice 100 en banca?', TODAY);
    expect(r.kind).toBe('question');
    expect(isEmptyRead(r)).toBe(true);
  });

  it('si no reconoce nada, queda vacío', () => {
    expect(isEmptyRead(readByRules('Hola', TODAY))).toBe(true);
  });
});

describe('coachPlan', () => {
  it('aplica lo entendido al día y deja que las reglas decidan', () => {
    const plan = coachPlan(ctx({ activities: [gym(2, [['bench_press', sets(3, 8, 80)]], 7)] }), {
      kind: 'checkin',
      energy: 'low',
      pains: [{ joint: 'knee', level: 2 }],
      next_bjj: { date: addDays(TODAY, 1), kind: 'sparring' },
    });
    expect(plan.understood).toEqual(['Llegas con poca energía.', 'Rodilla: duele.', 'Jiu jitsu mañana, rolas.']);
    expect(plan.ops.map((o) => o.kind)).toEqual(['checkin', 'pain', 'next_bjj']);
    // Rodilla lastimada y rolas mañana: pierna no puede ir primero, y con poca energía todo es suave.
    expect(plan.options[0]!.focus).not.toBe('legs');
    expect(plan.options.filter((o) => o.focus).every((o) => o.kind === 'light')).toBe(true);
  });

  it('lo que pides va primero, pero con la intensidad que dan las reglas', () => {
    const base = ctx({ nextBjj: { date: addDays(TODAY, 1), kind: 'sparring' } });
    const plan = coachPlan(base, { kind: 'checkin', wants: 'legs' });
    expect(plan.options[0]).toMatchObject({ focus: 'legs', kind: 'light' });
    expect(plan.understood).toEqual(['Quieres pierna.']);
  });

  it('ignora fechas fuera de rango, dolores que no existen y un jiu jitsu ya anotado', () => {
    const plan = coachPlan(ctx({ activities: [bjj(1, 'sparring')] }), {
      kind: 'checkin',
      pains: [{ joint: 'elbow', level: 0 }],
      next_bjj: { date: addDays(TODAY, 40), kind: 'mixed' },
      bjj_done: { date: addDays(TODAY, -1), kind: 'sparring' },
    });
    expect(plan.ops).toEqual([]);
    expect(plan.understood).toEqual([]);
  });

  it('anota un jiu jitsu ya hecho con lo típico y cuenta para la fatiga', () => {
    const plan = coachPlan(ctx(), { kind: 'checkin', bjj_done: { date: TODAY, kind: 'sparring' } });
    expect(plan.ops[0]).toMatchObject({ kind: 'bjj_done', bjj: 'sparring', minutes: 90, rpe: 8 });
    expect(Date.parse((plan.ops[0] as { at: string }).at)).toBeLessThan(NOW);
    expect(plan.options[0]!.kind).toBe('rest');
  });

  describe('con tu plan, como en Hoy', () => {
    const legs: Template = {
      id: 'r1',
      name: 'Mi pierna',
      focus: 'legs',
      exercises: [{ exercise_id: 'back_squat', sets: sets(3, 5, 100) }],
      saved_at: '2026-11-01T00:00:00.000Z',
      in_plan: true,
    };

    it('propone tu rutina, no el día genérico', () => {
      const plan = coachPlan(ctx(), { kind: 'checkin', energy: 'low' }, { templates: [legs] });
      expect(plan.options[0]).toMatchObject({ template: 'r1', title: 'Mi pierna', kind: 'light' });
    });

    it('si pides otro día, no te la impone', () => {
      expect(coachPlan(ctx(), { kind: 'checkin', wants: 'push' }, { templates: [legs] }).options[0]).toMatchObject({ focus: 'push' });
    });

    it('con poco tiempo es la tuya, en corto; con tiempo de sobra, entera', () => {
      const long = { ...legs, exercises: ['back_squat', 'leg_press', 'leg_curl', 'calf_raise', 'leg_extension'].map((exercise_id) => ({ exercise_id, sets: sets(3, 8) })) };
      const quick = coachPlan(ctx(), { kind: 'checkin', minutes: 30 }, { templates: [long] });
      expect(quick.options[0]).toMatchObject({ template: 'r1' });
      expect(quick.options[0]!.reasons[0]).toContain('en corto');
      expect(quick.options[0]!.size).toBe(3);
      const slow = coachPlan(ctx(), { kind: 'checkin', minutes: 60 }, { templates: [long] });
      expect(slow.options[0]!.size).toBeUndefined();
      expect(slow.options[0]!.reasons.join()).not.toContain('en corto');
      // Si ya cabe, no hay nada que avisar.
      expect(coachPlan(ctx(), { kind: 'checkin', minutes: 30 }, { templates: [legs] }).options[0]!.reasons.join()).not.toContain('en corto');
    });

    it('respeta lo que hoy dijiste que no tocaba', () => {
      const first = coachPlan(ctx(), { kind: 'checkin' }).options[0]!;
      const miss = { day: TODAY, kind: 'other_day' as const, focus: first.focus, title: first.title, intensity: first.kind, reasons: [] };
      expect(coachPlan(ctx(), { kind: 'checkin' }, { misses: [miss] }).options[0]!.focus).not.toBe(first.focus);
    });
  });

  it('con poco tiempo, sesión corta', () => {
    expect(sizeFor(25)).toBe(3);
    expect(sizeFor(40)).toBe(4);
    expect(sizeFor(60)).toBe(5);
    expect(sizeFor(90)).toBe(6);
    expect(sizeFor(undefined)).toBeNull();
    expect(coachPlan(ctx(), { kind: 'checkin', minutes: 30 }).size).toBe(3);
  });
});

describe('cleanNote', () => {
  it('quita aplausos y emojis, y corta a dos frases', () => {
    expect(cleanNote('¡Vamos con todo! 💪 Hoy suave. Mañana rolas. Y otra cosa.')).toBe('Vamos con todo Hoy suave. Mañana rolas.');
  });
  it('tira una nota con números: los números salen de las reglas', () => {
    expect(cleanNote('Haz 5 series de 100 kg.')).toBeNull();
    expect(cleanNote('')).toBeNull();
  });
});

describe('answerQuestion', () => {
  const history = [gym(10, [['bench_press', sets(1, 3, 100)]]), gym(3, [['bench_press', sets(3, 8, 85)]])];
  it('la última vez', () => {
    expect(answerQuestion({ exercise_id: 'bench_press', ask: 'last' }, history, TODAY)).toBe('Press banca, el lunes: 3 de 8 con 85 kg.');
  });
  it('cuándo moviste un peso', () => {
    expect(answerQuestion({ exercise_id: 'bench_press', ask: 'weight', weight: 100 }, history, TODAY)).toBe(
      'La última vez con 100 kg o más en press banca fue el 2 de noviembre: 3 con 100 kg.',
    );
    expect(answerQuestion({ exercise_id: 'bench_press', ask: 'weight', weight: 120 }, history, TODAY)).toBe(
      'Todavía no llegas a 120 kg en press banca. Lo más: 100 kg × 3.',
    );
  });
  it('la mejor marca, y lo que nunca hiciste', () => {
    expect(answerQuestion({ exercise_id: 'bench_press', ask: 'best' }, history, TODAY)).toBe('Tu mejor marca en press banca: 100 kg × 3. 1RM estimado, 110 kg.');
    expect(answerQuestion({ exercise_id: 'back_squat', ask: 'last' }, history, TODAY)).toBe('Todavía no has anotado sentadilla con barra.');
  });
});

describe('el tiempo de hoy (withTime)', () => {
  const day = [
    { kind: 'train' as const, focus: 'push' as const, title: 'Pecho, hombro y tríceps', reasons: ['Uno.', 'Dos.'] },
    { kind: 'rest' as const, focus: null, title: 'Descanso', reasons: ['Tres.'] },
  ];
  it('sin decirlo, nada cambia', () => {
    expect(withTime(day, null)).toEqual(day);
  });
  it('con 30 o 45 minutos va en corto y lo dice; con 60 solo ajusta cuántos caben', () => {
    expect(withTime(day, 30)[0]).toMatchObject({ size: 3, reasons: ['Va en corto, para 30 minutos.', 'Uno.'] });
    expect(withTime(day, 45)[0]!.size).toBe(4);
    expect(withTime(day, 60)[0]).toMatchObject({ size: 5, reasons: ['Uno.', 'Dos.'] });
  });
  it('el descanso no cambia', () => {
    expect(withTime(day, 30)[1]).toEqual(day[1]);
  });
});
