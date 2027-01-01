// El peso de quien empieza (decisión 0091): la hoja trae series sin peso hasta que dices con cuánto, y sin eso nunca puede proponer subir.
// Aquí se sabe a qué ejercicios les falta y se llena de una vez. Puro: recibe un borrador y devuelve otro.
import type { GymExerciseEntry, GymSet } from '@rolar/catalog';

import { catalogItem } from './body';
import { bornDone, draftUpdateSet, type Draft } from './guided';
import { isWork } from './sets';

/** Si se hace con un peso que se puede anotar: ni con el cuerpo, ni con liga, ni por tiempo. De uno propio no se sabe. */
export function takesWeight(id: string): boolean {
  const item = catalogItem(id);
  return item?.tracking === 'weight' && item.equipment !== 'band' && item.equipment !== 'bodyweight';
}

const empty = (s: GymSet) => isWork(s) && !s.weight && s.duration_s === undefined;

/** Si a ese ejercicio le falta decir con cuánto. */
export const lacksWeight = (ex: GymExerciseEntry): boolean => takesWeight(ex.exercise_id) && ex.sets.some(empty);

/** Los de la hoja a los que les falta, por su lugar. */
export const lackingWeight = (d: Draft): number[] => d.log.exercises.flatMap((ex, i) => (lacksWeight(ex) ? [i] : []));

/** El mismo peso en todas las series del ejercicio i que están sin él. Las que ya lo tienen y el calentamiento se quedan. */
export function draftFillWeight(d: Draft, i: number, weight: number, unit: 'kg' | 'lb'): Draft {
  const exercises = d.log.exercises.map((ex, k) => (k === i && weight > 0 && takesWeight(ex.exercise_id) ? { ...ex, sets: ex.sets.map((s) => (empty(s) ? { ...s, weight, unit } : s)) } : ex));
  return { ...d, log: { ...d.log, exercises } };
}

/** Las series que se van llenando con la que estás escribiendo. */
export interface Filling {
  i: number;
  j: number;
  with: number[];
}

/**
 * Cambia la serie j y, si escribes su peso, llena con él las que siguen vacías. Mientras escribes «80» pasa por «8»: las mismas lo siguen
 * hasta que cambies otra (`filling`). Nunca pisa una que ya tenía peso, ni una que ya hiciste a media sesión.
 */
export function draftTypeSet(d: Draft, i: number, j: number, patch: Partial<GymSet>, filling: Filling | null): { draft: Draft; filling: Filling | null } {
  let draft = draftUpdateSet(d, i, j, patch);
  const ex = d.log.exercises[i];
  if (!('weight' in patch) || !ex?.sets[j]) return { draft, filling };
  const same = filling?.i === i && filling.j === j;
  const rest = same ? filling.with : ex.sets.flatMap((s, k) => (k !== j && empty(s) && (bornDone(d) || !d.done[i]?.[k]) ? [k] : []));
  const now: Filling = { i, j, with: takesWeight(ex.exercise_id) && isWork(ex.sets[j]!) ? rest : [] };
  const typed = draft.log.exercises[i]!.sets[j]!;
  const { weight, unit, per_side } = typed;
  const put: Partial<GymSet> = weight ? { weight, unit, per_side } : { weight: undefined, unit: undefined, per_side: undefined };
  for (const k of now.with) draft = draftUpdateSet(draft, i, k, put);
  return { draft, filling: now };
}
