// Viste de Barrio los lugares de Rolar (decisión 0079): toma cada cuarto pintado por build.mjs (tools/escenas/base), lo baja a
// una cuadrícula de pixeles con los colores de Barrio y le pone la luz de cada parte del día. Escribe las imágenes de la app
// (apps/mobile/assets/escenas), apps/mobile/src/figures/scenes.ts y los pedacitos que se mueven (figures/alive.ts). Tarda segundos.
//
//   node tools/escenas/barrio.mjs
//   node tools/escenas/barrio.mjs --ver    además, tools/escenas/barrio.html con todos
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const sharp = createRequire(import.meta.url)('sharp');
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '../..');
const BASE = path.join(AQUI, 'base');
const ASSETS = path.join(RAIZ, 'apps/mobile/assets/escenas');
const DATOS = path.join(RAIZ, 'apps/mobile/src/figures/scenes.ts');

/** La caja donde la app pinta un lugar, en puntos, y los pixeles del dibujo a lo ancho: los mismos que mide uno del Atleta. */
const BOX = { width: 390, height: 400 };
const W = 230;
const PUNTO = BOX.width / W;
const H = Math.round(BOX.height / PUNTO);
/** Cada pixel se guarda de 6 × 6: así el teléfono los achica, y no los vuelve borrosos al agrandarlos. */
const GRANDE = 6;

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const PALETA = [
  // Ciruela, ladrillo, naranja, mostaza y crema.
  '#1B1026', '#241430', '#2E1836', '#3C1C3C', '#4A2140', '#5C2744', '#6E2C46', '#823248', '#97384A', '#AC4146', '#C24A40',
  '#D5573E', '#E8643C', '#F4774A', '#FF8A4C', '#FF9F55', '#FFB35E', '#FFC674', '#FFD98A', '#FFE5B2', '#FFF1D8', '#FFFAEE',
  // Verdes del tapete.
  '#0C3C44', '#0E4C50', '#0F5C5C', '#117070', '#128479', '#279C8A', '#3CB49C', '#68C8AE', '#94DCC0',
  // Maderas, piedras y plantas.
  '#5C4038', '#73503E', '#8A5C44', '#A27050', '#B98258', '#CB996A', '#DDB07C', '#3A2C48', '#4C3A58', '#5E4A68', '#7C6478', '#9C8088', '#1F4A3C', '#2E6A4A',
].map(rgb);
const TRAMA = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// En pixeles del dibujo. `lamps`: dónde alumbra algo al caer la tarde (x, y, radio). `dark`: lo que se apaga de noche. `neon`: el letrero prendido (x, y, ancho, alto).
// `sun`: por dónde entra el sol.
const LUGARES = [
  { id: 'academia', kind: 'bjj', name: 'Academia', window: [95, 70, 48, 64] },
  { id: 'tatami', kind: 'bjj', name: 'Tatami', lamps: [[44, 81, 46], [145, 66, 38], [189, 70, 46]], sun: [112, 99, 23] },
  { id: 'hierro', kind: 'gym', name: 'Hierro', lamps: [[116, 52, 60], [38, 80, 44], [193, 80, 44]] },
  { id: 'sotano', kind: 'gym', name: 'Sótano', lamps: [[116, 62, 64]], neon: [82, 90, 40, 34] },
  { id: 'lago', kind: 'rest', name: 'Lago', lamps: [[159, 152, 30], [200, 150, 34]] },
  { id: 'hamaca', kind: 'rest', name: 'Hamaca' },
];
/** El agua: renglones que se corren un pixel, unos a un lado y otros al otro. */
const OLAS = [(x, y) => [x + [0, 1, 0, -1][y % 4], y], (x, y) => [x + [1, 0, -1, 0][y % 4], y]];
/** El neón que falla: los tubos de una letra bajan a naranja. */
const FALLA = { '#FFE5B2': '#D5573E', '#FFF1D8': '#D5573E', '#FFFAEE': '#D5573E', '#FFD98A': '#D5573E' };
/**
 * Lo que se mueve en un lugar (decisión 0087): un rectángulo del dibujo (x, y, ancho, alto) lejos del Atleta y de los recuerdos, y de dónde toma
 * cada pixel en cada cuadro (`de`) o qué color se apaga (`apaga`). `pasos`: [cuadro, ms], y 0 es como está pintado. Ningún cuadro dura menos de
 * 200 ms: nunca hay tres destellos en un segundo.
 */
