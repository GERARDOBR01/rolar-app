// La hoja: el entreno del día como una hoja de gym a la antigua, para quien no quiere mirar el teléfono entre series.
// Cada ejercicio en pocas líneas: cuántas series, de cuánto, con cuánto peso y con cuánta intensidad.
// «Aproximación: 10 con 20 kg, ligera · 2 de 8 con 40 kg, pesadas · 8 con 40 kg, al fallo».
import type { GymExerciseEntry, GymSet } from '@rolar/catalog';

import { summarizeSets } from './confirm';
import { EFFORT_WORD, setKind } from './sets';

const sameLine = (a: GymSet, b: GymSet) =>
  setKind(a) === setKind(b) && a.reps === b.reps && a.weight === b.weight && a.unit === b.unit && a.duration_s === b.duration_s && !!a.per_side === !!b.per_side;

/** Las series de un ejercicio en la hoja, juntando las seguidas iguales. Una línea por grupo. */
export function sheetLines(ex: GymExerciseEntry, light = false): string[] {
  const groups: { set: GymSet; n: number }[] = [];
  for (const s of ex.sets) {
    const last = groups.at(-1);
    if (last && sameLine(last.set, s)) last.n++;
    else groups.push({ set: s, n: 1 });
  }
  return groups.map(({ set, n }) => {
    const [one, many] = EFFORT_WORD[setKind(set)];
    const what = summarizeSets(Array.from({ length: n }, () => set), ex.exercise_id);
    // «Pesadas» solo si llevan peso y el día no es suave: diría lo contrario de Hoy.
    if (setKind(set) === 'normal' && (light || !set.weight)) return what;
    return `${what}, ${n > 1 ? many : one}`;
  });
}
