import { describe, expect, it } from 'vitest';

import type { Activity } from './activity';
import { intentionIdeas, liveIntention, matIntention } from './intention';

const TODAY = '2026-11-27'; // viernes
const went = (date: string, note = ''): Activity => ({ type: 'bjj', at: `${date}T20:00:00`, kind: 'mixed', note });
const homework = [went('2026-11-25', 'Para la próxima: salir de la montada.')];
const today = { nextBjj: { date: TODAY, kind: 'sparring' as const }, schedule: null };
const tomorrow = { nextBjj: null, schedule: { days: [6], kind: 'mixed' as const } };
const none = { nextBjj: null, schedule: null };

describe('intentionIdeas', () => {
  it('lo tuyo va primero, luego lo que más te hacen, la técnica de la semana y las de siempre', () => {
    const rolls = ['2026-11-18', '2026-11-20', '2026-11-23'].map((d) => went(d, 'Me finalizaron con: mataleón.'));
    const ideas = intentionIdeas([...homework, ...rolls], 'blue', TODAY);
    expect(ideas.slice(0, 2)).toEqual(['salir de la montada', 'la defensa de espalda']);
    expect(ideas).toHaveLength(4);
  });
  it('sin nada anotado también hay de qué escoger', () => {
    expect(intentionIdeas([], 'white', TODAY)).toHaveLength(3);
  });
});

describe('matIntention', () => {
  it('el día de la clase siempre hay una, hasta que la anotas', () => {
    expect(matIntention(homework, today, 'white', TODAY)).toEqual({ when: 'today', text: 'salir de la montada' });
    expect(matIntention([], today, 'white', TODAY)?.text).toBeTruthy();
    expect(matIntention([...homework, went(TODAY, 'Buena clase.')], today, 'white', TODAY)).toBeNull();
  });
  it('el día antes, solo lo tuyo', () => {
    expect(matIntention(homework, tomorrow, 'white', TODAY)).toEqual({ when: 'tomorrow', text: 'salir de la montada' });
    expect(matIntention([], tomorrow, 'white', TODAY)).toBeNull();
    expect(matIntention(homework, none, 'white', TODAY)).toBeNull();
  });
  it('la que escoges manda, hasta que anotas una clase o pasa una semana', () => {
    const chosen = { text: 'media guardia', at: '2026-11-26T10:00:00' };
    expect(matIntention(homework, today, 'white', TODAY, chosen)?.text).toBe('media guardia');
    expect(liveIntention(chosen, [went('2026-11-26')], TODAY)).toBeNull();
    expect(liveIntention(chosen, [], '2026-12-10')).toBeNull();
  });
});
