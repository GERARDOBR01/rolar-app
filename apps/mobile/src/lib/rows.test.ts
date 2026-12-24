import { describe, expect, it } from 'vitest';

import { activitiesOf, dayContext, exercisesOf, historyItems, logOf, pendingKeysOf, painsWithPending, settleDelivered, withPending, type DayData, type SessionRow } from './rows';

const CLOUD_SESSION: SessionRow = {
  id: 's-1',
  parse_id: 'p-1',
  performed_at: '2026-11-10T19:00:00.000Z',
  duration_min: 60,
  session_rpe: 8,
  source: 'voice',
  gym_exercises: [
    {
      position: 2,
      exercise_id: 'lateral_raise',
      gym_sets: [{ position: 1, reps: 12, weight: 10, unit: 'kg', per_side: true, to_failure: false }],
    },
    {
      position: 1,
      exercise_id: 'bench_press',
      gym_sets: [
        { position: 2, reps: 6, weight: 85, unit: 'kg', per_side: false, to_failure: true },
        { position: 1, reps: 8, weight: 80, unit: 'kg', per_side: false, to_failure: false },
      ],
    },
  ],
};

const DAY: DayData = {
  gym: [CLOUD_SESSION],
  bjj: [{ id: 'b-1', performed_at: '2026-11-09T20:00:00.000Z', kind: 'sparring', duration_min: 90, rpe: 8, note: null }],
  nextBjj: null,
  energy: {},
  pains: [{ id: 'pain-1', joint: 'knee', level: 2, started_on: '2026-11-08', ended_on: null }],
  toReview: [],
};

describe('exercisesOf', () => {
  it('en el orden en que se dijo, con las series en orden y sin campos vacíos', () => {
    expect(exercisesOf(CLOUD_SESSION)).toEqual([
      { exercise_id: 'bench_press', sets: [{ reps: 8, weight: 80, unit: 'kg' }, { reps: 6, weight: 85, unit: 'kg', to_failure: true }] },
      { exercise_id: 'lateral_raise', sets: [{ reps: 12, weight: 10, unit: 'kg', per_side: true }] },
    ]);
  });
});

describe('settleDelivered', () => {
  it('lo que subió se queda en la copia del día, sin la marca «por subir»', () => {
    // «Cómo llegas»: antes se borraba de la pantalla al salir del buzón.
    const a = settleDelivered(DAY, { kind: 'checkin', payload: { day: '2026-11-12', energy: 'high' } });
    expect(a.energy['2026-11-12']).toBe('high');
    const b = settleDelivered(a, { kind: 'pain', payload: { id: 'pain-9', joint: 'shoulder', level: 2, started_on: '2026-11-12', ended_on: null } });
    expect(b.pains.map((p) => p.joint)).toContain('shoulder');
    const c = settleDelivered(b, {
      kind: 'gym_session',
      payload: { p_id: 'g-new', p_performed_at: '2026-11-12T18:00:00.000Z', p_source: 'guided', p_log: { exercises: [{ exercise_id: 'pull_up', sets: [{ reps: 8 }] }], unknown: [] } },
    });
    const s = c.gym.find((x) => x.id === 'g-new')!;
    expect(s).toBeDefined();
    expect('pending' in s).toBe(false);
    // Lo que sigue en el buzón conserva su marca.
    const d = withPending(c, [{ kind: 'bjj_session', payload: { id: 'b-9', performed_at: '2026-11-12T20:00:00.000Z', kind: 'sparring', duration_min: 60, rpe: 7, note: null } }]);
    expect(settleDelivered(d, { kind: 'checkin', payload: { day: '2026-11-12', energy: 'low' } }).bjj.find((x) => x.id === 'b-9')?.pending).toBe(true);
  });
});

