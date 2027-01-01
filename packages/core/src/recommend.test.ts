import { describe, expect, it } from 'vitest';

import { buildRoutine } from './routine';
import { bjjToConfirm, recommend, type DayContext } from './recommend';
import { catalogItem } from './body';
import { gym, sets, bjj, LEG_DAY, NOW, PULL_DAY, PUSH_DAY, TODAY } from './test-helpers';
import { addDays, weekday, capitalize, futureDay } from './dates';

const ctx = (over: Partial<DayContext> = {}): DayContext => ({
  now: NOW,
  today: TODAY,
  activities: [],
  nextBjj: null,
  energy: null,
  pains: [],
  ...over,
});

const tomorrow = addDays(TODAY, 1);

describe('recommend: los casos de todos los días', () => {
  it('ayer espalda y antebrazo al 8: hoy otro grupo, y dice por qué', () => {
    const [first, ...rest] = recommend(ctx({ activities: [PULL_DAY(1, 8)] }));
    expect(['push', 'legs']).toContain(first!.focus);
    expect(first!.kind).toBe('train');
    expect(first!.reasons[0]).toBe('Ayer fue espalda y antebrazo, esfuerzo 8.');
    // Espalda queda al final de las opciones de gym.
    expect(rest.filter((o) => o.focus).at(-1)!.focus).toBe('pull');
  });

  it('ayer espalda y mañana hay rolas: empuje, no pierna', () => {
    const [first] = recommend(ctx({ activities: [PULL_DAY(1, 8)], nextBjj: { date: tomorrow, kind: 'sparring' } }));
    expect(first!.focus).toBe('push');
  });

  it('mañana hay rolas: nada de pierna pesada ni agarre al fallo', () => {
    const options = recommend(ctx({ nextBjj: { date: tomorrow, kind: 'sparring' } }));
    expect(options[0]!.focus).toBe('push');
    expect(options[0]!.reasons).toContain('Mañana hay rolas: pierna y agarre, mejor después.');
    const legs = options.find((o) => o.focus === 'legs')!;
    const pull = options.find((o) => o.focus === 'pull')!;
    expect(legs.kind).toBe('light');
    expect(pull.kind).toBe('light');
    expect(legs.reasons).toContain('Mañana hay rolas: menos series y sin llegar al fallo.');
    // Pierna es la última opción de gym.
    expect(options.filter((o) => o.focus).at(-1)!.focus).toBe('legs');
  });

  it('ayer rolaste fuerte: agarre, espalda y cuello cargados, toca pierna o empuje', () => {
    const [first, second] = recommend(ctx({ activities: [bjj(1, 'sparring', 9)] }));
    expect(['legs', 'push']).toContain(first!.focus);
    expect(['legs', 'push']).toContain(second!.focus);
    expect(first!.reasons[0]).toBe('Ayer rolaste, esfuerzo 9.');
  });

  it('vengo cansado del trabajo: sesión corta y suave', () => {
    const [first] = recommend(ctx({ activities: [LEG_DAY(3)], energy: 'low' }));
    expect(first!.kind).toBe('light');
    expect(first!.reasons).toContain('Llegas con poca energía: sesión corta y suave.');
  });

  it('cansado y con dos días seguidos encima: descanso primero', () => {
    const [first, second] = recommend(ctx({ activities: [PUSH_DAY(1), bjj(2, 'technique')], energy: 'low' }));
    expect(first!.kind).toBe('rest');
    expect(first!.reasons).toContain('Llegas con poca energía después de 2 días seguidos.');
    expect(second!.kind).toBe('light');
  });

  it('me duele la rodilla: pierna no va primero y la rutina no la carga', () => {
    const pains = [{ joint: 'knee' as const, level: 2 as const, since: TODAY }];
    const options = recommend(ctx({ activities: [PUSH_DAY(1), PULL_DAY(3)], pains }));
    expect(options[0]!.focus).not.toBe('legs');
    const legs = options.find((o) => o.focus === 'legs')!;
    expect(legs.reasons).toContain('Sin ejercicios que carguen la rodilla.');
    const routine = buildRoutine({ focus: 'legs', intensity: 'train', history: [], pains, today: TODAY });
    expect(routine.exercises.length).toBeGreaterThan(0);
    for (const e of routine.exercises) expect(catalogItem(e.exercise_id)!.joints).not.toContain('knee');
  });
});

