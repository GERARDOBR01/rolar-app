import { FOCI, STRETCHES, warmupFor } from '@rolar/core';
import { expect, it } from 'vitest';

import { frameAt, MOVES, type Frame, type Move } from './moves';

const points = (f: Frame) => [f.hd, f.s, f.h, ...(f.m ? [f.m] : []), ...f.l, ...f.L, ...f.a, ...f.A];

it('cada dibujo que pide la guía existe', () => {
  for (const s of [...FOCI.flatMap((d) => warmupFor(d)), ...warmupFor('bjj'), ...STRETCHES]) expect(s.art === 'roll' || s.art! in MOVES, s.name).toBe(true);
});

it('ninguna postura se sale de la caja ni pierde un hueso al moverse', () => {
  for (const [id, move] of Object.entries(MOVES) as [string, Move][]) {
    const n = points(move.frames[0]!).length;
    for (const f of move.frames) expect(points(f).length, id).toBe(n);
    for (let ms = 0; ms < 6000; ms += 70) for (const [x, y] of points(frameAt(move, ms))) expect(x > 5 && x < 195 && y > 5 && y < 195, `${id} ${x},${y}`).toBe(true);
  }
});
