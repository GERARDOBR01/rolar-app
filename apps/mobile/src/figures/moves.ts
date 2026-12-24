// Los dibujos de calentar y estirar (decisión 0046): una figura articulada con dos o más posturas por movimiento, en la caja
// de 200 × 200 de los pictogramas. La app pasa de una a otra; quieta, se ve la última, que es la que hay que lograr.
// Un dibujo nuevo son unos puntos. `h` cadera, `s` hombros, `hd` cabeza; `l` y `a`, pierna y brazo de este lado; `L` y `A`, los
// del otro. Pierna: rodilla, talón y punta. Brazo: codo, mano y dedos.
export type Pt = [number, number];

export interface Frame {
  hd: Pt;
  s: Pt;
  /** La espalda, si se curva. */
  m?: Pt;
  h: Pt;
  l: Pt[];
  L: Pt[];
  a: Pt[];
  A: Pt[];
}

export interface Move {
  frames: Frame[];
  /** Vista desde arriba: en vez de piso, el tapete. */
  above?: boolean;
  /** De frente: los dos lados se ven igual de claros. */
  front?: boolean;
  /** Colgado: sin piso. */
  air?: boolean;
  /** Lo que se usa: banca, pared, barra o marco. [x, y, ancho, alto]. */
  props?: [number, number, number, number][];
  /** Una liga o una cinta: de mano a mano, o de la mano al pie. */
  band?: 'hands' | 'foot';
}

/** De perfil, viendo a la derecha. */
const stand: Frame = { hd: [100, 32], s: [100, 52], h: [100, 98], l: [[101, 130], [100, 160], [113, 162]], L: [[98, 130], [96, 160], [109, 162]], a: [[96, 76], [102, 98]], A: [[104, 76], [110, 97]] };
/** De frente. */
const front: Frame = { hd: [100, 32], s: [100, 54], h: [100, 100], l: [[88, 130], [86, 162]], L: [[112, 130], [114, 162]], a: [[80, 72], [78, 96]], A: [[120, 72], [122, 96]] };
/** Boca arriba, con una pierna doblada. */
const lying: Frame = { hd: [32, 150], s: [52, 153], h: [102, 154], l: [[134, 120], [148, 160], [160, 162]], L: [[130, 122], [142, 160], [154, 162]], a: [[74, 160], [96, 162]], A: [[74, 160], [96, 162]] };
/** En cuatro puntos. */
const four: Frame = { hd: [54, 108], s: [74, 114], m: [102, 113], h: [130, 114], l: [[130, 158], [162, 162]], L: [[126, 158], [158, 162]], a: [[74, 138], [74, 162]], A: [[78, 138], [78, 162]] };

