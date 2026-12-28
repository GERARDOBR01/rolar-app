import type { Joint } from '@rolar/catalog';
import { describe, expect, it } from 'vitest';

import { readByRules } from './coach';
import { TODAY } from './test-helpers';

type Pains = Partial<Record<Joint, 0 | 1 | 2 | 3>>;
/** Por la puerta de la app (`readByRules`), no por la función de adentro. */
const read = (text: string): Pains => Object.fromEntries((readByRules(text, TODAY).pains ?? []).map((p) => [p.joint, p.level]));

const CASES: Record<string, [string, Pains][]> = {
  'varias zonas': [
    ['Me duele fuerte la rodilla y el hombro', { knee: 3, shoulder: 3 }],
    ['Me duele la rodilla, el codo y la muñeca', { knee: 2, elbow: 2, wrist: 2 }],
    ['La rodilla y el hombro me duelen', { knee: 2, shoulder: 2 }],
    ['me duele la rodilla y un poco el hombro', { knee: 2, shoulder: 1 }],
    ['Me molesta el cuello y me duele la cadera', { neck: 1, hip: 2 }],
    ['me duelen los dos hombros y también la espalda baja', { shoulder: 2, lower_back: 2 }],
    ['me duele el hombro izquierdo, y la rodilla derecha mucho', { shoulder: 2, knee: 3 }],
    ['Me duele la rodilla y quiero hacer hombro', { knee: 2 }],
    ['me duele la rodilla y hoy toca hombro', { knee: 2 }],
    ['me duele la rodilla quiero hacer hombro', { knee: 2 }],
    ['me duele el glúteo y la cadera', { hip: 2 }],
    ['me duele la mano y los dedos del pie', { hand: 2, ankle: 2 }],
  ],
  negaciones: [
    ['No me duele la rodilla', {}],
    ['La rodilla no me duele', {}],
    ['No me duele ni la rodilla ni el hombro', {}],
    ['Ni la rodilla ni el hombro me duelen', {}],
    ['no me duele nada', {}],
    ['no tengo dolor de rodilla', {}],
    ['no traigo molestias en el hombro', {}],
    ['sin dolor en el codo', {}],
    ['No me duele la rodilla pero sí el hombro', { shoulder: 2 }],
    ['Me duele el hombro, no la rodilla', { shoulder: 2 }],
    ['me duele el hombro, la rodilla bien', { shoulder: 2 }],
    ['No me lastimé el hombro', {}],
    ['me da miedo lastimarme la rodilla', {}],
    ['No dormí por el dolor de rodilla', { knee: 2 }],
    ['No entrené porque me duele la rodilla', { knee: 2 }],
    ['no aguanto la rodilla', { knee: 3 }],
    ['no aguanto el dolor de la rodilla', { knee: 3 }],
    ['No se me quita el dolor de la rodilla', { knee: 2 }],
    ['no deja de dolerme el codo', { elbow: 2 }],
    ['me duele mucho el hombro la rodilla no me duele', { shoulder: 3 }],
  ],
  'ya no y antes': [
    ['Ya no me duele la rodilla', { knee: 0 }],
    ['El codo ya no me duele', { elbow: 0 }],
    ['ya no tengo dolor en el hombro', { shoulder: 0 }],
    ['ya no me duelen la rodilla ni el hombro', { knee: 0, shoulder: 0 }],
    ['ya estoy bien del hombro', { shoulder: 0 }],
    ['La rodilla ya está bien', { knee: 0 }],
    ['se me quitó el dolor de cuello', { neck: 0 }],
    ['me dejó de doler la cadera', { hip: 0 }],
    ['Me duele el hombro, la rodilla ya no', { shoulder: 2, knee: 0 }],
    ['Me dolía la rodilla', {}],
    ['La semana pasada me dolía el hombro', {}],
    ['Me dolía la rodilla pero ya no', { knee: 0 }],
    ['me dolía la rodilla y me sigue doliendo', { knee: 2 }],
    ['Ya casi no me duele el hombro', { shoulder: 1 }],
    ['ya no me duele tanto la rodilla', { knee: 1 }],
    ['la rodilla va mejor', { knee: 1 }],
    ['todavía me duele el tobillo', { ankle: 2 }],
    ['me volvió a doler la muñeca', { wrist: 2 }],
  ],
  intensidades: [
    // Quitar «fuerte» del lector rompe estas dos (y la primera de la tabla).
    ['Me duele fuerte el codo', { elbow: 3 }],
    ['traigo un dolor fuerte en la cadera', { hip: 3 }],
    ['Me duele mucho el hombro', { shoulder: 3 }],
    ['Me duele un poco la rodilla', { knee: 1 }],
    ['me duele tantito el cuello', { neck: 1 }],
    ['me duele un chingo la espalda baja', { lower_back: 3 }],
    ['me duele bien feo el tobillo', { ankle: 3 }],
    ['no me duele mucho la rodilla', { knee: 1 }],
    ['me duele la rodilla, mucho', { knee: 3 }],
    ['me duele la rodilla, no mucho', { knee: 1 }],
    ['la rodilla me duele como 8 de 10', { knee: 3 }],
    ['me duele 3 de 10 el hombro', { shoulder: 1 }],
    ['tengo una punzada en el hombro', { shoulder: 3 }],
    ['Estoy muy cansado y me duele la rodilla', { knee: 2 }],
  ],
  lesiones: [
    ['Tengo la rodilla hinchada', { knee: 2 }],
    ['Me desgarré el hombro', { shoulder: 3 }],
    ['me torcí el tobillo', { ankle: 2 }],
    ['me hice un esguince en el tobillo', { ankle: 2 }],
    ['se me inflamó el codo', { elbow: 2 }],
    ['me lastimé la muñeca ayer', { wrist: 2 }],
    ['me pegué en la mano', { hand: 2 }],
    ['me tronó la rodilla en una rola', { knee: 3 }],
    ['no puedo doblar la rodilla', { knee: 3 }],
    ['traigo jodida la espalda', { lower_back: 2 }],
    ['ando mal del hombro', { shoulder: 2 }],
    ['me está dando lata la rodilla', { knee: 1 }],
    ['se me duermen las manos', { hand: 1 }],
    ['traigo tendinitis en el codo', { elbow: 2 }],
    ['me jalé el hombro', { shoulder: 2 }],
    ['me rompí el menisco', { knee: 3 }],
  ],
  'faltas de ortografía': [
    ['me duele la rodiya', { knee: 2 }],
    ['mi duele el ombro', { shoulder: 2 }],
    ['me duele muxo la rodila', { knee: 2 }],
    ['traigo inchada la rodiya', { knee: 2 }],
    ['me desgarre el onbro', { shoulder: 3 }],
    ['me duelle el tovillo', { ankle: 2 }],
    ['no me duele la rrodilla', {}],
    ['xq me duele la kadera', { hip: 2 }],
    ['ME DUELE EL CUEYO', { neck: 2 }],
    ['me duele la muñeka', { wrist: 2 }],
    ['me duele la espalda vaja', { lower_back: 2 }],
  ],
  'lo que no es un dolor': [
    ['Hoy hago press de hombro', {}],
    ['quiero hacer espalda', {}],
    ['traigo las piernas molidas', {}],
    ['me duele la cabeza', {}],
    ['sentadilla pesada y hombro', {}],
    ['estuve de pie todo el día y me duele la rodilla', { knee: 2 }],
    ['me rompí el récord en banca y luego hice hombro', {}],
  ],
};

describe.each(Object.entries(CASES))('dolores sin IA: %s', (_, cases) => {
  it.each(cases)('«%s»', (text, pains) => {
    expect(read(text)).toEqual(pains);
  });
});

it('«ya no me duele nada» cierra lo que hubiera abierto', () => {
  expect(Object.values(read('Ya no me duele nada'))).toEqual(Array(9).fill(0));
});

it('una pregunta que dice un dolor no pierde el dolor', () => {
  expect(readByRules('¿Puedo entrenar si me duele la rodilla?', TODAY)).toMatchObject({ kind: 'checkin', pains: [{ joint: 'knee', level: 2 }] });
  expect(read('Cuando hago sentadilla me duele la rodilla')).toEqual({ knee: 2 });
});
