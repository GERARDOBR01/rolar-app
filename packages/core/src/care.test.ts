// Lo cargado se cuida (decisión 0086): Hoy, la hoja y «Tu cuerpo» dicen lo mismo, y cuidar no le cuesta a nadie su avance.
// Cada bloque es una condición que puso el alfil al auditar la idea.
import { describe, expect, it } from 'vitest';

import type { Activity, GymActivity } from './activity';
import { entrenar, SEMANAS } from './atletas';
import { catalogItem } from './body';
import { draftFromRoutine, draftSwapOut, tiredNote } from './guided';
import { WINDOW } from './people';
import { missesText, missOf, withMisses } from './misses';
import { bodyParts, markCared, ON_PHONE, PARTS, partOf, partsOf, type Part } from './panel';
import { dayLabel, effortOf, recommend, type DayContext, type DayOption } from './recommend';
import { buildRoutine, planWith } from './routine';
import { routineFromTemplate, withPlan, type Template } from './templates';
import { dayOptions, sheetFor, sheetSummary } from './today';
import { addDays } from './dates';
import { at, daysAgo, NOW, TODAY } from './test-helpers';

const ctx = (over: Partial<DayContext>): DayContext => ({ now: NOW, today: TODAY, activities: [], nextBjj: null, energy: null, pains: [], ...over });
const work = (sets: { set_type?: string | undefined }[]) => sets.filter((s) => s.set_type !== 'warmup').length;
const gym = (ago: number, id: string, sets: number, more: Partial<GymActivity> = {}): GymActivity => ({
  type: 'gym', at: at(daysAgo(ago)), rpe: 8, minutes: 60, intensity: 'train',
  exercises: [{ exercise_id: id, sets: Array.from({ length: sets }, () => ({ reps: 8, weight: 80, unit: 'kg' as const })) }], ...more,
});
const ALL = [...PARTS];
const corridas = SEMANAS.map((a) => ({ a, dias: entrenar(a, 12) }));

/**
 * A estas sí les cuesta más, y se acepta (decisión 0086): casi todas van al gym una vez por semana y ruedan cinco, así que su pierna y su
 * espalda nunca llegan frescas. Por nombre, para que ninguna otra se cuele.
 */
const CUESTA = ['sin días fijos, lunes, miércoles y viernes (sparring)', 'sin días fijos, cinco de tapete (mixed)', '1 de gym, cinco de tapete (mixed)', '1 de gym, cinco de tapete (sparring)'];

describe('semanas enteras de atletas', () => {
  it('nada de una parte que «Tu cuerpo» marca con descanso entra sin cuidar, ni va al fallo aunque solo ayude', () => {
    const mal: string[] = [];
    let cuidados = 0;
    for (const { a, dias } of corridas)
      for (const d of dias) {
        if (!d.rutina) continue;
        const c = d.sabia();
        const cargadas = new Set<Part>(bodyParts(c.activities, c.now).flatMap((p) => (p.state === 'loaded' ? [p.part] : [])));
        for (const e of d.rutina.exercises) {
          const own = cargadas.has(partOf(e.exercise_id)!);
          if (own) cuidados++;
          const fallo = [...e.sets, ...(e.progression?.sets ?? [])].some((s) => s.to_failure);
          if (own && (!e.care || work(e.sets) > 2)) mal.push(`${a.nombre} ${d.hoy} ${e.exercise_id}`);
          if (!e.mat && partsOf(e.exercise_id).some((p) => cargadas.has(p)) && fallo) mal.push(`${a.nombre} ${d.hoy} ${e.exercise_id} al fallo`);
        }
      }
    expect(cuidados).toBeGreaterThan(500);
    expect(mal).toEqual([]);
  });

  it('cuello y antebrazo nunca son relleno: solo entran como fuerza para el tapete', () => {
    const relleno = corridas.flatMap(({ dias }) => dias).filter((d) => d.opcion.whole).flatMap((d) => d.rutina?.exercises ?? []).filter((e) => !e.mat && ['neck', 'forearms'].includes(catalogItem(e.exercise_id)!.muscle!));
    expect(relleno).toEqual([]);
  });

  it('cuidar no le quita a nadie más de una cuarta parte, salvo que le queden siete series por parte y una subida y media por semana', () => {
    const suma = (dias: (typeof corridas)[number]['dias'], m: string[]) => dias.flatMap((d) => d.rutina?.exercises ?? []).filter((e) => m.includes(catalogItem(e.exercise_id)!.muscle!)).reduce((n, e) => n + work(e.sets), 0);
    const subidas = (dias: (typeof corridas)[number]['dias']) => dias.flatMap((d) => d.rutina?.exercises ?? []).filter((e) => e.progression?.kind === 'up').length;
    const mal: string[] = [];
    for (const { a, dias } of corridas) {
      if (a.tapete.length < 2 || CUESTA.includes(a.nombre)) continue;
      const antes = entrenar({ ...a, sinCuidar: true }, 12);
      for (const [parte, m] of Object.entries({ pecho: ['chest', 'shoulders'], espalda: ['back'], pierna: ['quads', 'hamstrings', 'glutes'] }))
        if (suma(dias, m) < 0.75 * suma(antes, m) && suma(dias, m) < 7 * 12) mal.push(`${a.nombre}: ${parte} de ${suma(antes, m)} a ${suma(dias, m)}`);
      if (subidas(dias) < 0.75 * subidas(antes) && subidas(dias) < 1.5 * 12) mal.push(`${a.nombre}: subidas de ${subidas(antes)} a ${subidas(dias)}`);
    }
    expect(mal).toEqual([]);
  }, 30_000);
});

