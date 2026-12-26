import { describe, expect, it } from 'vitest';

import { bjjToAsk, fitFor, planSummary, scheduledBjj, sizeForMinutes, styleFor } from './profile';
import { at } from './test-helpers';

// 2026-11-19 es jueves; el sábado es el 21.
const THU = '2026-11-19';
const SATURDAYS = { days: [6], kind: 'mixed' as const };
const bjjOn = (date: string) => ({ type: 'bjj' as const, at: at(date, 12), kind: 'mixed' as const, minutes: 90, rpe: 7 });

describe('sizeForMinutes', () => {
  it('más tiempo, más ejercicios', () => {
    expect([30, 45, 60, 90].map(sizeForMinutes)).toEqual([3, 4, 5, 6]);
    expect(sizeForMinutes(null)).toBeUndefined();
  });
});

describe('scheduledBjj', () => {
  it('el próximo de tus días fijos, hoy incluido', () => {
    expect(scheduledBjj(null, SATURDAYS, [], THU)).toEqual({ date: '2026-11-21', kind: 'mixed' });
    expect(scheduledBjj(null, SATURDAYS, [], '2026-11-21')).toEqual({ date: '2026-11-21', kind: 'mixed' });
  });

  it('el de ayer sin contestar no tapa el de hoy (viernes y sábado de jiu jitsu)', () => {
    const friSat = { days: [5, 6], kind: 'mixed' as const };
    // Sábado 21: el viernes 20 no se anotó ni se contestó. Hoy sigue siendo de jiu jitsu.
    expect(scheduledBjj(null, friSat, [], '2026-11-21')).toEqual({ date: '2026-11-21', kind: 'mixed' });
    expect(bjjToAsk(null, friSat, [], '2026-11-21')).toEqual({ date: '2026-11-20', kind: 'mixed' });
  });

  it('uno marcado que ya pasó no tapa tus días fijos', () => {
    const old = { date: '2026-11-14', kind: 'sparring' as const };
    expect(scheduledBjj(old, SATURDAYS, [], '2026-11-21')).toEqual({ date: '2026-11-21', kind: 'mixed' });
    expect(bjjToAsk(old, SATURDAYS, [], '2026-11-21')).toBe(old);
    expect(bjjToAsk(old, SATURDAYS, [bjjOn('2026-11-14')], '2026-11-21')).toBeNull();
  });

  it('si hoy ya lo anotaste, el de la otra semana', () => {
    expect(scheduledBjj(null, SATURDAYS, [bjjOn('2026-11-21')], '2026-11-21')).toEqual({ date: '2026-11-28', kind: 'mixed' });
  });

  it('entre el marcado y tus días fijos, el que llegue primero; el mismo día, el marcado', () => {
    const fri = { date: '2026-11-20', kind: 'competition' as const };
    expect(scheduledBjj(fri, SATURDAYS, [], THU)).toBe(fri);
    const sat = { date: '2026-11-21', kind: 'sparring' as const };
    expect(scheduledBjj(sat, SATURDAYS, [], THU)).toBe(sat);
    const later = { date: '2026-11-25', kind: 'sparring' as const };
    expect(scheduledBjj(later, SATURDAYS, [], THU)).toEqual({ date: '2026-11-21', kind: 'mixed' });
    expect(scheduledBjj(later, null, [], THU)).toBe(later);
  });

  it('sin días ni marcado no hay nada', () => {
    expect(scheduledBjj(null, { days: [], kind: 'mixed' }, [], THU)).toBeNull();
    expect(scheduledBjj(null, undefined, [], THU)).toBeNull();
  });
});

describe('bjjToAsk', () => {
  it('el de ayer, para preguntar, hasta que lo anotas o contestas', () => {
    expect(bjjToAsk(null, SATURDAYS, [], '2026-11-22')).toEqual({ date: '2026-11-21', kind: 'mixed' });
    expect(bjjToAsk(null, SATURDAYS, [bjjOn('2026-11-21')], '2026-11-22')).toBeNull();
    expect(bjjToAsk(null, SATURDAYS, [], '2026-11-22', '2026-11-21')).toBeNull();
    // Y mientras tanto, el próximo ya es el de la otra semana.
    expect(scheduledBjj(null, SATURDAYS, [], '2026-11-22')).toEqual({ date: '2026-11-28', kind: 'mixed' });
  });
});

