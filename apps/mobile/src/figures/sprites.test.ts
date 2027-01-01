// Los monitos son datos generados (tools/monito/sprites.mjs): estas pruebas cuidan que la app los pueda pintar.
import { FRESH, type AthleteLook } from '@rolar/core';
import { describe, expect, it, vi } from 'vitest';

import { applyPatch, unpackFrame } from '../lib/sprite-grid';
import { frameCount, pathsOf, rowsOf } from '../lib/sprite-rows';

import { HAIR, HAIR_STYLES } from './hair';
import { LOADED, LOADED_HAIR, WRAPS } from './look';
import { THING_GRID, THING_SPOTS, THINGS } from './keepsakes';

import type { Pose } from './index';
import { SPRITE_LETTERS, SPRITES } from './sprites';

// theme.ts usa React Native para los estilos; aquí solo importan sus colores.
vi.mock('react-native', () => ({ StyleSheet: { create: (s: unknown) => s, hairlineWidth: 1 }, useColorScheme: () => 'light' }));
const { HAIR_TONES, keepsakePalette, SKIN_TONES, spritePalette } = await import('../theme');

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

describe('tu Atleta', () => {
  it('cada peinado va en cada cuadro, del mismo tamaño y sin salirse', () => {
    for (const style of HAIR_STYLES) {
      if (style === 'copete') continue;
      for (const [pose, s] of Object.entries(SPRITES)) {
        const patches = HAIR[style][pose as keyof typeof SPRITES];
        expect(patches, `${style} ${pose}`).toHaveLength(s.frames.length);
        patches.forEach((patch, k) => {
          const before = unpackFrame(s.frames[k]!);
          const rows = applyPatch(before, patch);
          expect(rows).not.toEqual(before);
          expect(rows).toHaveLength(s.h);
          for (const row of rows) expect(row).toMatch(/^\.[^\d~:/]*\.$/);
          expect(new Set(rows.map((r) => r.length))).toEqual(new Set([s.w]));
          expect(rows[0]).toMatch(/^\.+$/);
          // De la cintura para abajo, el mismo de siempre.
          expect(rows.slice(-40)).toEqual(before.slice(-40));
        });
      }
    }
  });

  it('los peinados pesan menos de 100 KB', () => expect(JSON.stringify(HAIR).length).toBeLessThan(100_000));

  it('sin escoger, los colores de siempre; al escoger, solo cambian piel y pelo', () => {
    const plain = spritePalette('blue');
    expect(spritePalette('blue', 'uno', 'ciruela')).toBe(plain);
    const mine = spritePalette('blue', 'cuatro', 'rubio');
    const changed = Object.keys(plain).filter((k) => plain[k] !== mine[k]);
    expect(changed.sort().join('')).toBe([...(SPRITE_LETTERS.skin + SPRITE_LETTERS.hair)].sort().join(''));
    // Pedir otro no ensucia el de antes: en el mismo teléfono puede haber dos cuentas.
    expect(spritePalette('blue')).toEqual(plain);
  });

  it('las doce mezclas dan colores válidos, y la piel se distingue del contorno', () => {
    const light = (hex: string) => [1, 3, 5].reduce((n, i, k) => n + parseInt(hex.slice(i, i + 2), 16) * [0.299, 0.587, 0.114][k]!, 0);
    for (const skin of SKIN_TONES)
      for (const hair of HAIR_TONES) {
        const p = spritePalette('white', skin, hair);
        for (const c of SPRITE_LETTERS.skin + SPRITE_LETTERS.hair) expect(p[c]).toMatch(/^#[0-9A-F]{6}$/i);
        expect(light(p[SPRITE_LETTERS.skin[3]!]!) - light(p.o!)).toBeGreaterThan(50);
      }
  });
});

describe('cómo viene tu Atleta (decisión 0087)', () => {
  const poses = Object.keys(SPRITES) as Pose[];
  const loaded: AthleteLook = { loaded: true, wraps: [] };
  const framesOf = (pose: Pose, bearing: AthleteLook, cut: (typeof HAIR_STYLES)[number] = 'copete') => Array.from({ length: frameCount(pose, bearing) }, (_, k) => rowsOf(pose, k, cut, bearing));
  const head = (rows: readonly string[], letters: string) => rows.findIndex((row) => [...row].some((c) => letters.includes(c)));
  const wrapped = (rows: readonly string[]) => rows.join('').split('').filter((c) => SPRITE_LETTERS.wrap.includes(c)).length;

  for (const pose of poses) {
    const s = SPRITES[pose];
    it(`${pose}, cargado: del mismo tamaño, con aire, en su piso y con color, con cualquier peinado`, () => {
      expect(frameCount(pose, loaded)).toBeGreaterThanOrEqual(2);
      expect(frameCount(pose, loaded)).toBeLessThanOrEqual(3);
      for (const cut of HAIR_STYLES)
        for (const rows of framesOf(pose, loaded, cut)) {
          expect(rows).toHaveLength(s.h);
          expect(rows[0]).toMatch(/^\.+$/);
          expect(rows[s.h - 1]).toMatch(/^\.+$/);
          for (const row of rows) {
            expect(row).toHaveLength(s.w);
            expect(row).toMatch(/^\.[^\d~:/]*\.$/);
          }
          expect(rows[s.ground - 1]).toMatch(/[^.]/);
          for (const row of rows.slice(s.ground)) expect(row).toMatch(/^\.+$/);
          for (const c of new Set(rows.join('').replace(/\./g, ''))) expect(spritePalette('blue')[c], `«${c}»`).toMatch(/^#[0-9A-F]{6}$/i);
        }
    });

    it(`${pose}, cargado: la cabeza va apenas más baja, y cada peinado cambia el dibujo`, () => {
      const drop = head(rowsOf(pose, 0, 'copete', loaded), SPRITE_LETTERS.hair) - head(rowsOf(pose, 0), SPRITE_LETTERS.hair);
      expect(drop).toBeGreaterThanOrEqual(1);
      expect(drop).toBeLessThanOrEqual(6);
      for (const cut of HAIR_STYLES) if (cut !== 'copete') expect(LOADED_HAIR[cut][pose].every(Boolean), cut).toBe(true);
    });

    it(`${pose}: las nueve vendas se ven en cada cuadro, sin salirse del cuerpo`, () => {
      for (const bearing of [FRESH, loaded])
        for (const joint of Object.keys(WRAPS.fresh[pose]) as AthleteLook['wraps']) {
          expect(WRAPS[bearing.loaded ? 'loaded' : 'fresh'][pose][joint]).toHaveLength(frameCount(pose, bearing));
          framesOf(pose, { ...bearing, wraps: [joint] }).forEach((rows, k) => {
            const before = rowsOf(pose, k, 'copete', bearing);
            expect(wrapped(rows), `${joint} ${bearing.loaded ? 'cargado' : 'fresco'} ${k}`).toBeGreaterThanOrEqual(8);
            // La silueta es la misma: la venda solo cambia pixeles que ya eran cuerpo.
            expect(rows.map((r) => r.replace(/[^.]/g, 'x'))).toEqual(before.map((r) => r.replace(/[^.]/g, 'x')));
          });
        }
    });
  }

  it('van las nueve zonas del catálogo', () =>
    expect(Object.keys(WRAPS.fresh.push).sort()).toEqual(['ankle', 'elbow', 'hand', 'hip', 'knee', 'lower_back', 'neck', 'shoulder', 'wrist']));

  it('pintar con venda o cargado en Hoy no cambia un sello', () => {
    const before = JSON.stringify(pathsOf('legs', 0, 0.02, 'chino'));
    pathsOf('legs', 0, 0.02, 'chino', { loaded: false, wraps: ['knee'] });
    pathsOf('legs', 0, 0.02, 'chino', { loaded: true, wraps: ['knee', 'shoulder'] });
    expect(JSON.stringify(pathsOf('legs', 0, 0.02, 'chino'))).toBe(before);
    expect(wrapped(rowsOf('legs', 0, 'chino'))).toBe(0);
    // Y al revés: el que ya se pintó sin venda no se la quita al de Hoy.
    expect(wrapped(rowsOf('legs', 0, 'chino', { loaded: false, wraps: ['knee'] }))).toBeGreaterThan(0);
  });

  it('la venda se distingue de las cuatro pieles, del kimono y de la ropa', () => {
    const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const apart = (a: string, b: string) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]!));
    for (const skin of SKIN_TONES) {
      const p = spritePalette('white', skin);
      for (const other of ['skin', 'gi', 'tank', 'shorts', 'band'] as const) expect(apart(p[SPRITE_LETTERS.wrap[3]!]!, p[SPRITE_LETTERS[other][3]!]!), `${skin} ${other}`).toBeGreaterThan(70);
    }
  });

  it('lo nuevo pesa menos de 90 KB', () => expect(JSON.stringify([LOADED, LOADED_HAIR, WRAPS]).length).toBeLessThan(90_000));
});

