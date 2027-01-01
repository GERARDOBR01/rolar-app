// Cómo se ve tu Atleta en Hoy (decisión 0087): fresco, cargado o con venda. Sale de la causa, la misma que decide el día (recommend.ts), y
// nunca de leer la frase. Que el día vaya suave no basta: volver de una pausa o llegar a un torneo no es venir cargado. Puro.
import type { Joint } from '@rolar/catalog';

import { newestFirst } from './activity';
import { FOCI, JOINT, type Focus } from './body';
import type { Pain } from './health';
import { allLoaded, hardDays, trainedCare, type DayContext, type DayOption } from './recommend';

export interface AthleteLook {
  /** Hombros y cabeza un poco más bajos, y se mueve con calma. */
  loaded: boolean;
  /** Dónde lleva venda: lo que duele, a lo más dos. */
  wraps: readonly Joint[];
}

export const FRESH: AthleteLook = { loaded: false, wraps: [] };
/** Con más, parece momia: la etiqueta y el dibujo dicen las dos que más duelen. */
export const MAX_WRAPS = 2;

/** Las zonas con venda: las que duelen de verdad (una molestia no), primero la que más y luego la más vieja. */
export function wrapsOf(pains: readonly Pain[]): Joint[] {
  const worst = pains.filter((p) => p.level >= 2).sort((a, b) => b.level - a.level || a.since.localeCompare(b.since));
  return [...new Set(worst.map((p) => p.joint))].slice(0, MAX_WRAPS);
}

/**
 * Si esta opción se dibuja cargada: llegas con poca energía; trae cargada una parte que sí entrena; vienes de días duros y por eso va
 * suave; o toca descanso porque todo viene cargado.
 */
export function comesLoaded(ctx: DayContext, option: DayOption): boolean {
  if (ctx.energy === 'low') return true;
  const past = newestFirst(ctx.activities.filter((a) => Date.parse(a.at) <= ctx.now));
  if (!option.focus) return allLoaded(past, ctx.now);
  // El día fuerte antes de una clase, o «Era poco»: la razón dice que vienes para eso, y el dibujo no la contradice.
  if (option.kind === 'train' && option.trim) return false;
  const foci: readonly Focus[] = option.whole || option.ownWhole ? FOCI : [option.focus];
  return trainedCare(option.care ?? [], foci).length > 0 || (option.kind === 'light' && hardDays(past, ctx.today));
}

/**
 * Cómo se ve con esta opción. `resting`: hoy no se entrena (una señal de alarma, demasiado dolor, enfermo), y va sin nada. `started`: hay un
 * entreno en curso o ya terminaste; ahí nunca va cargado, pero lo que duele sigue vendado.
 */
export function athleteLook({ ctx, option, resting = false, started = false }: { ctx: DayContext | null; option: DayOption | null; resting?: boolean; started?: boolean }): AthleteLook {
  if (!ctx || resting || option?.stop) return FRESH;
  const wraps = wrapsOf(ctx.pains);
  const loaded = !started && !!option && comesLoaded(ctx, option);
  return loaded || wraps.length ? { loaded, wraps } : FRESH;
}

/** «con la rodilla vendada», «con la rodilla y el hombro vendados». Sin lado: no se sabe cuál es. Null si no lleva. */
export function wrapsText(wraps: readonly Joint[]): string | null {
  if (!wraps.length) return null;
  const all = wraps.every((j) => JOINT[j].it === 'la') ? 'vendada' : 'vendado';
  return `con ${wraps.map((j) => JOINT[j].the).join(' y ')} ${all}${wraps.length > 1 ? 's' : ''}`;
}