describe('recommend: cuándo descansar', () => {
  it('hoy hay jiu jitsu: llega fresco; si quieres gym, suave', () => {
    const [first, ...rest] = recommend(ctx({ nextBjj: { date: TODAY, kind: 'sparring' } }));
    expect(first).toMatchObject({ kind: 'rest', reasons: ['Hoy hay jiu jitsu: llega fresco.'] });
    expect(rest.every((o) => o.kind === 'light')).toBe(true);
  });

  it('si hoy ya entrenaste, lo dice y propone descansar', () => {
    const today = { ...PUSH_DAY(0), at: new Date(NOW - 3_600_000).toISOString() };
    const [first] = recommend(ctx({ activities: [today] }));
    expect(first).toMatchObject({ kind: 'rest' });
    expect(first!.reasons[0]).toBe('Hoy ya entrenaste pecho, hombro y tríceps.');
  });

  it('seis días seguidos: descanso', () => {
    const week = [PUSH_DAY(1), bjj(2, 'technique'), PULL_DAY(3), LEG_DAY(4), bjj(5, 'mixed'), PUSH_DAY(6)];
    expect(recommend(ctx({ activities: week }))[0]).toMatchObject({ kind: 'rest', reasons: ['6 días seguidos: hoy, descanso.'] });
  });

  it('el descanso siempre está entre las opciones, al final si no hace falta', () => {
    const options = recommend(ctx({ activities: [PUSH_DAY(2)] }));
    expect(options.map((o) => o.focus ?? 'rest').sort()).toEqual(['legs', 'pull', 'push', 'rest']);
    expect(options.at(-1)!.kind).toBe('rest');
  });
});

describe('recommend: rotación', () => {
  it('lo que hace más que no entrenas va primero y lo dice', () => {
    const [first] = recommend(ctx({ activities: [PULL_DAY(2), PUSH_DAY(4), LEG_DAY(6)] }));
    expect(first!.focus).toBe('legs');
    expect(first!.reasons).toContain('Hace 6 días que no entrenas pierna.');
  });

  it('en el día suave por fatiga lo dice', () => {
    // Pecho ayer muy fuerte: si aun así se elige empuje, va suave.
    const options = recommend(ctx({ activities: [PUSH_DAY(1, 10), LEG_DAY(1, 10), PULL_DAY(2, 10)] }));
    const push = options.find((o) => o.focus === 'push')!;
    expect(push.kind).toBe('light');
  });

  it('sin historia, empieza y lo explica', () => {
    const [first] = recommend(ctx());
    expect(first!.kind).toBe('train');
    expect(first!.reasons).toEqual(['Para empezar. Rolar aprende de lo que anotes.']);
  });

  it('lo que viene en dos días también cuenta, menos', () => {
    const inTwo = addDays(TODAY, 2);
    const [first] = recommend(ctx({ activities: [PUSH_DAY(2), PULL_DAY(3)], nextBjj: { date: inTwo, kind: 'sparring' } }));
    // Pierna todavía cabe (hace más que no la entrenas), pero suave: un día fuerte pondría la última serie al fallo.
    expect(first).toMatchObject({ focus: 'legs', kind: 'light' });
    expect(first!.reasons).toContain(`${capitalize(futureDay(inTwo, TODAY))} hay rolas: menos series y sin llegar al fallo.`);
  });

  it('nunca dice «suave» en un día fuerte (antes pasaba antes de técnica y rolas)', () => {
    const tomorrow = addDays(TODAY, 1);
    for (const kind of ['technique', 'mixed', 'sparring'] as const) {
      for (const o of recommend(ctx({ activities: [PUSH_DAY(3)], nextBjj: { date: tomorrow, kind } }))) {
        if (o.reasons.some((r) => r.includes('suave'))) expect(o.kind).not.toBe('train');
      }
    }
    // Técnica y rolas mañana: espalda y pierna, suaves.
    const mixed = recommend(ctx({ activities: [PUSH_DAY(3)], nextBjj: { date: tomorrow, kind: 'mixed' } }));
    for (const o of mixed) if (o.focus === 'pull' || o.focus === 'legs') expect(o.kind).toBe('light');
  });
});

