import { describe, expect, it } from 'vitest';

import { bjj, daysAgo, gym, sets, TODAY } from './test-helpers';
import { trialLines, trialText } from './trial';

const con = (ago: number, id: string, kg: number, intensity: 'light' | 'train', rpe: number) => ({ ...gym(ago, [[id, sets(3, 8, kg)]], rpe), intensity });
const mes = [con(24, 'bench_press', 60, 'train', 8), con(18, 'lat_pulldown', 50, 'light', 9), con(12, 'bench_press', 65, 'train', 5), con(5, 'lat_pulldown', 50, 'light', 6), bjj(3, 'mixed')];

describe('cuatro semanas de uso real (decisión 0073)', () => {
  it('dice si lo planeado cuadró con lo que se sintió, qué esperó y en qué subiste', () => {
    expect(trialLines(mes, [{ day: daysAgo(2), kind: 'heavy', focus: 'push', title: 'Pecho', intensity: 'train', reasons: ['x'] }], TODAY)).toEqual([
      'Gym, 4 sesiones. Jiu jitsu, 1.',
      'Días suaves que se sintieron duros: 1 de 2.',
      'Días fuertes que se sintieron fáciles: 1 de 2.',
      'Lo que más esperó: pierna, 27 días.',
      'Subiste de peso en 1 de 2 ejercicios.',
      'No te tocaba: era mucho para hoy, 1.',
    ]);
  });
  it('con poco no inventa, y no mira más atrás de cuatro semanas', () => {
    expect(trialLines(mes.slice(2), [], TODAY)).toEqual([]);
    expect(trialLines([...mes.slice(1), con(40, 'squat', 80, 'train', 8)], [], TODAY)).toEqual([]);
  });
  it('lo que se manda no lleva notas ni quién eres', () => {
    const t = trialText(trialLines([...mes, { ...bjj(1, 'mixed'), note: 'con Fulano' }], [], TODAY), []);
    expect(t).toContain('Rolar: cuatro semanas');
    expect(t).not.toContain('Fulano');
  });
});
