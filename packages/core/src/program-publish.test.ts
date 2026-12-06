import { PROGRAMS, validProgram } from '@rolar/catalog';
import { describe, expect, it } from 'vitest';

import { programFromPlan, programTemplates, type Template } from './templates';

const ppl = PROGRAMS.find((p) => p.id === 'ppl_bjj')!;
const mine = (p = ppl): Template[] => programTemplates(p, { newId: (() => { let n = 0; return () => `t${++n}`; })(), savedAt: '2026-12-06T10:00:00Z' });

describe('tu plan como programa (publicar para todos)', () => {
  it('sin cambios, el programa queda igual', () => {
    expect(programFromPlan(ppl, mine())).toEqual(ppl);
  });

  it('una serie más y otro ejercicio: cambia ese día y sigue siendo válido', () => {
    const plan = mine();
    plan[0] = { ...plan[0]!, exercises: [...plan[0]!.exercises, { exercise_id: plan[1]!.exercises[0]!.exercise_id, sets: [{ reps: 8 }, { reps: 8 }, { reps: 8 }] }] };
    const out = programFromPlan(ppl, plan);
    const day = out.plan.days.find((d) => d.type === 'gym')!;
    expect(day.type === 'gym' && day.exercises.at(-1)).toMatchObject({ sets: 3, reps: 8 });
    expect(validProgram(out.id, out)).not.toBeNull();
  });

  it('los días de combate se quedan; una rutina de más va al final; una de menos quita un día de gym', () => {
    const plan = mine();
    const combat = ppl.plan.days.filter((d) => d.type !== 'gym').length;
    const more = programFromPlan(ppl, [...plan, { ...plan[0]!, id: 'extra', name: 'Extra', focus: null }]);
    expect(more.plan.days.filter((d) => d.type !== 'gym')).toHaveLength(combat);
    expect(more.plan.days.at(-1)!.name).toBe('Extra');
    expect(more.plan.perWeek.gym).toBeGreaterThanOrEqual(plan.length + 1);
    expect(validProgram(more.id, more)).not.toBeNull();
    const fewer = programFromPlan(ppl, plan.slice(1));
    expect(fewer.plan.days.filter((d) => d.type === 'gym')).toHaveLength(plan.length - 1);
    expect(validProgram(fewer.id, fewer)).not.toBeNull();
  });

  it('todos los programas del libro dan la vuelta sin cambiar', () => {
    for (const p of PROGRAMS) expect(programFromPlan(p, mine(p)), p.id).toEqual(p);
  });
});
