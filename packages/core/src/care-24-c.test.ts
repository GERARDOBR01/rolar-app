// Un tercio de los atletas, 24 semanas cada uno: en archivos aparte porque Vitest corre los archivos a la vez.
import { expect, it } from 'vitest';

import { SEMANAS } from './atletas';
import { cortosEnDiaFuerte } from './care-24';

it('en 24 semanas, un día fuerte sin nada que cuidar no baja de tres series', () => {
  const estos = SEMANAS.filter((_, i) => i % 3 === 2);
  expect(estos.length).toBeGreaterThan(25);
  expect(cortosEnDiaFuerte(estos)).toEqual([]);
}, 60_000);
