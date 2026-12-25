import { describe, expect, it } from 'vitest';

import { catalogItem } from './body';
import { litBy, MAP_BOX, MAP_GYM, MAP_MOVES, MAP_POSITIONS, mapFor, mapStart } from './bjjmap';
import { BELTS } from './profile';

describe('el mapa del tapete', () => {
  it('cada ejercicio existe en el catálogo', () => {
    for (const g of MAP_GYM) expect(catalogItem(g.exercise), g.exercise).toBeTruthy();
  });

  it('los caminos y los ejercicios solo nombran posiciones que existen', () => {
    const ids = new Set(MAP_POSITIONS.map((p) => p.id));
    for (const [a, b] of MAP_MOVES) expect(ids.has(a) && ids.has(b), `${a} → ${b}`).toBe(true);
    for (const g of MAP_GYM) for (const h of g.helps) expect(ids.has(h), `${g.exercise} → ${h}`).toBe(true);
  });

  it('todo cabe en la caja', () => {
    for (const n of MAP_POSITIONS) {
      expect(n.x).toBeGreaterThanOrEqual(0);
      expect(n.x).toBeLessThanOrEqual(MAP_BOX.width);
      expect(n.y).toBeGreaterThanOrEqual(0);
      expect(n.y).toBeLessThanOrEqual(MAP_BOX.height);
    }
  });

  it('la cinta blanca ve un solo camino: guardia, raspado y montada', () => {
    const v = mapFor('white');
    expect(v.positions.map((p) => p.id)).toEqual(['closed_guard', 'sweep', 'mount']);
    expect(v.moves).toEqual([['closed_guard', 'sweep'], ['sweep', 'mount']]);
    expect(v.next).toEqual({ belt: 'blue', names: ['Pase de guardia', 'Cien kilos'] });
  });

  it('sin la espalda, las dominadas no salen; con la morada, ya se ve todo', () => {
    expect(mapFor('blue').gym.map((g) => g.exercise)).not.toContain('pull_up');
    const v = mapFor('purple');
    expect(v.positions).toHaveLength(MAP_POSITIONS.length);
    expect(v.moves).toHaveLength(MAP_MOVES.length);
    expect(v.next).toBeNull();
  });

  it('cada cinta ve lo de la anterior y más', () => {
    for (let i = 1; i < BELTS.length; i++) {
      const before = mapFor(BELTS[i - 1]!).positions.length;
      expect(mapFor(BELTS[i]!).positions.length).toBeGreaterThanOrEqual(before);
    }
  });

  it('con «todo» se ve el mapa completo aunque seas blanca', () => {
    expect(mapFor('white', true).positions).toHaveLength(MAP_POSITIONS.length);
    expect(mapFor('white', true).next).toBeNull();
  });

  it('un ejercicio del gym sale con solo lo que refuerza y se ve', () => {
    const towel = mapFor('white').gym.find((g) => g.exercise === 'towel_pull_up');
    expect(towel?.helps).toEqual(['closed_guard']);
  });

  it('tocar montada ilumina sus caminos', () => {
    const lit = litBy(mapFor('black'), 'mount');
    expect([...lit].sort()).toEqual(['back', 'choke', 'mount', 'side_control', 'sweep'].sort());
  });

  it('los nombres no se enciman: cada posición tiene su lugar', () => {
    for (const a of MAP_POSITIONS)
      for (const b of MAP_POSITIONS) if (a !== b) expect(Math.abs(a.x - b.x) >= 170 || Math.abs(a.y - b.y) >= 60, `${a.id}, ${b.id}`).toBe(true);
  });

  it('cada posición tiene un ejercicio de gym que la refuerza', () => {
    for (const p of MAP_POSITIONS) expect(MAP_GYM.some((g) => g.helps.includes(p.id)), p.id).toBe(true);
  });

  it('abre en montada', () => {
    expect(mapStart(mapFor('white'))).toBe('mount');
  });
});
