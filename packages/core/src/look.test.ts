// Cómo se ve tu Atleta (decisión 0087): cargado solo por una causa, y nunca lo contrario de lo que dice la razón.
import { PROGRAMS } from '@rolar/catalog';
import { describe, expect, it } from 'vitest';

import { entrenar, SEMANAS } from './atletas';
import { athleteLook, comesLoaded, FRESH, wrapsOf, wrapsText } from './look';
import { recommend, type DayContext, type DayOption } from './recommend';
import { bjj, daysAgo, gym, LEG_DAY, NOW, PULL_DAY, PUSH_DAY, sets, TODAY } from './test-helpers';
import { isWhole } from './body';
import { addDays } from './dates';
import { programTemplates, withPlan } from './templates';

const ctx = (over: Partial<DayContext> = {}): DayContext => ({ now: NOW, today: TODAY, activities: [], nextBjj: null, energy: null, pains: [], ...over });
/** Cada opción del día y si sale cargada. */
const dia = (c: DayContext) => recommend(c).map((o) => ({ o, loaded: athleteLook({ ctx: c, option: o }).loaded }));
/** Lo que dice la razón cuando vienes cargado. */
const LO_DICE = /viene[n]? cargad|poca energía|Vienes de días duros|Todo viene cargado/;

describe('cargado, solo por su causa', () => {
  it('suave no es cargado: regreso, puesta a punto, clase hoy y descanso normal van frescos', () => {
    const casos: [string, DayContext][] = [
      ['regreso', ctx({ activities: [PUSH_DAY(20)] })],
      ['puesta a punto', ctx({ activities: [PUSH_DAY(4)], tournamentOn: addDays(TODAY, 10) })],
      ['clase hoy', ctx({ activities: [PUSH_DAY(4)], nextBjj: { date: TODAY, kind: 'sparring' } })],
      ['descanso normal', ctx({ activities: [PUSH_DAY(4)], gymDays: [(new Date(`${TODAY}T12:00:00`).getDay() + 1) % 7] })],
      ['cuenta nueva', ctx()],
    ];
    for (const [caso, c] of casos) expect(dia(c).filter((x) => x.loaded).map((x) => x.o.title), caso).toEqual([]);
    // Y de verdad iban suaves: si no, no probaría nada.
    for (const [, c] of casos.slice(0, 2)) expect(recommend(c).filter((o) => o.focus).every((o) => o.kind === 'light')).toBe(true);
    expect(recommend(casos[3]![1])[0]!.focus).toBeNull();
  });

  it('con poca energía, todas las opciones', () => {
    const d = dia(ctx({ energy: 'low', activities: [PUSH_DAY(4)] }));
    expect(d.length).toBeGreaterThan(1);
    expect(d.every((x) => x.loaded)).toBe(true);
  });

  it('con la pierna cargada, solo la opción que la entrena', () => {
    const d = dia(ctx({ activities: [gym(1, [['back_squat', sets(8, 8, 100)], ['leg_press', sets(6, 10, 160)]], 9)] }));
    expect(d.find((x) => x.o.focus === 'legs' && !x.o.whole)!.loaded).toBe(true);
    expect(d.find((x) => x.o.focus === 'push' && !x.o.whole)!.loaded).toBe(false);
    expect(d.find((x) => !x.o.focus)!.loaded).toBe(false);
  });

  it('agarre, cuello, tronco o brazo cargados no cuentan: van con el tapete', () => {
    const option: DayOption = { kind: 'light', focus: 'pull', title: 'Espalda', reasons: [], care: ['grip', 'neck', 'core', 'arm'] };
    expect(comesLoaded(ctx(), option)).toBe(false);
    expect(comesLoaded(ctx(), { ...option, care: ['grip', 'back'] })).toBe(true);
  });

  it('dos días duros seguidos, o todo cargado, también', () => {
    const duros = dia(ctx({ activities: [PUSH_DAY(1, 9), PULL_DAY(2, 9)] }));
    expect(duros.filter((x) => x.o.focus).every((x) => x.loaded)).toBe(true);
    const todo = ctx({ activities: [PUSH_DAY(0, 9), PULL_DAY(0, 9), LEG_DAY(0, 9), bjj(0, 'sparring', 9)].map((a) => ({ ...a, at: new Date(NOW - 3_600_000).toISOString() })) });
    expect(dia(todo).find((x) => !x.o.focus)!.loaded).toBe(true);
  });
});

