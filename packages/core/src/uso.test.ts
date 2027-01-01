// Lo que encontró la revisión de experiencia (decisión 0092): usar la app semanas seguidas, como la usaría alguien.
import type { GymSet } from '@rolar/catalog';
import { describe, expect, it } from 'vitest';

import type { Activity, GymActivity } from './activity';
import { addDays, daysBetween } from './dates';
import { hardInARow, loadSpike } from './health';
import { fitFor } from './profile';
import { recommend } from './recommend';
import { planWith, swapsFor } from './routine';
import { readRoutineText } from './routine-text';
import { withPlan, type Template } from './templates';
import { bjj, gym, NOW, PUSH_DAY, sets, TODAY } from './test-helpers';

const on = (date: string, exercises: GymActivity['exercises'], rpe = 7): GymActivity => ({ type: 'gym', at: `${date}T18:00:00Z`, intensity: 'train', rpe, exercises });
const same = (n: number, reps: number, weight: number): GymSet[] => Array.from({ length: n }, () => ({ reps, weight, unit: 'kg' as const }));

describe('una rep más con el mismo peso', () => {
  const plan = (history: GymActivity[], today: string, given?: GymSet[]) => planWith({ history, intensity: 'train', pains: [], today })('bench_press', given);

  it('quien acepta lo que dice la hoja sube de peso y nunca le dicen que baje', () => {
    const history: GymActivity[] = [on('2026-09-07', [{ exercise_id: 'bench_press', sets: same(3, 6, 60) }])];
    const weights: number[] = [];
    for (let k = 1; k <= 16; k++) {
      const today = addDays('2026-09-07', 7 * k);
      const p = plan(history, today);
      expect(p.progression, today).not.toBeNull();
      expect(p.progression!.kind, `${today}: ${p.progression!.text}`).toBe('up');
      expect(p.progression!.plateau).toBeUndefined();
      weights.push(p.progression!.sets[0]!.weight!);
      history.push(on(today, [{ exercise_id: 'bench_press', sets: p.progression!.sets }]));
    }
    expect(weights.at(-1)!).toBeGreaterThan(65);
    for (let k = 1; k < weights.length; k++) expect(weights[k]! - weights[k - 1]!).toBeLessThanOrEqual(2.5);
  });

  it('dice el peso y las reps, también con tu rutina y cuando una serie se quedó corta', () => {
    const h = [on('2026-12-28', [{ exercise_id: 'bench_press', sets: same(3, 6, 77.5) }])];
    expect(plan(h, '2027-01-04').progression).toMatchObject({ text: 'Con 77.5 kg, busca 7 en todas.', rep: true });
    const short = [on('2026-12-28', [{ exercise_id: 'bench_press', sets: [...same(2, 8, 60), ...same(1, 6, 60)] }])];
    expect(plan(short, '2027-01-04').progression!.sets.map((s) => s.reps)).toEqual([8, 8, 7]);
    // Tu rutina ya pide más de lo que hiciste: no hace falta decirlo.
    expect(plan(h, '2027-01-04', [{ reps: 8 }, { reps: 8 }, { reps: 8 }]).progression).toBeNull();
  });

  it('tres veces igual sin poder, sí propone bajar; y al límite espera una vez', () => {
    const three = [0, 7, 14].map((d) => on(addDays('2026-12-14', d), [{ exercise_id: 'bench_press', sets: same(3, 6, 77.5) }]));
    expect(plan(three, '2027-01-04').progression!.kind).toBe('reset');
    const limit = same(3, 6, 77.5).map((s) => ({ ...s, rir: 0 }));
    expect(plan([on('2026-12-28', [{ exercise_id: 'bench_press', sets: limit }])], '2027-01-04').progression).toBeNull();
  });

  it('después de un máximo no pide el doble', () => {
    for (const top of [same(1, 1, 140), same(5, 1, 130), same(3, 2, 120)]) {
      const h = [on('2026-12-21', [{ exercise_id: 'bench_press', sets: same(4, 5, 110) }]), on('2026-12-28', [{ exercise_id: 'bench_press', sets: top }])];
      expect(plan(h, '2027-01-04').progression).toBeNull();
      expect(plan(h, '2027-01-04', same(1, 1, 140)).progression).toBeNull();
    }
  });

  it('hacer justo lo que pide tu rutina no es estancarte', () => {
    const three = [0, 7, 14].map((d) => on(addDays('2026-12-14', d), [{ exercise_id: 'bench_press', sets: same(3, 10, 60) }]));
    expect(plan(three, '2027-01-04', [{ reps: 10 }, { reps: 10 }, { reps: 10 }]).progression).toMatchObject({ kind: 'up', rep: true });
  });

  it('con molestia ahí, o tras tres semanas sin hacerlo, no', () => {
    const h = [on('2026-12-28', [{ exercise_id: 'bench_press', sets: same(3, 6, 77.5) }])];
    expect(planWith({ history: h, intensity: 'train', pains: [{ joint: 'shoulder', level: 1, since: '2026-12-30' }], today: '2027-01-04' })('bench_press').progression).toBeNull();
    expect(plan(h, '2027-01-25').progression).toBeNull();
  });
});

