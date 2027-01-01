// Los recuerdos y el gato (decisión 0080), en pixel art: una cuadrícula de letras cada uno. Los colores, en theme.ts
// (`keepsakePalette`); dónde va cada uno en cada lugar, aquí. El lago y la hamaca son al aire libre: solo planta y gato.
import type { Keepsake } from '@rolar/core';

import type { Place } from './scenes';

export type Thing = Keepsake | 'gato';

/** De qué ancho se pensó el lugar, en pixeles del dibujo: con esto se pasa a la caja de la escena. */
export const THING_GRID = 230;

export const THINGS: Record<Thing, readonly string[]> = {
  foto: [
    'wwwwwwwwwwwwwwwwww',
    'wccccccccccccccccw',
    'wcchhhcccccchhhccw',
    'wccsssccccccsssccw',
    'wccsssccccccsssccw',
    'wckkkkkccccbbbbbcw',
    'wkkkkkkkccbbbbbbbw',
    'wkkkkkkkccbbbbbbbw',
    'wkrrrrrkccbrrrrrbw',
    'wggggggggggggggggw',
    'wggggggggggggggggw',
    'wwwwwwwwwwwwwwwwww',
  ],
  planta: [
    '....l....l....',
    '.l..ll..ll..l.',
    '.ll.lG..Gl.ll.',
    '..lGlGllGlGl..',
    '...lGGllGGl...',
    '.llllGGGGllll.',
    'l..lGGllGGl..l',
    '....lGGGGl....',
    '.....lGGl.....',
    '...PPPPPPPP...',
    '...pppppppp...',
    '....pppppp....',
    '....pppppp....',
    '....PppppP....',
  ],
  copa: [
    '.ooooooooo.',
    'oyyyyyyyyyo',
    'oykyyyyyyyo',
    'o.oyyyyyo.o',
    '.ooyyyyyoo.',
    '...oyyyo...',
    '....oyo....',
    '....oyo....',
    '...ooooo...',
    '..oddddddo.',
    '..oddddddo.',
  ],
  gato: [
    'n....n..............',
    'nn..nn............n.',
    'nnnnnn............nn',
    'nynnyn.............n',
    'nnnnnn............nn',
    'nnqqnnnnnnnnnnnnnnn.',
    '.nnnnnnnnnnnnnnnnn..',
    '..nnnnnnnnnnnnnnnn..',
    '..nnnnnnnnnnnnnnnn..',
    '..nnnnnnnnnnnnnnnn..',
    '..nnn.nn....nn.nnn..',
    '..nn..nn....nn..nn..',
    '..nn..nn....nn..nn..',
    '..nn..nn....nn..nn..',
  ],
};

/** Su orilla izquierda y el renglón donde se apoya, en la cuadrícula del lugar. */
export const THING_SPOTS: Record<Place, Partial<Record<Thing, readonly [x: number, base: number]>>> = {
  sotano: { foto: [125, 92], planta: [132, 190], copa: [18, 161], gato: [176, 182] },
  hierro: { foto: [62, 132], planta: [84, 190], copa: [14, 148], gato: [172, 180] },
  tatami: { foto: [68, 86], planta: [4, 196], copa: [214, 178], gato: [176, 178] },
  academia: { foto: [34, 88], planta: [44, 190], copa: [150, 113], gato: [148, 204] },
  lago: { planta: [70, 196], gato: [142, 210] },
  hamaca: { planta: [142, 194], gato: [176, 204] },
};
