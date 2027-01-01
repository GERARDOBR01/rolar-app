import { Joint } from '@rolar/catalog';
import { describe, expect, it } from 'vitest';

import { catalogItem, FOCI, type Focus } from './body';
import { fitFor } from './profile';
import { buildRoutine, candidates, lighter, planWith, remainingShare, similarExercises } from './routine';
import { gym, PUSH_DAY, sets, TODAY } from './test-helpers';

const muscles = (ids: string[]) => ids.map((id) => catalogItem(id)!.muscle);

describe('buildRoutine', () => {
  it('sin historia: cinco ejercicios del día, básicos primero, con series de partida', () => {
    const r = buildRoutine({ focus: 'push', intensity: 'train', history: [], pains: [], today: TODAY });
    const ids = r.exercises.map((e) => e.exercise_id);
    expect(ids).toHaveLength(5);
    expect(ids[0]).toBe('bench_press');
    expect(new Set(muscles(ids))).toEqual(new Set(['chest', 'shoulders', 'triceps']));
    // Lo que nunca has hecho no va al fallo, ni en un día fuerte.
    expect(r.exercises[0]!.sets).toEqual([{ reps: 8 }, { reps: 8 }, { reps: 8 }]);
    expect(ids).toEqual(['bench_press', 'overhead_press', 'incline_dumbbell_press', 'lateral_raise', 'triceps_pushdown']);
    expect(r.exercises.find((e) => e.exercise_id === 'lateral_raise')!.sets[0]).toEqual({ reps: 12 });
    expect(r.exercises.every((e) => e.last === null)).toBe(true);
  });

  it('la intensidad de cada serie: aproximación ligera, pesadas, y la última al fallo solo en los aislados; nunca en un básico ni en un día suave', () => {
    const mine = gym(1, [['bench_press', [{ reps: 10, weight: 40, unit: 'kg', set_type: 'warmup' }, ...sets(2, 8, 80)]], ['lateral_raise', sets(2, 12, 10)]]);
    const r = buildRoutine({ focus: 'push', intensity: 'train', history: [mine], pains: [], today: TODAY });
    expect(r.exercises.find((e) => e.exercise_id === 'bench_press')!.sets).toEqual([
      { set_type: 'warmup', reps: 10, weight: 40, unit: 'kg' },
      { reps: 8, weight: 80, unit: 'kg' },
      { reps: 8, weight: 80, unit: 'kg' },
    ]);
    expect(r.exercises.find((e) => e.exercise_id === 'lateral_raise')!.sets.map((s) => !!s.to_failure)).toEqual([false, true]);
    const legs = buildRoutine({ focus: 'legs', intensity: 'train', history: [], pains: [], today: TODAY });
    expect(legs.exercises.find((e) => e.exercise_id === 'back_squat')!.sets.some((s) => s.to_failure)).toBe(false);
    const light = buildRoutine({ focus: 'push', intensity: 'light', history: [mine], pains: [], today: TODAY });
    expect(light.exercises.flatMap((e) => e.sets).some((s) => s.to_failure)).toBe(false);
  });

  it('el tiempo y el estilo: más tiempo, más ejercicios; el atleta, básicos primero y sin fallo', () => {
    expect(buildRoutine({ focus: 'push', intensity: 'train', history: [], pains: [], today: TODAY, size: 6 }).exercises).toHaveLength(6);
    expect(buildRoutine({ focus: 'push', intensity: 'light', history: [], pains: [], today: TODAY, size: 6 }).exercises).toHaveLength(4);
    const athlete = buildRoutine({ focus: 'push', intensity: 'train', history: [], pains: [], today: TODAY, style: 'athlete' });
    expect(athlete.exercises).toHaveLength(4);
    expect(athlete.exercises.flatMap((e) => e.sets).some((s) => s.to_failure)).toBe(false);
    expect(athlete.exercises.every((e) => (catalogItem(e.exercise_id)?.joints?.length ?? 0) >= 2)).toBe(true);
    expect(buildRoutine({ focus: 'pull', intensity: 'train', history: [], pains: [], today: TODAY, style: 'bjj_only' }).exercises).toHaveLength(3);
  });

  it('primero lo que tú haces (lo más reciente gana), con las series de la última vez', () => {
    const mine = gym(1, [['dumbbell_bench_press', sets(4, 10, 30)], ['cable_crossover', sets(3, 15, 20)]]);
    const r = buildRoutine({ focus: 'push', intensity: 'train', history: [mine, PUSH_DAY(8)], pains: [], today: TODAY });
    const ids = r.exercises.map((e) => e.exercise_id);
    expect(ids).toContain('dumbbell_bench_press');
    expect(ids).toContain('cable_crossover');
    const db = r.exercises.find((e) => e.exercise_id === 'dumbbell_bench_press')!;
    expect(db.sets).toEqual(sets(4, 10, 30));
    expect(db.last).toBe('4 de 10 con 30 kg por mano, ayer');
  });

  it('no repite de más un mismo grupo (espalda aguanta tres)', () => {
    const r = buildRoutine({ focus: 'pull', intensity: 'train', history: [], pains: [], today: TODAY });
    const count = (m: string) => muscles(r.exercises.map((e) => e.exercise_id)).filter((x) => x === m).length;
    expect(count('back')).toBeLessThanOrEqual(3);
    expect(count('biceps')).toBeLessThanOrEqual(2);
    expect(count('back')).toBeGreaterThanOrEqual(2);
  });

  it('día suave: cuatro ejercicios y la mitad de las series (mínimo dos)', () => {
    const r = buildRoutine({ focus: 'push', intensity: 'light', history: [PUSH_DAY(3)], pains: [], today: TODAY });
    expect(r.exercises).toHaveLength(4);
    expect(r.exercises.find((e) => e.exercise_id === 'bench_press')!.sets).toHaveLength(2);
    expect(r.exercises.every((e) => e.sets.length >= 2)).toBe(true);
  });

  it('una molestia no aparta nada; si duele, sí', () => {
    const knee = (level: 1 | 2) => [{ joint: 'knee' as const, level, since: TODAY }];
    const mild = buildRoutine({ focus: 'legs', intensity: 'train', history: [], pains: knee(1), today: TODAY });
    expect(mild.exercises[0]!.exercise_id).toBe('back_squat');
    const hurt = buildRoutine({ focus: 'legs', intensity: 'train', history: [], pains: knee(2), today: TODAY });
    expect(hurt.exercises.every((e) => !catalogItem(e.exercise_id)!.joints!.includes('knee'))).toBe(true);
  });
});