const VIVO = {
  sotano: [
    // La última letra de «UNA», hasta donde llega la barra de dominadas.
    { rect: [108, 95, 12, 10], apaga: [FALLA], pasos: [[1, 220], [0, 900], [1, 260]] },
    // El costal cuelga de arriba: de la primera correa para abajo se va un pixel, y regresa.
    { rect: [36, 110, 30, 58], de: [(x, y) => [x - (y > 120 ? 1 : 0), y], (x, y) => [x + (y > 120 ? 1 : 0), y]], pasos: [[1, 420], [0, 300], [2, 420], [0, 300], [1, 420]] },
  ],
  lago: [{ rect: [1, 172, 30, 22], de: OLAS, pasos: [[1, 520], [2, 520], [1, 520], [2, 520]] }],
  hamaca: [{ rect: [154, 152, 40, 20], de: OLAS, pasos: [[1, 480], [2, 480], [1, 480], [2, 480]] }],
};
const SUELO = { ground: 370, x: 196 };
const SOL = { size: 300, ground: 236, x: 150 };

/** La luz de cada parte del día (`partOfDay`, en packages/core): un tono que se multiplica sobre el cuarto. */
const LUZ = { noche: '#8D88BE', amanecer: '#FFDFC9', dia: '#FFFFFF', tarde: '#FFC79E' };
const PRENDIDO = new Set(['noche', 'tarde']);
const LAMPARA = rgb('#FFD98A');
const NOCHE_AFUERA = rgb('#4A4C86');
const SOL_ENTRA = rgb('#FFE5B2');

/** El cuarto, en pixeles y con los colores de Barrio. */
async function pixeles(id, w, h) {
  const d = await sharp(path.join(BASE, `${id}.webp`)).resize(w, h, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer();
  // El estandarte de la academia, sin letras: cada punto toma el rojo de la orilla de su renglón.
  if (id === 'academia') for (let y = 64; y < 82; y++) for (let x = 172; x < 201; x++) for (let c = 0; c < 3; c++) d[(y * w + x) * 3 + c] = d[(y * w + 170) * 3 + c];
  const out = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3, [r, g, b] = [d[i], d[i + 1], d[i + 2]];
      // Lo morado se vuelve cálido; un poco de contraste y la trama de 4 × 4 entre dos tonos.
      const morado = Math.max(0, b - Math.max(g, r * 0.6)) / 255, trama = (TRAMA[(y % 4) * 4 + (x % 4)] / 15 - 0.5) * 7;
      const f = (v) => (v - 128) * 1.1 + 128 + trama;
      const c = [f(r + morado * 86), f(g + morado * 30), f(b - morado * 165)];
      let best = PALETA[0], cerca = Infinity;
      for (const p of PALETA) {
        const lejos = 0.35 * (p[0] - c[0]) ** 2 + 0.5 * (p[1] - c[1]) ** 2 + 0.15 * (p[2] - c[2]) ** 2;
        if (lejos < cerca) [best, cerca] = [p, lejos];
      }
      out.set(best, i);
    }
  return out;
}

/** El mismo cuarto a una hora. */
function aLaHora(base, lugar, parte) {
  const out = Buffer.from(base), tono = rgb(LUZ[parte]);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      const v = lugar.window;
      const afuera = parte === 'noche' && v && x >= v[0] && x < v[0] + v[2] && y >= v[1] && y < v[1] + v[3];
      const s = lugar.sun, sol = s && parte !== 'noche' && Math.hypot(x - s[0], y - s[1]) <= s[2];
      // Lo que alumbra (focos, faroles y el neón) no se apaga con el cuarto.
      const n0 = lugar.neon, claro = Math.max(base[i], base[i + 1]) > 200;
      const prendido = PRENDIDO.has(parte) && claro && ((n0 && x >= n0[0] && x < n0[0] + n0[2] && y >= n0[1] && y < n0[1] + n0[3]) || (lugar.lamps ?? []).some(([lx, ly, r]) => Math.hypot(x - lx, y - ly) < r * 0.35));
      if (prendido) continue;
      for (let c = 0; c < 3; c++) {
        let n = (base[i + c] * tono[c]) / 255;
        if (afuera) n = (n * NOCHE_AFUERA[c]) / 255;
        if (sol) n += 0.75 * (255 - n) * (SOL_ENTRA[c] / 255);
        if (PRENDIDO.has(parte)) for (const [lx, ly, r] of lugar.lamps ?? []) {
          // En seis pasos con trama: que la luz también sea de pixeles, sin que se vean anillos.
          const a = 0.4 * Math.max(0, Math.floor((1 - Math.hypot(x - lx, y - ly) / r) * 6 + TRAMA[(y % 4) * 4 + (x % 4)] / 16) / 6);
          n += (LAMPARA[c] - n) * a;
        }
        out[i + c] = Math.round(n);
      }
    }
  return out;
}

