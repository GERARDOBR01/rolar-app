// Qué tan tuya es cada técnica (decisión 0055): de «La vi» a «Es mi juego». Lo dices tú con un toque; sirve para pulir
// pocas en vez de juntar muchas. Puro: las pantallas solo pintan esto.
import { TECHNIQUES, type Technique } from './bjjtech';

export type TechLevel = 'seen' | 'drilling' | 'landing' | 'game';

/** Por id de técnica. Sin marcar, no está. */
export type TechLevels = Record<string, TechLevel>;

/** De menos a más tuya. */
export const TECH_LEVELS: readonly { value: TechLevel; label: string; means: string }[] = [
  { value: 'seen', label: 'La vi', means: 'Sabes de qué va. Si te gusta, practícala.' },
  { value: 'drilling', label: 'La practico', means: 'La repites sin que se resistan. Sale entre las ideas para tu clase.' },
  { value: 'landing', label: 'Me sale rolando', means: 'Ya te salió con alguien resistiéndose. Falta que salga seguido.' },
  { value: 'game', label: 'Es mi juego', means: 'La buscas y sale. Rolar deja de proponértela.' },
];

export const levelInfo = (level: TechLevel | undefined) => TECH_LEVELS.find((l) => l.value === level) ?? null;

/** Marcar una técnica. Tocar el nivel que ya tiene lo quita. */
export function withLevel(levels: TechLevels, id: string, level: TechLevel): TechLevels {
  const { [id]: now, ...rest } = levels;
  return now === level ? rest : { ...rest, [id]: level };
}

/** La que estás puliendo: primero la que ya te sale (le falta menos), luego la que practicas. Null si ninguna. */
export function polishing(levels: TechLevels): Technique | null {
  return TECHNIQUES.find((t) => levels[t.id] === 'landing') ?? TECHNIQUES.find((t) => levels[t.id] === 'drilling') ?? null;
}
