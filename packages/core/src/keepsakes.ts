// Los recuerdos del cuarto (decisión 0080): cosas que se quedan en tus lugares por haber ido, y el gato.
// Salen de cuántas sesiones llevas, gym o jiu jitsu; nunca de una racha, un peso ni un dolor. No se avisan ni se cuentan.
//
// A diferencia de las insignias (rewards.ts), sí se guardan: el teléfono solo lee tus últimas sesiones, y si se borra una
// no se te quita nada. Por eso solo se suman.
import { dateOf, type Activity } from './activity';

export const KEEPSAKES = [
  { id: 'foto', name: 'una foto', at: 10 },
  { id: 'planta', name: 'una planta', at: 30 },
  { id: 'copa', name: 'una copa', at: 100 },
] as const;
export type Keepsake = (typeof KEEPSAKES)[number]['id'];

/** Cuántas sesiones llevas, gym o jiu jitsu, hasta hoy. */
export const sessionsUntil = (activities: Activity[], today: string): number => activities.filter((a) => dateOf(a) <= today).length;

/** Los que ya tenías más los que alcanzan estas sesiones, en orden. Lo que no se conoce se ignora. */
export function withKeepsakes(kept: readonly string[], sessions: number): Keepsake[] {
  return KEEPSAKES.filter((k) => kept.includes(k.id) || sessions >= k.at).map((k) => k.id);
}

/** Si hoy anda el gato por ahí: unos dos días de cada siete. Depende solo de la fecha; entrenar o no, no cambia nada. */
export function catDay(date: string): boolean {
  let h = 7;
  for (const c of date) h = (h * 31 + c.charCodeAt(0)) % 9973;
  return h % 7 < 2;
}