it.each([0, 1, 2, 3])(`en ${SEMANAS.length} semanas de atletas, el dibujo nunca contradice la razón (parte %i)`, (parte) => {
  const mal: string[] = [];
  let cargados = 0;
  for (const a of SEMANAS.filter((_, k) => k % 4 === parte))
    for (const d of entrenar({ ...a, cansado: 9 }, 12)) {
      const c = d.sabia();
      for (const o of d.opciones) {
        const { loaded } = athleteLook({ ctx: c, option: o });
        const razon = o.reasons.join(' ');
        if (loaded) cargados++;
        if (LO_DICE.test(razon) && !loaded) mal.push(`fresco: ${a.nombre}, ${d.hoy}, «${razon}»`);
        // Cargado sin que la razón lo diga pasa si lo dice la hoja (dos renglones no alcanzan); lo que no puede es decir que vienes entero.
        const entero = c.energy !== 'low' && (/Tu día fuerte/.test(razon) || (o.kind === 'train' && !LO_DICE.test(razon)));
        if (loaded && entero) mal.push(`cargado: ${a.nombre}, ${d.hoy}, «${razon}»`);
      }
    }
  expect(SEMANAS).toHaveLength(91);
  expect(cargados).toBeGreaterThan(250);
  expect(mal).toEqual([]);
}, 60_000);

it('con una rutina tuya de cuerpo completo tampoco la contradice', () => {
  const mios = PROGRAMS.flatMap((p) => programTemplates(p, { newId: () => p.id, savedAt: '2026-01-01T00:00:00Z' }).filter((t) => isWhole(t.exercises)).slice(0, 1));
  expect(mios.length).toBeGreaterThan(3);
  const mal: string[] = [];
  let cargados = 0;
  for (const a of SEMANAS.filter((_, k) => k % 6 === 0))
    for (const d of entrenar(a, 12)) {
      const c = d.sabia();
      const base = recommend(c);
      for (const t of mios) {
        const o = withPlan(base, t, c.pains).find((x) => x.template);
        if (!o) continue;
        const { loaded } = athleteLook({ ctx: c, option: o });
        if (loaded) cargados++;
        if (LO_DICE.test(o.reasons.join(' ')) && !loaded) mal.push(`${a.nombre}, ${d.hoy}, ${t.name}: «${o.reasons.join(' ')}»`);
      }
    }
  expect(cargados).toBeGreaterThan(50);
  expect(mal).toEqual([]);
}, 60_000);

describe('la venda', () => {
  const pain = (joint: 'knee' | 'shoulder' | 'hip' | 'neck', level: 1 | 2 | 3, ago = 1) => ({ joint, level, since: daysAgo(ago) });

  it('lo que duele, no una molestia; a lo más dos, primero lo que más', () => {
    expect(wrapsOf([pain('neck', 1)])).toEqual([]);
    expect(wrapsOf([pain('knee', 2, 3), pain('hip', 2, 9), pain('shoulder', 3)])).toEqual(['shoulder', 'hip']);
  });

  it('con un entreno en curso o terminado nunca va cargado, y la venda se queda', () => {
    const c = ctx({ energy: 'low', pains: [pain('knee', 2)] });
    const option = recommend(c)[0]!;
    expect(athleteLook({ ctx: c, option })).toEqual({ loaded: true, wraps: ['knee'] });
    expect(athleteLook({ ctx: c, option, started: true })).toEqual({ loaded: false, wraps: ['knee'] });
    expect(athleteLook({ ctx: c, option: null, started: true }).wraps).toEqual(['knee']);
  });

  it('si hoy no se entrena (alarma, demasiado dolor, enfermo), sin nada', () => {
    const c = ctx({ energy: 'low', pains: [pain('knee', 3)] });
    expect(athleteLook({ ctx: c, option: null, resting: true })).toBe(FRESH);
    const stop = recommend(ctx({ pains: (['knee', 'shoulder', 'hip', 'neck'] as const).map((j) => pain(j, 3)) }))[0]!;
    expect(stop.stop).toBe(true);
    expect(athleteLook({ ctx: c, option: stop })).toBe(FRESH);
    expect(athleteLook({ ctx: null, option: null })).toBe(FRESH);
  });

  it('se dice con su género y sin lado', () => {
    expect(wrapsText([])).toBeNull();
    expect(wrapsText(['knee'])).toBe('con la rodilla vendada');
    expect(wrapsText(['shoulder'])).toBe('con el hombro vendado');
    expect(wrapsText(['knee', 'hip'])).toBe('con la rodilla y la cadera vendadas');
    expect(wrapsText(['knee', 'neck'])).toBe('con la rodilla y el cuello vendados');
  });
});
