import { describe, expect, it } from 'vitest';

import { fatigueAt, LOADED, RECOVERING, zoneState } from './fatigue';
import { bodyLine, bodyParts, levelOf, partDetail, PARTS, strengthNow, strengthWord } from './panel';
import { live, person } from './people';
import { bjj, gym, LEG_DAY, NOW, PULL_DAY, PUSH_DAY, sets, TODAY } from './test-helpers';

const state = (parts: ReturnType<typeof bodyParts>, id: string) => parts.find((p) => p.part === id)!;

describe('las barras de cómo estás', () => {
  it('sin nada anotado, todo vacío y listo', () => {
    const parts = bodyParts([], NOW);
    expect(parts.map((p) => p.part)).toEqual([...PARTS]);
    expect(parts.every((p) => p.level === 0 && p.state === 'fresh')).toBe(true);
    expect(bodyLine(parts)).toBe('Todo listo para entrenar.');
  });
  it('la barra y la palabra dicen lo mismo: un tercio y dos tercios son los cambios', () => {
    expect(levelOf(RECOVERING)).toBeCloseTo(1 / 3);
    expect(levelOf(LOADED)).toBeCloseTo(2 / 3);
    expect(levelOf(500)).toBe(1);
    for (let k = 0; k < 200; k++) {
      const f = k / 10;
      const l = levelOf(f);
      expect(levelOf(f + 0.1)).toBeGreaterThanOrEqual(l);
      expect(zoneState(f)).toBe(l >= 2 / 3 - 1e-9 ? 'loaded' : l >= 1 / 3 - 1e-9 ? 'recovering' : 'fresh');
    }
  });
  it('el día de empuje carga pecho, hombro y brazo, no la pierna', () => {
    const parts = bodyParts([PUSH_DAY(0, 8)], NOW + 6 * 3_600_000);
    for (const p of ['chest', 'shoulder', 'arm']) expect(state(parts, p).level, p).toBeGreaterThan(0.15);
    expect(state(parts, 'legs').level).toBe(0);
  });
  it('pierna, espalda, agarre, abdomen y cuello salen igual que en Hoy, con mucha gente distinta', () => {
    for (const seed of [1, 7, 13]) {
      const { history } = live(person(seed, 60), 60).at(-1)!;
      const now = Date.parse(history.at(-1)!.at) + 5 * 3_600_000;
      const zones = fatigueAt(history, now);
      const parts = bodyParts(history, now);
      for (const [part, zone] of [['legs', 'legs'], ['back', 'pull'], ['grip', 'grip'], ['core', 'core'], ['neck', 'neck']] as const) expect(state(parts, part).state, `${seed} ${part}`).toBe(zoneState(zones[zone]));
      expect(parts.every((p) => p.level >= 0 && p.level <= 1)).toBe(true);
    }
  });
  it('rolar carga el agarre más que el pecho, y el dolor se marca en su barra', () => {
    const parts = bodyParts([bjj(1, 'sparring', 8)], NOW, [{ joint: 'knee' }]);
    expect(state(parts, 'grip').level).toBeGreaterThan(state(parts, 'chest').level);
    expect(parts.filter((p) => p.hurts).map((p) => p.part)).toEqual(['legs']);
  });
  it('dice qué la cargó y cuándo vuelve', () => {
    const d = partDetail([LEG_DAY(1, 9)], 'legs', NOW, TODAY);
    expect(d.sources[0]).toContain('ayer');
    expect(d.freshOn).not.toBeNull();
    expect(partDetail([LEG_DAY(1, 9)], 'chest', NOW, TODAY)).toEqual({ sources: [], freshOn: null });
  });
  it('la frase nombra lo cargado y nunca sale rota', () => {
    expect(bodyLine(bodyParts([LEG_DAY(1, 10), LEG_DAY(2, 10)], NOW))).toMatch(/^Pierna/);
    for (const acts of [[LEG_DAY(1)], [PULL_DAY(1, 9), bjj(1, 'sparring')], [PUSH_DAY(1), PULL_DAY(1), LEG_DAY(1), bjj(1, 'competition')]]) {
      const line = bodyLine(bodyParts(acts, NOW));
      expect(line).toMatch(/^[A-ZÁ].*\.$/);
      expect(line).not.toMatch(/undefined|NaN/);
    }
  });
});

describe('tu fuerza', () => {
  const bench = (ago: number, kg: number) => gym(ago, [['bench_press', sets(3, 5, kg)]]);
  it('compara lo de cuatro semanas con tu mejor marca', () => {
    const [push] = strengthNow([bench(60, 100), bench(20, 85), bench(5, 90)], TODAY);
    expect(push).toMatchObject({ focus: 'push', exercise_id: 'bench_press' });
    expect(push!.ratio).toBeCloseTo(0.9, 1);
    expect(strengthNow([bench(60, 80), bench(20, 85), bench(5, 90)], TODAY)[0]!.ratio).toBe(1);
  });
  it('con poco historial, o sin hacerlo hace rato, no dice nada', () => {
    expect(strengthNow([bench(5, 90)], TODAY)).toEqual([]);
    expect(strengthNow([bench(60, 100), bench(50, 85), bench(40, 90)], TODAY)).toEqual([]);
  });
  it('sin peso cuentan las repeticiones', () => {
    const pull = (ago: number, reps: number) => gym(ago, [['pull_up', sets(3, reps)]]);
    expect(strengthNow([pull(50, 10), pull(9, 8), pull(2, 9)], TODAY)[0]).toMatchObject({ focus: 'pull', ratio: 0.9 });
  });
  it('en palabras', () => {
    expect([1, 0.93, 0.7].map(strengthWord)).toEqual(['En tu mejor marca', 'Cerca de tu mejor marca', 'Volviendo a tu nivel']);
  });
});
