// Tu Atleta se queda en el teléfono y no toca lo que viaja con la cuenta.
import { describe, expect, it, vi } from 'vitest';

import { cloudPart } from './prefs-cloud';

const saved = new Map<string, unknown>();
vi.mock('react-native', () => ({ StyleSheet: { create: (s: unknown) => s, hairlineWidth: 1 }, useColorScheme: () => 'light' }));
vi.mock('./session', () => ({ useSession: () => ({ session: null }) }));
vi.mock('./cache', () => ({ useSaved: () => null, writeCache: (k: string, v: unknown) => saved.set(k, v) }));
const { buddyKey, DEFAULT_BUDDY, saveBuddy, toBuddy } = await import('./buddy');

describe('tu Atleta', () => {
  it('sin escoger, o con algo que no se conoce, el de siempre', () => {
    expect(toBuddy(null)).toEqual(DEFAULT_BUDDY);
    expect(toBuddy('x')).toEqual(DEFAULT_BUDDY);
    expect(toBuddy({ skin: 'nueve', hair: 'negro' })).toEqual({ ...DEFAULT_BUDDY, hair: 'negro' });
  });
  it('va por cuenta, en su propia llave, y al borrar la cuenta se borra con lo demás', () => {
    saveBuddy('a', { ...DEFAULT_BUDDY, hair: 'rubio' });
    // Solo esa llave: ni la de la otra cuenta ni la de las preferencias (`prefs:a`), que llevan la hora de lo guardado.
    expect([...saved.keys()]).toEqual([buddyKey('a')]);
    // `forgetCache` borra lo que termina en «:<id>».
    expect(buddyKey('a')).toMatch(/:a$/);
  });
  it('no viaja con las preferencias de la cuenta', () => {
    expect(cloudPart({ ...DEFAULT_BUDDY, belt: 'blue' } as never)).toEqual({ belt: 'blue' });
  });
});
