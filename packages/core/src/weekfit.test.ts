import { describe, expect, it } from 'vitest';

import { betterGymDays } from './weekfit';

describe('qué días ir al gym', () => {
  it('si tu semana ya está bien, no dice nada', () => {
    expect(betterGymDays([1, 3, 5], { days: [2, 4], kind: 'mixed' })).toBeNull();
    expect(betterGymDays([1, 3, 5], null)).toBeNull();
    expect(betterGymDays([], { days: [2], kind: 'mixed' })).toBeNull();
  });
  it('separa el gym de la clase cuando hay lugar', () => {
    const fit = betterGymDays([2, 4], { days: [2, 4], kind: 'sparring' })!;
    expect(fit.days).toHaveLength(2);
    expect(fit.days.some((d) => [2, 4].includes(d))).toBe(false);
    expect(fit.why).toBe('Gym y jiu jitsu no caen el mismo día.');
  });
  it('con muchas clases, prefiere juntar un día a quedarse sin descanso', () => {
    const bjj = [1, 2, 3, 4, 5];
    const fit = betterGymDays([6, 0], { days: bjj, kind: 'mixed' })!;
    expect(new Set([...fit.days, ...bjj]).size).toBe(6);
    expect(fit.why).toContain('descanso');
  });
  it('tomar la sugerencia la calla: no propone una y otra vez', () => {
    for (const kind of ['technique', 'mixed', 'sparring'] as const) {
      for (let gym = 1; gym < 127; gym++) {
        for (const bjj of [[2], [2, 4], [1, 3, 5], [1, 2, 4, 6]]) {
          const fit = betterGymDays([0, 1, 2, 3, 4, 5, 6].filter((d) => gym & (1 << d)), { days: bjj, kind });
          if (fit) expect(betterGymDays(fit.days, { days: bjj, kind })).toBeNull();
        }
      }
    }
  });
});
