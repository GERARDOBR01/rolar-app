import { describe, expect, it } from 'vitest';

import type { Activity } from './activity';
import { addDays } from './dates';
import { catDay, sessionsUntil, withKeepsakes } from './keepsakes';

const TODAY = '2026-12-27';
const gym = (n: number): Activity[] => Array.from({ length: n }, (_, k) => ({ type: 'gym', at: `${addDays(TODAY, -k)}T12:00:00`, exercises: [] }) as Activity);
const mat = (n: number): Activity[] => Array.from({ length: n }, (_, k) => ({ type: 'bjj', at: `${addDays(TODAY, -k)}T19:00:00` }) as Activity);

describe('recuerdos', () => {
  it('salen por sesiones, de gym o de jiu jitsu', () => {
    expect(withKeepsakes([], sessionsUntil([], TODAY))).toEqual([]);
    expect(withKeepsakes([], sessionsUntil(gym(9), TODAY))).toEqual([]);
    expect(withKeepsakes([], sessionsUntil(mat(10), TODAY))).toEqual(['foto']);
    expect(withKeepsakes([], sessionsUntil([...gym(15), ...mat(15)], TODAY))).toEqual(['foto', 'planta']);
    expect(withKeepsakes([], sessionsUntil(gym(300), TODAY))).toEqual(['foto', 'planta', 'copa']);
  });
  it('no se quitan: ni con la ventana de 40 sesiones, ni al borrarlas todas', () => {
    const kept = withKeepsakes([], sessionsUntil(gym(300), TODAY));
    expect(withKeepsakes(kept, sessionsUntil(gym(40), TODAY))).toEqual(kept);
    expect(withKeepsakes(kept, sessionsUntil([], TODAY))).toEqual(kept);
  });
  it('ignora lo que no conoce y lo que tiene fecha de mañana', () => {
    expect(withKeepsakes(['trofeo-raro'], sessionsUntil([], TODAY))).toEqual([]);
    expect(withKeepsakes([], sessionsUntil(gym(10), addDays(TODAY, -1)))).toEqual([]);
  });
});

describe('el gato', () => {
  it('sale algunos días y no se va por mucho tiempo', () => {
    const days = Array.from({ length: 364 }, (_, k) => catDay(addDays(TODAY, k)));
    const n = days.filter(Boolean).length;
    expect(n).toBeGreaterThan(364 / 7);
    expect(n).toBeLessThan((364 * 3) / 7);
    let gap = 0;
    let longest = 0;
    for (const d of days) longest = Math.max(longest, (gap = d ? 0 : gap + 1));
    expect(longest).toBeLessThan(21);
  });
  it('el mismo día, siempre lo mismo', () => expect(catDay(TODAY)).toBe(catDay(TODAY)));
});
