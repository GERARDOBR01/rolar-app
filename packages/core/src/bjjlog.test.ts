import { describe, expect, it } from 'vitest';

import type { Activity } from './activity';
import { composeBjjNote, matHomework, parseBjjNote, rollInsight, rollStats } from './bjjlog';

describe('la nota del jiu jitsu', () => {
  it('se arma en el orden de la lista y se vuelve a separar', () => {
    const note = composeBjjNote({ topics: ['raspados', 'guardia cerrada'], partners: ' Ana,  Luis ,', text: ' Me costó salir de la montada. ', next: '' });
    expect(note).toBe('Se trabajó: guardia cerrada, raspados.\nCon: Ana, Luis.\nMe costó salir de la montada.');
    expect(parseBjjNote(note)).toEqual({ topics: ['guardia cerrada', 'raspados'], partners: 'Ana, Luis', text: 'Me costó salir de la montada.', next: '', rolls: null, subs: [], tapped: [], gi: null, intent: null });
  });

  it('vacía no se guarda', () => {
    expect(composeBjjNote({ topics: [], partners: ' ', text: '', next: '  ' })).toBeNull();
    expect(parseBjjNote(null)).toEqual({ topics: [], partners: '', text: '', next: '', rolls: null, subs: [], tapped: [], gi: null, intent: null });
  });

  it('una nota escrita a mano queda como texto', () => {
    expect(parseBjjNote('Se trabajó: de todo un poco.\nBuena clase')).toEqual({
      topics: [],
      partners: '',
      text: 'Se trabajó: de todo un poco.\nBuena clase',
      next: '',
      rolls: null,
      subs: [],
      tapped: [],
      gi: null,
      intent: null,
    });
  });

  it('lo de la próxima va al final, en una línea, y se vuelve a separar', () => {
    const note = composeBjjNote({ topics: [], partners: '', text: 'Buena clase.', next: ' salir de la montada\ncon el puente ' });
    expect(note).toBe('Buena clase.\nPara la próxima: salir de la montada con el puente.');
    expect(parseBjjNote(note).next).toBe('salir de la montada con el puente');
    expect(parseBjjNote(note).text).toBe('Buena clase.');
    // Sin punto doble si ya trae el suyo.
    expect(composeBjjNote({ topics: [], partners: '', text: '', next: '¿Por qué pierdo la guardia?' })).toBe(
      'Para la próxima: ¿Por qué pierdo la guardia?',
    );
  });
});

describe('lo que te falta mejorar', () => {
  const TODAY = '2026-11-27';
  const mat = (date: string, note?: string): Activity => ({ type: 'bjj', at: `${date}T20:00:00`, kind: 'mixed', ...(note ? { note } : {}) });

  it('sale de tu última clase que lo diga', () => {
    const a = [mat('2026-11-20', 'Para la próxima: guardia.'), mat('2026-11-25', 'Para la próxima: salir de la montada.')];
    expect(matHomework(a, TODAY)).toEqual({ text: 'salir de la montada', date: '2026-11-25' });
  });

  it('una clase sin «Para la próxima» no lo borra', () => {
    const a = [mat('2026-11-20', 'Para la próxima: guardia.'), mat('2026-11-25', 'Buena clase.'), mat('2026-11-26')];
    expect(matHomework(a, TODAY)?.text).toBe('guardia');
  });

  it('después de seis semanas ya no cuenta, y lo de mañana tampoco', () => {
    expect(matHomework([mat('2026-10-01', 'Para la próxima: guardia.')], TODAY)).toBeNull();
    expect(matHomework([mat('2026-11-28', 'Para la próxima: guardia.')], TODAY)).toBeNull();
    expect(matHomework([], TODAY)).toBeNull();
  });
});

describe('la intención en la nota', () => {
  it('se guarda con si la trabajaste y se vuelve a separar', () => {
    const note = composeBjjNote({ topics: [], partners: '', text: 'Buena clase.', next: '', intent: { text: 'retener la guardia', worked: true } });
    expect(note).toBe('Intención: retener la guardia (la trabajé).\nBuena clase.');
    expect(parseBjjNote(note)).toMatchObject({ intent: { text: 'retener la guardia', worked: true }, text: 'Buena clase.' });
    expect(parseBjjNote('Intención: el puente (corto) (no la trabajé).').intent).toEqual({ text: 'el puente (corto)', worked: false });
    expect(parseBjjNote('Intención: ganar').text).toBe('Intención: ganar');
  });
  it('trabajar lo pendiente lo cierra; no trabajarlo lo deja', () => {
    const mat = (date: string, note: string): Activity => ({ type: 'bjj', at: `${date}T20:00:00`, kind: 'mixed', note });
    const old = mat('2026-11-20', 'Para la próxima: salir de la montada.');
    expect(matHomework([old, mat('2026-11-25', 'Intención: Salir de la montada (la trabajé).')], '2026-11-27')).toBeNull();
    expect(matHomework([old, mat('2026-11-25', 'Intención: salir de la montada (no la trabajé).')], '2026-11-27')?.text).toBe('salir de la montada');
    // Si lo vuelves a dejar para la próxima, sigue.
    expect(matHomework([mat('2026-11-25', 'Intención: guardia (la trabajé).\nPara la próxima: guardia.')], '2026-11-27')?.text).toBe('guardia');
  });
});

