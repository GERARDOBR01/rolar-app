import { expect, it } from 'vitest';

import { CLOUD_TEXT, OFFLINE_TEXT, plainError } from './plain-error';
import { PermanentError, TimeoutError } from './retry';

it('sin señal lo dice en español, venga como venga', () => {
  for (const e of [new TypeError('Network request failed'), { message: 'TypeError: Failed to fetch' }, new TimeoutError('Leer: no respondió en 12 s'), { message: 'AbortError: Aborted', code: '' }])
    expect(plainError(e)).toBe(OFFLINE_TEXT);
});

it('lo de Postgres y lo que no se entiende no llega a la pantalla', () => {
  for (const e of [{ message: 'invalid input syntax for type uuid: \"x\"', code: '22P02' }, new Error('Cannot read properties of undefined'), 'boom', null]) expect(plainError(e)).toBe(CLOUD_TEXT);
});

it('lo nuestro se queda como está', () => {
  expect(plainError(new PermanentError('El audio ya no está en el teléfono.'))).toBe('El audio ya no está en el teléfono.');
});