describe('la hoja', () => {
  it('con todo cargado nunca queda vacía ni se llena de cuello, tampoco para un menor, quien empieza o sin equipo', () => {
    for (const fit of [{}, { young: true }, { first: true }, { noGear: true }] as object[])
      for (const whole of [true, false])
        for (const focus of ['push', 'pull', 'legs'] as const)
          for (const intensity of ['train', 'light'] as const) {
            const how = { focus, whole, intensity, history: [gym(1, 'bench_press', 4)], pains: [], today: TODAY, fit };
            const r = buildRoutine({ ...how, care: ALL });
            const free = buildRoutine(how);
            expect(r.exercises.length > 0, JSON.stringify(fit)).toBe(free.exercises.length > 0);
            if (whole) expect(r.exercises.filter((e) => catalogItem(e.exercise_id)!.muscle === 'neck')).toEqual([]);
            expect(r.exercises.every((e) => work(e.sets) <= 2)).toBe(true);
          }
  });

  // Una clase dura la noche antes de cada día marcado: así esa pierna venía cargada de verdad, no porque lo diga la prueba.
  type Serie = [reps: number, weight: number];
  const sesion = (ago: number, series: Serie[]): GymActivity => ({ ...gym(ago, 'back_squat', 1), exercises: [{ exercise_id: 'back_squat', sets: series.map(([reps, weight]) => ({ reps, weight, unit: 'kg' as const })) }] });
  const rodar = (ago: number): Activity => ({ type: 'bjj', at: at(daysAgo(ago), 20), kind: 'sparring', rpe: 9, minutes: 120 });
  const igual = (n: number, reps: number, weight: number): Serie[] => Array.from({ length: n }, () => [reps, weight]);
  /** Del más viejo al más nuevo, cada cuatro días; `cuidado` es si rodaste la noche antes. */
  const despues = (dias: { series: Serie[]; cuidado?: boolean }[], care: Part[] = []) => {
    const acts = dias.flatMap(({ series, cuidado }, k): Activity[] => {
      const ago = 4 * (dias.length - k);
      return [...(cuidado ? [rodar(ago + 1)] : []), sesion(ago, series)];
    });
    return planWith({ history: markCared(acts), intensity: 'train', pains: [], today: TODAY, care })('back_squat');
  };
  const normal = { series: igual(4, 8, 100) };
  const corto = (reps = 8, weight = 100) => ({ series: igual(2, reps, weight), cuidado: true });

  it('un día cuidado no es tu medida: 4 series, 2 cuidadas, y de vuelta a 4, también con cinco seguidos', () => {
    expect(work(despues([normal], ['legs']).sets)).toBe(2);
    for (const n of [1, 2, 5, 8]) expect(work(despues([normal, ...Array.from({ length: n }, () => corto())]).sets), `${n} cuidados`).toBe(4);
  });
  it('quien empieza con un día cuidado no se queda en dos series', () => {
    expect(work(despues([corto()]).sets)).toBeGreaterThanOrEqual(3);
    expect(work(despues([corto(), corto()]).sets)).toBeGreaterThanOrEqual(3);
  });
  it('sabe cuánto historial trae el teléfono: lo mismo que WINDOW, que la oficina técnica compara con la app', () => expect(ON_PHONE).toEqual(WINDOW));
  it('si haces dos series sin venir cargado, esa es tu medida', () => {
    expect(work(despues([normal, { series: igual(2, 8, 100) }]).sets)).toBe(2);
  });
  it('una pirámide no pierde sus series más pesadas, suba o baje', () => {
    for (const p of [[[12, 60], [10, 80], [8, 100], [6, 110]], [[6, 110], [8, 100], [10, 80]]] as Serie[][])
      expect(despues([{ series: p }, { series: p.slice(0, 2), cuidado: true }]).sets.map((s) => s.weight)).toEqual(p.map(([, w]) => w));
  });
  it('un intento de máximo no es un día cuidado: no se rellena con más series, vinieras cargado o no', () => {
    for (const cuidado of [true, false]) {
      expect(despues([normal, { series: [[1, 140]], cuidado }]).sets).toMatchObject([{ reps: 1, weight: 140 }]);
      expect(despues([{ series: [[1, 140]], cuidado }]).sets).toHaveLength(1);
      expect(despues([normal, { series: igual(2, 3, 120), cuidado }]).sets).toHaveLength(2);
    }
    expect(despues([normal, { series: [[5, 110]] }]).sets).toHaveLength(1);
  });
  it('una serie mucho más pesada con la pierna cargada tampoco se multiplica; el escalón que propone Rolar, sí', () => {
    const casos: [Serie[], Serie[], number][] = [
      [igual(5, 5, 100), igual(2, 3, 120), 2], [igual(5, 5, 100), [[3, 125]], 1], [igual(4, 8, 100), [[5, 120]], 1], [igual(4, 6, 110), [[4, 125]], 1],
      [igual(5, 5, 100), igual(2, 3, 105), 5], [igual(5, 3, 120), igual(2, 3, 125), 5],
    ];
    for (const [antes, hoy, n] of casos) expect(work(despues([{ series: antes }, { series: hoy, cuidado: true }]).sets), JSON.stringify(hoy)).toBe(n);
  });
  it('subir de peso en un día cuidado se queda, y no termina en «baja»', () => {
    for (const [cuidados, peso] of [[[corto(6, 105)], 105], [[corto(7, 105), corto(7, 105)], 105], [[corto(8, 105), corto(8, 110), corto(8, 115)], 115]] as const) {
      const p = despues([normal, normal, normal, ...cuidados]);
      expect(work(p.sets)).toBe(4);
      expect(p.sets[0]!.weight).toBe(peso);
      expect(p.progression?.kind ?? 'up').toBe('up');
    }
  });
  it('lo que cargó el gym no sube; si fue el tapete, puede, con pocas series. Lo que solo ayuda, igual', () => {
    const top = (ago: number, id: string): GymActivity => ({ ...gym(ago, id, 9), exercises: [{ exercise_id: id, sets: Array.from({ length: 9 }, () => ({ reps: 12, weight: 60, unit: 'kg' as const })) }] });
    const plan = (ago: number, id: string, care: Part[]) => planWith({ history: [top(ago, id)], intensity: 'train', pains: [], today: TODAY, care })(id);
    expect(plan(1, 'barbell_row', []).progression?.kind).toBe('up');
    expect(plan(1, 'barbell_row', ['back']).progression).toBeNull();
    const due = plan(5, 'barbell_row', ['back']);
    expect(due.progression?.kind).toBe('up');
    expect(work(due.progression!.sets)).toBe(2);
    expect(partsOf('romanian_deadlift')).toContain('back');
    expect(plan(1, 'romanian_deadlift', []).progression?.kind).toBe('up');
    const remo = top(1, 'barbell_row');
    const ayuda = planWith({ history: [top(1, 'romanian_deadlift'), remo], intensity: 'train', pains: [], today: TODAY, care: ['back'] })('romanian_deadlift');
    expect([ayuda.progression, ayuda.care, work(ayuda.sets)]).toEqual([null, undefined, 9]);
  });

  it('en una rutina tuya las series no se tocan', () => {
    const template = { id: 't', name: 'Mi 5x5', focus: 'legs', in_plan: true, position: 0, used_at: null, exercises: [{ exercise_id: 'back_squat', sets: Array.from({ length: 5 }, () => ({ reps: 5 })) }] } as unknown as Template;
    const r = routineFromTemplate({ template, intensity: 'train', care: ['legs'], history: [gym(1, 'back_squat', 5)], pains: [], today: TODAY });
    expect(work(r.exercises[0]!.sets)).toBe(5);
    const day: DayOption = { kind: 'train', focus: 'legs', title: 'Pierna', reasons: ['Pierna viene cargada: de eso, pocas series.'], care: ['legs'] };
    expect(withPlan([day], template, [])[0]).toMatchObject({ care: ['legs'], reasons: ['Pierna viene cargada: ahí, lejos del fallo.'] });
  });

  it('el borrador recuerda lo cargado: lo que entra al cambiar un ejercicio también se cuida y lo dice', () => {
    const r = { ...buildRoutine({ focus: 'pull', intensity: 'train', history: [], pains: [], today: TODAY, care: ['back'] }), care: ['back' as const] };
    const d = draftFromRoutine(r, 's', at(TODAY));
    const k = d.log.exercises.findIndex((e) => partOf(e.exercise_id) === 'back');
    expect(tiredNote(d, d.log.exercises[k]!.exercise_id)).toBe('Espalda cargada: hoy, pocas series.');
    const other = ['seated_cable_row', 'lat_pulldown', 'dumbbell_row', 'barbell_row'].find((id) => !d.log.exercises.some((e) => e.exercise_id === id))!;
    const next = draftSwapOut(d, k, planWith({ history: [], intensity: 'train', pains: [], today: TODAY, care: d.care! })(other));
    expect(work(next.log.exercises[k]!.sets)).toBe(2);
    expect(tiredNote(next, other)).toBeTruthy();
    expect(tiredNote({ ...d, template: 't' }, other)).toBe('Espalda cargada: hoy, lejos del fallo.');
    const { care: _c, ...old } = d;
    expect(tiredNote(old, other)).toBeUndefined();
  });

  it('lo que anuncia Hoy es lo que trae la hoja', () => {
    const activities: Activity[] = [gym(3, 'bench_press', 4), { type: 'bjj', at: at(daysAgo(1), 20), kind: 'sparring', minutes: 90 }, { type: 'bjj', at: at(daysAgo(2), 20), kind: 'sparring', minutes: 90 }];
    const c = ctx({ activities });
    const option = dayOptions({ ctx: c }).find((o) => o.focus)!;
    expect(option.care?.length).toBeGreaterThan(0);
    const input = { option, activities, pains: [], today: TODAY, now: c.now, nextBjj: null };
    const sheet = sheetFor(input)!;
    expect(sheetFor(input)).toEqual(sheet);
    expect(sheet.care).toEqual(option.care);
    expect(sheetSummary(sheet)).toMatch(new RegExp(`^${sheet.exercises.length} ejercicios, unos \\d+ min$`));
  });
});

