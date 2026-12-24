import { describe, expect, it } from 'vitest';

import { campFor, campLine, tournamentChoices, tournamentLabel } from './camp';
import { addDays } from './dates';
import { recommend, type DayContext } from './recommend';
import { NOW, PULL_DAY, TODAY } from './test-helpers';

const on = (n: number) => addDays(TODAY, n);

describe('las fases antes y después del torneo', () => {
  it('lejos se construye; a 6 semanas, campamento; a 2, puesta a punto; los últimos 2 días, nada de gym; después, recuperar', () => {
    expect(campFor(TODAY, on(60))?.phase).toBe('build');
    expect(campFor(TODAY, on(42))?.phase).toBe('camp');
    expect(campFor(TODAY, on(15))?.phase).toBe('camp');
    expect(campFor(TODAY, on(14))?.phase).toBe('taper');
    expect(campFor(TODAY, on(3))?.phase).toBe('taper');
    expect(campFor(TODAY, on(2))?.phase).toBe('fight');
    expect(campFor(TODAY, on(0))?.phase).toBe('fight');
    expect(campFor(TODAY, on(-1))?.phase).toBe('recover');
    expect(campFor(TODAY, on(-6))?.phase).toBe('recover');
  });

  it('sin torneo, o pasado hace más de una semana, no hay fase', () => {
    expect(campFor(TODAY, null)).toBeNull();
    expect(campFor(TODAY, undefined)).toBeNull();
    expect(campFor(TODAY, on(-7))).toBeNull();
  });

  it('lo que dice cada fase', () => {
    expect(campLine({ phase: 'camp', days: 30 })).toBe('Campamento: faltan 4 semanas para tu torneo. Mismo peso, menos series y sin fallo.');
    expect(campLine({ phase: 'taper', days: 10 })).toBe('Tu torneo es en 10 días: puesta a punto, menos volumen y sin llegar al fallo.');
    expect(campLine({ phase: 'fight', days: 1 })).toBe('Mañana es tu torneo: descansa del gym y llega fresco.');
    expect(campLine({ phase: 'fight', days: 0 })).toBe('Hoy es tu torneo: el gym, otro día.');
    expect(campLine({ phase: 'recover', days: -1 })).toBe('Tu torneo fue ayer: esta semana, suave.');
    expect(campLine({ phase: 'build', days: 60 })).toBe('Faltan 9 semanas para tu torneo: es cuando más fuerza se construye.');
  });
});

describe('elegir la fecha del torneo', () => {
  it('los sábados y domingos que vienen, con cuánto falta', () => {
    // TODAY es jueves 12 de noviembre de 2026.
    const choices = tournamentChoices(TODAY);
    expect(choices).toHaveLength(40);
    expect(choices[0]).toEqual({ value: '2026-11-14', label: 'Sábado 14 de noviembre · en 2 días' });
    expect(choices[1]!.value).toBe('2026-11-15');
    expect(choices[2]!.label).toBe('Sábado 21 de noviembre · en una semana');
  });

  it('si el que tienes no está en la lista, va primero', () => {
    const choices = tournamentChoices(TODAY, '2026-12-02');
    expect(choices[0]).toEqual({ value: '2026-12-02', label: 'Miércoles 2 de diciembre · en 3 semanas' });
    expect(tournamentChoices(TODAY, '2026-11-14')).toHaveLength(40);
  });

  it('una fecha que ya pasó lo dice', () => {
    expect(tournamentLabel(on(-2), TODAY)).toBe('Martes 10 de noviembre · ya pasó');
  });
});

describe('Hoy con tu torneo', () => {
  const ctx = (tournamentOn: string): DayContext => ({ now: NOW, today: TODAY, activities: [PULL_DAY(1, 8)], nextBjj: null, energy: null, pains: [], tournamentOn });

  it('a 2 días: descanso primero', () => {
    const [first] = recommend(ctx(on(2)));
    expect(first?.kind).toBe('rest');
    expect(first?.reasons[0]).toBe('Tu torneo es en 2 días: descansa del gym y llega fresco.');
  });

  it('en la puesta a punto, el gym va suave y lo dice primero', () => {
    const [first] = recommend(ctx(on(10)));
    expect(first?.kind).toBe('light');
    expect(first?.reasons[0]).toBe('Tu torneo es en 10 días: puesta a punto, menos volumen y sin llegar al fallo.');
  });

  it('en el campamento y la semana después, también suave', () => {
    const [camp] = recommend(ctx(on(30)));
    expect(camp?.kind).toBe('light');
    expect(camp?.reasons[0]).toMatch(/^Campamento: faltan 4 semanas/);
    const [after] = recommend(ctx(on(-3)));
    expect(after?.kind).toBe('light');
    expect(after?.reasons[0]).toBe('Tu torneo fue hace 3 días: esta semana, suave.');
  });

  it('lejos del torneo el día no cambia', () => {
    const [far] = recommend(ctx(on(60)));
    const [none] = recommend({ ...ctx(on(60)), tournamentOn: null });
    expect(far?.kind).toBe(none?.kind);
    expect(far?.focus).toBe(none?.focus);
  });
});
