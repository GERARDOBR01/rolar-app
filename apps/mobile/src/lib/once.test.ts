import { describe, expect, it } from 'vitest';

import { counts, ONCE_MS } from './once';

describe('un toque es un toque', () => {
  it('el primero siempre cuenta', () => expect(counts(null, 5)).toBe(true));
  it('el que llega pegado no', () => {
    expect(counts(1000, 1000)).toBe(false);
    expect(counts(1000, 1000 + ONCE_MS - 1)).toBe(false);
  });
  it('uno pensado sí', () => expect(counts(1000, 1000 + ONCE_MS)).toBe(true));
  it('si el teléfono atrasó su reloj, no se queda sordo', () => expect(counts(9_000_000, 1000)).toBe(true));
});
