import { beforeEach, expect, it, vi } from 'vitest';

import { askStatusBar } from './status-bar';

const set = vi.hoisted(() => vi.fn());
vi.mock('expo-status-bar', () => ({ setStatusBarStyle: set }));
vi.mock('expo-router', () => ({ useFocusEffect: () => {} }));

beforeEach(() => set.mockClear());

it('al abrir una pantalla encima, la que se va no borra la hora de la que llega', () => {
  const hoy = askStatusBar('dark');
  const entreno = askStatusBar('light');
  hoy();
  expect(set).toHaveBeenLastCalledWith('light');
  const regreso = askStatusBar('dark');
  entreno();
  expect(set).toHaveBeenLastCalledWith('dark');
  regreso();
  expect(set).toHaveBeenLastCalledWith('auto');
});
