// Un tercio de los atletas, 24 semanas cada uno: en archivos aparte porque Vitest corre los archivos a la vez, y en cuatro partes para que
// ninguna se acerque a su límite con la máquina cargada.
import { expect, it } from 'vitest';

import { SEMANAS } from './atletas';
import { cortosEnDiaFuerte } from './care-24';

const estos = SEMANAS.filter((_, i) => i % 3 === 0);

it.each([0, 1, 2, 3])('en 24 semanas, un día fuerte sin nada que cuidar no baja de tres series (parte %i)', (parte) => {
  expect(estos.length).toBeGreaterThan(25);
  expect(cortosEnDiaFuerte(estos.filter((_, i) => i % 4 === parte))).toEqual([]);
}, 60_000);
