// El color del lugar no se queda para quien entre después en el mismo teléfono.
import { expect, it, vi } from 'vitest';

const saved = new Map<string, unknown>();
vi.mock('react-native', () => ({ StyleSheet: { create: (s: unknown) => s, hairlineWidth: 1 }, useColorScheme: () => 'light' }));
vi.mock('./awake', () => ({ useOnAwake: () => undefined }));
vi.mock('./cache', () => ({
  readCache: (k: string) => (saved.has(k) ? { value: saved.get(k) } : null),
  writeCache: (k: string, v: unknown) => saved.set(k, v),
  clearCache: (k: string) => saved.delete(k),
}));
const { forgetPlace, restorePlace } = await import('./place');
const { currentPlace, DEFAULT_PLACE } = await import('../theme');

it('al abrir, el último lugar; al salir, el de siempre, en la pantalla y en el teléfono', () => {
  saved.set('lugar', 'academia');
  restorePlace();
  expect(currentPlace()).toBe('academia');
  forgetPlace();
  expect(currentPlace()).toBe(DEFAULT_PLACE);
  expect(saved.size).toBe(0);
});