describe('volver de una pausa', () => {
  const week = (start: string, rpe = 7) => [0, 2, 4].map((d) => on(addDays(start, d), [{ exercise_id: 'bench_press', sets: same(4, 8, 60) }], rpe));
  const before = [0, 7, 14, 21, 28, 35].flatMap((d) => week(addDays('2026-09-28', d)));

  it('a tu ritmo de antes no cuenta como un salto: la próxima sí es normal', () => {
    const back = [...before, ...week('2027-01-04'), ...week('2027-01-11')];
    for (let d = 1; d <= 14; d++) {
      const today = addDays('2027-01-04', d);
      expect(loadSpike(back.filter((a) => daysBetween(a.at.slice(0, 10), today) >= 0), today), today).toBe(false);
    }
  });

  it('con mucho más que antes de la pausa, sí avisa', () => {
    const wild: Activity[] = [...before, ...[0, 1, 2, 3, 4, 5].map((d) => on(addDays('2027-01-04', d), [{ exercise_id: 'bench_press', sets: same(6, 8, 60) }], 8))];
    expect(loadSpike(wild, '2027-01-09')).toBe(true);
    const brutal = [...before, on('2027-01-04', [], 9), on('2027-01-05', [], 9)];
    expect(hardInARow(brutal, '2027-01-06')).toBe(true);
  });

  it('después de más de dos meses, lo de antes ya no es tu costumbre', () => {
    const long = [...before, ...week('2027-04-05', 8), ...week('2027-04-12', 8)];
    expect(loadSpike(long, '2027-04-17')).toBe(true);
  });

  it('sin pausa, igual que siempre', () => {
    const steady = [...before.filter((a) => a.at < '2026-10-26'), ...[0, 1, 2, 3, 4, 5].map((d) => on(addDays('2026-10-26', d), [], 9))];
    expect(loadSpike(steady, '2026-10-31')).toBe(true);
  });
});

describe('tu rutina en Hoy', () => {
  const t = (ids: string[]): Template => ({ id: 'mia', name: 'Mía', focus: null, exercises: ids.map((id) => ({ exercise_id: id, sets: sets(3, 8, 60) })), saved_at: '2026-12-01T00:00:00Z' });
  const ctx = { now: NOW, today: TODAY, activities: [PUSH_DAY(4)], nextBjj: { date: addDays(TODAY, 1), kind: 'sparring' as const }, energy: null, pains: [] };

  it('si trae pierna, no dice «pierna, mejor después»; y si va con menos series, lo dice', () => {
    for (const ids of [['bench_press', 'deadlift', 'leg_press'], ['bench_press', 'overhead_press'], ['lat_pulldown', 'barbell_row'], ['back_squat', 'leg_curl']])
      for (const activities of [[PUSH_DAY(4)], [PUSH_DAY(4), bjj(1, 'sparring', 8)], [gym(1, [['back_squat', sets(8, 8, 100)]], 9)]]) {
        const o = withPlan(recommend({ ...ctx, activities }), t(ids), []).find((x) => x.template)!;
        const said = o.reasons.join(' ');
        if (ids.some((id) => ['deadlift', 'leg_press', 'back_squat'].includes(id))) expect(said).not.toContain('pierna, mejor después');
        if (o.kind === 'light') expect(said).toMatch(/menos|suave|pocas|corta|ligera|descarga/i);
        expect(o.reasons.length).toBeLessThanOrEqual(2);
      }
  });

  it('con dolor fuerte y clase hoy, «no ruedes» nunca se pierde', () => {
    for (const ids of [['bench_press', 'overhead_press'], ['back_squat', 'bench_press'], ['lat_pulldown', 'barbell_row']])
      for (const activities of [[PUSH_DAY(4)], [PUSH_DAY(1)], [bjj(1, 'sparring', 9)]])
        for (const joint of ['knee', 'wrist', 'neck'] as const) {
          const pains = [{ joint, level: 3 as const, since: addDays(TODAY, -1) }];
          const base = recommend({ ...ctx, activities, pains, nextBjj: { date: TODAY, kind: 'sparring' } });
          const warned = base.find((x) => x.focus)?.reasons.some((r) => r.includes('no ruedes'));
          const o = withPlan(base, t(ids), pains).find((x) => x.template);
          if (warned && o) expect(o.reasons.join(' ')).toContain('no ruedes');
        }
  });

  it('al pegarla, el día de la semana no se queda en el nombre', () => {
    const names = (text: string) => readRoutineText(text).map((r) => r.name);
    expect(names('Lunes - Pecho\nPress banca 4x8\nMARTES - PIERNA\nSentadilla 4x8\nMiércoles:\nRemo con barra 4x8')).toEqual(['Pecho', 'PIERNA', 'Día 3']);
    expect(names('Lunes y jueves: Torso\nPress banca 4x8\nMartes/Viernes - Empuje\nRemo con barra 4x8\nDomingo (Pecho)\nPress banca 4x8')).toEqual(['Torso', 'Empuje', 'Pecho']);
    expect(names('Lunes: Torso\nPress banca 4x8\nJueves: Torso\nRemo con barra 4x8')).toEqual(['Torso', 'Torso 2']);
  });
});

it('sin pesas, «Cambiar» nunca ofrece una barra ni se queda vacío', () => {
  const fit = fitFor('new', 'bodyweight');
  for (const id of ['band_curl', 'inverted_row', 'band_row', 'push_up', 'bodyweight_squat']) {
    const list = swapsFor(id, new Set(), fit);
    expect(list.length, id).toBeGreaterThan(0);
    expect(list.every((e) => e.equipment === 'bodyweight' || e.equipment === 'band'), id).toBe(true);
  }
});
