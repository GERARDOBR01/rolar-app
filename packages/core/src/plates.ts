// La calculadora de discos: qué poner de cada lado de la barra para llegar a un peso.
// Barra olímpica (20 kg o 45 lb) y los discos comunes de un gym. Si el peso no se arma exacto, se dice cuánto queda.
import type { GymSet } from '@rolar/catalog';

import { catalogItem } from './body';

export type PlateUnit = 'kg' | 'lb';

export const BAR: Record<PlateUnit, number> = { kg: 20, lb: 45 };
export const PLATES: Record<PlateUnit, number[]> = { kg: [25, 20, 15, 10, 5, 2.5, 1.25], lb: [45, 35, 25, 10, 5, 2.5] };

/** Qué color lleva un disco, del más pesado (0) al más ligero (4): los cuatro primeros, cada uno el suyo. */
export const plateTone = (plate: number, unit: PlateUnit): number => Math.min(4, PLATES[unit].filter((p) => p > plate).length);

export interface PlateLoad {
  /** Los discos de un lado, del más pesado al más ligero. */
  side: number[];
  /** Lo que falta para el peso pedido y no se puede armar con estos discos (0 si es exacto). */
  left: number;
}

/** Null si el peso no llega a la barra sola. */
export function platesFor(weight: number, unit: PlateUnit, bar = BAR[unit], plates = PLATES[unit]): PlateLoad | null {
  if (!Number.isFinite(weight) || weight < bar) return null;
  // En centésimas, para que 1.25 no arrastre errores de coma flotante.
  let rest = Math.round(((weight - bar) / 2) * 100);
  const side: number[] = [];
  for (const p of plates) {
    const c = Math.round(p * 100);
    while (rest >= c) {
      side.push(p);
      rest -= c;
    }
  }
  return { side, left: (rest * 2) / 100 };
}


/** Tu barra y tus discos (Tú), si no son los de siempre. */
export interface Gear {
  bar?: number;
  /** Los que hay en tu gym, en cualquier orden. */
  plates?: number[];
}

/** Los discos de un lado con tu barra y los de tu gym. El texto y el dibujo salen de aquí: nunca dicen cosas distintas. */
export function plateLoad(weight: number | undefined, unit: PlateUnit, gear: Gear = {}): PlateLoad | null {
  if (weight === undefined) return null;
  const plates = gear.plates?.length ? [...gear.plates].sort((a, b) => b - a) : PLATES[unit];
  return platesFor(weight, unit, gear.bar ?? BAR[unit], plates);
}

export interface PlateStack {
  plate: number;
  n: number;
}

/** Los más que se dibujan en una barra: con más, la barra se ve igual de llena y ya no se cuentan de un vistazo. */
export const MAX_DRAWN_PLATES = 8;

/** Los discos iguales juntos, del más pesado al más ligero, para dibujarlos. Si son demasiados, uno por peso con su «×n». */
export function plateStacks(load: PlateLoad): { stacks: PlateStack[]; each: boolean } {
  const stacks: PlateStack[] = [];
  for (const plate of load.side) {
    const last = stacks.at(-1);
    if (last?.plate === plate) last.n++;
    else stacks.push({ plate, n: 1 });
  }
  return { stacks, each: load.side.length <= MAX_DRAWN_PLATES };
}

/** «Por lado: 20 + 10 + 2,5», «Solo la barra», o vacío si no aplica. */
export function platesLine(weight: number | undefined, unit: PlateUnit, gear: Gear = {}): string {
  const load = plateLoad(weight, unit, gear);
  if (!load) return '';
  if (!load.side.length) return load.left ? '' : 'Solo la barra.';
  const base = `Por lado: ${load.side.join(' + ')}`;
  return load.left ? `${base}. Sobran ${load.left} ${unit} que no se arman con discos.` : `${base}.`;
}

/**
 * Los discos de una serie, si se carga en barra: el dibujo y su texto. Null en lo demás (mancuernas, máquinas, por tiempo),
 * cuando el peso ya es el de un lado, o si no llega a la barra.
 */
export function barPlates(set: GymSet | undefined, exerciseId: string, gear: { kg?: Gear; lb?: Gear } = {}): { load: PlateLoad; unit: PlateUnit; line: string } | null {
  if (!set || set.weight == null || set.per_side || (set.duration_s != null && set.reps == null)) return null;
  if (catalogItem(exerciseId)?.equipment !== 'barbell') return null;
  const unit = set.unit ?? 'kg';
  const load = plateLoad(set.weight, unit, gear[unit]);
  const line = platesLine(set.weight, unit, gear[unit]);
  return load && line ? { load, unit, line } : null;
}
