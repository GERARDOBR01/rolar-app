// Las técnicas del mapa (bocetos «Técnica BJJ»): cada una es un camino del mapa en tres pasos cortos. La de la semana sale
// de las que tu cinta ya abre, una distinta cada semana. Puro: la pantalla (app/tecnica/[id].tsx) solo pinta esto.
import { MAP_POSITIONS, mapFor, type MapPositionId, type MapView } from './bjjmap';
import { daysBetween, weekStart } from './dates';
import type { Belt } from './profile';

export interface Technique {
  /** Permanente, snake_case. */
  id: string;
  name: string;
  from: MapPositionId;
  to: MapPositionId;
  steps: readonly [string, string, string];
}

/** En el orden del mapa: del suelo al final. */
export const TECHNIQUES: readonly Technique[] = [
  { id: 'scissor_sweep', name: 'Raspado de tijera', from: 'closed_guard', to: 'mount', steps: ['Jala cuello y manga hacia ti', 'Una pierna corta su rodilla, la otra barre', 'Rueda con él y sube a montada'] },
  { id: 'hip_bump_sweep', name: 'Raspado de cadera', from: 'closed_guard', to: 'mount', steps: ['Siéntate y apoya una mano atrás', 'Empuja con la cadera hacia arriba y a un lado', 'Sigue el giro y queda en montada'] },
  { id: 'toreando_pass', name: 'Pase toreando', from: 'guard_pass', to: 'side_control', steps: ['Toma sus pantalones a la altura de la rodilla', 'Empuja sus piernas hacia un lado', 'Corre al otro lado y baja el pecho en cien kilos'] },
  { id: 'knee_slide_mount', name: 'De cien kilos a montada', from: 'side_control', to: 'mount', steps: ['Controla su cabeza y su cadera', 'Desliza la rodilla sobre su abdomen', 'Pasa la pierna y siéntate en montada'] },
  { id: 'mount_to_back', name: 'De montada a la espalda', from: 'mount', to: 'back', steps: ['Cuando gire para escapar, sigue su espalda', 'Mete un gancho y luego el otro', 'Cruza las manos en su pecho'] },
  { id: 'rear_naked_choke', name: 'Mataleón', from: 'back', to: 'choke', steps: ['Pasa un brazo por debajo de su barbilla', 'Toma tu bíceps y lleva la otra mano detrás de su cabeza', 'Aprieta despacio y suelta en cuanto palmee'] },
];

/** Las que tu cinta abre: las dos posiciones del camino ya están en tu mapa. */
export function techniquesFor(belt: Belt): Technique[] {
  const seen = new Set(mapFor(belt).positions.map((p) => p.id));
  return TECHNIQUES.filter((t) => seen.has(t.from) && seen.has(t.to));
}

/** Un lunes fijo para contar semanas. */
const EPOCH = '2026-01-05';

/** La de esta semana: cambia cada lunes y da la vuelta a las que abre tu cinta. */
export function techniqueOfWeek(belt: Belt, today: string): { technique: Technique; at: number; of: number } {
  const open = techniquesFor(belt);
  const weeks = Math.floor(daysBetween(EPOCH, weekStart(today)) / 7);
  const at = ((weeks % open.length) + open.length) % open.length;
  return { technique: open[at]!, at, of: open.length };
}

export function techniqueById(id: string): Technique | null {
  return TECHNIQUES.find((t) => t.id === id) ?? null;
}

/** «GUARDIA CERRADA → MONTADA»: de dónde sale y a dónde llega, como el kicker del boceto. */
export function techniquePath(t: Technique): string {
  const name = (id: MapPositionId) => MAP_POSITIONS.find((p) => p.id === id)!.name;
  return `${name(t.from)} → ${name(t.to)}`;
}

/** Las técnicas que salen de una posición y llegan a otra que ya ves en tu mapa. */
export const techniquesFrom = (view: MapView, id: string): Technique[] =>
  TECHNIQUES.filter((t) => t.from === id && view.positions.some((p) => p.id === t.to));
