// Los monitos de Rolar en pixel art (decisión 0029): uno por tipo de día, de frente, con las proporciones de un juego de
// peleas (cabeza, manos y pies grandes). Se dibujan con formas sobre la cuadrícula (pixel.mjs) y se guardan como datos
// en apps/mobile/src/figures/sprites.ts. Los colores los pone la app; la cinta del de kimono es la tuya.
//
//   node tools/monito/sprites.mjs           escribe sprites.ts
//   node tools/monito/sprites.mjs --ver     además, tools/monito/sprites.html para revisarlos en grande
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { and, bone, ell, EMPTY, MATERIALS, mirror, OUTLINE, poly, rect, render } from './pixel.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SALIDA = path.resolve(AQUI, '../../apps/mobile/src/figures/sprites.ts');
const H = 60;
const SKIN_SHADE = MATERIALS.skin[1];

// ── La cabeza, igual en todos ───────────────────────────────────────────────
function head(cx, { band = false } = {}) {
  const parts = [{ mat: 'skin', test: ell(cx, 9.5, 5.8, 6.4), group: 'head' }];
  if (band) {
    parts.push({ mat: 'hair', test: and(ell(cx, 6.8, 6.4, 4.6), (x, y) => y <= 5 || ((x <= cx - 6 || x >= cx + 5) && y <= 8)), group: 'head' });
    parts.push({ mat: 'band', test: and(ell(cx, 9.5, 6.4, 7), (x, y) => y === 6 || y === 7), group: 'head' });
  } else {
    parts.push({
      mat: 'hair',
      test: and(ell(cx, 7.2, 6.6, 5.4), (x, y) => y <= 6 || x <= cx - 6 || x >= cx + 5 || (y <= 7 && (x === cx - 5 || x === cx + 4))),
      group: 'head',
    });
  }
  return parts;
}
/** Ojos, cejas y boca. `firme`: cejas de concentración; `tranquilo`: cejas rectas y media sonrisa. */
function face(cx, mood) {
  const eyes = [[cx - 3, 9], [cx - 3, 10], [cx + 2, 9], [cx + 2, 10]].map(([x, y]) => [x, y, OUTLINE]);
  const brows =
    mood === 'firme'
      ? [[cx - 4, 7], [cx - 3, 8], [cx + 2, 8], [cx + 3, 7]]
      : [[cx - 4, 8], [cx - 3, 8], [cx + 2, 8], [cx + 3, 8]];
  const mouth = mood === 'firme' ? [[cx - 1, 13], [cx, 13]] : [[cx - 2, 13], [cx - 1, 14], [cx, 14], [cx + 1, 13]];
  return [...eyes, ...brows.map(([x, y]) => [x, y, OUTLINE]), ...mouth.map(([x, y]) => [x, y, SKIN_SHADE])];
}
/**
 * Playera sin mangas y short, con el cuello en V. `top`: hombros; `waist`: dónde empieza el short.
 * En V: hombros anchos, cintura angosta y el short apenas más ancho que la cadera (antes era el doble que la cintura
 * y la cadera se veía más grande que todo el cuerpo). Trapecios que bajan del cuello y una franja al lado del short.
 */
function gymBody(cx, { top = 18, waist = 32, hem = 44, chest = 12 } = {}) {
  const hip = 8.5;
  const shorts = poly([[cx - hip, waist], [cx + hip, waist], [cx + hip + 1.5, hem], [cx + 1, hem], [cx, hem - 3], [cx - 1, hem], [cx - hip - 1.5, hem]]);
  return [
    { mat: 'shorts', test: shorts, group: 'shorts' },
    { mat: 'band', test: and(shorts, (x, y) => (x === Math.floor(cx - hip - 0.5 + ((y - waist) * 1.5) / (hem - waist)) + 1 || x === Math.ceil(cx + hip - 0.5 + ((y - waist) * 1.5) / (hem - waist)) - 1) && y > waist), group: 'shorts', noLine: true },
    { mat: 'skin', test: poly([[cx - 2, 13], [cx + 2, 13], [cx + 6, top], [cx - 6, top]]), group: 'neck' },
    { mat: 'skin', test: poly([[cx - chest, top + 1], [cx - chest + 3, top - 1], [cx + chest - 3, top - 1], [cx + chest, top + 1], [cx + 7.5, waist + 1], [cx - 7.5, waist + 1]]), group: 'torso' },
    { mat: 'tank', test: poly([[cx - 6, top - 1], [cx - 3, top - 1], [cx, top + 4], [cx + 3, top - 1], [cx + 6, top - 1], [cx + 7.5, waist + 1], [cx - 7.5, waist + 1]]), group: 'tank', noLine: true },
  ];
}