describe('withPending', () => {
  it('lo que espera en el buzón se ve encima de lo de la nube', () => {
    const d = withPending(DAY, [
      {
        kind: 'gym_session',
        payload: {
          p_id: 'g-local',
          p_performed_at: '2026-11-12T18:00:00.000Z',
          p_source: 'guided',
          p_log: { exercises: [{ exercise_id: 'pull_up', sets: [{ reps: 8 }, { reps: 7 }] }], session_rpe: 7, duration_min: 50, unknown: [] },
        },
      },
      { kind: 'bjj_session', payload: { id: 'b-1', performed_at: '2026-11-09T20:00:00.000Z', kind: 'technique', duration_min: 60, rpe: 5, note: null } },
      { kind: 'checkin', payload: { day: '2026-11-12', energy: 'low' } },
      { kind: 'pain', payload: { id: 'pain-1', joint: 'knee', level: 2, started_on: '2026-11-08', ended_on: '2026-11-12' } },
      { kind: 'pain', payload: { id: 'pain-2', joint: 'hand', level: 1, started_on: '2026-11-12', ended_on: null } },
      { kind: 'next_bjj', payload: { next_bjj_on: '2026-11-14', next_bjj_kind: 'sparring' } },
    ]);
    expect(d.gym.map((s) => [s.id, s.pending ?? false])).toEqual([
      ['g-local', true],
      ['s-1', false],
    ]);
    expect(exercisesOf(d.gym[0]!)).toEqual([{ exercise_id: 'pull_up', sets: [{ reps: 8 }, { reps: 7 }] }]);
    expect(d.gym[0]).toMatchObject({ session_rpe: 7, duration_min: 50, source: 'guided', parse_id: null });
    // El jiu jitsu corregido reemplaza al de la nube.
    expect(d.bjj).toHaveLength(1);
    expect(d.bjj[0]).toMatchObject({ kind: 'technique', pending: true });
    expect(d.energy).toEqual({ '2026-11-12': 'low' });
    // La rodilla se quitó; la mano es nueva.
    expect(d.pains.map((p) => p.joint)).toEqual(['hand']);
    expect(d.nextBjj).toEqual({ date: '2026-11-14', kind: 'sparring' });
  });

  it('quitar el próximo jiu jitsu lo deja vacío', () => {
    const d = withPending({ ...DAY, nextBjj: { date: '2026-11-14', kind: 'sparring' } }, [
      { kind: 'next_bjj', payload: { next_bjj_on: null, next_bjj_kind: null } },
    ]);
    expect(d.nextBjj).toBeNull();
  });
});

describe('activitiesOf y dayContext', () => {
  it('la intensidad llega a las reglas desde la nube y desde el buzón', () => {
    const waiting = withPending({ ...DAY, gym: [{ ...DAY.gym[0]!, intensity: 'train' }] }, [
      {
        kind: 'gym_session',
        payload: { p_id: 'g-l', p_performed_at: '2026-11-12T18:00:00.000Z', p_source: 'guided', p_log: { exercises: [{ exercise_id: 'pull_up', sets: [{ reps: 8 }] }], unknown: [], intensity: 'light' } },
      },
    ]);
    expect(activitiesOf(waiting).flatMap((a) => (a.type === 'gym' ? [a.intensity] : []))).toEqual(['light', 'train']);
    expect(activitiesOf(DAY).some((a) => 'intensity' in a)).toBe(false);
  });
  it('gym y jiu jitsu como actividades, con esfuerzo y minutos', () => {
    const acts = activitiesOf(DAY);
    expect(acts).toHaveLength(2);
    expect(acts[0]).toMatchObject({ type: 'gym', rpe: 8, minutes: 60 });
    expect(acts[1]).toMatchObject({ type: 'bjj', kind: 'sparring', rpe: 8, minutes: 90 });
  });

  it('el contexto de hoy toma la energía de hoy y los dolores abiertos', () => {
    const now = new Date(2026, 10, 12, 17);
    const ctx = dayContext({ ...DAY, energy: { '2026-11-11': 'high', '2026-11-12': 'low' } }, now);
    expect(ctx).toMatchObject({ today: '2026-11-12', energy: 'low', pains: [{ joint: 'knee', level: 2, since: '2026-11-08' }] });
    expect(dayContext(DAY, now).energy).toBeNull();
  });

  it('con tus días fijos de jiu jitsu, el próximo sale de ahí si no marcaste otro', () => {
    const now = new Date(2026, 10, 12, 17); // jueves
    const saturdays = { schedule: { days: [6], kind: 'mixed' as const }, answered: null };
    expect(dayContext({ ...DAY, nextBjj: null }, now, saturdays).nextBjj).toEqual({ date: '2026-11-14', kind: 'mixed' });
    const marked = { date: '2026-11-13', kind: 'competition' as const };
    expect(dayContext({ ...DAY, nextBjj: marked }, now, saturdays).nextBjj).toEqual(marked);
  });
});