describe('candidates y remainingShare', () => {
  it('solo los grupos del día', () => {
    expect(candidates('legs', new Set()).every((e) => ['quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'lower_back'].includes(e.muscle!))).toBe(true);
    expect(candidates('pull', new Set()).some((e) => e.id === 'neck_bridge')).toBe(true);
  });

  it('con el hombro lastimado, de empuje queda poco', () => {
    expect(remainingShare('push', new Set())).toBe(1);
    expect(remainingShare('push', new Set(['shoulder']))).toBeLessThan(0.3);
    // Casi toda la pierna sigue: solo salen el thruster, la cargada y lo que se apoya en los brazos.
    expect(remainingShare('legs', new Set(['shoulder']))).toBeGreaterThan(0.85);
  });
});

describe('con un dolor siempre queda qué entrenar', () => {
  // Con el hombro lastimado no hay empuje de pecho honesto: quedan los de tríceps. El motor manda ese día al final.
  const least = (focus: Focus, joint: Joint) => (joint === 'shoulder' && focus !== 'legs' ? 2 : 4);
  for (const place of ['gym', 'dumbbells', 'bodyweight'] as const) {
    it(`en cada día y con cada zona que duele: ${place}`, () => {
      const short: string[] = [];
      for (const experience of ['new', 'some', 'years'] as const) {
        for (const focus of FOCI) {
          for (const joint of Joint.options) {
            const pains = [{ joint, level: 2 as const, since: TODAY }];
            const { exercises } = buildRoutine({ focus, intensity: 'train', history: [], pains, today: TODAY, fit: fitFor(experience, place) });
            if (exercises.length < least(focus, joint)) short.push(`${experience}/${focus}/${joint}: ${exercises.length}`);
            for (const e of exercises) expect(catalogItem(e.exercise_id)!.joints, `${focus}/${joint}`).not.toContain(joint);
          }
        }
      }
      expect(short).toEqual([]);
    });
  }
});

describe('ejercicios parecidos', () => {
  it('da otros del mismo músculo, sin el propio', () => {
    const out = similarExercises('bench_press');
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((e) => e.id !== 'bench_press' && e.muscle === catalogItem('bench_press')!.muscle)).toBe(true);
  });
  it('aparta lo que carga una articulación que duele y no inventa para los propios', () => {
    expect(similarExercises('back_squat', new Set(['knee'])).every((e) => !(e.joints ?? []).includes('knee'))).toBe(true);
    expect(similarExercises('u_remo_raro')).toEqual([]);
  });
  it('primero lo que hace el mismo movimiento: un press por otro press, no por unas aperturas', () => {
    const top = similarExercises('bench_press', new Set(), 3);
    expect(top.every((e) => e.pattern === 'push_horizontal')).toBe(true);
    // Del jalón, los dos jalones fáciles; las dominadas piden más técnica y van después.
    expect(similarExercises('lat_pulldown', new Set(), 2).map((e) => e.pattern)).toEqual(['pull_vertical', 'pull_vertical']);
  });
  it('un reemplazo no es más difícil que el original', () => {
    const easy = similarExercises('goblet_squat', new Set(), 4);
    expect(easy.every((e) => e.level === 'beginner')).toBe(true);
  });
  it('lo de potencia no entra solo a la rutina, pero sí si ya es de los tuyos', () => {
    const fresh = buildRoutine({ focus: 'legs', intensity: 'train', history: [], pains: [], today: TODAY, size: 6 });
    expect(fresh.exercises.some((e) => catalogItem(e.exercise_id)?.pattern === 'power')).toBe(false);
    const mine = buildRoutine({ focus: 'legs', intensity: 'train', history: [gym(2, [['box_jump', sets(3, 5)]])], pains: [], today: TODAY, size: 6 });
    expect(mine.exercises.map((e) => e.exercise_id)).toContain('box_jump');
  });
});

describe('la rutina con lo que contestaste', () => {
  it('quien va empezando y entrena sin equipo solo recibe ejercicios fáciles y con su peso', () => {
    for (const focus of ['push', 'pull', 'legs'] as const) {
      const r = buildRoutine({ focus, intensity: 'train', history: [], pains: [], today: TODAY, fit: { level: 'beginner', equipment: ['bodyweight', 'band'] } });
      expect(r.exercises.length, focus).toBeGreaterThan(0);
      for (const e of r.exercises) {
        const item = catalogItem(e.exercise_id)!;
        expect(item.level, e.exercise_id).toBe('beginner');
        expect(['bodyweight', 'band'], e.exercise_id).toContain(item.equipment);
      }
    }
  });

  it('lo que ya haces se queda aunque pida más técnica de la que dijiste: si lo haces, lo puedes hacer', () => {
    const r = buildRoutine({ focus: 'legs', intensity: 'train', history: [gym(3, [['back_squat', sets(3, 8, 80)]])], pains: [], today: TODAY, fit: { level: 'beginner' } });
    expect(r.exercises.map((e) => e.exercise_id)).toContain('back_squat');
  });

  it('en casa con mancuernas, lo tuyo también se queda: no hay cómo decir que tienes una barra', () => {
    const r = buildRoutine({ focus: 'push', intensity: 'train', history: [PUSH_DAY(3)], pains: [], today: TODAY, fit: fitFor(null, 'dumbbells') });
    expect(r.exercises.map((e) => e.exercise_id)).toContain('bench_press');
  });

  it('sin equipo no sale nada con barra, aunque la usaras hace tres días; lo que hiciste sin peso, sí (decisión 0090)', () => {
    const history = [PUSH_DAY(3), gym(3, [['back_squat', sets(3, 8, 80)], ['lunge', [{ reps: 12 }, { reps: 12 }]], ['lateral_raise', [{ reps: 15 }]]])];
    const of = (focus: Focus, whole = false) => buildRoutine({ focus, whole, intensity: 'train', history, pains: [], today: TODAY, fit: fitFor(null, 'bodyweight') }).exercises;
    for (const focus of FOCI) for (const e of [...of(focus), ...of(focus, true)]) {
      const item = catalogItem(e.exercise_id)!;
      expect(['bodyweight', 'band'].includes(item.equipment!) || e.exercise_id === 'lunge', e.exercise_id).toBe(true);
    }
    expect(of('legs').map((e) => e.exercise_id)).toContain('lunge');
    // Y sin el peso de cuando sí tenías mancuernas.
    history.unshift(gym(10, [['lunge', sets(3, 10, 20)]]));
    expect(of('legs').find((e) => e.exercise_id === 'lunge')!.sets.every((x) => !x.weight)).toBe(true);
  });

  it('las repeticiones de partida salen de tu meta, y lo que va por tiempo empieza en segundos', () => {
    const strength = buildRoutine({ focus: 'legs', intensity: 'train', history: [], pains: [], today: TODAY, goal: 'strength' });
    const squat = strength.exercises.find((e) => e.exercise_id === 'back_squat')!;
    expect(squat.sets.every((s) => s.reps === 5)).toBe(true);
    const muscle = buildRoutine({ focus: 'legs', intensity: 'train', history: [], pains: [], today: TODAY });
    expect(muscle.exercises.find((e) => e.exercise_id === 'back_squat')!.sets[0]!.reps).toBe(8);
  });
});

describe('básico o aislado lo dice el libro', () => {
  it('las repeticiones de partida siguen a `mechanic`, no a cuántas articulaciones carga', () => {
    // La patada de glúteo carga cadera y espalda baja, pero es un aislado.
    expect(catalogItem('cable_kickback')!.mechanic).toBe('isolation');
    for (const focus of ['push', 'pull', 'legs'] as const) {
      const r = buildRoutine({ focus, intensity: 'train', history: [], pains: [], today: TODAY, goal: 'mat', size: 6 });
      for (const e of r.exercises) {
        const item = catalogItem(e.exercise_id)!;
        if (item.tracking === 'time') continue;
        expect(e.sets[0]!.reps, e.exercise_id).toBe(item.mechanic === 'compound' ? 6 : 12);
      }
    }
  });
});

describe('el día suave', () => {
  const work = (n: number) => sets(n, 8, 80);
  it('la mitad de las series de trabajo, al menos dos, y los calentamientos', () => {
    expect(lighter(work(4))).toHaveLength(2);
    expect(lighter(work(5))).toHaveLength(3);
    expect(lighter(work(3))).toHaveLength(2);
    expect(lighter(work(2))).toHaveLength(2);
    const warm = [{ reps: 10, weight: 40, unit: 'kg' as const, set_type: 'warmup' as const }, ...work(4)];
    expect(lighter(warm).map((s) => s.set_type ?? 'working')).toEqual(['warmup', 'working', 'working']);
  });

  it('una rutina de cinco ejercicios de cuatro series baja a la mitad o menos', () => {
    const mine = gym(1, ['bench_press', 'overhead_press', 'dips', 'lateral_raise', 'triceps_pushdown'].map((id) => [id, work(4)] as [string, ReturnType<typeof work>]));
    const count = (intensity: 'train' | 'light') =>
      buildRoutine({ focus: 'push', intensity, history: [mine], pains: [], today: TODAY, size: 5 }).exercises.flatMap((e) => e.sets).length;
    expect(count('light') / count('train')).toBeLessThanOrEqual(0.5);
    expect(count('light') / count('train')).toBeGreaterThanOrEqual(0.3);
  });
});

describe('después de un día suave (decisión 0034)', () => {
  const bench = (ago: number, n: number, reps = 8, intensity?: 'train' | 'light') => ({ ...gym(ago, [['bench_press', sets(n, reps, 80)]]), ...(intensity ? { intensity } : {}) });
  const plan = (history: ReturnType<typeof bench>[], intensity: 'train' | 'light' = 'train') =>
    buildRoutine({ focus: 'push', intensity, history, pains: [], today: TODAY }).exercises.find((e) => e.exercise_id === 'bench_press')!;

  it('vuelven las series de tu último día fuerte, y se enseña lo que hiciste la última vez', () => {
    const e = plan([bench(7, 4, 8, 'train'), bench(2, 2, 8, 'light')]);
    expect(e.sets).toHaveLength(4);
    expect(e.last).toBe('2 de 8 con 80 kg, el martes');
  });
  it('dos días suaves seguidos no bajan más: la mitad es siempre de tu día fuerte', () => {
    expect(plan([bench(9, 6, 8, 'train'), bench(5, 3, 8, 'light')], 'light').sets).toHaveLength(3);
  });
  it('si solo lo has hecho suave, un día fuerte trae las series de partida con tu peso', () => {
    const e = plan([bench(2, 2, 7, 'light')]);
    expect(e.sets).toHaveLength(3);
    expect(e.sets.every((s) => s.weight === 80 && s.reps === 7)).toBe(true);
  });
  it('un día suave no te da por estancado, y la subida trae todas tus series', () => {
    // Antes: 28, 28 y 14 reps con el mismo peso parecían un estancamiento.
    expect(plan([bench(10, 4, 7, 'train'), bench(6, 4, 7, 'train'), bench(2, 2, 7, 'light')]).progression).toMatchObject({ rep: true, sets: [{ reps: 8 }, { reps: 8 }, { reps: 8 }, { reps: 8 }] });
    expect(plan([bench(6, 4, 8, 'train'), bench(2, 2, 8, 'light')]).progression!.sets).toHaveLength(4);
  });
});

describe('subir un día antes de rolar (decisión 0035)', () => {
  const bench = (ago: number, n: number, reps: number, weight: number, intensity: 'train' | 'light') => ({ ...gym(ago, [['bench_press', sets(n, reps, weight)]]), intensity });
  const plan = (history: ReturnType<typeof bench>[], intensity: 'train' | 'light', grow = false) =>
    buildRoutine({ focus: 'push', intensity, grow, history, pains: [], today: TODAY }).exercises.find((e) => e.exercise_id === 'bench_press')!;

  it('propone subir, con las series del día suave y sin fallo', () => {
    const e = plan([bench(4, 4, 8, 80, 'train')], 'light', true);
    expect(e.sets).toHaveLength(2);
    expect(e.progression).toMatchObject({ kind: 'up', sets: [{ reps: 6, weight: 82.5 }, { reps: 6, weight: 82.5 }] });
    expect([...e.sets, ...e.progression!.sets].some((s) => s.to_failure)).toBe(false);
  });
  it('en los demás días suaves (descarga, cansado, torneo) no', () => {
    expect(plan([bench(4, 4, 8, 80, 'train')], 'light').progression).toBeNull();
  });
  it('lo ganado se queda: el día fuerte trae todas las series con el peso nuevo', () => {
    const e = plan([bench(6, 4, 8, 80, 'train'), bench(2, 2, 6, 82.5, 'light')], 'train');
    expect(e.sets.map((s) => [s.reps, s.weight])).toEqual(Array(4).fill([6, 82.5]));
  });
  it('un mal día suave no te baja', () => {
    const e = plan([bench(6, 4, 8, 80, 'train'), bench(2, 2, 5, 70, 'light')], 'train');
    expect(e.sets.every((s) => s.weight === 80 && s.reps === 8)).toBe(true);
  });
  it('lo que duele no sube', () => {
    const e = buildRoutine({ focus: 'push', intensity: 'light', grow: true, history: [bench(4, 4, 8, 80, 'train')], pains: [{ joint: 'shoulder', level: 1, since: TODAY }], today: TODAY });
    expect(e.exercises.find((x) => x.exercise_id === 'bench_press')?.progression ?? null).toBeNull();
  });
});

describe('cómo se sintió, en la rutina siguiente (decisión 0036)', () => {
  const day = (ago: number, reps: number, weight: number, rir: number | undefined, intensity: 'train' | 'light' = 'train') => ({
    ...gym(ago, [['bench_press', sets(3, reps, weight).map((s, k) => (k === 2 && rir !== undefined ? { ...s, rir } : s))]]),
    intensity,
  });
  const plan = (history: ReturnType<typeof day>[], intensity: 'train' | 'light' = 'train', grow = false) =>
    buildRoutine({ focus: 'push', intensity, grow, history, pains: [], today: TODAY }).exercises.find((e) => e.exercise_id === 'bench_press')!;

  it('fácil no se toma por estancado', () => {
    expect(plan([day(9, 6, 20, 3), day(6, 6, 20, 3), day(3, 6, 20, 3)]).progression?.kind).not.toBe('reset');
    expect(plan([day(9, 6, 20, 1), day(6, 6, 20, 1), day(3, 6, 20, 1)]).progression?.kind).toBe('reset');
  });
  it('al límite espera una vez, aunque todos tus días sean suaves', () => {
    expect(plan([day(3, 8, 80, 0, 'light')], 'light', true).progression).toBeNull();
    expect(plan([day(6, 8, 80, 0, 'light'), day(3, 8, 80, 0, 'light')], 'light', true).progression?.kind).toBe('up');
  });
  it('lo planeado hoy no arrastra cómo se sintió la vez pasada', () => {
    expect(plan([day(3, 7, 80, 0)]).sets.every((s) => s.rir === undefined)).toBe(true);
  });
});

describe('volver y el campamento (decisión 0037)', () => {
  const day = (ago: number, n = 3) => ({ ...gym(ago, [['bench_press', sets(n, 8, 80)]]), intensity: 'train' as const });
  const plan = (ago: number, extra: { intensity?: 'train' | 'light'; trim?: 'third' } = {}, n = 3) =>
    buildRoutine({ focus: 'push', intensity: 'train', ...extra, history: [day(ago, n)], pains: [], today: TODAY });
  const bench = (r: ReturnType<typeof plan>) => r.exercises.find((e) => e.exercise_id === 'bench_press')!;

  it('tres semanas sin hacerlo: mismo peso, sin proponer subir', () => {
    expect(bench(plan(20)).progression?.kind).toBe('up');
    expect(bench(plan(21)).progression).toBeNull();
    expect(bench(plan(21)).sets[0]!.weight).toBe(80);
  });
  it('un mes o más: 10% menos, redondeado al disco', () => {
    expect(bench(plan(28)).sets.every((s) => s.weight === 70)).toBe(true);
  });
  describe('la segunda vez tras una pausa larga (decisión 0090)', () => {
    const squat = (ago: number, n: number, weight: number, intensity: 'train' | 'light' = 'train', reps = 8) => ({ ...gym(ago, [['back_squat', sets(n, reps, weight)]]), intensity });
    const old = [squat(206, 4, 100), squat(203, 4, 100), squat(200, 4, 100)];
    const next = (history: ReturnType<typeof squat>[], grow = false, given?: ReturnType<typeof sets>) =>
      planWith({ history, intensity: grow ? 'light' : 'train', grow, pains: [], today: TODAY })('back_squat', given);
    const load = (e: ReturnType<typeof next>) => e.sets.map((s) => s.weight);

    it('sigue el peso con que volviste, con todas tus series, y de ahí sube un escalón', () => {
      const e = next([...old, squat(3, 2, 90, 'light')]);
      expect(load(e)).toEqual([90, 90, 90, 90]);
      expect(e.progression?.sets[0]?.weight).toBe(95);
    });
    it('también si lo último antes de la pausa fue un día suave', () => {
      expect(load(next([...old, squat(197, 2, 100, 'light'), squat(3, 2, 90, 'light')]))).toEqual([90, 90, 90, 90]);
    });
    it('quien rueda diario y solo tiene días suaves no se queda congelado', () => {
      const history = [...old, squat(42, 2, 90, 'light')];
      for (let ago = 39; ago > 0; ago -= 3) {
        const e = next([...history], true);
        const now = e.progression?.sets ?? e.sets;
        history.push(squat(ago, 2, now[0]!.weight!, 'light', 8));
      }
      expect(load(next(history))[0]).toBeGreaterThan(100);
    });
    it('el peso es el que levantaste al volver, no uno calculado', () => {
      expect(load(next([...old, squat(3, 2, 70, 'light')]))).toEqual([70, 70, 70, 70]);
      expect(load(next([...old, squat(3, 2, 100, 'light')]))).toEqual([100, 100, 100, 100]);
    });
    it('con dos pausas cuenta la última, y un mal día después de volver no te baja', () => {
      const twice = [...old, squat(120, 2, 90, 'light'), squat(6, 2, 80, 'light')];
      expect(load(next(twice))).toEqual([80, 80, 80, 80]);
      expect(load(next([...twice, squat(3, 2, 60, 'light')]))).toEqual([80, 80, 80, 80]);
    });
    it('en una rutina tuya mandan tus series, con el peso de volver', () => {
      const e = next([...old, squat(3, 2, 90, 'light')], false, sets(5, 5, 100));
      expect(e.sets.map((s) => [s.reps, s.weight])).toEqual(Array(5).fill([5, 90]));
    });
    it('en pirámide vuelven tus series pesadas, aunque la hoja suave solo trajera las ligeras', () => {
      const day = (ago: number, rows: [number, number][], intensity: 'train' | 'light') => ({ ...gym(ago, [['back_squat', rows.map(([reps, weight]) => ({ reps, weight, unit: 'kg' as const }))]]), intensity });
      const history = [...[206, 203, 200].map((ago) => day(ago, [[10, 60], [8, 80], [5, 100], [5, 100]], 'train')), day(3, [[10, 50], [8, 70]], 'light')];
      expect(next(history).sets.map((s) => [s.reps, s.weight])).toEqual([[10, 50], [8, 70], [5, 90], [5, 90]]);
      expect(load(next(history, false, [{ reps: 10 }, { reps: 8 }, { reps: 5 }, { reps: 5 }]))).toEqual([50, 70, 90, 90]);
    });
    it('volver sin decir el peso no lo borra ni propone subir, y cuenta la primera vez que lo dices', () => {
      const quiet = { ...gym(6, [['back_squat', [{ reps: 8 }, { reps: 8 }]]]), intensity: 'light' as const };
      const e = next([...old, quiet]);
      expect([load(e), e.progression]).toEqual([[90, 90, 90, 90], null]);
      expect(load(next([...old, quiet, squat(3, 2, 95, 'light')]))).toEqual([95, 95, 95, 95]);
    });
    it('un máximo suelto al volver no se multiplica', () => {
      expect(next([...old, squat(3, 1, 95, 'light', 1)]).sets.map((s) => [s.reps, s.weight])).toEqual([[1, 95], [8, 90], [8, 90], [8, 90]]);
    });
    it('lo que se rellena nunca pasa de lo que levantabas antes, con pesos chicos ni siendo menor', () => {
      const load = (id: string, weights: number[], did: number[], young: boolean) => {
        const day = (ago: number, w: number[], intensity: 'train' | 'light') => ({ ...gym(ago, [[id, w.map((weight) => ({ reps: 12, weight, unit: 'kg' as const }))]]), intensity });
        return planWith({ history: [day(200, weights, 'train'), day(3, did, 'light')], intensity: 'train', pains: [], today: TODAY, fit: young ? { young: true } : {} })(id).sets.map((s) => s.weight!);
      };
      expect(load('lateral_raise', [2, 4, 6, 8], [2, 4], true)[3]).toBeLessThanOrEqual(8);
      const over: string[] = [];
      const steps = { lateral_raise: 2, dumbbell_curl: 2, triceps_pushdown: 5, bench_press: 2.5, back_squat: 5 };
      for (const [id, step] of Object.entries(steps)) for (let a = 1; a <= 6; a++) for (let b = a; b <= 8; b++) for (let c = b; c <= 10; c++) for (let d = c; d <= 12; d++) {
        const was = [a, b, c, d].map((n) => n * step);
        const now = load(id, was, was.slice(0, 2), a % 2 === 0);
        if (now.length !== 4 || now.some((w, k) => w > was[k]! || w <= 0)) over.push(`${id} ${was} -> ${now}`);
      }
      expect(over).toEqual([]);
    });
    it('volver con más series que antes se queda con las últimas, que son las pesadas', () => {
      expect(load(next([squat(200, 2, 100), { ...gym(3, [['back_squat', [50, 70, 90].map((weight) => ({ reps: 5, weight, unit: 'kg' as const }))]]), intensity: 'light' as const }]))).toEqual([70, 90]);
    });
    it('volver flojo no es un máximo: siguen tus repeticiones de hoy', () => {
      expect(next([...old, squat(3, 2, 70, 'light', 4)]).sets.map((s) => s.reps)).toEqual([4, 4, 4, 4]);
    });
    it('y nunca sale como estancado por lo de antes de la pausa', () => {
      expect(next([...old, squat(3, 2, 90, 'light', 6)]).progression).toMatchObject({ kind: 'up', rep: true });
    });
  });
  it('en el campamento se quita un tercio, y caben los ejercicios de siempre', () => {
    const camp = plan(3, { intensity: 'light', trim: 'third' }, 6);
    expect(bench(camp).sets).toHaveLength(4);
    expect(camp.exercises).toHaveLength(5);
    expect(bench(plan(3, { intensity: 'light' }, 6)).sets).toHaveLength(3);
  });
});

it('un día suave de espalda no lleva nada solo de antebrazo, aunque sea de los tuyos (decisión 0058)', () => {
  const muscles = (intensity: 'train' | 'light') => buildRoutine({ focus: 'pull', intensity, history: [], pains: [], today: '2026-11-27' }).exercises.map((e) => catalogItem(e.exercise_id)?.muscle);
  expect(muscles('train')).toContain('forearms');
  expect(muscles('light')).not.toContain('forearms');
});
