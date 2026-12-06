// Genera las escenas de Rolar (decisión 0029): cada lugar de lugares.mjs se pinta con Chrome, con grano de papel, al
// triple de tamaño (para pantallas de 3x), y se guarda en WebP en apps/mobile/assets/escenas/. Escribe también
// apps/mobile/src/figures/scenes.ts con lo que la app necesita de cada una: tipo de día, dónde pisa el monito y su imagen.
//
//   node tools/escenas/build.mjs          imágenes y scenes.ts
//   node tools/escenas/build.mjs --ver    además, tools/escenas/escenas.html con cada escena y su monito, para revisarlas
//
// Necesita Playwright con su Chromium (en la PC: npx playwright install chromium).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

import { spriteSvg, SPRITES } from '../monito/sprites.mjs';
import { INTERIORS } from './interiores.mjs';
import { H, SCENES as OUTSIDE, SUNSET, W } from './lugares.mjs';

// Jiu jitsu y gym, adentro (decisión 0033); el descanso, afuera.
const SCENES = [...INTERIORS, ...OUTSIDE];

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '../..');
const ASSETS = path.join(RAIZ, 'apps/mobile/assets/escenas');
const DATOS = path.join(RAIZ, 'apps/mobile/src/figures/scenes.ts');
const FUENTE = pathToFileURL(path.join(RAIZ, 'node_modules/@expo-google-fonts/inter/900Black/Inter_900Black.ttf')).href;
const ESCALA = 3;
const CALIDAD = 0.86;

const grain = (w, h) =>
  `<defs><filter id="grano"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0.3  0 0 0 0 0.25  0 0 0 0 0.2  0 0 0 0.2 0"/></filter></defs><rect width="${w}" height="${h}" filter="url(#grano)"/>`;
const svgOf = (scene, w, h, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${scene.draw(scene.spot)}${grain(w, h)}${extra}</svg>`;

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: ESCALA });

/**
 * Pinta un SVG con Chrome y lo devuelve en WebP, con dos medidas de la imagen ya pintada: el color de su orilla de arriba
 * (`top`, para la franja de la hora) y si el rincón donde Hoy escribe la fecha y el título es oscuro (`dark`: el título va
 * claro).
 */
async function webp(svg, w, h) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<!doctype html><style>@font-face{font-family:Inter;font-weight:900;src:url("${FUENTE}")}html,body{margin:0}</style>${svg}`);
  await page.evaluate(() => document.fonts.ready);
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: w, height: h } });
  const data = await page.evaluate(
    async ({ b64, q, w }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      const mean = (x, y, cw, ch) => {
        const d = g.getImageData(x, y, cw, ch).data;
        const sum = [0, 0, 0];
        for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += d[i + k];
        return sum.map((v) => v / (d.length / 4));
      };
      const hex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
      const k = img.width / w;
      // Contraste WCAG contra la tinta del título (#16130E) y contra el papel (#F2EADB): gana el que más se lee.
      const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      const lum = ([r, g2, b]) => 0.2126 * lin(r) + 0.7152 * lin(g2) + 0.0722 * lin(b);
      const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const corner = lum(mean(0, 0, Math.round(240 * k), Math.round(165 * k)));
      return {
        url: c.toDataURL('image/webp', q),
        top: hex(mean(0, 0, img.width, Math.ceil(2 * k))),
        // El rincón del título: x < 240, y < 165 en la caja de la escena.
        dark: contrast(corner, lum([0xf2, 0xea, 0xdb])) > contrast(corner, lum([0x16, 0x13, 0x0e])),
      };
    },
    { b64: png.toString('base64'), q: CALIDAD, w },
  );
  return { file: Buffer.from(data.url.split(',')[1], 'base64'), top: data.top, dark: data.dark };
}

fs.mkdirSync(ASSETS, { recursive: true });
const sizes = [];
const measured = new Map();
for (const scene of SCENES) {
  const { file, top, dark } = await webp(svgOf(scene, W, H), W, H);
  fs.writeFileSync(path.join(ASSETS, `${scene.id}.webp`), file);
  measured.set(scene.id, { top, dark });
  sizes.push(`${scene.id} ${Math.round(file.length / 1024)} KB${dark ? ' (oscura)' : ''}`);
}
const sunset = (await webp(svgOf(SUNSET, SUNSET.size, SUNSET.size), SUNSET.size, SUNSET.size)).file;
fs.writeFileSync(path.join(ASSETS, `${SUNSET.id}.webp`), sunset);
sizes.push(`${SUNSET.id} ${Math.round(sunset.length / 1024)} KB`);

// Solo lo que la app necesita: los colores de las escenas viven en la imagen (menos la orilla de arriba, medida).
const row = (s) => {
  const { top, dark } = measured.get(s.id);
  return `  { id: '${s.id}', kind: '${s.kind}', name: '${s.name}', ground: ${s.ground}, x: ${s.x}, top: '${top}', dark: ${dark}, image: require('../../assets/escenas/${s.id}.webp') },`;
};
fs.writeFileSync(
  DATOS,
  `// Generado por tools/escenas/build.mjs: no se edita a mano (decisión 0029).
// Los lugares de Hoy: escenas impresas en papel, sin personaje. El monito va encima, parado en \`ground\` y centrado en
// \`x\`, medidos en la caja de la escena (SCENE_BOX). Cuál sale hoy lo decide lib/scenes.ts (nextScene, en packages/core).
import type { SceneKind } from '@rolar/core';

export interface Scene {
  id: string;
  kind: SceneKind;
  name: string;
  ground: number;
  x: number;
  /** El color de la orilla de arriba, medido en la imagen: la franja de la hora va de ese color. */
  top: string;
  /** Si el rincón donde Hoy escribe la fecha y el título es oscuro: el texto va claro. */
  dark: boolean;
  /** La imagen empaquetada en la app (lo que devuelve \`require\`). */
  image: number;
}

export const SCENE_BOX = { width: ${W}, height: ${H} };

export const SCENES: readonly Scene[] = [
${SCENES.map(row).join('\n')}
];

/** El atardecer en un disco, para el estilo «Atardecer»: cuadrado de \`size\`. */
export const SUNSET = { size: ${SUNSET.size}, ground: ${SUNSET.ground}, x: ${SUNSET.x}, image: require('../../assets/escenas/${SUNSET.id}.webp') as number };
`,
);
console.log('escenas:', sizes.join(', '));

if (process.argv.includes('--ver')) {
  const pose = { bjj: 'bjj', gym: 'push', rest: 'rest' };
  const card = (scene, w, h) => {
    const rows = SPRITES[pose[scene.kind] ?? 'bjj'];
    const s = 2;
    const g = rows.length - [...rows].reverse().findIndex((r) => r.replace(/\./g, ''));
    return `<figure style="margin:0;text-align:center;font:600 14px Inter,system-ui">${svgOf(scene, w, h, spriteSvg(rows, scene.x - (rows[0].length * s) / 2, scene.ground - g * s, s))}<figcaption>${scene.name}</figcaption></figure>`;
  };
  fs.writeFileSync(
    path.join(AQUI, 'escenas.html'),
    `<!doctype html><style>@font-face{font-family:Inter;font-weight:900;src:url("${FUENTE}")}</style><body style="margin:0;padding:20px;background:#ddd;display:flex;flex-wrap:wrap;gap:16px">${SCENES.map((s) => card(s, W, H)).join('')}${card({ ...SUNSET, name: 'Atardecer', kind: 'gym' }, SUNSET.size, SUNSET.size)}</body>`,
  );
}
await browser.close();
