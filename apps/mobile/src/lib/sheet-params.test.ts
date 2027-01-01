import type { DayOption } from '@rolar/core';
import { describe, expect, it } from 'vitest';

import { optionOf, sessionParams } from './sheet-params';

const option: DayOption = { kind: 'light', focus: 'legs', whole: true, title: 'Cuerpo completo', reasons: ['x'], grow: true, trim: 'third', matwork: true, size: 4, care: ['legs', 'back'] };

describe('la opción de Hoy en la ruta de Entreno', () => {
  it('va y regresa igual', () => {
    const { title: _t, reasons: _r, ...rest } = option;
    expect(optionOf(sessionParams(option))).toEqual(rest);
    expect(optionOf(sessionParams({ kind: 'train', focus: 'push', title: '', reasons: [], template: 'r1' }))).toEqual({ kind: 'train', focus: 'push', template: 'r1', care: [] });
  });
  it('sin decir qué viene cargado: con día se calcula al abrir; una rutina que abriste tú va como la escribiste', () => {
    expect(optionOf({ focus: 'push', suave: '0' })?.care).toBeUndefined();
    expect(optionOf({ rutina: 'r1', suave: '0' })?.care).toEqual([]);
  });
  it('lo inventado, repetido o doble no rompe nada', () => {
    expect(optionOf({ focus: 'push', cuida: 'legs,legs,cabeza,', n: 'mucho' })).toEqual({ kind: 'train', focus: 'push', care: ['legs'] });
    expect(optionOf({ focus: ['legs', 'push'], cuida: ['back', 'x'] })).toMatchObject({ focus: 'legs', care: ['back'] });
    expect(optionOf({ focus: 'brazo' })).toBeNull();
    expect(optionOf({})).toBeNull();
  });
});
