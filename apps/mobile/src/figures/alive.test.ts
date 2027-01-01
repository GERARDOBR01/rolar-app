// Lo que se mueve en los lugares son datos generados (tools/escenas/barrio.mjs): aquí se cuida que quepan y que no le estorben a nadie.
import { describe, expect, it } from 'vitest';

import { alivePaths, REST } from '../lib/alive';
import { unpackFrame } from '../lib/sprite-grid';
import { rowsOf } from '../lib/sprite-rows';

import { ALIVE } from './alive';
import type { Pose } from './index';
import { THING_GRID, THING_SPOTS, THINGS, type Thing } from './keepsakes';
import { SPRITES } from './sprites';

/** De scenes.ts (sus imágenes solo abren en la app): la caja, el piso y el centro del Atleta, a la escala de la cuadrícula. */
const SCALE = THING_GRID / 390;
const TALL = Math.round(400 * SCALE);
const [GROUND, CENTER] = [370 * SCALE, 196 * SCALE];
const POSES: Record<string, Pose[]> = { sotano: ['push', 'pull', 'legs'], hierro: ['push', 'pull', 'legs'], lago: ['rest'], hamaca: ['rest'], tatami: ['bjj'], academia: ['bjj'] };

const patches = Object.entries(ALIVE).flatMap(([place, list]) => list.map((p, k) => ({ name: `${place} ${k}`, place: place as keyof typeof THING_SPOTS, p })));
const spotsOf = (p: (typeof patches)[number]['p']) =>
  p.frames.flatMap((f) => unpackFrame(f).flatMap((row, y) => [...row].flatMap((c, x) => (c === '.' ? [] : [[p.x + x, p.y + y] as const]))));

describe('lo que se mueve en los lugares', () => {
  it('hay neón, costal y agua', () => expect(patches.map((x) => x.place)).toEqual(['sotano', 'sotano', 'lago', 'hamaca']));

  for (const { name, place, p } of patches) {
    it(`${name}: cabe, cada cuadro cambia algo y cada letra tiene color a las cuatro horas`, () => {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x + p.w).toBeLessThanOrEqual(THING_GRID);
      expect(p.y + p.h).toBeLessThanOrEqual(TALL);
      p.frames.forEach((f, k) => {
        const rows = unpackFrame(f);
        expect(rows).toHaveLength(p.h);
        for (const row of rows) expect(row).toHaveLength(p.w);
        expect(alivePaths(p, k + 1).length).toBeGreaterThan(0);
        for (const part of ['noche', 'amanecer', 'dia', 'tarde'] as const)
          for (const c of new Set(rows.join('').replace(/\./g, ''))) expect(p.colors[part][c], `${part} «${c}»`).toMatch(/^#[0-9A-F]{6}$/);
      });
      for (const [frame] of p.steps) expect(frame).toBeLessThanOrEqual(p.frames.length);
    });

    it(`${name}: no pisa al Atleta ni a los recuerdos`, () => {
      const taken = new Set(spotsOf(p).map(([x, y]) => `${x},${y}`));
      for (const pose of POSES[place]!) {
        const s = SPRITES[pose];
        for (const loaded of [false, true])
          for (const k of [0, 1, 2])
            rowsOf(pose, k, 'copete', { loaded, wraps: [] }).forEach((row, y) =>
              [...row].forEach((c, x) => c !== '.' && expect(taken.has(`${Math.round(CENTER - s.w / 2 + x)},${Math.round(GROUND - s.ground + y)}`), `${pose} ${x},${y}`).toBe(false)),
            );
      }
      for (const [thing, [left, base]] of Object.entries(THING_SPOTS[place])) {
        const rows = THINGS[thing as Thing];
        rows.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && expect(taken.has(`${left + x},${base - rows.length + y}`), thing).toBe(false)));
      }
    });

    it(`${name}: menos de tres destellos por segundo, y la mayor parte del tiempo quieto`, () => {
      for (const [, ms] of p.steps) expect(ms).toBeGreaterThanOrEqual(200);
      const all = p.steps.reduce((n, [, ms]) => n + ms, 0);
      let last = 0;
      const turns = p.steps.filter(([f]) => { const on = f !== 0 && last === 0; last = f; return on; }).length;
      expect(turns / (all / 1000)).toBeLessThan(3);
      expect(REST).toBeGreaterThan(all * 2);
    });
  }

  it('pesa menos de 20 KB', () => expect(JSON.stringify(ALIVE).length).toBeLessThan(20_000));
});
