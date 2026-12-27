// Los lugares de Hoy (decisión 0029): cada día sale una escena impresa según lo que toca. Jiu jitsu tiene las suyas
// (Japón, Brasil, California), el gym las suyas y el descanso las suyas. Cada día que sale un tipo de lugar, toca el
// siguiente de ese tipo: así dos días de gym seguidos nunca repiten, aunque entre ellos haya días de otra cosa (contar por
// días del calendario repetía de viernes a lunes). El teléfono recuerda el último de cada tipo; las escenas y sus
// imágenes viven en la app (apps/mobile/src/figures, apps/mobile/src/lib/scenes.ts).

import { daysBetween } from './dates';

export type SceneKind = 'bjj' | 'gym' | 'rest';

/** La luz del lugar, según la hora del teléfono (decisión 0079). */
export type DayPart = 'noche' | 'amanecer' | 'dia' | 'tarde';

/** Desde qué hora empieza cada parte; antes de las 6 sigue siendo de noche. */
const PARTS: readonly (readonly [number, DayPart])[] = [
  [6, 'amanecer'],
  [9, 'dia'],
  [17, 'tarde'],
  [20, 'noche'],
];

export function partOfDay(at: Date): DayPart {
  const hour = at.getHours();
  let part: DayPart = 'noche';
  for (const [from, name] of PARTS) if (hour >= from) part = name;
  return part;
}

/** Cuánto falta (ms) para que cambie la luz: con la pantalla abierta, el lugar cambia solo. */
export function untilNextPart(at: Date): number {
  const next = PARTS.find(([from]) => at.getHours() < from);
  const then = new Date(at);
  if (next) then.setHours(next[0], 0, 0, 0);
  else {
    then.setDate(then.getDate() + 1);
    then.setHours(PARTS[0]![0], 0, 0, 0);
  }
  return then.getTime() - at.getTime();
}

/** La escena que salió un día: su lugar en la lista de su tipo. */
export interface SceneTurn {
  date: string;
  index: number;
}

/** El día desde el que se cuenta la primera vez. Cambiarlo cambia por dónde empieza cada teléfono: no se toca. */
const FIRST_DAY = '2026-01-01';

/** Qué tipo de lugar le toca al día: tapete si hoy ruedas; gym si toca (o ya fuiste); si no, descanso. */
export function sceneKind(day: { mat: boolean; gym: boolean }): SceneKind {
  return day.mat ? 'bjj' : day.gym ? 'gym' : 'rest';
}

/** Por dónde empieza un teléfono que todavía no ha visto ninguna escena de un tipo: depende solo de la fecha. */
export function sceneOfDay(date: string, count: number): number {
  checkCount(count);
  const n = daysBetween(FIRST_DAY, date);
  return ((n % count) + count) % count;
}

/**
 * La escena de un tipo para `today` (YYYY-MM-DD), dada la última que salió (`last`, o null si nunca): la misma todo el
 * día; en un día nuevo, la siguiente de la lista, en vuelta.
 */
export function nextScene(last: SceneTurn | null, today: string, count: number): SceneTurn {
  checkCount(count);
  if (!last) return { date: today, index: sceneOfDay(today, count) };
  if (last.date === today) return { date: today, index: last.index % count };
  return { date: today, index: (last.index + 1) % count };
}

function checkCount(count: number) {
  if (!Number.isInteger(count) || count < 1) throw new RangeError(`Escenas: ${count} no alcanzan para elegir una.`);
}
