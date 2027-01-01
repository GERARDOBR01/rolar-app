import { describe, expect, it } from 'vitest';

import { draftFillWeight, draftTypeSet, lackingWeight, takesWeight, type Filling } from './draft-weight';
import { draftFromRoutine, startCorrecting, toggleDone, type Draft } from './guided';
import { buildRoutine } from './routine';
import { gym, NOW, TODAY } from './test-helpers';

const uno = (exercise_id: string, sets: object[]) => ({ exercise_id, sets, last: null, progression: null });
const tres = () => [{ reps: 8 }, { reps: 8 }, { reps: 8 }];
const hoja = draftFromRoutine(
  { focus: 'push', intensity: 'train', exercises: [uno('bench_press', [{ reps: 10, set_type: 'warmup' }, ...tres()]), uno('push_up', tres()), uno('plank', [{ duration_s: 30 }]), uno('dumbbell_curl', tres())] } as never,
  's1',
  new Date(NOW).toISOString(),
);
const pesos = (d: Draft, i: number) => d.log.exercises[i]!.sets.map((s) => s.weight ?? null);

describe('a cuáles les falta peso', () => {
  it('barra, mancuerna, polea y máquina sí; el cuerpo, la liga y el tiempo no', () => {
    for (const id of ['bench_press', 'dumbbell_curl', 'lat_pulldown', 'leg_press']) expect([id, takesWeight(id)]).toEqual([id, true]);
    for (const id of ['push_up', 'plank', 'band_pull_apart', 'u_mio']) expect([id, takesWeight(id)]).toEqual([id, false]);
    expect(lackingWeight(hoja)).toEqual([0, 3]);
  });
  it('ya con peso, no falta', () => {
    expect(lackingWeight(draftFillWeight(hoja, 0, 40, 'kg'))).toEqual([3]);
  });
});

describe('un peso para todo el ejercicio', () => {
  it('llena las de trabajo, en tu unidad, y deja el calentamiento', () => {
    const d = draftFillWeight(hoja, 0, 95, 'lb');
    expect(pesos(d, 0)).toEqual([null, 95, 95, 95]);
    expect(d.log.exercises[0]!.sets[1]).toEqual({ reps: 8, weight: 95, unit: 'lb' });
  });
  it('no toca las que ya tienen, ni lo que no lleva peso, ni acepta cero', () => {
    const d = draftTypeSet(draftFillWeight(hoja, 0, 40, 'kg'), 0, 3, { weight: 45, unit: 'kg' }, null).draft;
    expect(pesos(draftFillWeight(d, 0, 50, 'kg'), 0)).toEqual([null, 40, 40, 45]);
    expect(draftFillWeight(hoja, 1, 20, 'kg').log).toEqual(hoja.log);
    expect(draftFillWeight(hoja, 0, 0, 'kg').log).toEqual(hoja.log);
  });
  it('a quien empieza, con eso la próxima hoja ya trae peso', () => {
    const prof = { experience: 'starting' as const };
    const primera = buildRoutine({ focus: 'push', intensity: 'train', history: [], pains: [], today: TODAY, ...prof });
    let d = draftFromRoutine(primera, 's1', new Date(NOW).toISOString());
    expect(lackingWeight(d).length).toBeGreaterThan(0);
    for (const i of lackingWeight(d)) d = draftFillWeight(d, i, 20, 'kg');
    const otra = buildRoutine({ focus: 'push', intensity: 'train', history: [gym(3, d.log.exercises.map((e) => [e.exercise_id, e.sets]))], pains: [], today: TODAY, ...prof });
    const ids = d.log.exercises.map((e) => e.exercise_id);
    expect(lackingWeight(draftFromRoutine({ ...otra, exercises: otra.exercises.filter((e) => ids.includes(e.exercise_id)) }, 's2', new Date(NOW).toISOString()))).toEqual([]);
  });
});

describe('escribir el peso de una serie en la lista', () => {
  /** Como teclea alguien: cada número llega por separado. */
  const teclea = (d: Draft, i: number, j: number, pasos: (number | undefined)[], f: Filling | null = null) => {
    for (const weight of pasos) ({ draft: d, filling: f } = draftTypeSet(d, i, j, { weight, unit: weight ? 'kg' : undefined }, f));
    return { d, f };
  };
  const lista = startCorrecting(hoja);

  it('llena las vacías con el número completo, no con el primer dígito', () => {
    expect(pesos(teclea(lista, 0, 1, [8, 80, 82.5]).d, 0)).toEqual([null, 82.5, 82.5, 82.5]);
  });
  it('si lo borras, las que llenó también se vacían', () => {
    expect(pesos(teclea(lista, 0, 1, [8, 80, 8, undefined]).d, 0)).toEqual([null, null, null, null]);
  });
  it('no pisa las que ya tienen: la que cambias después va sola', () => {
    const uno = teclea(lista, 0, 1, [8, 80]);
    const dos = teclea(uno.d, 0, 3, [7, 70], uno.f);
    expect(pesos(dos.d, 0)).toEqual([null, 80, 80, 70]);
    expect(pesos(teclea(dos.d, 0, 1, [9, 90], dos.f).d, 0)).toEqual([null, 90, 80, 70]);
  });
  it('a media sesión, lo que ya hiciste sin peso se queda como fue', () => {
    expect(pesos(teclea(toggleDone(hoja, 0, 1), 0, 2, [4, 40]).d, 0)).toEqual([null, null, 40, 40]);
  });
  it('el lastre de unas lagartijas y el calentamiento no llenan nada, y las reps tampoco', () => {
    expect(pesos(teclea(lista, 1, 0, [10]).d, 1)).toEqual([10, null, null]);
    expect(pesos(teclea(lista, 0, 0, [20]).d, 0)).toEqual([20, null, null, null]);
    expect(draftTypeSet(lista, 0, 1, { reps: 5 }, null)).toMatchObject({ filling: null });
  });
  it('lleva «por lado» si así va la serie', () => {
    const d = draftTypeSet(lista, 0, 1, { weight: 20, unit: 'kg', per_side: true }, null).draft;
    expect(d.log.exercises[0]!.sets[3]).toEqual({ reps: 8, weight: 20, unit: 'kg', per_side: true });
  });
});
