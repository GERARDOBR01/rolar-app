// El historial de tus dolores (decisión 0018): cada uno con desde cuándo y hasta cuándo, y cuánto duró. Lo marcas en Hoy
// («Me duele») o en Dolores, y se cierra cuando lo quitas. Sirve para ver lo que se repite («la rodilla, tres veces en el
// año») y lo que lleva mucho abierto. No diagnostica: solo cuenta lo que anotaste.
import type { Joint } from '@rolar/catalog';

import { JOINT } from './body';
import { capitalize, daysBetween } from './dates';
import { painLastKnown, painUnsure, type PainLevel } from './health';

export interface PainSpan {
  joint: Joint;
  level: PainLevel;
  /** YYYY-MM-DD. */
  started_on: string;
  /** YYYY-MM-DD, o null si sigue. */
  ended_on: string | null;
  /** El último día en que dijiste que sigue (se guarda en tu cuenta, no en la tabla). */
  checked_on?: string | null;
}

export interface PainEntry extends PainSpan {
  /** Si sigue abierto. */
  open: boolean;
  /**
   * Cuántos días: de que empezó a que se quitó, contando los dos. Si sigue abierto, hasta hoy, salvo que hace rato no
   * digas si sigue (`unsure`): entonces hasta el último día que se supo.
   */
  days: number;
  /** Abierto y sin confirmar hace `PAIN_RECHECK_DAYS` o más: Hoy pregunta si sigue. */
  unsure: boolean;
}

/**
 * Lo que un dolor de espalda, cadera o cuello no debe hacer: correrse por la pierna o el brazo. Rolar no diagnostica; dice
 * qué no hacer hoy y a quién ir. Null en las demás zonas.
 */
export function painSign(joint: Joint): string | null {
  const down = joint === 'lower_back' || joint === 'hip' ? 'la pierna' : joint === 'neck' ? 'el brazo' : null;
  return down && `Si baja por ${down}, hormiguea o se te duerme, hoy no cargues ni ruedes, y que te vea un profesional.`;
}

/** Un dolor que lleva esto o más abierto merece que lo vea un profesional (principio `pain` del libro). */
/**
 * El dolor abierto por el que toca preguntar «¿Te sigue doliendo?»: de los que hace rato no confirmas, el más viejo.
 * `checks` son los días en que dijiste que seguía, por id. Null si no toca preguntar por ninguno.
 */
export function painToRecheck<T extends { id: string; started_on: string }>(open: T[], checks: Record<string, string>, today: string): T | null {
  const unsure = open.filter((p) => painUnsure({ since: p.started_on, checked: checks[p.id] ?? null }, today));
  return unsure.sort((a, b) => a.started_on.localeCompare(b.started_on))[0] ?? null;
}

export const LONG_PAIN_DAYS = 7;

/** Tus dolores, los abiertos primero y luego del más reciente al más viejo, con cuántos días duraron. */
export function painHistory<T extends PainSpan>(spans: T[], today: string): (T & PainEntry)[] {
  return spans
    .map((p) => {
      const open = p.ended_on === null;
      const known = { since: p.started_on, checked: p.checked_on ?? null };
      const unsure = open && painUnsure(known, today);
      const end = !open ? p.ended_on! : unsure ? painLastKnown(known) : today;
      return { ...p, open, unsure, days: Math.max(1, daysBetween(p.started_on, end < p.started_on ? p.started_on : end) + 1) };
    })
    .sort((a, b) => Number(b.open) - Number(a.open) || b.started_on.localeCompare(a.started_on));
}

/**
 * Lo que se repite, por zona, en los últimos `days` días: cuántas veces y cuántos días en total. De la que más a la que
 * menos. Solo las que dolieron dos veces o más, o las que siguen abiertas desde hace una semana o más.
 */
export function painPatterns(spans: PainSpan[], today: string, days = 90): { joint: Joint; times: number; days: number; open: boolean }[] {
  const from = daysBetween('2000-01-01', today) - days;
  const recent = painHistory(spans, today).filter((p) => daysBetween('2000-01-01', p.ended_on ?? today) >= from);
  const by = new Map<Joint, { joint: Joint; times: number; days: number; open: boolean }>();
  for (const p of recent) {
    const g = by.get(p.joint) ?? { joint: p.joint, times: 0, days: 0, open: false };
    g.times++;
    g.days += p.days;
    g.open ||= p.open && !p.unsure && p.days >= LONG_PAIN_DAYS;
    by.set(p.joint, g);
  }
  return [...by.values()].filter((g) => g.times >= 2 || g.open).sort((a, b) => b.times - a.times || b.days - a.days);
}

/** «La rodilla, 3 veces en 90 días (17 días en total).» o «El hombro lleva 9 días.» */
export function patternLine(g: { joint: Joint; times: number; days: number; open: boolean }, days = 90): string {
  const the = capitalize(JOINT[g.joint].the);
  if (g.times >= 2) return `${the}, ${g.times} veces en ${days} días (${g.days} días en total).`;
  return `${the} lleva ${g.days} días.`;
}
