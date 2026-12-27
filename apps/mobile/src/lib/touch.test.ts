import { describe, expect, it } from 'vitest';

import { sideReach, TOUCH } from './touch';

describe('sideReach', () => {
  it('con lugar, completa los 44 puntos', () => {
    expect(34 + sideReach(34, 20)).toBe(TOUCH);
  });
  it('en las filas apretadas (6 puntos entre vecinos) dos botones juntos no se enciman', () => {
    for (const size of [28, 30, 34]) expect(sideReach(size, 6) * 2).toBeLessThanOrEqual(6);
  });
  it('lo que ya mide 44 no crece', () => {
    expect(sideReach(44, 20)).toBe(0);
    expect(sideReach(56, 20)).toBe(0);
  });
});
