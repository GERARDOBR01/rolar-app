// Cómo le va a Rolar contigo (decisión 0073): cuatro semanas de uso real en unas líneas, para quien afina las reglas. Sale de
// lo que ya anotaste, se arma en el teléfono y solo se manda si tú lo mandas. No es una calificación tuya, es de la app.
import type { Activity, GymActivity } from './activity';
import { dateOf } from './activity';
import { catalogItem, FOCI, FOCUS, type Focus } from './body';
import { addDays, daysBetween } from './dates';
import { MISS_NAME, MISSES, missesText, type Miss } from './misses';

const DAYS = 28;
/** Con menos sesiones no dice nada útil. */
const ENOUGH = 4;
const top = (a: GymActivity, id: string) => Math.max(0, ...a.exercises.filter((e) => e.exercise_id === id).flatMap((e) => e.sets.filter((s) => s.set_type !== 'warmup').map((s) => (s.weight ?? 0) * (s.unit === 'lb' ? 0.4536 : 1))));

/** Las líneas, o vacío si todavía no hay con qué. */
export function trialLines(activities: Activity[], misses: Miss[], today: string): string[] {
  const from = addDays(today, -DAYS + 1);
  const near = activities.filter((a) => dateOf(a) >= from && dateOf(a) <= today).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const gym = near.filter((a): a is GymActivity => a.type === 'gym');
  if (gym.length < ENOUGH) return [];
  const out = [`Gym, ${gym.length} sesiones. Jiu jitsu, ${near.length - gym.length}.`];

  // Si el esfuerzo que sentiste cuadra con lo que Rolar planeó.
  const said = (i: 'light' | 'train') => gym.filter((a) => a.intensity === i && a.rpe !== undefined);
  const light = said('light');
  const strong = said('train');
  if (light.length) out.push(`Días suaves que se sintieron duros: ${light.filter((a) => a.rpe! >= 9).length} de ${light.length}.`);
  if (strong.length) out.push(`Días fuertes que se sintieron fáciles: ${strong.filter((a) => a.rpe! <= 5).length} de ${strong.length}.`);

  // Lo que más esperó una parte del cuerpo.
  const wait = (f: Focus) => {
    const days = gym.filter((a) => a.exercises.some((e) => (FOCUS[f].muscles as readonly string[]).includes(catalogItem(e.exercise_id)?.muscle ?? ''))).map(dateOf);
    return Math.max(0, ...[...days, today].map((d, k) => daysBetween(k ? days[k - 1]! : from, d)));
  };
  const worst = FOCI.map((f) => [f, wait(f)] as const).sort((a, b) => b[1] - a[1])[0]!;
  out.push(`Lo que más esperó: ${FOCUS[worst[0]].short}, ${worst[1]} días.`);

  // Los ejercicios que repetiste con peso, y en cuántos subiste.
  const ids = [...new Set(gym.flatMap((a) => a.exercises.map((e) => e.exercise_id)))];
  const pairs = ids.map((id) => gym.filter((a) => top(a, id) > 0).map((a) => top(a, id))).filter((w) => w.length > 1);
  const up = pairs.filter((w) => w.at(-1)! > w[0]!).length;
  if (pairs.length) out.push(up ? `Subiste de peso en ${up} de ${pairs.length} ejercicios.` : `El peso sigue igual en tus ${pairs.length} ejercicios.`);

  const now = misses.filter((m) => m.day >= from && m.day <= today);
  const kinds = MISSES.flatMap((k) => { const n = now.filter((m) => m.kind === k).length; return n ? [`${MISS_NAME[k].toLowerCase()}, ${n}`] : []; });
  out.push(now.length ? `No te tocaba: ${kinds.join('; ')}.` : 'Nunca dijiste que algo no te tocaba.');
  return out;
}

/** Lo que se manda: las líneas y, si hay, lo que no te tocaba. Sin nombre ni datos de la cuenta. */
export const trialText = (lines: string[], misses: Miss[]): string =>
  [...(lines.length ? ['Rolar: cuatro semanas', ...lines] : []), ...(misses.length ? [...(lines.length ? [''] : []), missesText(misses)] : [])].join('\n');
