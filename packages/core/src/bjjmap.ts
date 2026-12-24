// El mapa del tapete: las posiciones de jiu jitsu unidas por sus caminos, y el ejercicio de gym que refuerza cada una.
// Es el que se aprobó en los bocetos (Rolar · bocetos de diseño, «Mapa»): siete posiciones, nueve caminos y cinco
// ejercicios. Se abre por cinta para no abrumar: la blanca ve un camino, la azul suma el pase de guardia y la morada la
// espalda y el final. Todo aquí es puro: la pantalla (app/(tabs)/mapa.tsx) solo pinta lo que esto decide.
import type { Belt } from './profile';
import { BELTS } from './profile';

/** Los ids son permanentes (snake_case), como los del catálogo. */
export type MapPositionId = 'closed_guard' | 'sweep' | 'guard_pass' | 'side_control' | 'mount' | 'back' | 'choke';

export interface MapPosition {
  id: MapPositionId;
  name: string;
  /** Desde qué cinta sale en el mapa. */
  belt: Belt;
  /** Lo que se lee al tocarla: de dónde llegas, a dónde sigues y qué la refuerza. */
  info: string;
  /** Dónde va, en una caja de MAP_BOX (abajo el suelo, arriba el final). */
  x: number;
  y: number;
}

export interface MapGym {
  /** Id del ejercicio en el catálogo (packages/catalog/data/exercises.json). */
  exercise: string;
  name: string;
  /** Las posiciones que refuerza. */
  helps: MapPositionId[];
  x: number;
  y: number;
}

/** La caja en la que están las coordenadas: la de los bocetos. La pantalla la escala a su ancho. */
export const MAP_BOX = { width: 366, height: 430 };

export const MAP_POSITIONS: readonly MapPosition[] = [
  { id: 'closed_guard', name: 'Guardia cerrada', belt: 'white', x: 90, y: 380, info: 'Desde aquí sale el raspado o te pasan la guardia. La refuerzan el agarre con toalla y el puente de cadera.' },
  { id: 'sweep', name: 'Raspado', belt: 'white', x: 90, y: 260, info: 'Te lleva de guardia cerrada a montada. Lo empuja el puente de cadera.' },
  { id: 'guard_pass', name: 'Pase de guardia', belt: 'blue', x: 265, y: 380, info: 'Sales de su guardia hacia cien kilos. Pierna fuerte: sentadilla.' },
  { id: 'side_control', name: 'Cien kilos', belt: 'blue', x: 270, y: 245, info: 'Control de lado. De aquí a montada o a la espalda. Lo sostiene el core.' },
  { id: 'mount', name: 'Montada', belt: 'white', x: 150, y: 165, info: 'Llegas desde el raspado o desde cien kilos. Sigue la espalda o la estrangulación. La sostiene el core.' },
  { id: 'back', name: 'Espalda', belt: 'purple', x: 290, y: 110, info: 'La posición más fuerte. Abre la estrangulación. Para jalar fuerte: dominadas.' },
  { id: 'choke', name: 'Estrangulación', belt: 'purple', x: 183, y: 40, info: 'El final del camino. La cierran las dominadas y el agarre con toalla.' },
];

/** Los caminos entre posiciones, de abajo hacia arriba. */
export const MAP_MOVES: readonly (readonly [MapPositionId, MapPositionId])[] = [
  ['closed_guard', 'sweep'],
  ['sweep', 'mount'],
  ['closed_guard', 'guard_pass'],
  ['guard_pass', 'side_control'],
  ['side_control', 'mount'],
  ['side_control', 'back'],
  ['mount', 'back'],
  ['back', 'choke'],
  ['mount', 'choke'],
];

export const MAP_GYM: readonly MapGym[] = [
  { exercise: 'pull_up', name: 'Dominadas', helps: ['back', 'choke'], x: 62, y: 95 },
  { exercise: 'glute_bridge', name: 'Puente de cadera', helps: ['sweep', 'closed_guard'], x: 72, y: 205 },
  { exercise: 'back_squat', name: 'Sentadilla', helps: ['guard_pass'], x: 300, y: 318 },
  { exercise: 'plank', name: 'Core', helps: ['side_control', 'mount'], x: 322, y: 185 },
  { exercise: 'towel_pull_up', name: 'Agarre con toalla', helps: ['closed_guard', 'choke'], x: 180, y: 315 },
];

const rank = (b: Belt) => BELTS.indexOf(b);

export interface MapView {
  positions: MapPosition[];
  moves: (readonly [MapPositionId, MapPositionId])[];
  /** Cada ejercicio, con solo las posiciones visibles que refuerza; los que no refuerzan ninguna no salen. */
  gym: MapGym[];
  /** La siguiente cinta que abre algo y lo que abre, o null si ya se ve todo. */
  next: { belt: Belt; names: string[] } | null;
}

/** Lo que se ve del mapa con tu cinta. Con `all`, todo el mapa, sin importar la cinta. */
export function mapFor(belt: Belt, all = false): MapView {
  const open = (p: MapPosition) => all || rank(p.belt) <= rank(belt);
  const positions = MAP_POSITIONS.filter(open);
  const seen = new Set(positions.map((p) => p.id));
  const moves = MAP_MOVES.filter(([a, b]) => seen.has(a) && seen.has(b));
  const gym = MAP_GYM.map((g) => ({ ...g, helps: g.helps.filter((h) => seen.has(h)) })).filter((g) => g.helps.length > 0);
  const locked = MAP_POSITIONS.filter((p) => !open(p));
  const nextBelt = locked.length ? BELTS.find((b) => locked.some((p) => p.belt === b)) ?? null : null;
  const next = nextBelt ? { belt: nextBelt, names: locked.filter((p) => p.belt === nextBelt).map((p) => p.name) } : null;
  return { positions, moves, gym, next };
}

/** Lo que se ilumina al tocar algo: una posición (sus vecinas y sus ejercicios) o un ejercicio (lo que refuerza). */
export function litBy(view: MapView, id: string): Set<string> {
  const lit = new Set<string>([id]);
  const gym = view.gym.find((g) => g.exercise === id);
  if (gym) {
    for (const h of gym.helps) lit.add(h);
    return lit;
  }
  for (const [a, b] of view.moves) {
    if (a === id) lit.add(b);
    if (b === id) lit.add(a);
  }
  for (const g of view.gym) if (g.helps.includes(id as MapPositionId)) lit.add(g.exercise);
  return lit;
}

/** Si una línea se ilumina: un camino, cuando toca lo elegido; una del gym, cuando une lo elegido con su ejercicio. */
export function lineLit(selected: string, from: string, to: string): boolean {
  return from === selected || to === selected;
}

/** La posición con la que abre el mapa: montada si ya la ves, si no la primera. */
export function mapStart(view: MapView): string {
  return view.positions.find((p) => p.id === 'mount')?.id ?? view.positions[0]?.id ?? '';
}