describe('historial', () => {
  it('gym y jiu jitsu juntos, con lo del buzón encima, de lo más reciente a lo más antiguo', () => {
    const items = historyItems(
      { gym: [CLOUD_SESSION], bjj: [{ id: 'b-1', performed_at: '2026-11-11T20:00:00.000Z', kind: 'sparring', duration_min: 90, rpe: 8, note: null }] },
      [
        {
          kind: 'gym_session',
          payload: {
            p_id: 's-2',
            p_log: { exercises: [{ exercise_id: 'back_squat', sets: [{ reps: 5 }] }], unknown: [] },
            p_performed_at: '2026-11-12T18:00:00.000Z',
            p_source: 'guided',
          },
        },
      ],
    );
    expect(items.map((i) => [i.type, i.type === 'gym' ? i.gym.id : i.bjj.id])).toEqual([
      ['gym', 's-2'],
      ['bjj', 'b-1'],
      ['gym', 's-1'],
    ]);
    expect(items[0]!.type === 'gym' && items[0]!.gym.pending).toBe(true);
  });

  it('una sesión guardada vuelve a ser registro para corregirla', () => {
    const log = logOf(CLOUD_SESSION);
    expect(log.exercises.map((e) => e.exercise_id)).toEqual(['bench_press', 'lateral_raise']);
    expect(log).toMatchObject({ duration_min: 60, session_rpe: 8, unknown: [] });
  });
});

describe('borrar desde el buzón', () => {
  it('una sesión de voz se borra por su parse y una de jiu jitsu por su id', () => {
    const d = withPending(DAY, [
      { kind: 'delete', payload: { type: 'gym', id: null, parse_id: 'p-1' } },
      { kind: 'delete', payload: { type: 'bjj', id: 'b-1' } },
    ]);
    expect(d.gym).toEqual([]);
    expect(d.bjj).toEqual([]);
  });

  it('una sesión guiada que aún no sube desaparece al borrarla, y las demás se quedan', () => {
    const d = withPending(DAY, [
      { kind: 'gym_session', payload: { p_id: 'g-new', p_log: { exercises: [], unknown: [] }, p_performed_at: '2026-11-12T19:00:00.000Z', p_source: 'guided' } },
      { kind: 'delete', payload: { type: 'gym', id: 'g-new', parse_id: null } },
    ]);
    expect(d.gym.map((s) => s.id)).toEqual(['s-1']);
  });

  it('un id de gym no borra un jiu jitsu con el mismo id', () => {
    const d = withPending(DAY, [{ kind: 'delete', payload: { type: 'gym', id: 'b-1', parse_id: null } }]);
    expect(d.bjj).toHaveLength(1);
  });

  it('las llaves de lo pendiente que se quita junto', () => {
    expect(pendingKeysOf({ type: 'gym', id: 'g-1', parse_id: null })).toEqual(['g-1']);
    expect(pendingKeysOf({ type: 'gym', id: null, parse_id: 'p-1' })).toEqual([]);
    expect(pendingKeysOf({ type: 'bjj', id: 'b-1' })).toEqual(['bjj:b-1']);
  });
});

describe('painsWithPending', () => {
  it('un cambio en el buzón reemplaza al de su id y uno nuevo se suma; los cerrados se quedan (son historial)', () => {
    const base = [
      { id: 'a', joint: 'knee' as const, level: 2 as const, started_on: '2026-11-01', ended_on: null },
      { id: 'b', joint: 'hand' as const, level: 1 as const, started_on: '2026-10-01', ended_on: '2026-10-03' },
    ];
    const out = painsWithPending(base, [
      { kind: 'pain', key: 'pain:a', payload: { ...base[0]!, ended_on: '2026-11-10' } },
      { kind: 'pain', key: 'pain:c', payload: { id: 'c', joint: 'shoulder', level: 2, started_on: '2026-11-25', ended_on: null } },
    ] as never);
    expect(out.map((p) => [p.id, p.ended_on])).toEqual([
      ['c', null],
      ['a', '2026-11-10'],
      ['b', '2026-10-03'],
    ]);
  });
});