describe('gym y jiu jitsu el mismo día (decisión 0042)', () => {
  const both = (over: Partial<DayContext>) => recommend(ctx(over)).filter((o) => o.focus);
  it('hoy hay jiu jitsu: el descanso va primero y cada opción de gym dice qué conviene primero', () => {
    const over = { nextBjj: { date: TODAY, kind: 'mixed' as const } };
    expect(recommend(ctx(over))[0]!.kind).toBe('rest');
    for (const o of both(over)) {
      expect(o.kind).toBe('light');
      expect(o.reasons[0]).toContain('pesas primero');
      expect(o.reasons.length).toBeLessThanOrEqual(2);
    }
  });
  it('si ya fuiste, pide unas horas; y lo que duele sigue yendo antes', () => {
    for (const o of both({ activities: [bjj(0, 'mixed')], now: NOW + 6 * 3_600_000 })) expect(o.reasons[0]).toContain('unas horas después');
    const legs = both({ nextBjj: { date: TODAY, kind: 'mixed' }, pains: [{ joint: 'knee', level: 2, since: TODAY }] }).find((o) => o.focus === 'legs')!;
    expect(legs.reasons).toEqual(['Sin ejercicios que carguen la rodilla.', expect.stringContaining('pesas primero')]);
  });
  it('si también es tu día de gym, va el gym primero, suave (decisión 0059)', () => {
    const over = { nextBjj: { date: TODAY, kind: 'mixed' as const }, gymDays: [weekday(TODAY)] };
    const out = recommend(ctx(over));
    expect(out[0]).toMatchObject({ kind: 'light', focus: 'push' });
    expect(out[0]!.reasons[0]).toContain('pesas primero');
    expect(out.at(-1)!.kind).toBe('rest');
    // Con poca energía, en competencia, después de la clase o si no es tu día de gym, el descanso sigue primero.
    expect(recommend(ctx({ ...over, energy: 'low' }))[0]!.kind).toBe('rest');
    expect(recommend(ctx({ ...over, nextBjj: { date: TODAY, kind: 'competition' } }))[0]!.kind).toBe('rest');
    expect(recommend(ctx({ ...over, activities: [bjj(0, 'mixed')], now: NOW + 6 * 3_600_000 }))[0]!.kind).toBe('rest');
    expect(recommend(ctx({ ...over, gymDays: [(weekday(TODAY) + 1) % 7] }))[0]!.kind).toBe('rest');
  });
  it('es tu día fuerte si ninguno de gym cae lejos del tapete y mañana no hay clase (decisión 0073)', () => {
    const d = weekday(TODAY);
    const over = { nextBjj: { date: TODAY, kind: 'mixed' as const }, gymDays: [d], matDays: [d, (d + 2) % 7, (d + 4) % 7], activities: [gym(7, [['bench_press', sets(3, 8, 60)]])] };
    expect(recommend(ctx(over))[0]).toMatchObject({ kind: 'train', whole: true, trim: 'third' });
    // Mañana hay clase, ya hubo uno fuerte, duele algo o hay un día de gym lejos del tapete: suave, como siempre.
    expect(recommend(ctx({ ...over, matDays: [d, (d + 1) % 7] }))[0]!.kind).toBe('light');
    expect(recommend(ctx({ ...over, activities: [gym(4, [['bench_press', sets(3, 8, 60)]])] }))[0]!.kind).toBe('light');
    expect(recommend(ctx({ ...over, pains: [{ joint: 'knee', level: 2, since: TODAY }] }))[0]!.kind).toBe('light');
    expect(recommend(ctx({ ...over, gymDays: [d, (d + 5) % 7] }))[0]!.kind).toBe('light');
  });
  it('en competencia no se sugiere combinar', () => {
    for (const o of both({ nextBjj: { date: TODAY, kind: 'competition' } })) expect(o.reasons.join()).not.toContain('pesas primero');
  });
});

describe('bjjToConfirm', () => {
  it('pregunta por el jiu jitsu que ya pasó y no se anotó', () => {
    const yesterday = addDays(TODAY, -1);
    expect(bjjToConfirm({ date: yesterday, kind: 'sparring' }, [], TODAY)).toEqual({
      date: yesterday,
      kind: 'sparring',
      question: '¿Fuiste a jiu jitsu ayer?',
    });
    expect(bjjToConfirm({ date: yesterday, kind: 'sparring' }, [bjj(1, 'technique')], TODAY)).toBeNull();
    expect(bjjToConfirm({ date: TODAY, kind: 'sparring' }, [], TODAY)).toBeNull();
    expect(bjjToConfirm(null, [], TODAY)).toBeNull();
  });
});

