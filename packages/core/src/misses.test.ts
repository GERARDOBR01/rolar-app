import { describe, expect, it } from 'vitest';

import { addMiss, MAX_MISSES, missesFor, missesText, missOf, sizeNudge, withMisses, type Miss } from './misses';
import { effortOf, type DayOption } from './recommend';
import { buildRoutine } from './routine';
import { daysAgo, TODAY } from './test-helpers';

const legs: DayOption = { kind: 'train', focus: 'legs', title: 'Pierna', reasons: ['Hace 5 días que no entrenas pierna.'] };
const push: DayOption = { kind: 'light', focus: 'push', title: 'Empuje', reasons: ['Sin ejercicios que carguen el hombro.', 'Vienes de días duros: hoy, suave.'], grow: true, trim: 'third' };
const rest: DayOption = { kind: 'rest', focus: null, title: 'Descanso', reasons: ['Hoy hay jiu jitsu: llega fresco.'] };
const day = [legs, push, rest];

describe('«No me tocaba»', () => {
  it('era mucho: va suave; era poco: va completo, sin subir de peso y sin olvidar lo que duele', () => {
    expect(withMisses(day, [missOf(legs, 'heavy', TODAY)], TODAY)[0]).toMatchObject({ kind: 'light', focus: 'legs' });
    const p = withMisses(day, [missOf(push, 'easy', TODAY)], TODAY)[1]!;
    // «trim» en un día fuerte: todas las series y ninguna al fallo, porque mañana puede haber clase (decisión 0086).
    expect(p).toEqual({ kind: 'train', trim: 'third', focus: 'push', title: 'Empuje', reasons: ['Sin ejercicios que carguen el hombro.', 'Dijiste que era poco: hoy va completo.'] });
  });
  it('no tocaba: se va al final, también el descanso', () => {
    expect(withMisses(day, [missOf(legs, 'other_day', TODAY)], TODAY).map((o) => o.focus)).toEqual(['push', null, 'legs']);
    expect(withMisses([rest, legs], [missOf(rest, 'other_day', TODAY)], TODAY)[0]).toBe(legs);
  });
  it('muy largo o muy corto: lo dice, sin cambiar qué toca', () => {
    expect(withMisses(day, [missOf(legs, 'long', TODAY)], TODAY)[0]).toEqual({ ...legs, reasons: ['Dijiste que era muy largo: hoy va más corto.'] });
  });
  it('solo cambia el día en que lo dijiste', () => {
    expect(withMisses(day, [missOf(legs, 'heavy', daysAgo(1))], TODAY)).toBe(day);
  });
  it('ofrece solo lo que tiene sentido', () => {
    expect(missesFor(legs)).toEqual(['heavy', 'other_day', 'long', 'short']);
    expect(missesFor({ kind: 'light', focus: 'push', title: '', reasons: [] })[0]).toBe('easy');
    // Un día normal (menos series solo por el tapete) puede quedar grande o chico.
    const normal = { kind: 'light' as const, focus: 'push' as const, title: '', reasons: [], grow: true as const, trim: 'third' as const };
    expect(missesFor(normal).slice(0, 2)).toEqual(['heavy', 'easy']);
    const heavy = withMisses([normal], [missOf(normal, 'heavy', TODAY)], TODAY)[0]!;
    expect(effortOf(heavy)).toBe('light');
    expect(missesFor(rest)).toEqual(['other_day']);
    expect(missesFor({ ...legs, template: 'x' })).toEqual(['heavy', 'other_day']);
  });
  it('arrepentirse reemplaza y la lista tiene tope', () => {
    let list = addMiss([], missOf(legs, 'heavy', TODAY));
    list = addMiss(list, missOf(legs, 'heavy', TODAY));
    expect(list).toHaveLength(1);
    expect(addMiss(list, missOf(legs, 'easy', TODAY)).map((m) => m.kind)).toEqual(['easy']);
    let many: Miss[] = [];
    for (let k = 0; k < 90; k++) many = addMiss(many, missOf(legs, 'long', daysAgo(k)));
    expect(many).toHaveLength(MAX_MISSES);
  });
});

describe('el largo se aprende', () => {
  const at = (ago: number, kind: Miss['kind']) => missOf(legs, kind, daysAgo(ago));
  it('dos veces en cuatro semanas; una no basta, y lo viejo se olvida', () => {
    expect(sizeNudge([at(3, 'long')], TODAY, 'push')).toBe(0);
    expect(sizeNudge([at(3, 'long'), at(9, 'long')], TODAY, 'push')).toBe(-1);
    expect(sizeNudge([at(3, 'short'), at(9, 'short')], TODAY, 'push')).toBe(1);
    expect(sizeNudge([at(3, 'long'), at(9, 'short')], TODAY, 'push')).toBe(0);
    expect(sizeNudge([at(40, 'long'), at(50, 'long')], TODAY, 'push')).toBe(0);
  });
  it('lo de hoy vale de una vez', () => expect(sizeNudge([at(0, 'long')], TODAY, 'legs')).toBe(-1));
  it('la rutina sale con uno menos o uno más', () => {
    const n = (nudge: -1 | 0 | 1, size?: number) => buildRoutine({ focus: 'push', intensity: 'train', history: [], pains: [], today: TODAY, nudge, ...(size ? { size } : {}) }).exercises.length;
    expect([n(-1), n(0), n(1)]).toEqual([4, 5, 6]);
    expect(n(1, 6)).toBe(6);
    expect(n(-1, 2)).toBe(2);
    expect(n(-1, 1)).toBe(1);
  });
});

it('se puede mandar como texto: qué propuso y por qué', () => {
  const text = missesText([missOf(legs, 'heavy', TODAY)]);
  expect(text).toContain('Era mucho para hoy. Proponía: Pierna (fuerte). Porque: Hace 5 días que no entrenas pierna.');
});
