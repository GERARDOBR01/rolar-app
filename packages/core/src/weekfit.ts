// Qué días te conviene ir al gym según tus clases (decisión 0060). Prueba todas las semanas posibles con el mismo número de
// días y se queda con la que menos estorba: lejos de la víspera de rolar, sin gym y clase juntos, con un día libre. Propone
// la que menos cambia lo que ya tienes, y solo si de verdad mejora. Los pesos son criterio nuestro. Puro.
import type { BjjKind } from './activity';
import { mondayIndex } from './dates';

interface Cost {
  same: number;
  before: number;
  after: number;
  rest: number;
  together: number;
}

export interface WeekFit {
  /** 0 = domingo … 6 = sábado, en orden de lunes a domingo. */
  days: number[];
  /** Qué ganas, en una frase. */
  why: string;
}

/** Cuánto pide una clase de cada tipo: solo técnica cansa poco. */
const HARD: Record<BjjKind, number> = { technique: 1 / 3, mixed: 2 / 3, sparring: 1, competition: 1 };
/** Con menos mejora que esto no vale la pena mover tu semana. */
const WORTH = 2;
/** Lo que pesa mover un día, y moverlo a domingo: muchos gyms cierran o abren poco. */
const MOVE = 0.5;
const SUNDAY = 1.5;

const WHY: Record<keyof Cost, string> = {
  same: 'Gym y jiu jitsu no caen el mismo día.',
  before: 'Menos gym el día antes de rolar.',
  after: 'Menos gym recién rolado.',
  rest: 'Te queda un día de descanso completo.',
  together: 'Descansas entre un día de gym y otro.',
};

function costOf(gym: number[], bjj: number[], hard: number): Cost {
  const next = (d: number) => (d + 1) % 7;
  const prev = (d: number) => (d + 6) % 7;
  const free = gym.filter((d) => !bjj.includes(d));
  return {
    same: 3 * (gym.length - free.length),
    before: 2 * hard * gym.filter((d) => bjj.includes(next(d))).length,
    after: hard * free.filter((d) => bjj.includes(prev(d))).length,
    rest: new Set([...gym, ...bjj]).size === 7 ? 4 : 0,
    together: gym.filter((d) => gym.includes(next(d))).length,
  };
}
const total = (c: Cost) => c.same + c.before + c.after + c.rest + c.together;

const WEEK = [1, 2, 3, 4, 5, 6, 0];
/** Todas las formas de escoger `n` días. Con siete días son a lo más 35. */
function choose(n: number, from: number[] = WEEK): number[][] {
  if (n === 0) return [[]];
  return from.flatMap((d, k) => choose(n - 1, from.slice(k + 1)).map((rest) => [d, ...rest]));
}

/** Mejores días para el gym, o null si los tuyos ya están bien (o no hay con qué comparar). */
export function betterGymDays(gymDays: number[], bjj: { days: number[]; kind: BjjKind } | null): WeekFit | null {
  const mine = [...new Set(gymDays)];
  if (!mine.length || mine.length === 7 || !bjj?.days.length) return null;
  const hard = HARD[bjj.kind];
  const now = costOf(mine, bjj.days, hard);
  // Cada día que se mueve pesa: entre dos semanas parecidas, la que más se parece a la tuya.
  const moved = (days: number[]) => days.reduce((n, d) => n + (mine.includes(d) ? 0 : MOVE + (d === 0 ? SUNDAY : 0)), 0);
  const rank = (days: number[]) => total(costOf(days, bjj.days, hard)) + moved(days);
  const best = choose(mine.length).reduce((a, b) => (rank(b) < rank(a) - 1e-9 ? b : a));
  const then = costOf(best, bjj.days, hard);
  if (total(now) - total(then) < WORTH - 1e-9) return null;
  const gain = (k: keyof Cost) => now[k] - then[k];
  const top = (Object.keys(WHY) as (keyof Cost)[]).reduce((a, b) => (gain(b) > gain(a) ? b : a));
  return { days: best.sort((a, b) => mondayIndex(a) - mondayIndex(b)), why: WHY[top] };
}