export const MOVES = {
  cardio: {
    frames: [
      { ...stand, l: [[124, 104], [112, 132], [124, 137]], a: [[82, 72], [96, 90]], A: [[120, 70], [134, 52]] },
      { ...stand, L: [[124, 104], [112, 132], [124, 137]], a: [[120, 70], [134, 52]], A: [[82, 72], [96, 90]] },
    ],
  },
  arm_circles: {
    frames: ([[78, 52, 56, 50], [98, 76, 98, 99], [124, 52, 146, 52], [112, 32, 118, 11]] as const).map(([x, y, u, v]): Frame => ({ ...stand, a: [[x, y], [u, v]] })),
  },
  band_pull_apart: {
    band: 'hands',
    front: true,
    frames: [
      { ...front, a: [[78, 66], [88, 60]], A: [[122, 66], [112, 60]] },
      { ...front, a: [[74, 56], [48, 56]], A: [[126, 56], [152, 56]] },
    ],
  },
  push_up: {
    frames: [
      { hd: [42, 100], s: [62, 110], h: [106, 128], l: [[138, 142], [168, 154], [172, 163]], L: [[136, 144], [165, 156], [169, 163]], a: [[62, 136], [62, 161]], A: [[66, 136], [66, 161]] },
      { hd: [36, 136], s: [57, 143], h: [106, 148], l: [[138, 152], [168, 156], [172, 163]], L: [[136, 153], [165, 157], [169, 163]], a: [[82, 138], [64, 161]], A: [[84, 141], [68, 161]] },
    ],
  },
  cat_camel: {
    frames: [
      { ...four, m: [102, 125], hd: [54, 98] },
      { ...four, m: [102, 99], hd: [57, 128] },
    ],
  },
  scap_pull: {
    props: [[44, 14, 112, 7]],
    front: true,
    air: true,
    frames: [
      { hd: [100, 62], s: [100, 76], h: [100, 122], l: [[92, 148], [92, 174]], L: [[108, 148], [108, 174]], a: [[84, 47], [72, 20]], A: [[116, 47], [128, 20]] },
      { hd: [100, 44], s: [100, 66], h: [100, 112], l: [[92, 138], [92, 164]], L: [[108, 138], [108, 164]], a: [[80, 42], [72, 20]], A: [[120, 42], [128, 20]] },
    ],
  },
  leg_swing: {
    props: [[158, 48, 7, 118]],
    frames: [
      { ...stand, l: [[78, 124], [52, 140], [50, 152]], a: [[126, 64], [154, 62]] },
      { ...stand, l: [[126, 116], [150, 134], [160, 126]], a: [[126, 64], [154, 62]] },
    ],
  },
  glute_bridge: {
    frames: [lying, { ...lying, h: [100, 124], l: [[138, 116], [148, 160], [160, 162]], L: [[134, 118], [142, 160], [154, 162]] }],
  },
  bodyweight_squat: {
    frames: [stand, { hd: [112, 66], s: [100, 84], h: [74, 124], l: [[116, 124], [100, 160], [113, 162]], L: [[112, 126], [96, 160], [109, 162]], a: [[124, 88], [148, 84]], A: [[122, 92], [146, 88]] }],
  },
  hip_escape: {
    above: true,
    frames: [
      { hd: [96, 34], s: [98, 56], h: [100, 102], l: [[84, 128], [90, 158]], L: [[118, 128], [112, 158]], a: [[76, 66], [86, 84]], A: [[122, 66], [112, 84]] },
      { hd: [82, 40], s: [92, 60], h: [136, 82], l: [[98, 104], [106, 140]], L: [[108, 112], [118, 148]], a: [[72, 74], [84, 92]], A: [[100, 84], [92, 100]] },
    ],
  },
  neck_tilt: { front: true, frames: [{ ...front, hd: [86, 36] }, { ...front, hd: [114, 36] }] },
  wrists_ankles: {
    frames: [
      { ...stand, l: [[116, 126], [106, 152], [116, 162]], a: [[112, 72], [134, 66], [142, 56]], A: [[114, 76], [136, 72], [145, 64]] },
      { ...stand, l: [[116, 126], [108, 150], [122, 150]], a: [[112, 72], [134, 66], [144, 74]], A: [[114, 76], [136, 72], [144, 82]] },
    ],
  },
  hip_flexor: {
    frames: [
      { hd: [90, 48], s: [90, 69], h: [90, 115], l: [[126, 122], [124, 160], [137, 162]], L: [[82, 157], [48, 160]], a: [[104, 90], [122, 108]], A: [[102, 92], [118, 110]] },
      { hd: [106, 52], s: [106, 73], h: [108, 119], l: [[140, 126], [124, 160], [137, 162]], L: [[82, 157], [48, 160]], a: [[120, 94], [136, 112]], A: [[118, 96], [132, 114]] },
    ],
  },
  hamstring: {
    band: 'foot',
    frames: [
      { ...lying, l: [[130, 132], [158, 112], [162, 100]], L: [[136, 157], [170, 159], [172, 148]], a: [[74, 138], [94, 126]], A: [[76, 140], [96, 129]] },
      { ...lying, l: [[108, 118], [114, 82], [104, 76]], L: [[136, 157], [170, 159], [172, 148]], a: [[68, 132], [84, 114]], A: [[70, 134], [86, 117]] },
    ],
  },
  frog: {
    above: true,
    frames: [
      { hd: [100, 36], s: [100, 58], h: [100, 102], l: [[62, 116], [62, 152]], L: [[138, 116], [138, 152]], a: [[78, 48], [82, 24]], A: [[122, 48], [118, 24]] },
      { hd: [100, 50], s: [100, 72], h: [100, 118], l: [[54, 114], [54, 150]], L: [[146, 114], [146, 150]], a: [[78, 52], [82, 28]], A: [[122, 52], [118, 28]] },
    ],
  },
  figure_four: {
    frames: [
      { ...lying, L: [[118, 118], [152, 124], [156, 112]], l: [[140, 140], [116, 116]], a: [[76, 138], [102, 134]], A: [[78, 140], [104, 137]] },
      { ...lying, L: [[96, 112], [130, 104], [130, 92]], l: [[122, 128], [96, 106]], a: [[66, 132], [86, 124]], A: [[68, 134], [88, 127]] },
    ],
  },
  open_book: {
    above: true,
    frames: [
      { hd: [96, 32], s: [100, 54], h: [104, 102], l: [[68, 106], [70, 140]], L: [[72, 116], [74, 150]], a: [[74, 54], [48, 56]], A: [[76, 62], [50, 66]] },
      { hd: [106, 32], s: [100, 54], h: [104, 102], l: [[68, 106], [70, 140]], L: [[72, 116], [74, 150]], a: [[128, 50], [154, 48]], A: [[76, 62], [50, 66]] },
    ],
  },
  lat_bench: {
    props: [[134, 108, 46, 9], [142, 117, 7, 49], [166, 117, 7, 49]],
    frames: [
      { hd: [112, 62], s: [98, 78], h: [62, 106], l: [[74, 136], [66, 160], [79, 162]], L: [[70, 136], [62, 160], [75, 162]], a: [[116, 94], [138, 104]], A: [[118, 97], [142, 104]] },
      { hd: [108, 124], s: [92, 112], h: [48, 100], l: [[62, 132], [58, 160], [71, 162]], L: [[58, 132], [54, 160], [67, 162]], a: [[116, 106], [140, 104]], A: [[118, 109], [144, 104]] },
    ],
  },
  chest_door: {
    props: [[136, 12, 8, 154]],
    front: true,
    frames: [
      { ...front, A: [[128, 56], [130, 30]] },
      { ...front, hd: [80, 34], s: [84, 56], h: [92, 101], a: [[64, 74], [62, 98]], A: [[116, 58], [130, 34]] },
    ],
  },
  calf_wall: {
    props: [[160, 20, 8, 146]],
    frames: [
      { hd: [112, 42], s: [106, 62], h: [90, 106], l: [[112, 130], [110, 160], [123, 162]], L: [[72, 134], [52, 158], [64, 163]], a: [[130, 72], [156, 66]], A: [[132, 76], [156, 72]] },
      { hd: [126, 48], s: [118, 67], h: [98, 109], l: [[126, 130], [110, 160], [123, 162]], L: [[74, 134], [52, 158], [64, 163]], a: [[136, 82], [156, 66]], A: [[138, 86], [156, 72]] },
    ],
  },
  forearm: {
    frames: [
      { ...stand, a: [[124, 60], [148, 60], [150, 46]], A: [[118, 80], [142, 50]] },
      { ...stand, a: [[124, 60], [148, 60], [150, 74]], A: [[116, 82], [142, 74]] },
    ],
  },
} satisfies Record<string, Move>;