describe('puesta a punto antes de competir', () => {
  const inDays = (n: number) => {
    const d = new Date(`${TODAY}T12:00:00`);
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  it('de 3 a 14 días antes, todo va suave y dice por qué', () => {
    const gym = recommend(ctx({ activities: [PUSH_DAY(3)], nextBjj: { date: inDays(10), kind: 'competition' } })).filter((o) => o.focus);
    expect(gym.every((o) => o.kind === 'light')).toBe(true);
    expect(gym[0]!.reasons[0]).toBe('Compites en 10 días: puesta a punto, menos volumen y sin llegar al fallo.');
  });
  it('más lejos, o si no es competencia, no cambia nada', () => {
    const far = recommend(ctx({ activities: [PUSH_DAY(3)], nextBjj: { date: inDays(20), kind: 'competition' } })).filter((o) => o.focus);
    expect(far.some((o) => o.kind === 'train')).toBe(true);
    const rolls = recommend(ctx({ activities: [PUSH_DAY(3)], nextBjj: { date: inDays(10), kind: 'sparring' } })).filter((o) => o.focus);
    expect(rolls.some((o) => o.kind === 'train')).toBe(true);
  });
});

describe('recommend: tu semana de gym (la bienvenida)', () => {
  // TODAY es jueves 12 de noviembre: la semana empezó el lunes 9.
  const LMV = [1, 3, 5];

  it('hoy es tu día de gym: el gym va primero, como siempre', () => {
    const [first] = recommend(ctx({ gymDays: [4] }));
    expect(first!.focus).not.toBeNull();
  });

  it('no es tu día y ya hiciste los que tocaban: descanso primero, y el gym sigue a un toque sin volverse suave', () => {
    const options = recommend(ctx({ gymDays: LMV, activities: [PUSH_DAY(3, 7), PULL_DAY(1, 7)] }));
    expect(options[0]).toMatchObject({ kind: 'rest', reasons: ['Tu jueves es de descanso.'] });
    expect(options.slice(1).some((o) => o.kind === 'train')).toBe(true);
  });

  it('no es tu día pero te quedó uno pendiente: el gym va primero y lo dice', () => {
    const [first] = recommend(ctx({ gymDays: LMV, activities: [PUSH_DAY(3, 7)] }));
    expect(first!.focus).not.toBeNull();
    expect(first!.reasons[0]).toBe('Te quedó un día de gym pendiente de esta semana.');
  });

  it('ya hiciste todos los de la semana: descanso', () => {
    const [first] = recommend(ctx({ gymDays: [1, 3], activities: [PUSH_DAY(3, 7), PULL_DAY(1, 7)] }));
    expect(first).toMatchObject({ kind: 'rest', reasons: ['Ya hiciste tus 2 de gym de la semana.'] });
  });

  it('sin días de gym, cada día se decide solo por cómo vienes', () => {
    const [first] = recommend(ctx({ gymDays: [] }));
    expect(first!.focus).not.toBeNull();
  });
});

describe('recommend: «me duele» cambia el día', () => {
  it('me duele el hombro: el empuje se va al final y la razón lo dice primero', () => {
    const shoulder = [{ joint: 'shoulder' as const, level: 2 as const, since: TODAY }];
    const options = recommend(ctx({ pains: shoulder }));
    const gym = options.filter((o) => o.focus);
    expect(gym.at(-1)!.focus).toBe('push');
    const push = options.find((o) => o.focus === 'push')!;
    expect(push.reasons[0]).toBe('Sin ejercicios que carguen el hombro.');
  });

  it('me duele la rodilla: hoy no es pierna, aunque sea lo que más te falta', () => {
    const knee = [{ joint: 'knee' as const, level: 2 as const, since: TODAY }];
    // Empuje y espalda recientes: sin dolor, tocaría pierna.
    const activities = [PUSH_DAY(2, 7), PULL_DAY(1, 7)];
    expect(recommend(ctx({ activities }))[0]!.focus).toBe('legs');
    const [first] = recommend(ctx({ activities, pains: knee }));
    expect(first!.focus).not.toBe('legs');
  });

  it('con un pendiente de la semana y un dolor, las dos cosas se dicen, el dolor primero', () => {
    const shoulder = [{ joint: 'shoulder' as const, level: 2 as const, since: TODAY }];
    const [first] = recommend(ctx({ gymDays: [1, 3, 5], activities: [LEG_DAY(3, 7)], pains: shoulder }));
    expect(first!.focus).not.toBeNull();
    if (first!.reasons[0]!.startsWith('Sin ejercicios')) expect(first!.reasons[1]).toBe('Te quedó un día de gym pendiente de esta semana.');
    else expect(first!.reasons[0]).toBe('Te quedó un día de gym pendiente de esta semana.');
  });
});

describe('recommend: suave solo por el jiu jitsu (decisión 0035)', () => {
  const nextBjj = { date: addDays(TODAY, 1), kind: 'mixed' as const };
  const legs = (extra: Partial<DayContext> = {}) => recommend(ctx({ activities: [PUSH_DAY(3)], nextBjj, ...extra })).find((o) => o.focus === 'legs')!;
  it('puede tocar subir; el empuje sigue fuerte y no lo necesita', () => {
    expect(legs()).toMatchObject({ kind: 'light', grow: true });
    expect(recommend(ctx({ activities: [PUSH_DAY(3)], nextBjj })).find((o) => o.focus === 'push')!.grow).toBeUndefined();
  });
  it('también si viene cansada del jiu jitsu de ayer, pero no de su propio día de gym', () => {
    expect(legs({ activities: [bjj(1, 'mixed'), LEG_DAY(6)] })).toMatchObject({ kind: 'light', grow: true });
    expect(legs({ activities: [LEG_DAY(1)] })).toMatchObject({ kind: 'light' });
    expect(legs({ activities: [LEG_DAY(1)] }).grow).toBeUndefined();
  });
  it('cansado, en campamento o si tocaba descansar, no', () => {
    expect(legs({ energy: 'low' }).grow).toBeUndefined();
    expect(legs({ tournamentOn: addDays(TODAY, 30) })).toMatchObject({ kind: 'light' });
    expect(legs({ tournamentOn: addDays(TODAY, 30) }).grow).toBeUndefined();
    expect(legs({ activities: [{ ...PUSH_DAY(0), at: new Date(NOW - 3_600_000).toISOString() }] }).grow).toBeUndefined();
  });
});

describe('recommend: volver y el campamento (decisión 0037)', () => {
  it('dos semanas sin gym: el primer día, suave y lo dice; el jiu jitsu de en medio no cuenta', () => {
    const [first] = recommend(ctx({ activities: [PUSH_DAY(15), bjj(6, 'mixed')] }));
    expect(first!.kind).toBe('light');
    expect(first!.reasons[0]).toBe('15 días sin gym: hoy vuelves con menos series. La próxima, normal.');
    // Lo último fue pecho: vuelve con otra cosa (decisión 0056).
    expect(first!.focus).not.toBe('push');
    expect(first!.grow).toBeUndefined();
    expect(recommend(ctx({ activities: [PUSH_DAY(13)] }))[0]!.kind).toBe('train');
  });
  it('campamento: un tercio menos; cansado o en la puesta a punto, la mitad', () => {
    const at = (n: number, extra: Partial<DayContext> = {}) => recommend(ctx({ activities: [PUSH_DAY(4)], tournamentOn: addDays(TODAY, n), ...extra }))[0]!;
    expect(at(30)).toMatchObject({ kind: 'light', trim: 'third' });
    expect(at(30, { energy: 'low' }).trim).toBeUndefined();
    expect(at(10)).toMatchObject({ kind: 'light' });
    expect(at(10).trim).toBeUndefined();
  });
});

describe('hoy hay clase y algo te duele (decisión 0075)', () => {
  const pain = (level: 1 | 2 | 3) => [{ joint: 'knee' as const, level, since: TODAY }];
  const said = (over: Partial<DayContext>) => recommend(ctx({ nextBjj: { date: TODAY, kind: 'mixed' }, ...over })).map((o) => o.reasons.join(' '));

  it('en torneo con un dolor fuerte, se dice; con uno medio, no', () => {
    const at = (level: 2 | 3) => recommend(ctx({ activities: [PUSH_DAY(4)], tournamentOn: TODAY, pains: [{ joint: 'knee', level, since: TODAY }] }))[0]!.reasons[0];
    expect(at(3)).toContain('Te duele fuerte la rodilla: antes de competir, que te revise alguien de salud');
    expect(at(2)).not.toContain('Te duele');
  });

  it('fuerte: no ruedes; medio: técnica suave; una molestia: como siempre', () => {
    expect(said({ pains: pain(3) })[0]).toContain('la rodilla te duele fuerte: no ruedes');
    expect(said({ pains: pain(2) })[0]).toContain('técnica suave, sin rolas duras');
    expect(said({ pains: pain(1) })[0]).toContain('llega fresco');
  });

  it('también si el mismo día toca gym: nadie dice «llega fresco» ni se calla el dolor', () => {
    const gymDays = [weekday(TODAY)];
    expect(said({ pains: pain(3), gymDays })[0]).toContain('no ruedes');
    expect(said({ pains: pain(2), gymDays })[0]).toContain('sin rolas duras');
  });
});
