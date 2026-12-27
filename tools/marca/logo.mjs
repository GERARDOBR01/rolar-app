// El logo de Rolar y todo lo que sale de él (decisión 0081). Para cambiarlo, cambia ELEGIDO y corre:
//   node tools/marca/logo.mjs                  los íconos de la app, los de Google Play y el fondo del ícono en app.json
//   node tools/marca/logo.mjs --ver=foto.png   además, cómo se ve en cuadrado, redondo, un color y chico
// Necesita Playwright. No se editan los PNG a mano: la oficina de diseño compara su huella con logo.json.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { cargarTema, RAIZ } from './tema.mjs';

/** El dibujo escogido: un nombre de `logos` en barrio/pesas.cjs, puno.cjs, simples.cjs o logos2.cjs. */
const ELEGIDO = ['pesas', 'mancuerna'];

const [archivo, nombre] = ELEGIDO;
const require = createRequire(import.meta.url);
export const HUELLA = 'tools/marca/logo.json';
const IMG = 'apps/mobile/assets/images';
const APP = 'apps/mobile/app.json';

/** Android recorta el ícono: de 108 partes, solo se asegura un círculo de 66. */
export const SEGURO = 66 / 108;

const dibujo = require(`./barrio/${archivo}.cjs`).logos[nombre];
if (!dibujo) throw new Error(`No hay un logo «${nombre}» en barrio/${archivo}.cjs`);
/** Lo que ningún teléfono debe cortar, en la caja de 1024 del dibujo. Sin medida, la caja entera. */
const { x, y, r } = dibujo.seguro ?? { x: 512, y: 512, r: 724 };
export const logo = { nombre: dibujo.name, fondo: dibujo.fondo, dibujo: dibujo.dibujo, color: dibujo.fondo.match(/fill="(#[0-9A-Fa-f]{6})"/)[1], sangra: dibujo.sangra ?? null };

const svg = (dentro, caja = '0 0 1024 1024') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${caja}">${dentro}</svg>`;
const seguro = `translate(512 512) scale(${((512 * SEGURO * 0.985) / r).toFixed(4)}) translate(${-x} ${-y})`;

export const icono = svg(logo.fondo + logo.dibujo);
// El disco se lleva la orilla del brazo: sin él, en la pantalla de arranque se vería cortado a escuadra.
export const redondo = svg(`<clipPath id="disco"><circle cx="512" cy="512" r="512"/></clipPath><g clip-path="url(#disco)">${logo.fondo}<g transform="translate(512 512) scale(.93) translate(${-x} ${-y})">${logo.dibujo}</g></g>`);
export const frente = svg(`<g transform="${seguro}">${logo.dibujo}</g>`);
// Un solo color: lo claro se queda, y el contorno oscuro se abre un poco para que dedos y discos sigan separados a 24 px.
const corte = '<filter id="corte" filterUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024" color-interpolation-filters="sRGB"><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  4.25 14.3 1.44 0 -2.6"/><feMorphology operator="erode" radius="4"/></filter>';
export const unColor = svg(`${corte}<g filter="url(#corte)"><g transform="${seguro}">${logo.dibujo}</g></g>`);

/** De qué salen los íconos: si cambia el dibujo y no se corre el guion, la huella ya no es esta. */
export const huellaDelDibujo = () => createHash('sha256').update([icono, redondo, frente, unColor].join('\n')).digest('hex');
export const huellaDe = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function grafico() {
  const { cartelColors } = await cargarTema();
  const letra = fs.readFileSync(path.join(RAIZ, 'apps/mobile/assets/fonts/Archivo_900Black_Expanded.ttf')).toString('base64');
  return `<style>@font-face{font-family:A;src:url(data:font/ttf;base64,${letra})}body{background:${logo.color};color:${cartelColors.paper};font-family:A;text-transform:uppercase}
  b{position:absolute;left:64px;top:128px;font-size:90px;line-height:1;letter-spacing:-2.6px;font-weight:400}p{position:absolute;left:68px;top:250px;margin:0;font-size:34px;line-height:1.18;letter-spacing:-.6px}
  i{position:absolute;right:-10px;top:-16px;width:530px}</style><b>Rolar</b><p>Tu gym,<br>acomodado<br>a tu tapete</p><i>${svg(logo.dibujo)}</i>`;
}