describe('las rolas', () => {
  it('se anotan cuántas, con qué finalizaste y con qué te finalizaron, y se vuelven a separar', () => {
    const note = composeBjjNote({
      topics: ['espalda'],
      partners: 'Ana',
      text: 'Buenas rolas.',
      next: '',
      rolls: 5,
      subs: ['kimura', 'triángulo', 'inventada'],
      tapped: ['mataleón'],
    });
    expect(note).toBe('Se trabajó: espalda.\nCon: Ana.\nRolas: 5.\nFinalicé con: triángulo, kimura.\nMe finalizaron con: mataleón.\nBuenas rolas.');
    const log = parseBjjNote(note);
    expect(log.rolls).toBe(5);
    expect(log.subs).toEqual(['triángulo', 'kimura']);
    expect(log.tapped).toEqual(['mataleón']);
    expect(log.text).toBe('Buenas rolas.');
  });

  it('una línea parecida pero escrita a mano se queda como texto', () => {
    const log = parseBjjNote('Finalicé con: un cuello raro.\nRolas: muchas.');
    expect(log.subs).toEqual([]);
    expect(log.rolls).toBeNull();
    expect(log.text).toBe('Finalicé con: un cuello raro.\nRolas: muchas.');
  });

  const TODAY = '2026-11-28';
  const clase = (date: string, note: string): Activity =>
    ({ type: 'bjj', id: date, at: `${date}T20:00:00`, kind: 'sparring', minutes: 60, rpe: 8, note }) as unknown as Activity;
  const acts = [
    clase('2026-11-27', 'Rolas: 5.\nFinalicé con: triángulo.\nMe finalizaron con: mataleón.'),
    clase('2026-11-25', 'Se trabajó: espalda.\nRolas: 4.\nFinalicé con: triángulo, kimura.\nMe finalizaron con: mataleón.'),
    clase('2026-11-20', 'Rolas: 6.\nMe finalizaron con: heel hook.'),
    clase('2026-08-01', 'Rolas: 9.\nFinalicé con: armbar.'),
  ];

  it('cuenta las de las últimas 8 semanas: clases, rolas y finalizaciones de más a menos', () => {
    const s = rollStats(acts, TODAY);
    expect(s.classes).toBe(3);
    expect(s.rolls).toBe(15);
    expect(s.logged).toBe(3);
    expect(s.subs).toEqual([
      ['triángulo', 2],
      ['kimura', 1],
    ]);
    expect(s.tapped[0]).toEqual(['mataleón', 2]);
    expect(s.topics).toEqual([['espalda', 1]]);
  });

  it('con tres clases anotadas dice qué te sale, qué te hacen y qué trabajar', () => {
    expect(rollInsight(rollStats(acts, TODAY))).toEqual({
      text: 'Lo que más te sale es triángulo (2 clases) y lo que más te hacen, mataleón (2 clases).',
      work: 'la defensa de espalda',
    });
    expect(rollInsight(rollStats(acts.slice(0, 2), TODAY))).toBeNull();
  });
});

describe('con kimono y sin kimono', () => {
  it('se anota, se vuelve a separar y se cuenta', () => {
    const note = composeBjjNote({ topics: [], partners: '', text: 'Bien.', next: '', gi: false });
    expect(note).toBe('Sin kimono.\nBien.');
    expect(parseBjjNote(note)).toMatchObject({ gi: false, text: 'Bien.' });
    expect(parseBjjNote('Con kimono nuevo.')).toMatchObject({ gi: null, text: 'Con kimono nuevo.' });
    const at = (d: string, n: string): Activity => ({ type: 'bjj', at: `${d}T20:00:00`, kind: 'mixed', note: n });
    expect(rollStats([at('2026-11-20', 'Con kimono.'), at('2026-11-22', 'Sin kimono.'), at('2026-11-24', 'Con kimono.')], '2026-11-28')).toMatchObject({ gi: 2, noGi: 1, classes: 3 });
  });
});
