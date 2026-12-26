// Lo que un avanzado no perdonaría (decisión 0077): el fallo donde no toca, la semana ligera que un torneo viejo apagaba, el
// campamento sin cuello ni tronco, y un torneo de seis horas contado como seis horas de lucha.
import { describe, expect, it } from 'vitest';

import type { BjjActivity } from './activity';
import { entrenar, SEMANAS, type Atleta } from './atletas';
import { campFor, campRules } from './camp';
import { addDays, daysBetween } from './dates';
import { activityLoad, ZONES } from './fatigue';
import { loadSpike } from './health';
import { recommend } from './recommend';
import { planWith } from './routine';
import { isCompound } from './training';

const atleta = (o: Partial<Atleta>): Atleta => ({ nombre: 'x', gym: [1, 3, 5], tapete: [], clase: 'mixed', ...o });
const TODAY = '2026-12-21';

it('Rolar solo pone al fallo los aislados', () => {
  let aislados = 0;
  for (const a of SEMANAS.slice(0, 40)) for (const d of entrenar(a, 5)) for (const e of d.rutina?.exercises ?? []) {
    if (!e.sets.some((s) => s.to_failure)) continue;
    expect(isCompound(e.exercise_id), `${a.nombre}: ${e.exercise_id}`).toBe(false);
    aislados++;
  }
  expect(aislados).toBeGreaterThan(0);
});

it('ni un ejercicio propio, que no se sabe si es básico', () => {
  const history = [{ type: 'gym' as const, at: '2026-12-18T18:00:00Z', exercises: [{ exercise_id: 'u_mi_press', sets: [{ reps: 10, weight: 40, unit: 'kg' as const }] }] }];
  expect(planWith({ history, intensity: 'train', pains: [], today: TODAY })('u_mi_press').sets.some((s) => s.to_failure)).toBe(false);
});

describe('un torneo que ya pasó o que está lejos', () => {
  it.each([[-60, false], [-7, false], [-6, true], [0, true], [14, true], [42, true], [43, false], [200, false]])('a %i días, manda: %s', (n, si) => expect(campRules(TODAY, addDays(TODAY, n))).toBe(si));
  it('no apaga la semana ligera de quien rueda diario', () => {
    const dias = entrenar(atleta({ tapete: [1, 2, 3, 4, 5, 6] }), 14);
    const day = (d: (typeof dias)[number], torneo: string | null) => { const o = recommend({ ...d.sabia(), tournamentOn: torneo })[0]!; return [o.kind, o.focus, o.trim, o.grow]; };
    for (const d of dias) expect(day(d, addDays(d.hoy, -60)), d.hoy).toEqual(day(d, null));
  }, 20_000);
});

it('en el campamento sigue el trabajo de cuello, tronco y cadera; en la puesta a punto, no', () => {
  const dias = entrenar(atleta({ tapete: [2, 4], torneo: 12 * 7 + 5 }), 13);
  const torneo = addDays(dias[0]!.hoy, 12 * 7 + 5);
  const con = (fase: string) => dias.filter((d) => d.rutina && campFor(d.hoy, torneo)?.phase === fase).map((d) => d.rutina!.exercises.filter((e) => e.mat).length);
  expect(con('camp').filter((n) => n > 0).length).toBeGreaterThanOrEqual(6);
  expect(Math.max(...con('camp'))).toBeLessThanOrEqual(1);
  expect(con('taper').every((n) => n === 0)).toBe(true);
});

describe('un torneo dura horas, y se lucha minutos', () => {
  const bjj = (kind: BjjActivity['kind'], minutes: number, ago = 0): BjjActivity => ({ type: 'bjj', kind, minutes, at: `${addDays(TODAY, -ago)}T18:00:00Z` });
  const total = (a: BjjActivity) => ZONES.reduce((n, z) => n + activityLoad(a)[z], 0);
  it('seis horas pesan como una; media hora, menos', () => {
    expect(total(bjj('competition', 360))).toBe(total(bjj('competition', 60)));
    expect(total(bjj('competition', 30))).toBeLessThan(total(bjj('competition', 60)));
  });
  it('una clase larga sí pesa más', () => expect(total(bjj('sparring', 120))).toBeGreaterThan(total(bjj('sparring', 60))));
  it('ni dispara el aviso de que cargaste de más', () => {
    const base = [35, 33, 28, 26, 21, 19, 14, 12, 7].map((n) => bjj('mixed', 60, n));
    expect(loadSpike([...base, bjj('competition', 360, 1)], TODAY)).toBe(loadSpike([...base, bjj('competition', 60, 1)], TODAY));
    expect(daysBetween(base[0]!.at.slice(0, 10), TODAY)).toBe(35);
  });
});
