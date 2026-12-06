import { describe, expect, it } from 'vitest';

import { mergePrograms, PROGRAMS, validProgram } from './index';

const first = PROGRAMS[0]!;
const second = PROGRAMS[1]!;
const renamed = { ...first, name: 'Cambiado desde la nube' };

describe('programas de la nube', () => {
  it('sin nada en la nube, los de la app tal cual', () => {
    expect(mergePrograms(PROGRAMS, [])).toEqual(PROGRAMS);
  });

  it('un id que existe se cambia en su lugar', () => {
    const out = mergePrograms(PROGRAMS, [{ id: first.id, data: renamed, hidden: false }]);
    expect(out[0]!.name).toBe('Cambiado desde la nube');
    expect(out).toHaveLength(PROGRAMS.length);
  });

  it('uno nuevo va al final; uno escondido se quita', () => {
    const nuevo = { ...first, id: 'nuevo_de_la_nube' };
    const out = mergePrograms(PROGRAMS, [
      { id: 'nuevo_de_la_nube', data: nuevo, hidden: false },
      { id: second.id, data: null, hidden: true },
    ]);
    expect(out.at(-1)!.id).toBe('nuevo_de_la_nube');
    expect(out.some((p) => p.id === second.id)).toBe(false);
  });

  it('lo mal escrito se ignora y queda el de la app', () => {
    const bad = [
      { id: first.id, data: { ...first, plan: 'nada' }, hidden: false },
      { id: first.id, data: { ...first, id: 'otro' }, hidden: false },
      { id: first.id, data: { ...first, extra: 1 }, hidden: false },
      { id: first.id, data: 'texto', hidden: false },
    ];
    for (const r of bad) expect(mergePrograms(PROGRAMS, [r])[0]).toEqual(first);
  });

  it('un ejercicio que no existe en el catálogo invalida el programa', () => {
    const days = first.plan.days.map((d) => (d.type === 'gym' ? { ...d, exercises: [{ ...d.exercises[0]!, exercise_id: 'no_existe' }] } : d));
    expect(validProgram(first.id, { ...first, plan: { ...first.plan, days } })).toBeNull();
  });

  it('días repetidos invalidan el programa', () => {
    const d = first.plan.days[0]!;
    expect(validProgram(first.id, { ...first, plan: { ...first.plan, days: [d, d] } })).toBeNull();
  });
});
