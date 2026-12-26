// El peso de un ejercicio en la hoja, aparte de sus series: es lo que se busca con la barra enfrente (decisión 0067).
// Solo cambia cómo se ve lo que ya dice sheetLines (packages/core/src/sheet.ts); no calcula nada.
import type { GymExerciseEntry } from '@rolar/catalog';
import { isWork, loadLabel, sheetLines } from '@rolar/core';

export interface SheetText {
  /** El peso de las series de trabajo, si todas llevan el mismo. */
  weight: { value: string; unit: string; label: string } | null;
  lines: string[];
}

export function sheetText(ex: GymExerciseEntry, light = false): SheetText {
  const lines = sheetLines(ex, light);
  const work = ex.sets.filter(isWork);
  const first = work[0];
  const same = first?.weight && work.every((s) => s.weight === first.weight && s.unit === first.unit && !!s.per_side === !!first.per_side);
  // Con pesos distintos (una descendente), cada línea se queda con el suyo.
  if (!first?.weight || !same) return { weight: null, lines };
  const label = loadLabel(first, ex.exercise_id);
  const said = ` con ${first.weight} ${first.unit ?? ''}`.trimEnd() + (label ? ` ${label}` : '');
  // Hasta el final o una coma: «con 7 kg» no debe tocar otra cosa que empiece igual.
  const cut = (line: string) => (line.endsWith(said) ? line.slice(0, -said.length) : line.replace(`${said},`, ','));
  return { weight: { value: String(first.weight), unit: first.unit ?? '', label }, lines: lines.map(cut) };
}