describe('los recuerdos', () => {
  it('son parejos, tienen color a cualquier hora y caben en su lugar', () => {
    for (const [name, rows] of Object.entries(THINGS)) {
      expect(new Set(rows.map((r) => r.length)).size, name).toBe(1);
      for (const part of ['amanecer', 'dia', 'tarde', 'noche'] as const)
        for (const c of new Set(rows.join('').replace(/\./g, ''))) expect(keepsakePalette(part)[c], `${name} «${c}»`).toMatch(/^#[0-9A-F]{6}$/i);
    }
    for (const [place, spots] of Object.entries(THING_SPOTS)) {
      expect(spots.gato, place).toBeDefined();
      for (const [name, [x, base]] of Object.entries(spots)) {
        const rows = THINGS[name as keyof typeof THINGS];
        expect(x + rows[0]!.length, `${name} en ${place}`).toBeLessThanOrEqual(THING_GRID);
        expect(base - rows.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('la hora del teléfono sobre el lugar', () => {
  it('se lee en los seis lugares, a cualquier hora', async () => {
    const lum = (hex: string) =>
      [1, 3, 5].reduce((n, i, k) => {
        const v = parseInt(hex.slice(i, i + 2), 16) / 255;
        return n + (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][k]!;
      }, 0);
    // Como texto: las imágenes que abre scenes.ts solo existen en la app.
    const file = './scenes.ts?raw';
    const source = ((await import(file)) as { default: string }).default;
    const lights = [...source.matchAll(/top: '(#[0-9A-F]{6})', dark: (true|false)/g)].map(([, top, dark]) => ({ top: top!, dark: dark === 'true' }));
    expect(lights).toHaveLength(24);
    for (const { top, dark } of lights) expect(dark ? 1.05 / (lum(top) + 0.05) : (lum(top) + 0.05) / 0.05, top).toBeGreaterThan(4.5);
  });
});
