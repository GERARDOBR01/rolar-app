// Después de qué te aparece un dolor (decisión 0062): «La rodilla: 5 de 6 veces empezó el día de pierna o al siguiente».
// Se compara con lo normal: si ruedas casi diario, cualquier dolor cae después de rolar y eso no dice nada. Solo se dice lo
// que sería raro por casualidad. Es una coincidencia, no una causa ni un diagnóstico. Puro.
import type { Joint } from '@rolar/catalog';

import { dateOf, type Activity } from './activity';
import { catalogItem, FOCI, FOCUS, JOINT, sessionFocus } from './body';
import { exerciseName } from './confirm';
import { addDays, capitalize, daysBetween } from './dates';
import type { PainSpan } from './pains';

export interface PainTrigger {
  joint: Joint;
  /** Lo que se repite antes: un día de gym, el jiu jitsu o un ejercicio. */
  kind: 'focus' | 'bjj' | 'exercise';
  /** Veces que empezó tras eso, de cuántas. */
  hits: number;
  times: number;
  line: string;
}

/** Hasta cuándo se mira hacia atrás. */
const LOOK_BACK = 365;
/** Un dolor que vuelve a los pocos días es el mismo. */
const SAME_FLARE = 3;
/** Hacen falta tres veces, tres de cada cuatro, y que por casualidad pasara menos de una vez en cien. */
const MIN_HITS = 3;
const MIN_SHARE = 0.75;
const BY_CHANCE = 0.01;

/** La probabilidad de que salgan `k` o más de `n` si cada una sale con probabilidad `p`. */
function tail(k: number, n: number, p: number): number {
  let sum = 0;
  for (let i = k; i <= n; i++) {
    let c = 1;
    for (let j = 0; j < i; j++) c = (c * (n - j)) / (j + 1);
    sum += c * p ** i * (1 - p) ** (n - i);
  }
  return sum;
}

/** Los días en que empezó cada vez, sin contar dos veces el mismo dolor. */
function starts(spans: PainSpan[]): string[] {
  const out: string[] = [];
  let end = '';
  for (const p of [...spans].sort((a, b) => a.started_on.localeCompare(b.started_on))) {
    if (!end || daysBetween(end, p.started_on) > SAME_FLARE) out.push(p.started_on);
    const until = p.ended_on ?? p.started_on;
    if (until > end) end = until;
  }
  return out;
}

/** Lo que se repite antes de cada dolor, a lo más uno por zona. Vacío si no hay nada claro. */
export function painTriggers(spans: PainSpan[], activities: Activity[], today: string): PainTrigger[] {
  if (!spans.length) return [];
  // Gym y jiu jitsu cuentan cada uno desde lo más viejo que se tiene: el teléfono trae hasta 250 y 200 sesiones, y contar como
  // días sin clase los que ya no caben haría ver raro lo de siempre.
  const since = (type: Activity['type']) => {
    const first = activities.filter((a) => a.type === type).map(dateOf).sort()[0];
    return first ? [addDays(first, 1), addDays(today, -LOOK_BACK)].sort().at(-1)! : today;
  };
  const from = { gym: since('gym'), bjj: since('bjj') };
  const fromOf = (key: string) => (key === 'bjj' ? from.bjj : from.gym);

  // Qué hubo cada día: los días de gym, el jiu jitsu y cada ejercicio.
  const days = new Map<string, Set<string>>();
  const mark = (key: string, date: string) => days.set(key, (days.get(key) ?? new Set()).add(date));
  for (const a of activities) {
    const date = dateOf(a);
    if (a.type === 'bjj') {
      mark('bjj', date);
      continue;
    }
    const focus = sessionFocus(a.exercises);
    if (focus) mark(`focus:${focus}`, date);
    for (const e of a.exercises) mark(`exercise:${e.exercise_id}`, date);
  }
  const after = (set: Set<string>, day: string) => set.has(day) || set.has(addDays(day, -1));
  // Qué tan normal es que un día cualquiera caiga el mismo día o el siguiente de eso.
  const usual = new Map(
    [...days].map(([key, set]) => {
      const total = Math.max(1, daysBetween(fromOf(key), today) + 1);
      const end = addDays(fromOf(key), total - 1);
      // Solo los días de eso y el siguiente: recorrer el año entero por cada ejercicio trababa «Tu cuerpo».
      const near = new Set([...set].flatMap((d) => [d, addDays(d, 1)]).filter((d) => d >= fromOf(key) && d <= end));
      return [key, near.size / total] as const;
    }),
  );
  // De lo más amplio a lo más fino: si empatan, se dice «pierna» y no un ejercicio que siempre va en pierna.
  const wide = [...FOCI.map((f) => `focus:${f}`), 'bjj'];

  const out: PainTrigger[] = [];
  for (const joint of new Set(spans.map((p) => p.joint))) {
    const all = starts(spans.filter((p) => p.joint === joint)).filter((d) => d <= today);
    const fine = [...days.keys()].filter((k) => k.startsWith('exercise:') && (catalogItem(k.slice(9))?.joints ?? []).includes(joint));
    let best: { key: string; hits: number; times: number; odds: number } | null = null;
    for (const key of [...wide, ...fine]) {
      const set = days.get(key);
      if (!set) continue;
      const began = all.filter((d) => d >= fromOf(key));
      const hits = began.filter((d) => after(set, d)).length;
      if (hits < MIN_HITS || hits / began.length < MIN_SHARE) continue;
      const odds = tail(hits, began.length, usual.get(key)!);
      if (odds <= BY_CHANCE && (!best || odds < best.odds * 0.5)) best = { key, hits, times: began.length, odds };
    }
    if (!best) continue;
    const [kind, id] = best.key.split(':') as [PainTrigger['kind'], string | undefined];
    const what = kind === 'bjj' ? 'el día de jiu jitsu' : kind === 'focus' ? `el día de ${FOCUS[id as keyof typeof FOCUS].short}` : `el día que hiciste ${exerciseName(id!).toLowerCase()}`;
    const { times } = best;
    const count = best.hits === times ? `las ${times} veces` : `${best.hits} de ${times} veces`;
    out.push({ joint, kind, hits: best.hits, times, line: `${capitalize(JOINT[joint].the)}: ${count} empezó ${what} o al siguiente.` });
  }
  return out.sort((a, b) => b.hits - a.hits);
}