/** Cada archivo, con su medida y si deja ver el fondo. */
const PIEZAS = [
  [`${IMG}/icon.png`, 1024, 1024, false, () => icono],
  [`${IMG}/android-icon-foreground.png`, 512, 512, true, () => frente],
  [`${IMG}/android-icon-background.png`, 512, 512, false, () => svg(logo.fondo)],
  [`${IMG}/android-icon-monochrome.png`, 432, 432, true, () => unColor],
  [`${IMG}/splash-icon.png`, 512, 512, true, () => redondo],
  [`${IMG}/favicon.png`, 48, 48, false, () => icono],
  ['tools/marca/play/icono-512.png', 512, 512, false, () => icono],
  ['tools/marca/play/grafico-1024x500.png', 1024, 500, false, grafico],
];
export const ARCHIVOS = PIEZAS.map(([f]) => f);

/** Cómo se ven los archivos ya hechos: las máscaras de los teléfonos, un color sobre claro y oscuro, a 240, 96, 48 y 24 px, y al arrancar. */
async function muestra() {
  const { themeOf } = await cargarTema();
  const [c, o] = ['light', 'dark'].map((s) => themeOf('sotano', s).color);
  const img = (f, estilo) => `<img src="data:image/png;base64,${fs.readFileSync(path.join(RAIZ, IMG, `${f}.png`)).toString('base64')}" style="display:block;${estilo}">`;
  // De las 108 partes de cada capa se ven 72.
  const capa = (f, extra = '') => img(f, `position:absolute;left:-25%;top:-25%;width:150%;${extra}`);
  const cada = (estilo, dentro) => [240, 96, 48, 24].map((l) => `<div style="width:${l}px;height:${l}px;overflow:hidden;position:relative;${estilo}">${dentro}</div>`).join('');
  const color = capa('android-icon-background') + capa('android-icon-foreground');
  const filas = [
    cada('border-radius:22%', img('icon', 'width:100%')),
    cada('border-radius:50%', color),
    cada('border-radius:28%', color),
    cada(`border-radius:50%;background:${c.accentSoft}`, capa('android-icon-monochrome', 'filter:brightness(0)')),
    cada(`border-radius:50%;background:${o.accentSoft}`, capa('android-icon-monochrome')),
    [c, o].map((k) => `<div style="background:${k.bg};padding:30px">${img('splash-icon', 'width:120px')}</div>`).join('') + img('favicon', ''),
  ];
  return `<body style="margin:20px;background:#fff;display:grid;grid-template-columns:repeat(2,1fr);gap:20px">${filas.map((f) => `<div style="display:flex;gap:16px;align-items:end">${f}</div>`).join('')}`;
}

async function correr() {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  const foto = async (html, width, height, claro, salida) => {
    const p = await b.newPage({ viewport: { width, height } });
    await p.setContent(`<!doctype html><style>*{box-sizing:border-box}body{margin:0;overflow:hidden}body>svg{display:block;width:100%;height:100vh}</style>${html}`);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: salida, omitBackground: claro });
    await p.close();
  };
  const huellas = {};
  for (const [f, w, h, claro, arte] of PIEZAS) {
    fs.mkdirSync(path.dirname(path.join(RAIZ, f)), { recursive: true });
    await foto(await arte(), w, h, claro, path.join(RAIZ, f));
    huellas[f] = huellaDe(fs.readFileSync(path.join(RAIZ, f)));
    console.log('ok', f);
  }
  const ver = process.argv.find((a) => a.startsWith('--ver='))?.slice(6);
  if (ver) await foto(await muestra(), 980, 860, false, path.resolve(ver));
  await b.close();
  fs.writeFileSync(path.join(RAIZ, HUELLA), `${JSON.stringify({ logo: ELEGIDO.join('/'), dibujo: huellaDelDibujo(), archivos: huellas }, null, 2)}\n`);
  const app = fs.readFileSync(path.join(RAIZ, APP), 'utf8');
  fs.writeFileSync(path.join(RAIZ, APP), app.replace(/("adaptiveIcon": \{\s*"backgroundColor": ")#[0-9A-Fa-f]{6}/, `$1${logo.color}`));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await correr();
