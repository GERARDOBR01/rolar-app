// Que todo texto se lea: el contraste mínimo de WCAG AA (4.5) entre cada color de letra y cada fondo donde puede ir.
import { BELTS } from '@rolar/core';
import { describe, expect, it, vi } from 'vitest';

import { cartelColors, loadColors, kindTone, PLACE_IDS, posterSize, spritePalette, themeOf, type Scheme } from './theme';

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

const EACH = PLACE_IDS.flatMap((place) => (['light', 'dark'] as Scheme[]).map((scheme) => ({ place, scheme })));

describe.each(EACH)('contraste en $place, $scheme', ({ place, scheme }) => {
  const { color: p, tone } = themeOf(place, scheme);
  it('cada letra se lee en cada fondo', () => {
    const low = INKS.flatMap((ink) => BACKS.filter((b) => contrast(p[ink], p[b]) < 4.5).map((b) => `${ink} en ${b}: ${contrast(p[ink], p[b]).toFixed(2)}`));
    expect(low).toEqual([]);
  });
  it('el texto se lee también en lo elegido y en lo presionado', () => {
    for (const b of ['thumb', 'fillPressed', 'floatingOn'] as const) expect(contrast(p.text, p[b]), b).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.accent, p.floatingOn), 'la pestaña elegida').toBeGreaterThanOrEqual(4.5);
  });
  it('las barras se distinguen de la fila y de su fondo', () => {
    for (const c of Object.values(loadColors[scheme])) for (const b of ['cell', 'fill'] as const) expect(contrast(c, p[b]), `${c} en ${b}`).toBeGreaterThanOrEqual(3);
  });
  it('la letra se lee sobre el color del lugar, sobre lo que se anota y sobre los botones del cartel', () => {
    const [, r, g, b, a] = /rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/.exec(cartelColors.pill)!.map(Number) as [number, number, number, number, number];
    const pill = (hex: string) => `#${[r, g, b].map((c, i) => Math.round(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * (1 - a) + c * a).toString(16).padStart(2, '0')).join('')}`;
    for (const t of [tone, kindTone('gym', scheme), kindTone('bjj', scheme)]) {
      for (const ink of [p.accentText, cartelColors.paper, cartelColors.soft]) expect(contrast(ink, t.solid), `${ink} en ${t.solid}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.accentText, t.deep), 'el disco con letra').toBeGreaterThanOrEqual(4.5);
      expect(contrast(cartelColors.paper, pill(t.solid)), 'botón del cartel').toBeGreaterThanOrEqual(4.5);
      for (const b of ['bg', 'cell'] as const) expect(contrast(t.text, p[b]), `${t.text} en ${b}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

it('cada cinta tiene los colores de su monito', () => {
  for (const b of BELTS) expect(spritePalette(b).e).toMatch(/^#/);
});

describe('el título del día no se parte', () => {
  // Medidas de la fuente (Archivo expandida, en centésimas): DESCANSO, COMPLETO y ESPALDA con sus letras.
  it.each([['Descanso', 7.11], ['Cuerpo completo', 7.16], ['Jiu jitsu', 4.04], ['Pierna', 4.81], ['Espalda y bíceps', 5.95]])('«%s» cabe en 320, 360 y 390', (title, em) => {
    for (const width of [320, 360, 390]) {
      const { fontSize, letterSpacing } = posterSize(title, width - 40);
      expect(em * fontSize + letterSpacing * 8, `${title} en ${width}`).toBeLessThanOrEqual(width - 40);
      expect(fontSize).toBeGreaterThan(24);
    }
  });
  it('donde ya cabía sigue igual de grande', () => {
    expect(posterSize('Pierna', 350).fontSize).toBe(46);
    expect(posterSize('Descanso', 350).fontSize).toBe(46);
  });
});