/** Una pierna con muslo y pantorrilla: de la cadera a la rodilla y de la rodilla al tobillo. */
const leg = (hip, knee, ankle, thigh = 8.5) => (x, y) => bone(hip, knee, thigh, 6.5)(x, y) || bone(knee, ankle, 6.5, 4.6)(x, y) || ell(knee[0] + (ankle[0] - knee[0]) * 0.3, knee[1] + (ankle[1] - knee[1]) * 0.3, 3.6, 3)(x, y);
/** Un tenis: el zapato y su suela. */
const shoe = (cx, cy) => [
  { mat: 'shoe', test: and(ell(cx, cy, 4.8, 2.8), (x, y) => y < Math.round(cy) + 1), group: 'foot' },
  { mat: 'band', test: and(ell(cx, cy, 4.8, 2.8), (x, y) => y >= Math.round(cy) + 1), group: 'foot', noLine: true, noHi: true },
];
const pair = (w, part) => [part, { ...part, test: mirror(w, part.test), group: part.group ? `${part.group}-r` : undefined }];

// ── Jiu jitsu: el de kimono en guardia ──────────────────────────────────────
function bjj() {
  const w = 40, cx = 20;
  const lapel = [];
  for (let y = 25; y <= 30; y++) lapel.push([Math.round(17 + (y - 18) * 0.25), y, MATERIALS.gi[1]], [Math.round(22 - (y - 18) * 0.25), y, MATERIALS.gi[1]]);
  const parts = [
    ...pair(w, { mat: 'gi', test: giLeg, group: 'leg' }),
    { mat: 'skin', test: rect(18, 13, 21, 18), group: 'neck' },
    { mat: 'gi', test: poly([[10, 18], [30, 18], [28, 31], [29, 40], [11, 40], [12, 31]]), group: 'torso' },
    { mat: 'skin', test: poly([[17.5, 18], [22.5, 18], [20, 25]]), group: 'chest', noLine: true },
    { mat: 'belt', test: (x, y) => rect(11, 31, 28, 33)(x, y) || bone([19, 33], [16.5, 39], 2.2)(x, y) || bone([21, 33], [23, 39], 2.2)(x, y), group: 'belt' },
    ...pair(w, { mat: 'gi', test: (x, y) => bone([11, 20], [7, 29], 7.5, 6.5)(x, y) || bone([7, 29], [12.5, 22], 6.5, 5.5)(x, y), group: 'arm' }),
    ...pair(w, { mat: 'skin', test: ell(13.5, 19.5, 3.3, 3.6), group: 'hand' }),
    ...head(cx),
  ];
  return giFeet(w, render(w, H, parts, [...lapel, ...face(cx, 'firme')]));
}

/**
 * La pierna del pantalón del kimono (la izquierda; la derecha es su espejo). Un tubo que se angosta parejo: 11 pixeles
 * con contorno en las filas 41 a 44, 10 en las 45 a 48 y 9 de la 49 a la 54, y se corre un pixel hacia afuera cada
 * cuatro filas (MONITOS.md, secciones 5 y 9). Empieza bajo el torso para que la cintura quede cerrada.
 */
const GI_LEG = [[41, 44, 9, 17], [45, 48, 8, 15], [49, 54, 7, 13]];
const giLeg = (x, y) => GI_LEG.some(([y0, y1, x0, x1]) => y >= y0 && y <= y1 && x >= x0 && x <= x1);
/**
 * El dobladillo y los pies, puestos a mano sobre lo que pintó el motor: el dobladillo es una fila de sombra recta
 * (fila 54) y el pie, de piel, va de la 55 a la 57 con la planta plana y la punta un poco hacia afuera. La luz no se
 * espeja: el brillo va a la izquierda y la sombra a la derecha en los dos pies.
 */