const guardar = (d, w, h) =>
  sharp(d, { raw: { width: w, height: h, channels: 3 } }).resize(w * GRANDE, h * GRANDE, { kernel: 'nearest' }).webp({ lossless: true, effort: 6 }).toBuffer();
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
/** El promedio de un rectángulo. */
function promedio(d, w, x1, y1) {
  const sum = [0, 0, 0];
  for (let y = 0; y < y1; y++) for (let x = 0; x < x1; x++) for (let c = 0; c < 3; c++) sum[c] += d[(y * w + x) * 3 + c];
  return sum.map((v) => v / (x1 * y1));
}
const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
/** Si sobre ese color se lee más el papel que la tinta. */
const oscuro = (c) => 1.05 / (lum(c) + 0.05) > (lum(c) + 0.05) / 0.05;

const LETRAS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ()[]{}<>=+*!?@#$%&-_;,|^';
const juntar = (fila) => fila.replace(/(.)\1{2,}/g, (run, c) => `${run.length}~${c}`.length < run.length ? `${run.length}~${c}` : run);
/** Un pedacito: por cuadro, solo los pixeles que cambian; cada letra es un color en cada hora. */
function pedacito(v, base, horas) {
  const [x0, y0, w, h] = v.rect, colores = new Map();
  const at = (d, x, y) => hex([0, 1, 2].map((c) => d[(y * W + x) * 3 + c]));
  const dentro = (x, y) => x >= x0 && x < x0 + w && y >= y0 && y < y0 + h;
  const cuadros = (v.de ?? v.apaga).map((f) => {
    const filas = [];
    for (let y = y0; y < y0 + h; y++) {
      let fila = '';
      for (let x = x0; x < x0 + w; x++) {
        const nuevo = horas.map((d) => {
          if (!v.de) return f[at(base, x, y)] ?? at(d, x, y);
          const [sx, sy] = f(x, y);
          return dentro(sx, sy) ? at(d, sx, sy) : at(d, x, y);
        });
        if (nuevo.every((c, k) => c === at(horas[k], x, y))) { fila += '.'; continue; }
        const llave = nuevo.join();
        if (!colores.has(llave)) colores.set(llave, LETRAS[colores.size] ?? (() => { throw new Error(`Demasiados colores en ${v.rect}`); })());
        fila += colores.get(llave);
      }
      filas.push(juntar(fila));
    }
    return filas.join('/');
  });
  const partes = Object.keys(LUZ).map((p, k) => `${p}: { ${[...colores].map(([llave, c]) => `${/[a-zA-Z]/.test(c) ? c : `'${c}'`}: '${llave.split(',')[k]}'`).join(', ')} }`);
  return `    {\n      x: ${x0}, y: ${y0}, w: ${w}, h: ${h},\n      steps: ${JSON.stringify(v.pasos)},\n      frames: [\n${cuadros.map((c) => `        '${c}',`).join('\n')}\n      ],\n      colors: {\n${partes.map((p) => `        ${p},`).join('\n')}\n      },\n    },`;
}

