// Genera las escenas de Rolar (decisiones 0029 y 0068): cada lugar es un cuarto en 3D (interiores.mjs, lugares.mjs) que Chrome
// pinta rayo por rayo con el motor de luz.mjs, al triple de tamaño (para pantallas de 3x), y se guarda en WebP en
// apps/mobile/assets/escenas/. Escribe también apps/mobile/src/figures/scenes.ts con lo que la app necesita de cada una: tipo
// de día, dónde pisa el monito y su imagen. Sin tarjeta de video tarda varios minutos.
//
//   node tools/escenas/build.mjs                  imágenes y scenes.ts
//   node tools/escenas/build.mjs --ver            además, tools/escenas/escenas.html con cada escena y su monito
//   node tools/escenas/build.mjs --ver --rapido   solo para revisar: en borrador, sin tocar la app
//
// Necesita Playwright con su Chromium (en la PC: npx playwright install chromium).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

import { frames, groundOf, spriteSvg, STAND } from '../monito/sprites.mjs';
import { INTERIORS } from './interiores.mjs';
import { SCENES as OUTSIDE, SUNSET } from './lugares.mjs';
import { H, PAINT, program, SPOT, W } from './luz.mjs';

// Jiu jitsu y gym, adentro (decisión 0033); el descanso, afuera.
const SCENES = [...INTERIORS, ...OUTSIDE];

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '../..');
const ASSETS = path.join(RAIZ, 'apps/mobile/assets/escenas');
const DATOS = path.join(RAIZ, 'apps/mobile/src/figures/scenes.ts');
const FUENTE = fs.readFileSync(path.join(RAIZ, 'node_modules/@expo-google-fonts/inter/900Black/Inter_900Black.ttf')).toString('base64');
const RAPIDO = process.argv.includes('--rapido');
const ESCALA = RAPIDO ? 1 : 3;
/** Rayos por lado en cada pixel: suaviza las orillas. */
const RAYOS = RAPIDO ? 1 : 2;
const CALIDAD = 0.86;

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

/**
 * Pinta un lugar con Chrome y lo devuelve en WebP, con dos medidas de la imagen ya pintada: el color de su orilla de arriba
 * (`top`, para la franja de la hora) y si el rincón donde Hoy escribe la fecha y el título es oscuro (`dark`: el título va
 * claro).
 */
async function webp(scene, w, h) {
  const page = await browser.newPage();
  const b64 = await page.evaluate(PAINT, { source: program(scene), w, h, scale: ESCALA, aa: RAYOS, wall: scene.wall, font: FUENTE });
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
    { b64, q: CALIDAD, w },
  );
  await page.close();
  return { file: Buffer.from(data.url.split(',')[1], 'base64'), top: data.top, dark: data.dark };
}

const all = await Promise.all([...SCENES.map((s) => webp(s, W, H)), webp(SUNSET, SUNSET.size, SUNSET.size)]);
const sizes = [];
const measured = new Map();
[...SCENES, SUNSET].forEach((scene, i) => {
  const { file, top, dark } = all[i];
  measured.set(scene.id, { top, dark, url: `data:image/webp;base64,${file.toString('base64')}` });
  if (!RAPIDO) {
    fs.mkdirSync(ASSETS, { recursive: true });
    fs.writeFileSync(path.join(ASSETS, `${scene.id}.webp`), file);
  }
  sizes.push(`${scene.id} ${Math.round(file.length / 1024)} KB${dark ? ' (oscura)' : ''}`);
});

// Solo lo que la app necesita: los colores de las escenas viven en la imagen (menos la orilla de arriba, medida).
const row = (s) => {
  const { top, dark } = measured.get(s.id);
  return `  { id: '${s.id}', kind: '${s.kind}', name: '${s.name}', ground: ${s.ground ?? SPOT.ground}, x: ${s.x ?? SPOT.x}, top: '${top}', dark: ${dark}, image: require('../../assets/escenas/${s.id}.webp') },`;
};
if (!RAPIDO) fs.writeFileSync(
  DATOS,
  `// Generado por tools/escenas/build.mjs: no se edita a mano (decisiones 0029 y 0068).
// Los lugares de Hoy: escenas con luz y profundidad, sin personaje. El monito va encima, parado en \`ground\` y centrado en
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
  const poses = await frames();
  const pose = { academia: 'bjj', tatami: 'bjj', hierro: 'push', sotano: 'legs', lago: 'rest', hamaca: 'rest', atardecer: 'pull' };
  const card = (scene, w, h) => {
    const rows = poses[pose[scene.id]][0];
    const s = 140 / STAND;
    const figure = spriteSvg(rows, (scene.x ?? SPOT.x) - (rows[0].length * s) / 2, (scene.ground ?? SPOT.ground) - groundOf(rows) * s, s);
    return `<figure style="margin:0;text-align:center;font:600 14px system-ui"><svg width="${w}" height="${h}"><image href="${measured.get(scene.id).url}" width="${w}" height="${h}"/>${figure}</svg><figcaption>${scene.name ?? 'Atardecer'}</figcaption></figure>`;
  };
  fs.writeFileSync(
    path.join(AQUI, 'escenas.html'),
    `<!doctype html><meta charset="utf-8"><body style="margin:0;padding:20px;background:#ddd;display:flex;flex-wrap:wrap;gap:16px">${SCENES.map((s) => card(s, W, H)).join('')}${card(SUNSET, SUNSET.size, SUNSET.size)}</body>`,
  );
}
await browser.close();