function giFeet(w, rows) {
  const out = rows.map((r) => [...r]);
  const put = (x, y, c) => { out[y][x] = c; };
  // Columnas de cada fila del pie izquierdo (de piel, sin contorno); el derecho es su espejo.
  const FOOT = { 55: [6, 13], 56: [4, 14], 57: [4, 14] };
  for (const side of [0, 1]) {
    const X = (x) => (side ? w - 1 - x : x);
    const span = ([a, b]) => { const xs = [X(a), X(b)].sort((m, n) => m - n); return xs; };
    // El pantalón con la luz pareja en cada fila: brillo a la izquierda, dos de sombra a la derecha.
    for (const [y0, y1, a, b] of GI_LEG) {
      const [x0, x1] = span([a, b]);
      const [base, shade, hi] = MATERIALS.gi;
      for (let y = Math.max(y0, 41); y <= Math.min(y1, 53); y++) for (let x = x0; x <= x1; x++) put(x, y, x === x0 ? hi : x >= x1 - 1 ? shade : base);
    }
    // Dobladillo: sombra del kimono entre los contornos de la pierna.
    const [h0, h1] = span([7, 13]);
    for (let x = h0; x <= h1; x++) put(x, 54, MATERIALS.gi[1]);
    for (let y = 55; y <= 58; y++) for (let x = Math.min(X(2), X(16)); x <= Math.max(X(2), X(16)); x++) put(x, y, EMPTY);
    for (const [yy, ab] of Object.entries(FOOT)) {
      const y = Number(yy), [x0, x1] = span(ab);
      put(x0 - 1, y, OUTLINE);
      put(x1 + 1, y, OUTLINE);
      for (let x = x0; x <= x1; x++) {
        const [base, shade, hi] = MATERIALS.skin;
        put(x, y, y === 57 || x >= x1 - 1 ? shade : x === x0 ? hi : base);
      }
    }
    // Arriba del empeine, donde el pie sale del pantalón, y la planta.
    const [t0, t1] = span([4, 5]);
    for (let x = t0; x <= t1; x++) put(x, 55, OUTLINE);
    const [s0, s1] = span([4, 14]);
    for (let x = s0; x <= s1; x++) put(x, 58, OUTLINE);
  }
  return out.map((r) => r.join(''));
}

// ── Empuje: press con mancuernas sobre la cabeza ────────────────────────────
function push() {
  const w = 52, cx = 26, d = 2; // d: todo se corre 2 a la derecha respecto al boceto de 48
  const dumbbell = (fx) => ({
    mat: 'iron',
    test: (x, y) => rect(fx - 7, 4, fx - 5, 13)(x, y) || rect(fx + 5, 4, fx + 7, 13)(x, y) || bone([fx - 5, 8.5], [fx + 5, 8.5], 2.4)(x, y),
    group: 'iron',
  });
  const parts = [
    ...shoe(16.5 + d, 55).flatMap((p) => pair(w, p)),
    ...pair(w, { mat: 'skin', test: leg([20 + d, 41], [18.5 + d, 47], [17.5 + d, 53]), group: 'leg' }),
    ...gymBody(cx, { chest: 12 }),
    { mat: 'band', test: rect(cx - 8, 31, cx + 7, 33), group: 'belt' },
    dumbbell(7.5 + d),
    { ...dumbbell(7.5 + d), test: mirror(w, dumbbell(7.5 + d).test), group: 'iron-r' },
    ...pair(w, { mat: 'skin', test: (x, y) => bone([13 + d, 20], [4.5 + d, 21], 9, 7)(x, y) || bone([4.5 + d, 21], [6.5 + d, 10], 7.5, 6.5)(x, y), group: 'arm' }),
    ...pair(w, { mat: 'skin', test: ell(7.5 + d, 8.5, 3.6, 3.6), group: 'fist' }),
    ...head(cx, { band: true }),
  ];
  return render(w, H, parts, face(cx, 'firme'));
}

