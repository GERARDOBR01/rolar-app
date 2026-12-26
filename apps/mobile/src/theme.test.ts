// Que todo texto se lea: el contraste mínimo de WCAG AA (4.5) entre cada color de letra y cada fondo donde puede ir.
import { BELTS } from '@rolar/core';
import { describe, expect, it, vi } from 'vitest';

import { cartelColors, loadColors, palettes, spritePalette, toneOf, type Scheme } from './theme';

vi.mock('react-native', () => ({ StyleSheet: { create: (s: unknown) => s, hairlineWidth: 1 }, useColorScheme: () => 'light' }));

const light = (hex: string) =>
  [0.2126, 0.7152, 0.0722].reduce((sum, w, i) => {
    const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return sum + w * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  }, 0);
const contrast = (a: string, b: string) => {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

const INKS = ['text', 'muted', 'accent', 'ok', 'warn', 'danger'] as const;
const BACKS = ['bg', 'grouped', 'cell', 'card', 'fill', 'sheet', 'floating', 'button'] as const;

describe.each(['light', 'dark'] as Scheme[])('contraste en %s', (scheme) => {
  const p = palettes[scheme];
  it('cada letra se lee en cada fondo', () => {
    const low = INKS.flatMap((ink) => BACKS.filter((b) => contrast(p[ink], p[b]) < 4.5).map((b) => `${ink} en ${b}: ${contrast(p[ink], p[b]).toFixed(2)}`));
    expect(low).toEqual([]);
  });
  it('el texto principal se lee también en lo elegido y en lo presionado', () => {
    for (const b of ['thumb', 'fillPressed', 'floatingOn'] as const) expect(contrast(p.text, p[b]), b).toBeGreaterThanOrEqual(4.5);
  });
  it('las barras se distinguen de la fila y de su fondo', () => {
    for (const c of Object.values(loadColors[scheme])) for (const b of ['cell', 'fill'] as const) expect(contrast(c, p[b]), `${c} en ${b}`).toBeGreaterThanOrEqual(3);
  });
  it('el blanco sobre el botón principal, y el color del día como letra, a cualquier cercanía del tapete', () => {
    for (let near = 0; near <= 1; near += 0.1) {
      const t = toneOf(near, scheme);
      expect(contrast(p.accentText, t.solid), `botón ${near.toFixed(1)}`).toBeGreaterThanOrEqual(4.5);
      for (const b of ['bg', 'grouped', 'cell'] as const) expect(contrast(t.text, p[b]), `${b} ${near.toFixed(1)}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

it('sobre el cartel, la letra se lee a cualquier cercanía del tapete, también en sus botones', () => {
  const [, r, g, b, a] = /rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/.exec(cartelColors.pill)!.map(Number) as [number, number, number, number, number];
  const pill = (hex: string) => `#${[r, g, b].map((c, i) => Math.round(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * (1 - a) + c * a).toString(16).padStart(2, '0')).join('')}`;
  for (let near = 0; near <= 1; near += 0.1) {
    const { solid } = toneOf(near, 'light');
    for (const ink of [cartelColors.paper, cartelColors.soft]) expect(contrast(ink, solid), `${ink} ${near.toFixed(1)}`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(cartelColors.paper, pill(solid)), `botón ${near.toFixed(1)}`).toBeGreaterThanOrEqual(4.5);
  }
});

it('cada cinta tiene los colores de su monito', () => {
  for (const b of BELTS) expect(spritePalette(b).e).toMatch(/^#/);
});
