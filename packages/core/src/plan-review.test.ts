import { PROGRAMS } from '@rolar/catalog';
import { describe, expect, it } from 'vitest';

import { reviewPlan, withExercise } from './plan-review';
import { programTemplates, type Template } from './templates';

const t = (id: string, ids: string[], over: Partial<Template> = {}): Template => ({
  id, name: id, focus: null, saved_at: '', in_plan: true, exercises: ids.map((exercise_id) => ({ exercise_id, sets: [{ reps: 8 }, { reps: 8 }, { reps: 8 }] })), ...over,
});
const PUSH = t('Empuje', ['bench_press', 'overhead_press', 'incline_dumbbell_press']);
const PULL = t('Espalda', ['pull_up', 'barbell_row', 'dumbbell_curl']);
const LEGS = t('Pierna', ['back_squat', 'romanian_deadlift', 'leg_curl']);
const three = [1, 3, 5];
let k = 0;
const book = (id: string) => programTemplates(PROGRAMS.find((p) => p.id === id)!, { newId: () => `b${k++}`, savedAt: '' });

describe('lo que un entrenador vería en tu plan (decisión 0065)', () => {
  it('sin plan no dice nada; con lo solo guardado, tampoco', () => {
    expect(reviewPlan({ templates: [], gymDays: three })).toBeNull();
    expect(reviewPlan({ templates: [{ ...PUSH, in_plan: false }], gymDays: three })).toBeNull();
  });
  it('un plan parejo sale limpio, y los programas básicos del libro también', () => {
    expect(reviewPlan({ templates: [PUSH, PULL, LEGS], gymDays: three })).toEqual([]);
    for (const id of ['ppl', 'ppl_bjj', 'full_2', 'upper_lower', 'starter_3', 'minimal_2', 'strength_3', 'upper_lower_4', 'grappler_2', 'mma_2']) {
      const b = book(id);
      expect(reviewPlan({ templates: b, gymDays: b.map((_, i) => i) }), id).toEqual([]);
    }
  });
  it('sin pierna lo dice, propone un ejercicio, y al agregarlo mejora', () => {
    const plan = [PUSH, PULL];
    const notes = reviewPlan({ templates: plan, gymDays: [1, 4] })!;
    expect(notes).toHaveLength(2);
    expect(notes[0]!.text).toContain('Tu plan casi no trae');
    const { add } = notes[0]!;
    const fixed = plan.map((x) => (x.id === add!.template ? withExercise(x, add!.exercise_id) : x));
    expect(reviewPlan({ templates: fixed, gymDays: [1, 4] })![0]?.text).not.toBe(notes[0]!.text);
  });
  it('dos ejercicios que faltan van a rutinas distintas', () => {
    const [a, b] = reviewPlan({ templates: [PUSH, PULL], gymDays: [1, 4] })!;
    expect(a!.add!.template).not.toBe(b!.add!.template);
  });
  it('si vas tres días y solo hay dos rutinas, arma el día que falta', () => {
    const [note] = reviewPlan({ templates: [PUSH, PULL], gymDays: three })!;
    expect(note!.text).toBe('Vas 3 días y a tu plan le falta uno de pierna.');
    const made: Template = { ...note!.create!, id: 'n', saved_at: '', in_plan: true };
    expect(made.exercises.length).toBeGreaterThanOrEqual(4);
    expect(made.exercises.every((e) => e.sets.length > 0 && e.sets.every((s) => !s.to_failure))).toBe(true);
    expect(reviewPlan({ templates: [PUSH, PULL, made], gymDays: three })).toEqual([]);
  });
  it('no propone lo que duele, lo que no te gusta ni lo que no tienes con qué hacer', () => {
    const base = { templates: [PUSH, PULL], gymDays: [1, 4] };
    const first = reviewPlan(base)![0]!.add!.exercise_id;
    expect(reviewPlan({ ...base, exclude: new Set([first]) })!.some((x) => x.add?.exercise_id === first)).toBe(false);
    for (const x of reviewPlan({ ...base, fit: { equipment: ['bodyweight'] } })!) expect(['nordic_curl', 'bodyweight_squat', 'reverse_nordic', 'wall_sit', 'pistol_squat']).toContain(x.add!.exercise_id);
    expect(reviewPlan({ ...base, pains: [{ joint: 'knee', level: 2, since: '' }] })!.every((x) => !['back_squat', 'leg_press', 'leg_extension'].includes(x.add?.exercise_id ?? ''))).toBe(true);
  });
  it('cinco rutinas y dos días: cada una tarda demasiado', () => {
    const plan = [PUSH, PULL, LEGS, t('D', ['bench_press', 'pull_up']), t('E', ['back_squat', 'leg_curl'])];
    expect(reviewPlan({ templates: plan, gymDays: [1, 4] })![0]!.text).toContain('cada una te toca cada 18 días');
    expect(reviewPlan({ templates: [PUSH, PULL, LEGS], gymDays: [1, 3] })!.some((x) => x.text.includes('te toca cada'))).toBe(true);
  });
  it('un básico entra después de tus básicos, y nunca dos veces', () => {
    const next = withExercise(LEGS, 'leg_press');
    expect(next.exercises.map((e) => e.exercise_id)).toEqual(['back_squat', 'romanian_deadlift', 'leg_press', 'leg_curl']);
    expect(withExercise(next, 'leg_press')).toBe(next);
  });
});
