// Los cuadros de un monito (figures/sprites.ts) vienen comprimidos: aquí se abren y se vuelven trazos, uno por color.

/** Las filas de letras de un cuadro: «3~a» son tres «a»; las filas van separadas por «/». */
export function unpackFrame(frame: string): string[] {
  return frame.split('/').map((row) => row.replace(/(\d+)~(.)/g, (_, n: string, c: string) => c.repeat(Number(n))));
}

/**
 * Un trazo por letra con todos sus pixeles, por tramos de fila: pocas figuras que pintar en vez de miles de cuadritos.
 * `bleed` hace cada tramo un poco más grande, para que no se vean rayitas cuando el pixel no cae entero en la pantalla.
 */
export function framePaths(rows: readonly string[], bleed = 0): { c: string; d: string }[] {
  const paths = new Map<string, string>();
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const c = row[x]!;
      let n = 1;
      while (row[x + n] === c) n++;
      if (c !== '.') paths.set(c, `${paths.get(c) ?? ''}M${x} ${y}h${n + bleed}v${1 + bleed}h${-(n + bleed)}z`);
      x += n;
    }
  });
  return [...paths].map(([c, d]) => ({ c, d }));
}

/** Lo que ocupa el dibujo en su última fila: ahí van los pies, y debajo la sombra. */
export function supportSpan(rows: readonly string[], ground: number): { x: number; w: number } {
  // Los pies no acaban en la misma fila (van en perspectiva): cuentan las últimas cinco.
  let first = Infinity;
  let last = -1;
  for (const row of rows.slice(Math.max(0, ground - 5), ground)) {
    const a = row.search(/[^.]/);
    if (a < 0) continue;
    first = Math.min(first, a);
    last = Math.max(last, row.replace(/\.+$/, '').length - 1);
  }
  return last < 0 ? { x: 0, w: 0 } : { x: first, w: last - first + 1 };
}

/**
 * Qué cuadro va en cada paso del movimiento, y cuánto dura (ms): sube, aguanta tantito, baja y descansa. El primero es la
 * pose quieta.
 */
export function moveSteps(frames: number, { step, top, rest }: { step: number; top: number; rest: number }): { frame: number; ms: number }[] {
  const up = Array.from({ length: frames }, (_, k) => k);
  const down = up.slice(1, -1).reverse();
  return [...up, ...down].map((frame, k) => ({ frame, ms: k === 0 ? rest : frame === frames - 1 ? top : step }));
}
