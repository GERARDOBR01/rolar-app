// El disco del atardecer de la app (Persona.tsx), en SVG. Lo usan la campaña y la página.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { cargarTema } from './tema.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const { PICTOS, FLOOR } = JSON.parse(fs.readFileSync(path.join(AQUI, 'pictos.json'), 'utf8'));
const { pictoColors, sceneColors, beltColors, themeOf, cartelColors } = await cargarTema();
const noche = themeOf('sotano', 'dark').color;
export const C = {
  figure: pictoColors.figure, sky: pictoColors.sky, sun: [pictoColors.rim, sceneColors.sunHalo], stripe: pictoColors.sky[1],
  night: noche.bg, nightSoft: noche.fill, rim: pictoColors.rim, ember: pictoColors.sky[2], grain: pictoColors.grain,
  paper: cartelColors.paper, tapete: themeOf('tatami', 'light').tone.solid, gym: themeOf('sotano', 'light').tone.solid,
};
const BELT = Object.fromEntries(Object.entries(beltColors).map(([k, b]) => [k, b.cloth]));
const RIM = [1.6, -1.6];

let uid = 0;
const line = ([x1, y1, x2, y2, w], stroke, o = 1, [dx, dy] = [0, 0]) =>
  `<line x1="${x1 + dx}" y1="${y1 + dy}" x2="${x2 + dx}" y2="${y2 + dy}" stroke="${stroke}" stroke-width="${w}" stroke-opacity="${o}" stroke-linecap="round"/>`;

/** El disco del atardecer, como en la app (sunset() de Persona.tsx), en una caja de 200. */
export function disco(pose, belt = 'white', aro = false) {
  const p = PICTOS[pose];
  const id = `d${uid++}`;
  const todo = [...p.back, ...p.front, ...(p.other?.segs ?? [])];
  const cabezas = [p.head, ...(p.other ? [p.other.head] : [])];
  const props = [
    ...(p.rects ?? []).map(([x, y, w, h, r]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${C.night}" fill-opacity="${p.faintProps ? 0.6 : 1}"/>`),
    ...(p.bar ? [line(p.bar, C.night)] : []),
  ].join('');
  const plato = p.plate
    ? `<circle cx="${p.plate[0]}" cy="${p.plate[1]}" r="${p.plate[2]}" fill="${C.night}"/><circle cx="${p.plate[0]}" cy="${p.plate[1]}" r="${p.plate[2] * 0.7}" fill="none" stroke="${C.ember}" stroke-opacity=".6" stroke-width="2"/>`
    : '';
  return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
<defs>
<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.sky[0]}"/><stop offset=".55" stop-color="${C.sky[1]}"/><stop offset="1" stop-color="${C.sky[2]}"/></linearGradient>
<linearGradient id="${id}u" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.sun[0]}"/><stop offset="1" stop-color="${C.sun[1]}"/></linearGradient>
<pattern id="${id}g" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".6" fill="${C.grain}" fill-opacity=".1"/></pattern>
<clipPath id="${id}c"><circle cx="100" cy="100" r="92"/></clipPath>
</defs>
<circle cx="100" cy="100" r="92" fill="url(#${id}s)"/>
<g clip-path="url(#${id}c)">
<circle cx="100" cy="126" r="48" fill="url(#${id}u)"/>
${[132, 140, 147, 153, 158].map((y, k) => `<rect x="40" y="${y}" width="120" height="${2 + k * 0.8}" fill="${C.stripe}" fill-opacity=".85"/>`).join('')}
<rect width="200" height="200" fill="url(#${id}g)"/>
<rect y="${FLOOR}" width="200" height="40" fill="${C.night}"/>
${props}${plato}
${todo.map((s) => line(s, C.rim, 1, RIM)).join('')}
${cabezas.map(([x, y]) => `<circle cx="${x + RIM[0]}" cy="${y + RIM[1]}" r="11" fill="${C.rim}"/>`).join('')}
${p.back.map((s) => line(s, C.nightSoft)).join('')}
${p.front.map((s) => line(s, C.night)).join('')}
${p.belt ? line(p.belt, BELT[belt], belt === 'black' ? 0.9 : 0.8) : ''}
<circle cx="${p.head[0]}" cy="${p.head[1]}" r="11" fill="${C.night}"/>
${p.other ? p.other.segs.map((s) => line(s, C.nightSoft)).join('') + `<circle cx="${p.other.head[0]}" cy="${p.other.head[1]}" r="11" fill="${C.nightSoft}"/>` : ''}
</g>
<circle cx="100" cy="100" r="92" fill="none" stroke="${C.figure}" stroke-opacity=".18" stroke-width="2"/>
${aro ? `<circle cx="100" cy="100" r="96" fill="none" stroke="${C.night}" stroke-width="7"/>` : ''}
</svg>`;
}

