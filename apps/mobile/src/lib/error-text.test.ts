import { describe, expect, it } from 'vitest';

import { addNote, cleanMessage, MAX_MESSAGE, MAX_WAITING, screenOf, versionTag } from './error-text';

describe('lo que sale del teléfono no lleva nada tuyo', () => {
  it.each([
    [new TypeError("Cannot read property 'sets' of undefined"), 'TypeError: Cannot read property <texto> of undefined'],
    ['duplicate key: Key (email)=(ana.lopez@correo.com) already exists', 'duplicate key: Key (email)=(<texto>) already exists'],
    ['invalid input syntax for type integer: "me duele la rodilla"', 'invalid input syntax for type integer: <texto>'],
    ['nota «rodé con Luis» muy larga', 'nota <texto> muy larga'],
    ['se cortó "me duele', 'se cortó <texto>'],
    ['falló 3f2b8c1e-1111-4222-8333-944455556666 con 82.5 kg a las 19:30', 'falló <id> con # kg a las #'],
    ['No se pudo abrir file:///data/user/0/com.rolar/grabaciones/a.m4a', 'No se pudo abrir <ruta>'],
    ['violates check constraint: Failing row contains (3f2b, me duele la rodilla, 2026-12-23).', 'violates check constraint: Failing row contains (<texto>)'],
    ['eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc-DEF expired', '<llave> expired'],
    ['Bearer sb_secret_abc123', 'Bearer <llave>'],
    ['escribe a ana@correo.com', 'escribe a <correo>'],
    ['primera línea\nat Ana (secreto)', 'primera línea'],
  ])('%s', (raw, clean) => expect(cleanMessage(raw)).toBe(clean));

  it('se recorta', () => expect(cleanMessage('ab '.repeat(900))).toHaveLength(MAX_MESSAGE));
  it('la pantalla va sin ids', () => {
    expect(screenOf(['ejercicio', '[id]'])).toBe('ejercicio/[id]');
    expect(screenOf(['(tabs)', 'diario'])).toBe('diario');
    expect(screenOf(['(tabs)'])).toBe('hoy');
  });
  it('esperan pocos y sin repetir', () => {
    const note = (message: string) => ({ message, screen: 'hoy', version: '1' });
    expect(addNote([note('a'), note('b')], note('a')).map((n) => n.message)).toEqual(['b', 'a']);
    expect(addNote([], note(''))).toEqual([]);
    let all: ReturnType<typeof note>[] = [];
    for (let k = 0; k < 30; k++) all = addNote(all, note(`e${k}`));
    expect(all).toHaveLength(MAX_WAITING);
  });
});

describe('la versión del aviso', () => {
  it('dice qué actualización, cabe en la base y sin actualización queda la de la app', () => {
    expect(versionTag('1.0.0', '1f0c8a52-9d3e-4b7a-8c11-2a6b7c8d9e0f')).toBe('1.0.0+1f0c8a52');
    expect(versionTag('1.0.0', null)).toBe('1.0.0');
    expect(versionTag(undefined, undefined)).toBe('');
    expect(versionTag('x'.repeat(60), '1f0c8a52').length).toBeLessThanOrEqual(40);
  });
});