describe('fuerte, normal y suave', () => {
  const base: Activity[] = [gym(3, 'bench_press', 3)];
  it('normal solo es normal: cansado, enfermo, de regreso, cerca de un torneo o con clase hoy dice suave', () => {
    const roll: Activity = { type: 'bjj', at: at(daysAgo(1), 20), kind: 'mixed', minutes: 90 };
    const casos = {
      cansado: ctx({ activities: [...base, roll], energy: 'low' }),
      enfermo: ctx({ activities: base, sick: { since: daysAgo(5), until: daysAgo(1) } }),
      regreso: ctx({ activities: [gym(20, 'bench_press', 3)] }),
      campamento: ctx({ activities: [...base, roll], tournamentOn: addDays(TODAY, 30) }),
      puesta: ctx({ activities: [...base, roll], tournamentOn: addDays(TODAY, 8) }),
      clase: ctx({ activities: base, gymDays: [0, 1, 2, 3, 4, 5, 6], nextBjj: { date: TODAY, kind: 'mixed' } }),
    };
    for (const [nombre, c] of Object.entries(casos)) {
      const o = recommend(c).find((x) => x.focus)!;
      expect(effortOf(o), nombre).toBe('light');
      expect(dayLabel(o), nombre).toBe('Hoy toca, suave');
    }
  });
  it('una etiqueta y una razón nunca se contradicen', () => {
    for (const { a, dias } of corridas)
      for (const d of dias)
        for (const o of d.opciones) if (o.focus && effortOf(o) !== 'light') expect(o.reasons.join(' '), `${a.nombre} ${d.hoy}`).not.toMatch(/suave/);
  });
  it('«Era mucho» en un día normal lo deja suave; «Era muy poco» no lleva al fallo y sigue cuidando', () => {
    const o: DayOption = { kind: 'light', focus: 'push', title: 'Empuje', reasons: [], grow: true, trim: 'third', care: ['legs'] };
    expect(effortOf(withMisses([o], [missOf(o, 'heavy', TODAY)], TODAY)[0]!)).toBe('light');
    const more = withMisses([o], [missOf(o, 'easy', TODAY)], TODAY)[0]!;
    expect(more).toMatchObject({ kind: 'train', care: ['legs'] });
    const r = buildRoutine({ focus: 'push', intensity: 'train', trim: more.trim!, history: [gym(3, 'lateral_raise', 3)], pains: [], today: TODAY });
    expect(r.exercises.flatMap((e) => e.sets).some((s) => s.to_failure)).toBe(false);
    expect(missesText([missOf(o, 'heavy', TODAY)])).toContain('(normal)');
  });
  it('lo cargado no tapa lo importante: el dolor y el regreso van primero', () => {
    const activities: Activity[] = [0, 1, 2].map((d) => ({ type: 'bjj', at: at(daysAgo(d + 1), 20), kind: 'sparring', minutes: 90 }));
    const o = recommend(ctx({ activities, matDays: [1, 3, 5], pains: [{ joint: 'knee', level: 2, since: daysAgo(1) }] })).find((x) => x.whole)!;
    expect(o.care?.length).toBeGreaterThan(0);
    expect(o.reasons[0]).toBe('Sin ejercicios que carguen la rodilla.');
  });
});
