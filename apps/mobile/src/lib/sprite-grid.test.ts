import { describe, expect, it } from 'vitest';

import { framePaths, moveSteps, supportSpan, unpackFrame } from './sprite-grid';

describe('los cuadros de un monito', () => {
  it('se abren igual que se dibujaron, tramo por tramo', () => {
    expect(unpackFrame('3~.a/2~a12~&#')).toEqual(['...a', 'aa&&&&&&&&&&&&#']);
  });

  it('se vuelven un trazo por color, por tramos de fila', () => {
    expect(framePaths(['.aab', '.a..'])).toEqual([
      { c: 'a', d: 'M1 0h2v1h-2zM1 1h1v1h-1z' },
      { c: 'b', d: 'M3 0h1v1h-1z' },
    ]);
  });

  it('la sombra va de un pie al otro aunque uno esté más atrás', () => {
    expect(supportSpan(['......', '....aa', '.aa...', '......'], 3)).toEqual({ x: 1, w: 5 });
    expect(supportSpan(['...'], 1)).toEqual({ x: 0, w: 0 });
  });

  it('el movimiento sube, aguanta, baja y descansa', () => {
    expect(moveSteps(3, { step: 90, top: 300, rest: 900 })).toEqual([
      { frame: 0, ms: 900 },
      { frame: 1, ms: 90 },
      { frame: 2, ms: 300 },
      { frame: 1, ms: 90 },
    ]);
  });
});
