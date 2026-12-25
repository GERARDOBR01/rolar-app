// El mapa del tapete: las posiciones de jiu jitsu unidas por sus caminos, y el ejercicio de gym que refuerza cada una.
// Siete posiciones, nueve caminos y cinco ejercicios. El dibujo solo lleva las posiciones; el gym y las técnicas de cada una
// se leen al tocarla (decisión 0051). Se abre por cinta para no abrumar: la blanca ve un camino, la azul suma el pase de guardia y la morada la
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
  /** Lo que se lee al tocarla: de dónde llegas y a dónde sigues. */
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
}

/** La caja en la que están las coordenadas: dos columnas y el final arriba, al centro. La pantalla la escala a su ancho. */
export const MAP_BOX = { width: 366, height: 324 };

export const MAP_POSITIONS: readonly MapPosition[] = [
  { id: 'closed_guard', name: 'Guardia cerrada', belt: 'white', x: 92, y: 294, info: 'Desde aquí sale el raspado o te pasan la guardia.' },
  { id: 'sweep', name: 'Raspado', belt: 'white', x: 92, y: 206, info: 'Te lleva de guardia cerrada a montada.' },
  { id: 'guard_pass', name: 'Pase de guardia', belt: 'blue', x: 274, y: 294, info: 'Sales de su guardia hacia cien kilos.' },
  { id: 'side_control', name: 'Cien kilos', belt: 'blue', x: 274, y: 206, info: 'Control de lado. De aquí a montada o a la espalda.' },
  { id: 'mount', name: 'Montada', belt: 'white', x: 92, y: 118, info: 'Llegas desde el raspado o desde cien kilos. Sigue la espalda o la estrangulación.' },
  { id: 'back', name: 'Espalda', belt: 'purple', x: 274, y: 118, info: 'La posición más fuerte. Abre la estrangulación.' },
  { id: 'choke', name: 'Estrangulación', belt: 'purple', x: 183, y: 30, info: 'El final del camino.' },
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
  { exercise: 'pull_up', name: 'Dominadas', helps: ['back', 'choke'] },
  { exercise: 'glute_bridge', name: 'Puente de cadera', helps: ['sweep', 'closed_guard'] },
  { exercise: 'back_squat', name: 'Sentadilla', helps: ['guard_pass'] },
  { exercise: 'plank', name: 'Core', helps: ['side_control', 'mount'] },
  { exercise: 'towel_pull_up', name: 'Agarre con toalla', helps: ['closed_guard', 'choke'] },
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

/** Lo que se ilumina al tocar una posición: ella y sus vecinas. */
export function litBy(view: MapView, id: string): Set<string> {
  const lit = new Set<string>([id]);
  for (const [a, b] of view.moves) {
    if (a === id) lit.add(b);
    if (b === id) lit.add(a);
  }
  return lit;
}

/** Si un camino se ilumina: cuando toca lo elegido. */
export function lineLit(selected: string, from: string, to: string): boolean {
  return from === selected || to === selected;
}

/** La posición con la que abre el mapa: montada si ya la ves, si no la primera. */
export function mapStart(view: MapView): string {
  return view.positions.find((p) => p.id === 'mount')?.id ?? view.positions[0]?.id ?? '';
}
