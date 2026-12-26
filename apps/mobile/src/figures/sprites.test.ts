// Los monitos son datos generados (tools/monito/sprites.mjs): estas pruebas cuidan que la app los pueda pintar.
import { describe, expect, it, vi } from 'vitest';

import { unpackFrame } from '../lib/sprite-grid';

import { SPRITE_LETTERS, SPRITES } from './sprites';

// theme.ts usa React Native para los estilos; aquí solo importan sus colores.
vi.mock('react-native', () => ({ StyleSheet: { create: (s: unknown) => s, hairlineWidth: 1 }, useColorScheme: () => 'light' }));
const { spritePalette } = await import('../theme');

const BELTS = ['white', 'blue', 'purple', 'brown', 'black'] as const;

describe('los monitos', () => {
  for (const [pose, s] of Object.entries(SPRITES)) {
    const frames = s.frames.map(unpackFrame);
    describe(pose, () => {
      it('cada cuadro es una cuadrícula pareja del tamaño que dice', () => {
        expect(frames.length).toBeGreaterThan(1);
        for (const rows of frames) {
          expect(rows).toHaveLength(s.h);
          for (const row of rows) expect(row).toHaveLength(s.w);
        }
      });

      it('tiene aire alrededor, para que el contorno no quede cortado', () => {
        for (const rows of frames) {
          expect(rows[0]).toMatch(/^\.+$/);
          expect(rows[s.h - 1]).toMatch(/^\.+$/);
          for (const row of rows) expect(row[0]! + row[s.w - 1]!).toBe('..');
        }
      });

      it('pisa donde dice, y al moverse no se despega ni se hunde', () => {
        for (const rows of frames) {
          expect(rows[s.ground - 1]).toMatch(/[^.]/);
          for (const row of rows.slice(s.ground)) expect(row).toMatch(/^\.+$/);
        }
      });

      it('cada letra tiene color, con cualquier cinta', () => {
        const letters = new Set(frames.flat().join('').replace(/\./g, ''));
        for (const belt of BELTS) for (const c of letters) expect(spritePalette(belt)[c], `«${c}» con cinta ${belt}`).toMatch(/^#[0-9A-F]{6}$/i);
      });
    });
  }

  it('ninguna letra se repite entre materiales, ni es un número (son los conteos)', () => {
    const all = Object.values(SPRITE_LETTERS).join('');
    expect(new Set(all).size).toBe(all.length);
    expect(all).not.toMatch(/[\d.~/]/);
  });

  it('solo el de kimono lleva cinta', () => {
    const belt = new RegExp(`[${SPRITE_LETTERS.belt}]`);
    for (const [pose, s] of Object.entries(SPRITES)) expect(belt.test(s.frames.join('')), pose).toBe(pose === 'bjj');
  });

  it('la cinta cambia con la tuya y lo demás no', () => {
    const blue = spritePalette('blue');
    const black = spritePalette('black');
    expect(blue[SPRITE_LETTERS.belt[3]]).not.toBe(black[SPRITE_LETTERS.belt[3]]);
    expect(blue.a).toBe(black.a);
  });
});
