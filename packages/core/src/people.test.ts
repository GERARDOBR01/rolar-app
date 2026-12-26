// Las reglas con mucha gente distinta (people.ts): lo que nunca debe pasar, le pase a quien le pase.
// Cada fallo dice la semilla y el día, para repetirlo.
import { describe, expect, it } from 'vitest';

import { catalogItem } from './body';
import { avoidedJoints } from './health';
import { HARDER } from './training';
import { live, person, type Day } from './people';
import { fitFor } from './profile';
import { COMEBACK_DAYS } from './recommend';

const DAYS = 120;
const who = (d: Day) => `persona ${d.person.seed}, día ${d.n}`;
/** Los días que no cumplen. Vacío es que todos cumplen. */
const broken = (days: Day[], ok: (d: Day) => boolean) => days.filter((d) => !ok(d)).map(who).slice(0, 5);

describe.each([
  ['que hacen lo que toca', false],
  ['que hacen lo que quieren', true],
])('con cuarenta y ocho personas distintas %s, nunca', (_, own) => {
  const everyone = Array.from({ length: 48 }, (_x, k) => live(person(k + 1, DAYS), DAYS, own)).flat();
  const trained = everyone.filter((d) => d.routine);

  it('(son suficientes para que cuente)', () => {
    expect(trained.length).toBeGreaterThan(1500);
    expect(trained.some((d) => d.option.trim)).toBe(true);
    expect(trained.some((d) => (d.sinceGym ?? 0) >= COMEBACK_DAYS)).toBe(true);
    expect(trained.some((d) => avoidedJoints(d.pains).size)).toBe(true);
  });
  it('falta decir por qué, sobran razones o sale un texto roto', () => {
    expect(broken(everyone, (d) => d.options.every((o) => o.reasons.length >= 1 && o.reasons.length <= 2 && !/undefined|NaN|null/.test(o.reasons.join())))).toEqual([]);
  });
  it('entra algo que carga lo que duele', () => {
    expect(broken(trained, (d) => d.routine!.exercises.every((e) => !catalogItem(e.exercise_id)!.joints.some((j) => avoidedJoints(d.pains).has(j))))).toEqual([]);
  });
  it('sale un ejercicio que no se puede hacer donde entrenas', () => {
    const can = (d: Day, id: string) => {
      const { equipment } = fitFor(d.person.experience, d.person.place);
      // La variante que sigue sin peso (0064): desplantes y búlgara con el puro cuerpo.
      const bare = Object.values(HARDER).some(([to]) => to === id) && d.routine!.exercises.find((e) => e.exercise_id === id)!.sets.every((s) => s.weight === undefined);
      return bare || !equipment || equipment.includes(catalogItem(id)!.equipment!);
    };
    expect(broken(trained, (d) => d.routine!.exercises.every((e) => can(d, e.exercise_id)))).toEqual([]);
  });
  it('se repite un ejercicio o salen series sin sentido', () => {
    expect(
      broken(trained, ({ routine }) => {
        const ids = routine!.exercises.map((e) => e.exercise_id);
        return new Set(ids).size === ids.length && routine!.exercises.every((e) => e.sets.length > 0 && e.sets.every((s) => (s.reps ?? 1) >= 1 && (s.reps ?? 1) <= 30 && (s.weight ?? 1) > 0));
      }),
    ).toEqual([]);
    // Ni un mismo ejercicio con el doble de series por ofrecer dos veces lo mismo.
    expect(broken(trained, (d) => d.routine!.exercises.every((e) => e.sets.length <= 6))).toEqual([]);
  });
  it('se va al fallo en un día suave, con la espalda baja o sin buscar músculo', () => {
    const ok = (d: Day) => d.routine!.exercises.every((e) => !e.sets.some((s) => s.to_failure) || (d.routine!.intensity === 'train' && d.person.goal === 'muscle' && !catalogItem(e.exercise_id)!.joints.includes('lower_back')));
    expect(broken(trained, ok)).toEqual([]);
  });
  it('se vuelve de una pausa con un día fuerte o subiendo de peso', () => {
    const back = trained.filter((d) => (d.sinceGym ?? 0) >= COMEBACK_DAYS);
    expect(broken(back, (d) => d.routine!.intensity === 'light' && d.routine!.exercises.every((e) => !e.progression))).toEqual([]);
  });
  it('se propone subir algo que no haces hace tres semanas', () => {
    const last = (d: Day, id: string) => d.history.filter((h) => h.exercises.some((e) => e.exercise_id === id)).at(-1);
    const stale = (d: Day, id: string) => Date.parse(d.date) - Date.parse(last(d, id)!.at) >= 21 * 86_400_000;
    expect(broken(trained, (d) => d.routine!.exercises.every((e) => !e.progression || !stale(d, e.exercise_id)))).toEqual([]);
  });
  it('la descarga dura dos semanas seguidas', () => {
    const weeks = everyone.filter((d) => d.option.reasons.some((r) => r.includes('de descarga'))).map((d) => [d, `${d.person.seed}-${Math.floor(d.n / 7)}`] as const);
    const keys = new Set(weeks.map(([, k]) => k));
    expect(weeks.filter(([d]) => keys.has(`${d.person.seed}-${Math.floor(d.n / 7) + 1}`)).map(([d]) => who(d))).toEqual([]);
  });
});