describe('la bienvenida: lo que contestas cambia algo', () => {
  it('la meta decide el estilo: el físico al fallo, lo demás con reps en reserva, y con poco gym el gym es corto', () => {
    expect(styleFor('muscle', 4)).toBe('bodybuilding');
    expect(styleFor('mat', 3)).toBe('athlete');
    expect(styleFor('mat', 2)).toBe('bjj_only');
    expect(styleFor('strength', 2)).toBe('athlete');
    expect(styleFor('health', 3)).toBe('athlete');
  });

  it('la experiencia pone un tope de técnica y el lugar, el equipo', () => {
    expect(fitFor('new', 'gym')).toEqual({ level: 'beginner' });
    expect(fitFor('years', 'bodyweight')).toEqual({ equipment: ['bodyweight', 'band'] });
    expect(fitFor(null, null)).toEqual({});
  });

  it('«Tu plan» dice tu semana, qué toca, cómo se entrena y qué se aparta', () => {
    const plan = planSummary({ goal: 'mat', gymDays: [5, 1, 3], bjjDays: [2, 4], experience: 'new', place: 'gym', minutes: 45, pains: ['knee'] });
    expect(plan.title).toBe('Tres días de gym y dos de jiu jitsu');
    expect(plan.lines[0]).toBe('Gym el lunes, miércoles y viernes. Jiu jitsu el martes y jueves. Descansas el sábado y domingo.');
    // Tres de gym y dos de tapete: cuerpo completo (decisión 0071). Con cuatro de gym, partido.
    expect(plan.lines[1]).toBe('Cada día de gym lleva de todo: empuje, espalda y pierna. El día antes de rolar, más suave.');
    expect(planSummary({ goal: 'mat', gymDays: [5, 1, 3, 6], bjjDays: [2, 4], experience: 'new', place: 'gym', minutes: 45, pains: [] }).lines[1]).toContain('El día antes de rolar, nada pesado de pierna ni de agarre.');
    expect(plan.lines).toContain('Básicos pesados, de 5 a 8 repeticiones y sin llegar al fallo.');
    expect(plan.lines).toContain('Cuatro ejercicios por sesión, para 45 minutos; solo ejercicios fáciles de aprender.');
    expect(plan.lines).toContain('Nada que cargue la rodilla, hasta que lo quites.');
    expect(plan.lines.at(-1)).toBe('Si algo te duele, dímelo en Hoy y cambio lo que lo carga.');
  });

  it('sin días fijos ni respuestas, el plan igual dice qué hace la app', () => {
    const plan = planSummary({ goal: null, gymDays: [], bjjDays: [], experience: null, place: null, minutes: null, pains: [] });
    expect(plan.title).toBe('Tu plan');
    expect(plan.lines[0]).toBe('Sin días fijos de gym: cada día te digo qué toca y tú decides si vas.');
    expect(plan.lines).toHaveLength(3);
  });

  it('un día con gym y clase cuenta en los dos', () => {
    const plan = planSummary({ goal: null, gymDays: [1, 3], bjjDays: [3], experience: null, place: null, minutes: null, pains: [] });
    expect(plan.title).toBe('Dos días de gym y uno de jiu jitsu');
    expect(plan.lines[1]).toBe('El miércoles llevas los dos: el gym va antes y suave.');
  });

  it('un día de jiu jitsu se dice «uno» y dos dolores se juntan con «ni»', () => {
    const plan = planSummary({ goal: 'muscle', gymDays: [1, 2, 4, 5], bjjDays: [6], experience: null, place: 'dumbbells', minutes: null, pains: ['knee', 'shoulder'] });
    expect(plan.title).toBe('Cuatro días de gym y uno de jiu jitsu');
    expect(plan.lines).toContain('Con mancuernas o con tu peso.');
    expect(plan.lines).toContain('Nada que cargue la rodilla ni el hombro, hasta que lo quites.');
  });
});