// ── Jalón: colgado de la barra ──────────────────────────────────────────────
function pull() {
  const w = 46, cx = 23;
  const parts = [
    { mat: 'iron', test: (x, y) => rect(2, 4, w - 3, 6)(x, y), group: 'bar' },
    ...shoe(cx - 4.5, 55).flatMap((p) => pair(w, { ...p, test: and(p.test, ell(cx - 4.5, 55, 3.8, 2.8)) })),
    ...pair(w, { mat: 'skin', test: leg([cx - 5, 44], [cx - 4.8, 49], [cx - 4.5, 54], 7.5), group: 'leg' }),
    ...gymBody(cx, { top: 21, waist: 34, hem: 45, chest: 11 }),
    ...pair(w, { mat: 'skin', test: (x, y) => bone([cx - 10, 23], [cx - 12, 13], 8.5, 7)(x, y) || bone([cx - 12, 13], [cx - 11, 5.5], 7, 6)(x, y), group: 'arm' }),
    ...pair(w, { mat: 'skin', test: ell(cx - 10.5, 5.5, 3.4, 3.2), group: 'fist' }),
    ...head(cx, { band: true }).map((p) => ({ ...p, test: ((t) => (x, y) => t(x, y - 4))(p.test) })),
  ];
  return render(w, H, parts, face(cx, 'firme').map(([x, y, c]) => [x, y + 4, c]));
}

// ── Pierna: sentadilla con la barra en la espalda ───────────────────────────
function legs() {
  const w = 62, cx = 31;
  const parts = [
    { mat: 'iron', test: (x, y) => rect(2, 13, 6, 27)(x, y) || rect(w - 7, 13, w - 3, 27)(x, y) || rect(7, 15, 8, 25)(x, y) || rect(w - 9, 15, w - 8, 25)(x, y), group: 'plates' },
    { mat: 'iron', test: rect(6, 19, w - 7, 21), group: 'bar' },
    ...shoe(cx - 13, 55).flatMap((p) => pair(w, p)),
    ...pair(w, { mat: 'skin', test: (x, y) => bone([cx - 6, 38], [cx - 14, 45], 9, 7.5)(x, y) || bone([cx - 14, 45], [cx - 13, 54], 7, 4.8)(x, y) || ell(cx - 14.2, 48, 3.8, 3)(x, y), group: 'leg' }),
    { mat: 'shorts', test: poly([[cx - 9, 31], [cx + 9, 31], [cx + 12, 40], [cx + 2, 40], [cx, 37], [cx - 2, 40], [cx - 12, 40]]), group: 'shorts' },
    { mat: 'skin', test: rect(cx - 2, 13, cx + 1, 18), group: 'neck' },
    { mat: 'skin', test: poly([[cx - 12, 19], [cx - 9, 17], [cx + 9, 17], [cx + 12, 19], [cx + 7.5, 32], [cx - 7.5, 32]]), group: 'torso' },
    { mat: 'tank', test: poly([[cx - 6, 18], [cx - 3, 18], [cx, 22], [cx + 3, 18], [cx + 6, 18], [cx + 8, 32], [cx - 8, 32]]), group: 'tank', noLine: true },
    ...pair(w, { mat: 'skin', test: (x, y) => bone([cx - 11, 21], [cx - 16, 29], 8, 7)(x, y) || bone([cx - 16, 29], [cx - 14, 21], 6.5, 6)(x, y), group: 'arm' }),
    ...pair(w, { mat: 'skin', test: ell(cx - 14, 20, 3.4, 3.4), group: 'fist' }),
    ...head(cx, { band: true }),
  ];
  return render(w, H, parts, face(cx, 'firme'));
}

// ── Descanso: toalla al cuello y su botella ─────────────────────────────────
function rest() {
  const w = 42, cx = 21;
  const parts = [
    ...shoe(cx - 5.5, 55).flatMap((p) => pair(w, p)),
    ...pair(w, { mat: 'skin', test: leg([cx - 4.5, 42], [cx - 4.8, 48], [cx - 5, 54], 7.5), group: 'leg' }),
    ...gymBody(cx, { chest: 11 }),
    { mat: 'skin', test: (x, y) => bone([cx - 10, 20], [cx - 12, 30], 8, 6.5)(x, y) || bone([cx - 12, 30], [cx - 11, 38], 6.5, 5.5)(x, y), group: 'arm-l' },
    { mat: 'skin', test: ell(cx - 11, 39.5, 3.3, 3.3), group: 'arm-l' },
    { mat: 'skin', test: (x, y) => bone([cx + 10, 20], [cx + 12, 30], 8, 6.5)(x, y) || bone([cx + 12, 30], [cx + 11, 37], 6.5, 5.5)(x, y), group: 'arm-r' },
    { mat: 'band', test: (x, y) => rect(cx + 9, 33, cx + 14, 45)(x, y) || rect(cx + 10, 31, cx + 13, 32)(x, y), group: 'bottle' },
    { mat: 'skin', test: ell(cx + 11.5, 37, 3.4, 3.2), group: 'arm-r' },
    // La toalla: rodea el cuello y cae corta y ancha sobre el pecho, con una franja.
    { mat: 'gi', test: (x, y) => bone([cx - 6, 17], [cx - 6, 25], 5, 5)(x, y) || bone([cx + 5, 17], [cx + 5, 25], 5, 5)(x, y) || bone([cx - 6, 16.5], [cx + 5, 16.5], 4.4)(x, y), group: 'towel' },
    { mat: 'band', test: (x, y) => y === 23 && (bone([cx - 6, 17], [cx - 6, 25], 5, 5)(x, y) || bone([cx + 5, 17], [cx + 5, 25], 5, 5)(x, y)), group: 'towel' },
    ...head(cx),
  ];
  return render(w, H, parts, face(cx, 'tranquilo'));
}