export type MoveId = keyof typeof MOVES | 'roll';

const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** La postura a medio camino entre dos. */
export function between(a: Frame, b: Frame, t: number): Frame {
  const all = (x: Pt[], y: Pt[]) => x.map((p, k) => lerp(p, y[k] ?? p, t));
  return { hd: lerp(a.hd, b.hd, t), s: lerp(a.s, b.s, t), ...(a.m && b.m ? { m: lerp(a.m, b.m, t) } : {}), h: lerp(a.h, b.h, t), l: all(a.l, b.l), L: all(a.L, b.L), a: all(a.a, b.a), A: all(a.A, b.A) };
}

/** Cuánto dura cada postura y el paso a la siguiente, en ms. */
export const HOLD_MS = 600;
export const GO_MS = 800;

/** La postura en un momento: se queda un poco en cada una y pasa suave a la siguiente; al final vuelve a la primera. */
export function frameAt(move: Move, ms: number): Frame {
  const n = move.frames.length;
  const each = HOLD_MS + GO_MS;
  const at = ms % (n * each);
  const k = Math.floor(at / each);
  const u = Math.max(0, (at % each) - HOLD_MS) / GO_MS;
  return between(move.frames[k]!, move.frames[(k + 1) % n]!, u * u * (3 - 2 * u));
}