fs.rmSync(ASSETS, { recursive: true, force: true });
fs.mkdirSync(ASSETS, { recursive: true });
const filas = [], ver = [], vivos = [];
let peso = 0;
for (const l of LUGARES) {
  const base = await pixeles(l.id, W, H), horas = [], dibujos = [];
  for (const parte of Object.keys(LUZ)) {
    const d = aLaHora(base, l, parte), archivo = `${l.id}-${parte}.webp`, img = await guardar(d, W, H);
    dibujos.push(d);
    fs.writeFileSync(path.join(ASSETS, archivo), img);
    peso += img.length;
    ver.push(archivo);
    // La franja de la hora se pinta de `top`: si la hora va clara u oscura sale de ese mismo color.
    const top = promedio(d, W, W, 1);
    horas.push(`      ${parte}: { top: '${hex(top)}', dark: ${oscuro(top)}, image: require('../../assets/escenas/${archivo}') },`);
  }
  if (VIVO[l.id]) vivos.push(`  ${l.id}: [\n${VIVO[l.id].map((v) => pedacito(v, base, dibujos)).join('\n')}\n  ],`);
  filas.push(`  {\n    id: '${l.id}', kind: '${l.kind}', name: '${l.name}', ground: ${SUELO.ground}, x: ${SUELO.x},\n    at: {\n${horas.join('\n')}\n    },\n  },`);
}
const lado = Math.round(SOL.size / PUNTO), sol = await guardar(await pixeles('atardecer', lado, lado), lado, lado);
fs.writeFileSync(path.join(ASSETS, 'atardecer.webp'), sol);
peso += sol.length;

fs.writeFileSync(
  DATOS,
  `// Generado por tools/escenas/barrio.mjs: no se edita a mano (decisiones 0029, 0068 y 0079).
// Los lugares de Hoy, en pixeles y a cuatro horas del día, sin personaje. El monito va encima, parado en \`ground\` y centrado en
// \`x\`, medidos en la caja de la escena (SCENE_BOX). Cuál sale hoy lo decide lib/scenes.ts (nextScene, en packages/core).
import type { DayPart, SceneKind } from '@rolar/core';

export type Place = ${LUGARES.map((l) => `'${l.id}'`).join(' | ')};

export interface Scene {
  id: Place;
  kind: SceneKind;
  name: string;
  ground: number;
  x: number;
  at: Record<DayPart, SceneLight>;
}

/** Un lugar a una hora. */
export interface SceneLight {
  /** El color de la orilla de arriba, medido en la imagen: la franja de la hora va de ese color. */
  top: string;
  /** Si la orilla de arriba es oscura: la hora del teléfono va clara. */
  dark: boolean;
  /** La imagen empaquetada en la app (lo que devuelve \`require\`). */
  image: number;
}

export const SCENE_BOX = { width: ${BOX.width}, height: ${BOX.height} };

export const SCENES: readonly Scene[] = [
${filas.join('\n')}
];

/** El atardecer en un disco, para el estilo «Atardecer»: cuadrado de \`size\`. */
export const SUNSET = { size: ${SOL.size}, ground: ${SOL.ground}, x: ${SOL.x}, image: require('../../assets/escenas/atardecer.webp') as number };
`,
);
const ALIVE = path.join(path.dirname(DATOS), 'alive.ts');
fs.writeFileSync(
  ALIVE,
  `// Generado por tools/escenas/barrio.mjs: no se edita a mano (decisión 0087).
// Lo que se mueve en los lugares: el neón y el costal del Sótano, el agua del Lago y del mar. Cada pedacito va encima de la imagen, en su
// misma cuadrícula, y trae solo los pixeles que cambian (como los de sprites.ts). \`steps\`: [cuadro, ms]; 0 es la imagen tal cual.
import type { DayPart } from '@rolar/core';

import type { Place } from './scenes';

export interface AlivePatch {
  x: number;
  y: number;
  w: number;
  h: number;
  steps: readonly (readonly [frame: number, ms: number])[];
  frames: readonly string[];
  colors: Record<DayPart, Readonly<Record<string, string>>>;
}

export const ALIVE: Partial<Record<Place, readonly AlivePatch[]>> = {
${vivos.join('\n')}
};
`,
);
console.log(`alive.ts, ${Math.round(fs.statSync(ALIVE).size / 1024)} KB`);
console.log(`${ver.length + 1} imágenes, ${Math.round(peso / 1024)} KB`);
if (process.argv.includes('--ver'))
  fs.writeFileSync(path.join(AQUI, 'barrio.html'), `<!doctype html><body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(4,390px);gap:6px">${[...ver, 'atardecer.webp'].map((a) => `<img src="../../apps/mobile/assets/escenas/${a}" width="390">`).join('')}</body>`);