export const SPRITES = { push: push(), pull: pull(), legs: legs(), rest: rest(), bjj: bjj() };

/** Los colores para revisar fuera de la app (la app usa los de theme.ts). */
export const PREVIEW_COLORS = { o: '#24173F', a: '#F2A27C', A: '#C9725A', b: '#FFC9A8', h: '#2A1E5C', H: '#1C1240', i: '#4B3A8C', g: '#FFFFFF', G: '#C8C0EA', f: '#FFFFFF', e: '#1F5FD0', E: '#123D8F', d: '#4F86E8', t: '#4B2FD1', T: '#33208F', u: '#6E56E8', s: '#2A1E5C', S: '#1A1240', r: '#41327E', w: '#FFFFFF', W: '#C8C0EA', v: '#FFFFFF', n: '#FF5A36', N: '#C23E22', m: '#FF8A6A', p: '#5B5670', P: '#3A3550', q: '#8E89A8' };

/** Un monito como SVG de pixeles, para las vistas previas. */
export const spriteSvg = (rows, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" shape-rendering="crispEdges">${rows.map((r, yy) => [...r].map((c, xx) => (c === EMPTY ? '' : `<rect x="${xx}" y="${yy}" width="1" height="1" fill="${PREVIEW_COLORS[c]}"/>`)).join('')).join('')}</g>`;

const main = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

// ── Escribir los datos ──────────────────────────────────────────────────────
function write() {
const ground = (rows) => rows.length - [...rows].reverse().findIndex((r) => r.replace(/\./g, ''));
const body = Object.entries(SPRITES)
  .map(([pose, rows]) => `  ${pose}: {\n    w: ${rows[0].length},\n    h: ${rows.length},\n    ground: ${ground(rows)},\n    rows: [\n${rows.map((r) => `      '${r}',`).join('\n')}\n    ],\n  },`)
  .join('\n');
const letters = Object.entries(MATERIALS).map(([m, [b, s, h]]) => `${m}: ${b} ${s} ${h}`).join(' · ');
fs.writeFileSync(
  SALIDA,
  `// Generado por tools/monito/sprites.mjs: no se edita a mano (decisión 0029).
// Los monitos en pixel art: una cuadrícula de letras por pose. «${EMPTY}» es vacío y «${OUTLINE}» el contorno; cada material
// tiene tres letras (base, sombra, brillo): ${letters}. Los colores los pone \`spritePalette\` en theme.ts.
import type { Pose } from './index';

export interface Sprite {
  w: number;
  h: number;
  /** La fila donde el monito pisa el piso (la de abajo de su contorno, más uno). */
  ground: number;
  rows: readonly string[];
}

export const SPRITES: Record<Pose, Sprite> = {
${body}
};
`,
);
console.log('sprites.ts', Object.entries(SPRITES).map(([p, r]) => `${p} ${r[0].length}×${r.length}`).join(', '));
}

if (main) {
  write();
  if (process.argv.includes('--ver')) {
    const svg = (rows, s) => `<svg width="${rows[0].length * s}" height="${rows.length * s}">${spriteSvg(rows, 0, 0, s)}</svg>`;
    const all = Object.values(SPRITES);
    fs.writeFileSync(path.join(AQUI, 'sprites.html'), `<!doctype html><body style="margin:0;padding:24px;background:#F2EADB;display:flex;flex-wrap:wrap;gap:36px;align-items:flex-end">${all.map((r) => svg(r, 7)).join('')}<div style="width:100%"></div>${all.map((r) => svg(r, 2)).join('')}</body>`);
  }
}
