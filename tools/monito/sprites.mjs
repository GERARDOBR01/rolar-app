// Los monitos de Rolar en pixel art con volumen (decisiones 0029 y 0068): uno por tipo de día, con las proporciones de un
// juego de peleas (cabeza, manos y pies grandes). El cuerpo es uno solo, en 3D (volumen.mjs); cada pose dice dónde van las
// manos, los pies y la cadera, y de ahí salen también los cuadros de su movimiento. Se guardan como datos en
// apps/mobile/src/figures/sprites.ts. Los colores los pone la app; la cinta del de kimono es la tuya.
//
//   node tools/monito/sprites.mjs           escribe sprites.ts
//   node tools/monito/sprites.mjs --ver     además, tools/monito/sprites.html para revisarlos en grande
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

import { add, ball, bend, cuff, cut, EMPTY, LETTERS, lerp, limb, norm, OUTLINE, ovoid, render, rod, slab, sub } from './volumen.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SALIDA = path.resolve(AQUI, '../../apps/mobile/src/figures/sprites.ts');
/** Lo que mide alguien parado, en pixeles: todas las poses van a esta escala. */
export const STAND = 84;

const rotY = ([x, y, z], a) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];

// ── La cabeza ───────────────────────────────────────────────────────────────
/** `c`: el centro del cráneo; `turn`: hacia dónde voltea (radianes). */
function head(c, { band = false, turn = 0, mood = 'firme' } = {}) {
  const at = (x, y, z) => add(c, rotY([x, y, z], turn));
  const local = (f) => (x, y, z) => { const p = rotY([x - c[0], y - c[1], z - c[2]], -turn); return f(p[0], p[1], p[2]); };
  const groups = [
    { name: 'head', mat: 'skin', k: 3, lit: 1.3, shapes: [ovoid(at(0, 0.6, 0), [9.6, 10, 9.6]), ovoid(at(0, -4.8, 2), [7.6, 6, 7]), ball(at(0, -1.9, 9.7), 1.5)] },
    { name: 'ears', mat: 'skin', k: 0, shapes: [ovoid(at(-9.8, -1.6, -0.6), [1.9, 2.8, 2]), ovoid(at(9.8, -1.6, -0.6), [1.9, 2.8, 2])] },
    {
      // El pelo: un casco que deja la frente libre, con patillas y mechones.
      name: 'hair', mat: 'hair', k: 1.2, lit: 0.74,
      shapes: [
        cut(local(ovoid([0, 1.4, -0.8], [10.9, 11.2, 10.9])), local((x, y, z) => (z > 0 ? 4.6 - y + Math.abs(x) * 0.02 - (Math.abs(x) > 8.6 ? 5 : 0) : -4.5 - y) * 0.8)),
        ...(band ? [] : [limb(at(-6, 9, 6), at(-1, 6.6, 9.8), 2.6, 1.3), limb(at(-1, 10, 5.5), at(4, 7, 9.4), 2.8, 1.3), limb(at(5, 9.6, 3), at(8.4, 6, 6.6), 2.6, 1.2)]),
        // El copete: mechones que se levantan hacia atrás y a un lado, para que no parezca gorra.
        ...[[-7, 7, 3, -9.6, 10.4, 1, 3.6], [-5, 9, 5, -4.5, 14.2, 4.5, 3.8], [-1, 9.5, 5.5, 2, 15.6, 5, 3.9], [3.6, 9, 5, 8, 14, 3.4, 3.6], [7, 7.5, 2, 12, 10.6, 0, 3.2], [1, 9.4, -3, 5, 13.6, -4, 4]].map(([a, b, d, e, f, g, r]) => limb(at(a, b, d), at(e, f, g), r, 1)),
      ],
    },
  ];
  if (band)
    groups.push({
      name: 'headband', mat: 'band', k: 0, over: 1,
      shapes: [cut(local(ovoid([0, 1.4, -0.5], [11.5, 13, 11.4])), local((x, y) => Math.abs(y - 4.3) - 1.75)), limb(at(9, 4, -7), at(14, -1, -9.5), 1.7, 1.1), limb(at(9, 4.4, -7), at(15, 3.4, -10), 1.6, 1)],
    });
  // Los ojos, las cejas y la boca, pixel por pixel. `=` es blanco (el del kimono) y `o` la tinta.
  const W = LETTERS.gi[5], S = LETTERS.skin[1], D = LETTERS.skin[0], B = LETTERS.hair[1];
  const firm = mood === 'firme';
  const eyeL = firm ? [`${B}${B}  `, ` ${B}${B}${B}`, ` ${W}oo`, ` ${W}oo`, `  oo`] : [` ${B}${B}${B}`, '    ', ` ${W}oo`, ` ${W}oo`, `  oo`];
  const eyeR = firm ? [`  ${B}${B}`, `${B}${B}${B} `, `oo${W} `, `oo${W} `, `oo  `] : [`${B}${B}${B} `, '    ', `oo${W} `, `oo${W} `, `oo  `];
  const mouth = firm ? [`${D}${D}${D}${D}`] : [`${D}    ${D}`, ` ${D}${D}${D}${D} `];
  const marks = [[at(-5.6, 2.6, 8), 'head', eyeL], [at(2.1, 2.6, 8.6), 'head', eyeR], [at(firm ? -2 : -3, -6.6, 8.6), 'head', mouth], [at(-0.6, -3.1, 10), 'head', [`${S}${S}`]]];
  return { groups, marks };
}

// ── El cuerpo del gym ───────────────────────────────────────────────────────
const UPPER = 13.4, FORE = 12.2, THIGH = 14.4, SHIN = 14;

/** Un brazo con hombro, bíceps, tríceps y antebrazo. */
function arm(name, shoulder, hand, pole) {
  const e = bend(shoulder, hand, UPPER, FORE, pole);
  const up = (t) => lerp(shoulder, e, t), lo = (t) => lerp(e, hand, t);
  return {
    name, mat: 'skin', k: 2.4,
    shapes: [ball(shoulder, 5.6), limb(shoulder, e, 4.5, 3.5), ovoid(add(up(0.55), [0, 0, 1.3]), [4.3, 4.7, 4.1]), limb(e, hand, 3.6, 2.7), ball(lo(0.28), 4.1)],
  };
}
/** El puño: la mano grande, con el pulgar. */
const fist = (name, c, thumb = [0, 0, 3.2]) => ({ name, mat: 'skin', k: 1.2, over: 1, shapes: [ovoid(c, [4.5, 4.2, 4.3]), ball(add(c, thumb), 2)] });
/** Una pierna: muslo, rodilla, pantorrilla. */
function leg(name, hip, ankle, pole) {
  const k = bend(hip, ankle, THIGH, SHIN, pole);
  return { name, knee: k, mat: 'skin', k: 2.4, shapes: [limb(hip, k, 6.2, 4.3), ball(add(k, [0, 0, 0.7]), 4.1), limb(k, ankle, 3.8, 2.7), ovoid(add(lerp(k, ankle, 0.32), [0, 0, -0.8]), [4.4, 5.6, 4.6])] };
}
/** El tenis: suela, punta y talón; `out`: cuánto abre la punta. */
function shoe(name, ankle, out) {
  const d = [Math.sin(out), 0, Math.cos(out)], c = [ankle[0], 0, ankle[2]];
  const toe = add(c, [d[0] * 5.4, 2.7, d[2] * 5.4]), heel = add(c, [-d[0] * 2, 3, -d[2] * 2]);
  return {
    name, k: 1.6, paint: (x, y) => (y < 1.5 ? 'band' : y > 5.2 && y < 6.6 ? 'band' : 'shoe'),
    shapes: [limb(heel, toe, 3.3, 3.2), limb([ankle[0], 4, ankle[2]], [ankle[0], 6.2, ankle[2]], 3.5, 3.3), cut(limb(add(heel, [0, -1.6, 0]), add(toe, [0, -1.6, 0]), 4.1, 4), (x, y) => y - 1.5)].map((f) => cut(f, (x, y) => -y)),
  };
}
/** El tronco en V, con pecho, dorsales y playera sin mangas. `c`: el centro de la cadera; `up`: hacia dónde va el pecho. */
function trunk(hip, chest, { breath = 0 } = {}) {
  const [hx, hy, hz] = hip, [x0, y0, z0] = chest;
  const mid = lerp(hip, chest, 0.42);
  return {
    name: 'torso', k: 5,
    paint: (x, y, z) => {
      const dx = Math.abs(x - x0), up = y - y0;
      if (z < z0 - 1 && up > 0) return dx < 7 ? 'tank' : 'skin';
      // El tirante baja del hombro; el escote y la sisa dejan ver el pecho.
      const neck = up > 1.6 && dx < 2.4 + (up - 1.6) * 0.42;
      const side = dx > 8.9 - Math.max(0, up + 1) * 0.42;
      return neck || (side && up > -5) ? 'skin' : 'tank';
    },
    shapes: [
      ovoid([x0, y0, z0], [12.2 + breath * 0.5, 8.2 + breath * 0.3, 7 + breath * 0.6]),
      ovoid([x0 - 4.7, y0 + 0.6, z0 + 4.2 + breath * 0.5], [5.6, 4.6, 3.7]), ovoid([x0 + 4.7, y0 + 0.6, z0 + 4.2 + breath * 0.5], [5.6, 4.6, 3.7]),
      ovoid(mid, [8.2, 8.4, 5.8]), ovoid([hx, hy + 1, hz], [8.4, 5, 6.2]),
      limb([x0 - 8, y0 + 6.4, z0 - 1], [x0 + 8, y0 + 6.4, z0 - 1], 4, 4),
      limb([x0 - 6.5, y0 + 7.4, z0 - 1.6], [x0, y0 + 12, z0 - 1], 2.8, 3.6), limb([x0 + 6.5, y0 + 7.4, z0 - 1.6], [x0, y0 + 12, z0 - 1], 2.8, 3.6),
    ],
  };
}
const neck = (chest, headC) => ({ name: 'torso-neck', mat: 'skin', k: 1, shapes: [limb(add(chest, [0, 6, 0]), add(headC, [0, -6, -1]), 4.6, 4.4)] });
/** El short: la cadera y una pierna de tela por muslo, con su franja a los lados. */
function shorts(hip, hipL, kneeL, hipR, kneeR, t = 0.62) {
  const side = (h, k, s) => (x, y, z) => { const e = lerp(h, k, cl01((h[1] - y) / Math.max(4, h[1] - k[1]))); return (x - e[0]) * s > 4.6 && Math.abs(z - e[2]) < 2.6; };
  const L = side(hipL, kneeL, -1), R = side(hipR, kneeR, 1);
  return {
    name: 'shorts', k: 2.2, paint: (x, y, z) => ((x < hip[0] ? L(x, y, z) : R(x, y, z)) && y < hip[1] - 1 ? 'band' : 'shorts'),
    shapes: [ovoid(add(hip, [0, 0.4, 0]), [9.6, 5.2, 7.4]), cuff(hipL, lerp(hipL, kneeL, t), 6.6, 7.4), cuff(hipR, lerp(hipR, kneeR, t), 6.6, 7.4)],
  };
}
const cl01 = (v) => Math.max(0, Math.min(1, v));
const liftBelt = (hip) => ({ name: 'liftbelt', mat: 'band', k: 0, over: 1, shapes: [cut(ovoid(add(hip, [0, 5, 0]), [9.8, 12, 7.4]), (x, y) => Math.abs(y - hip[1] - 5.6) - 2.3)] });
const buckle = (hip) => ({ name: 'buckle', mat: 'steel', k: 0, over: 2, shapes: [slab(add(hip, [0, 5.6, 7.5]), [2.4, 2, 1])] });

/** Una mancuerna de cabezas redondas, acostada de lado a lado. */
const dumbbell = (name, c, reach = 9.4) => [
  { name: `${name}-bar`, mat: 'steel', k: 0, shapes: [rod(add(c, [-reach, 0, 0]), add(c, [reach, 0, 0]), 1.4)] },
  {
    name, k: 0, paint: (x) => (Math.abs(Math.abs(x - c[0]) - reach) > 1.9 ? 'steel' : 'iron'),
    shapes: [-1, 1].flatMap((s) => [rod(add(c, [s * (reach - 3), 0, 0]), add(c, [s * reach, 0, 0]), 5.6, 0.8), rod(add(c, [s * (reach - 0.3), 0, 0]), add(c, [s * (reach + 2.2), 0, 0]), 4.2, 0.8)]),
  },
];
/** La barra olímpica con sus discos. */
const barbell = (c, reach) => [
  { name: 'bar', mat: 'steel', k: 0, shapes: [rod(add(c, [-reach, 0, 0]), add(c, [reach, 0, 0]), 1.35)] },
  ...[-1, 1].flatMap((s) => [
    { name: `disco-${s}`, k: 0, paint: (x, y, z) => { const r = Math.hypot(y - c[1], z - c[2]); return r < 2.8 ? 'steel' : 'iron'; }, shapes: [rod(add(c, [s * (reach - 11), 0, 0]), add(c, [s * (reach - 7.6), 0, 0]), 12.6, 1)] },
    { name: `disco2-${s}`, k: 0, paint: (x, y, z) => { const r = Math.hypot(y - c[1], z - c[2]); return r < 2.6 ? 'steel' : 'band'; }, shapes: [rod(add(c, [s * (reach - 7.2), 0, 0]), add(c, [s * (reach - 4.6), 0, 0]), 9.4, 0.9)] },
  ]),
];

/** De la cadera, los pies y las manos sale el cuerpo entero, con ropa de gym. */
function gymBody({ hip, chest, headC, feet, hands, poles, kneePole = [[-0.35, 0, 1], [0.35, 0, 1]], breath = 0, turn = 0, band = true, mood = 'firme', belt = true, toes = [-0.45, 0.45], shoulderUp = [0, 0], shoulderX = 12.4 }) {
  const sh = [[chest[0] - shoulderX, chest[1] + 5 + shoulderUp[0], chest[2] - 0.8], [chest[0] + shoulderX, chest[1] + 5 + shoulderUp[1], chest[2] - 0.8]];
  const hp = [add(hip, [-5, -1.4, 0]), add(hip, [5, -1.4, 0])];
  const legs = [0, 1].map((i) => leg(`leg${i}`, hp[i], feet[i], kneePole[i]));
  const h = head(headC, { band, turn, mood });
  return {
    groups: [
      ...[0, 1].map((i) => shoe(`shoe${i}`, feet[i], toes[i])), ...legs, shorts(hip, hp[0], legs[0].knee, hp[1], legs[1].knee),
      trunk(hip, chest, { breath }), neck(chest, headC), ...(belt ? [liftBelt(hip), buckle(hip)] : []),
      ...[0, 1].map((i) => arm(`arm${i}`, sh[i], hands[i], poles[i])), ...[0, 1].map((i) => fist(`fist${i}`, hands[i])), ...h.groups,
    ],
    marks: h.marks, headC,
  };
}

// ── Las poses. `t` va de 0 (como se queda quieto) a 1 (la otra punta del movimiento) ─────
const POSES = {
  // Empuje: press con mancuernas; sube y baja.
  push: {
    view: { w: 84, h: 114, floor: 108, cx: 42, yaw: -13, pitch: 7 }, frames: 5,
    build(t) {
      const y = lerp(66, 89, t), x = lerp(23, 15.5, t);
      const b = gymBody({
        hip: [0, 32, 0], chest: [0, 49, 0.6], headC: [0, 70, 1], feet: [[-8.5, 5, 0], [8.5, 5, 0]],
        hands: [[-x, y, 3], [x, y, 3]], poles: [[-1, -0.9, 0.25], [1, -0.9, 0.25]], shoulderUp: [t * 2.4, t * 2.4],
      });
      b.groups.push(...dumbbell('dbL', [-x, y, 3.6]), ...dumbbell('dbR', [x, y, 3.6]));
      return b;
    },
  },
  // Jalón: colgado de la barra; sube hasta la barbilla.
  pull: {
    view: { w: 90, h: 120, floor: 114, cx: 45, yaw: -11, pitch: 4 }, frames: 5,
    build(t) {
      const up = lerp(6, 21, t), bar = 101;
      const b = gymBody({
        hip: [0, 30 + up, 0], chest: [0, 47 + up, 1.4], headC: [0, 67.5 + up, 2.2],
        feet: [[-4.6, 4.6 + up, -4.5], [5.2, 6 + up, -7]], hands: [[-16.5, bar, 1], [16.5, bar, 1]],
        poles: [[-1, -0.6, 0.5], [1, -0.6, 0.5]], shoulderUp: [lerp(4, 0.6, t), lerp(4, 0.6, t)], toes: [-0.2, 0.2],
      });
      // Los pies cuelgan: el tenis va con la altura del pie.
      b.groups = b.groups.map((g) => (g.name.startsWith('shoe') ? hanging(g, g.name === 'shoe0' ? up - 0.4 : up + 1) : g));
      b.groups.push({ name: 'bar', mat: 'steel', k: 0, shapes: [rod([-36, bar + 0.4, 0], [36, bar + 0.4, 0], 1.7)] });
      // Los postes: la barra está anclada al piso, no flota.
      for (const s of [-1, 1]) b.groups.push({ name: `post${s}`, k: 0, paint: (x, y) => (y > 95 || y < 2.6 ? 'band' : 'iron'), shapes: [rod([s * 36, 0.4, 0], [s * 36, bar + 3, 0], 2.1, 0.5), slab([s * 36, 1.2, 1], [2.8, 1.3, 7])] });
      return b;
    },
  },
  // Pierna: sentadilla con la barra en la espalda; de pie a abajo.
  legs: {
    view: { w: 100, h: 103, floor: 97, cx: 50, yaw: -17, pitch: 8 }, frames: 5,
    build(t) {
      const d = lerp(9, 1, t);
      const hip = [0, 32 - d * 1.35, -d * 0.8], chest = [0, 49 - d * 1.42, d * 0.1 - 0.4], headC = [0, 69.6 - d * 1.42, 2 + d * 0.2];
      const bar = [0, chest[1] + 7.4, chest[2] - 5.6];
      const b = gymBody({
        hip, chest, headC, feet: [[-11, 5, 0], [11, 5, 0]], hands: [[-18.5, bar[1] - 0.3, bar[2] + 1.6], [18.5, bar[1] - 0.3, bar[2] + 1.6]],
        poles: [[-0.4, -1, 0.1], [0.4, -1, 0.1]], kneePole: [[-0.75, 0.1, 1], [0.75, 0.1, 1]], toes: [-0.6, 0.6],
      });
      b.groups.push(...barbell(bar, 44));
      return b;
    },
  },
  // Descanso: toalla al cuello y su botella; respira.
  rest: {
    view: { w: 60, h: 97, floor: 91, cx: 30, yaw: -15, pitch: 7 }, frames: 3,
    build(t) {
      const r = t * 0.9;
      const b = gymBody({
        hip: [0, 32, 0], chest: [0, 49 + r * 0.5, 0.2], headC: [0, 70 + r * 0.8, 1], feet: [[-7, 5, 0], [7.4, 5, 1]],
        hands: [[-17.4, 31 + r * 0.6, 2.5], [17, 33 + r * 0.6, 6]], poles: [[-0.6, 0, -1], [0.7, 0, -1]], breath: t * 1.2, band: false, mood: 'tranquilo', belt: false,
      });
      const [bx, by, bz] = [17.4, 33 + r * 0.6, 7.4];
      b.groups.push(
        { name: 'bottle', k: 0.6, paint: (x, y) => (y > by + 6.6 ? 'steel' : Math.abs(y - by + 6) < 1.4 ? 'shoe' : 'band'), shapes: [rod([bx, by - 10.5, bz], [bx, by + 6, bz], 3.7, 1.2), rod([bx, by + 6, bz], [bx, by + 9.4, bz], 1.8, 0.5)] },
        {
          name: 'towel', k: 1.4, over: 1, paint: (x, y) => (Math.abs(y - 45.5 - r * 0.5) < 1 ? 'band' : 'gi'),
          shapes: [limb([-7.4, 58 + r, -3], [-7.2, 55 + r, 5.4], 3, 2.8), limb([-7.2, 55 + r, 5.4], [-6.6, 43.6 + r * 0.5, 8.6], 3, 3.1), limb([7.4, 58 + r, -3], [7.2, 55 + r, 5.4], 3, 2.8), limb([7.2, 55 + r, 5.4], [6.6, 41 + r * 0.5, 8.6], 3, 3.1), limb([-7.4, 58.5 + r, -3.4], [7.4, 58.5 + r, -3.4], 3, 3)],
        },
      );
      return b;
    },
  },
  // Jiu jitsu: el de kimono, en guardia de pie; se balancea.
  bjj: {
    view: { w: 70, h: 97, floor: 91, cx: 35, yaw: -20, pitch: 8 }, frames: 4,
    build(t) {
      const s = lerp(-0.6, 2.4, t), low = lerp(0, -2, t);
      const hip = [s * 0.5, 29 + low, -1], chest = [s * 0.8, 45.5 + low, 1.6], headC = [s, 66 + low, 4];
      const feet = [[-11.5, 4, 6], [10.5, 4, -6]];
      const hp = [add(hip, [-5, -1.4, 0]), add(hip, [5, -1.4, 0])];
      const knees = [bend(hp[0], feet[0], THIGH, SHIN, [-0.5, 0.1, 1]), bend(hp[1], feet[1], THIGH, SHIN, [0.6, 0.1, 1])];
      const hands = [[-13.5 + s, 51 + low + t * 2.4, 17], [13.5 + s, 48 + low - t * 1.4, 14.5]];
      const sh = [[chest[0] - 11.6, chest[1] + 5, chest[2] - 0.6], [chest[0] + 11.6, chest[1] + 5, chest[2] - 0.6]];
      const el = [bend(sh[0], hands[0], UPPER, FORE, [-1, -0.8, 0]), bend(sh[1], hands[1], UPPER, FORE, [1, -0.8, 0])];
      const h = head(headC, { turn: 0.05 });
      const beltY = hip[1] + 5.4;
      const foot = (i) => {
        const o = i ? 0.75 : -0.35, d = [Math.sin(o), 0, Math.cos(o)], c = feet[i];
        return { name: `foot${i}`, mat: 'skin', k: 1.6, shapes: [limb([c[0] - d[0] * 1.6, 2.2, c[2] - d[2] * 1.6], [c[0] + d[0] * 6, 1.8, c[2] + d[2] * 6], 2.7, 2.5), ball([c[0] + d[0] * 7, 1.6, c[2] + d[2] * 7], 2.7), limb([c[0], 3, c[2]], [c[0], 7, c[2]], 2.6)].map((f) => cut(f, (x, y) => -y)) };
      };
      const giLeg = (i) => {
        const cuffEnd = lerp(knees[i], feet[i], 0.8);
        return { name: `pant${i}`, mat: 'gi', k: 2, shapes: [cuff(hp[i], knees[i], 7.6, 6.4), ball(knees[i], 6.2), cuff(knees[i], cuffEnd, 6.1, 6.7)] };
      };
      const sleeve = (i) => {
        const end = lerp(el[i], hands[i], 0.66);
        return { name: `sleeve${i}`, mat: 'gi', k: 2.2, shapes: [ball(sh[i], 6.6), limb(sh[i], el[i], 6, 5.4), cuff(el[i], end, 5.2, 5.6)] };
      };
      const cross = (x, y) => { const k = (beltY + 23 - y) / 21; return [chest[0] - 6.2 + k * 8.6, chest[0] + 6.2 - k * 8.6]; };
      return {
        groups: [
          foot(0), foot(1), giLeg(0), giLeg(1),
          {
            // La chaqueta: cruzada al frente, con solapa ancha, y el faldón que se abre bajo la cinta.
            name: 'jacket', k: 4,
            paint: (x, y, z) => {
              if (z < chest[2] + 1 || y < beltY - 1) return 'gi';
              const [a, b] = cross(x, y);
              if (y > beltY + 8 && x > a + 1.4 && x < b - 1.4) return 'skin';
              return 'gi';
            },
            shapes: [ovoid(chest, [12.8, 9, 8]), ovoid(lerp(hip, chest, 0.4), [10.4, 9, 7.6]), limb([sh[0][0] + 4, sh[0][1] + 1.4, sh[0][2]], [sh[1][0] - 4, sh[1][1] + 1.4, sh[1][2]], 5, 5)],
          },
          { name: 'skirt', mat: 'gi', k: 1.5, shapes: [cuff([hip[0], beltY + 1, hip[2]], [hip[0], hip[1] - 7, hip[2]], 9.4, 11.6)] },
          // La solapa, en relieve.
          { name: 'lapel', mat: 'gi', k: 0.8, over: 1, lit: 1.15, shapes: [limb([chest[0] - 5, chest[1] + 10.5, chest[2] + 2], [chest[0] - 3.2, chest[1] + 3, chest[2] + 7.6], 1.9), limb([chest[0] - 3.2, chest[1] + 3, chest[2] + 7.6], [hip[0] + 3, beltY + 2, hip[2] + 7.8], 1.9), limb([chest[0] + 5, chest[1] + 10.5, chest[2] + 2], [chest[0] + 3.4, chest[1] + 3.4, chest[2] + 7.4], 1.9), limb([chest[0] + 3.4, chest[1] + 3.4, chest[2] + 7.4], [chest[0] + 0.6, chest[1] - 3, chest[2] + 7.8], 1.9)] },
          neck(chest, headC),
          { name: 'belt', mat: 'belt', k: 0, over: 2, shapes: [cut(ovoid([hip[0], beltY, hip[2]], [12, 16, 10.2]), (x, y) => Math.abs(y - beltY) - 2.3)] },
          { name: 'knot', mat: 'belt', k: 0.6, over: 3, shapes: [ovoid([hip[0] + 0.4, beltY, hip[2] + 10.2], [3.2, 2.8, 2]), limb([hip[0], beltY - 1, hip[2] + 10.4], [hip[0] - 5 - t, beltY - 11.5, hip[2] + 12], 1.7, 2), limb([hip[0] + 1, beltY - 1, hip[2] + 10.4], [hip[0] + 5.4 - t, beltY - 10.6, hip[2] + 12.4], 1.7, 2)] },
          sleeve(0), sleeve(1),
          ...[0, 1].map((i) => ({ name: `fore${i}`, mat: 'skin', k: 1, shapes: [limb(lerp(el[i], hands[i], 0.5), hands[i], 3.2, 2.8)] })),
          // Las manos abiertas a medias, listas para agarrar.
          ...[0, 1].map((i) => { const c = hands[i], u = norm(sub(hands[i], el[i])); return { name: `hand${i}`, mat: 'skin', k: 1.1, over: 1, shapes: [ovoid(c, [4, 4.1, 3.4]), ...[-1.9, 0, 1.9].map((q) => limb(add(c, [q, 1.6, 0.8]), add(c, [q * 1.3 + u[0] * 1.5, 5.6, 2.2]), 1.45, 1.2)), limb(add(c, [i ? -3 : 3, 0, 1]), add(c, [i ? -5 : 5, 3, 2]), 1.5, 1.2)] }; }),
          ...h.groups,
        ],
        marks: h.marks, headC,
      };
    },
  },
};
/** Un tenis a la altura de un pie que cuelga, con la punta hacia abajo. */
function hanging(g, dy) {
  const a = 0.5;
  return { ...g, paint: (x, y, z) => { const v = y - dy; return g.paint(x, v * Math.cos(a) + (z + 5) * Math.sin(a), 0); }, shapes: g.shapes.map((f) => (x, y, z) => { const v = y - dy - 5, q = z + 5; return f(x, v * Math.cos(a) + q * Math.sin(a) + 5, -v * Math.sin(a) + q * Math.cos(a) - 5); }) };
}

const only = process.argv.find((a) => a.startsWith('--solo='))?.slice(7).split(',');
const still = process.argv.includes('--quietos');
const drawFrame = (p, i, hair) => { const s = still ? 0 : i / (p.frames - 1), b = athlete(p.build(s * s * (3 - 2 * s)), p.view, hair); return render(b.groups, b.view, b.marks); };

// ── El Atleta (decisión 0079) ───────────────────────────────────────────────
/** Las proporciones sobre el cuerpo de arriba: la cabeza (`head`), lo alto y lo ancho del cuerpo, y lo que engorda (`grow`). */
const ATHLETE = { head: 0.8, tall: 1.07, wide: 0.97, grow: 0.45 };
const HEAD = ['head', 'ears', 'hair', 'headband'];
/** Lo que se carga o se amarra no engorda con el cuerpo. */
const THING = /^(db|bar|disco|post|bottle|knot)/;
/** Lo que se agranda la vista: el Atleta es más alto que el cuerpo de arriba. */
const AIR = { x: 12, y: 16 };
/** Los peinados que se escogen en Tú. El primero es el de siempre y va completo; de los demás se guarda solo lo que cambia. */
export const HAIRS = ['copete', 'corto', 'chino', 'chongo'];
const CURLS = [[-8, 6, 3], [-5, 10, 4], [0, 12, 4], [5, 11, 3], [8.6, 7, 2], [-3, 13, -1], [4, 13.4, -2], [-9, 9, -1], [9.6, 10, -3], [1, 8.8, 8], [-5, 7.6, 7.4], [6, 8, 6.6]];
/** Cabeza chica y piernas largas: el mismo cuerpo y las mismas poses, estirados. */
function athlete(b, view, hair = HAIRS[0]) {
  const { head: hy, tall: by, wide: bx, grow } = ATHLETE, c = b.headC;
  // La cabeza se encoge desde el cuello, que sí se movió con el cuerpo.
  const nape = [c[0], c[1] - 10, c[2]], base = [nape[0] * bx, nape[1] * by, nape[2]];
  const onHead = (q) => q.map((v, i) => base[i] + (v - nape[i]) * hy);
  const groups = b.groups.map((g) => {
    if (HEAD.includes(g.name)) return { ...g, shapes: g.shapes.map((f) => (x, y, z) => f(nape[0] + (x - base[0]) / hy, nape[1] + (y - base[1]) / hy, nape[2] + (z - base[2]) / hy) * hy) };
    const more = THING.test(g.name) || g.mat === 'belt' ? 0 : grow, inv = (h) => (x, y, z) => h(x / bx, y / by, z);
    return { ...g, paint: g.paint && inv(g.paint), shapes: g.shapes.map((f) => (x, y, z) => f(x / bx, y / by, z) * Math.min(1, by) + more) };
  });
  // La cara, otra vez: en una cabeza chica caben menos pixeles.
  const at = (x, y, z) => onHead([c[0] + x, c[1] + y, c[2] + z]), W = LETTERS.gi[5], B = LETTERS.hair[1], D = LETTERS.skin[0];
  const mane = groups.find((g) => g.name === 'hair'), base0 = mane.shapes[0];
  if (hair === 'corto') mane.shapes = [(x, y, z) => base0(x, y, z) + 0.7];
  if (hair === 'chongo') mane.shapes = [base0, ball(at(2, 13.6, -3), 4.6 * hy), limb(at(0, 10, 2), at(2, 12, -2), 3 * hy, 3 * hy)];
  if (hair === 'chino') mane.shapes = [base0, ...CURLS.map((q) => ball(at(...q), 3.5 * hy))];
  const marks = [[at(-5.8, 2.2, 8), 'head', [`${B}${B}${B}`, ` ${W}o`, '  o']], [at(2.4, 2.2, 8.6), 'head', [`${B}${B}${B}`, `o${W} `, 'o  ']], [at(-2, -6, 8.6), 'head', [`${D}${D}${D}`]]];
  return { groups, marks, view: { ...view, w: view.w + AIR.x, cx: view.cx + AIR.x / 2, h: view.h + AIR.y, floor: view.floor + AIR.y } };
}

/** Cada pose y sus cuadros, en letras: { push: [filas, …], … }. Se reparten entre los núcleos de la computadora. */
export async function frames(hair = HAIRS[0]) {
  const jobs = Object.entries(POSES).filter(([k]) => !only || only.includes(k)).flatMap(([k, p]) => Array.from({ length: still ? 1 : p.frames }, (_, i) => [k, i, hair]));
  const out = {};
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs.length, os.availableParallelism()) }, () => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2), workerData: { monito: true } });
    const give = () => (next < jobs.length ? w.postMessage(jobs[next++]) : w.terminate().then(done));
    w.on('message', ([k, i, rows]) => { (out[k] ??= [])[i] = rows; give(); });
    w.on('error', fail);
    give();
  })));
  return Object.fromEntries(Object.keys(POSES).filter((k) => out[k]).map((k) => [k, out[k]]));
}
if (!isMainThread && workerData?.monito) parentPort.on('message', ([k, i, hair]) => parentPort.postMessage([k, i, drawFrame(POSES[k], i, hair)]));

/** Los colores para revisar fuera de la app (la app usa los de theme.ts, con los mismos valores). */
export const RAMPS = {
  skin: ['#7E3438', '#A84F45', '#CC7355', '#EB9A70', '#FFBC8F', '#FFDDB8'],
  hair: ['#1B1026', '#2A1830', '#40203A', '#5C2C44', '#7C3C50', '#A85C60'],
  gi: ['#6A6C8C', '#A3A5BC', '#CFCFDA', '#EDEBE8', '#FFF9EE', '#FFFFFF'],
  belt: ['#0B2358', '#123D8F', '#184DB0', '#1F5FD0', '#4F86E8', '#86AFF6'],
  tank: ['#0C4A48', '#0F6A64', '#128479', '#16A090', '#3CC2AC', '#86E4CC'],
  shorts: ['#1B1026', '#2C1A36', '#40264A', '#563460', '#744C7C', '#9C74A0'],
  shoe: ['#8C5A50', '#C89A7E', '#EBD0AE', '#FFF1D8', '#FFFAF0', '#FFFFFF'],
  band: ['#8A2410', '#B83418', '#E04A22', '#FF6A3C', '#FF9468', '#FFC4A0'],
  iron: ['#1B1026', '#2C2036', '#423449', '#5E4E62', '#857484', '#BBAAB2'],
  steel: ['#5A4658', '#7E6A78', '#A8949C', '#CDBCBC', '#EEE2D8', '#FFFFFF'],
};
export const PREVIEW_COLORS = { [OUTLINE]: '#1B1026', ...Object.fromEntries(Object.entries(RAMPS).flatMap(([m, r]) => r.map((c, i) => [LETTERS[m][i], c]))) };

/** Un monito como SVG de pixeles, para las vistas previas. */
export const spriteSvg = (rows, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" shape-rendering="crispEdges">${rows.map((r, yy) => [...r].map((c, xx) => (c === EMPTY ? '' : `<rect x="${xx}" y="${yy}" width="1.02" height="1.02" fill="${PREVIEW_COLORS[c]}"/>`)).join('')).join('')}</g>`;
export const groundOf = (rows) => rows.length - [...rows].reverse().findIndex((r) => r.replace(/\./g, ''));

const main = isMainThread && process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

// ── Escribir los datos ──────────────────────────────────────────────────────
/** Una fila comprimida: cuántas veces va cada letra («12.3o»), porque son muchos cuadros. */
const pack = (row) => row.replace(/(.)\1*/g, (m, c) => (m.length > 1 ? `${m.length}~${c}` : c));
function write(all) {
  const body = Object.entries(all)
    .map(([pose, fs_]) => `  ${pose}: {\n    w: ${fs_[0][0].length},\n    h: ${fs_[0].length},\n    ground: ${groundOf(fs_[0])},\n    frames: [\n${fs_.map((rows) => `      '${rows.map(pack).join('/')}',`).join('\n')}\n    ],\n  },`)
    .join('\n');
  fs.writeFileSync(
    SALIDA,
    `// Generado por tools/monito/sprites.mjs: no se edita a mano (decisiones 0029, 0068 y 0079).
// Los monitos en pixel art: una cuadrícula de letras por cuadro. «${EMPTY}» es vacío y «${OUTLINE}» el contorno; cada material tiene seis
// tonos, de la línea al brillo (SPRITE_LETTERS). Los colores los pone \`spritePalette\` en theme.ts. Las filas van separadas
// por «/» y comprimidas: «3~a» son tres «a». El primer cuadro es la pose quieta; los demás, su movimiento de ida.
import type { Pose } from './index';

export interface Sprite {
  w: number;
  h: number;
  /** La fila donde el monito pisa el piso (la de abajo de su contorno, más uno). */
  ground: number;
  frames: readonly string[];
}

/** Lo que mide alguien parado, en pixeles del dibujo: todas las poses van a la misma escala. */
export const SPRITE_STAND = ${STAND};

/** Las letras de cada material, del tono de línea al brillo. */
export const SPRITE_LETTERS = {
${Object.entries(LETTERS).map(([m, l]) => `  ${m}: '${l}',`).join('\n')}
} as const;

export const SPRITES: Record<Pose, Sprite> = {
${body}
};
`,
  );
  console.log('sprites.ts', Math.round(fs.statSync(SALIDA).size / 1024), 'KB');
}

/**
 * Un peinado, como lo que cambia sobre el de siempre: por fila, `renglón:columna:letras`, y las filas separadas por «/».
 * Casi todo el cuerpo es igual: guardarlo completo otra vez pesaría tres veces más.
 */
function patch(was, now) {
  const out = [];
  now.forEach((row, y) => {
    const old = was[y];
    if (row === old) return;
    let a = 0, z = row.length;
    while (row[a] === old[a]) a++;
    while (row[z - 1] === old[z - 1]) z--;
    out.push(`${y}:${a}:${pack(row.slice(a, z))}`);
  });
  return out.join('/');
}
function writeHair(all, styles) {
  const file = path.join(path.dirname(SALIDA), 'hair.ts');
  fs.writeFileSync(
    file,
    `// Generado por tools/monito/sprites.mjs: no se edita a mano (decisión 0080).
// Los peinados del Atleta: solo los pixeles que cambian sobre SPRITES, por cuadro, como «renglón:columna:letras».
import type { Pose } from './index';

export const HAIR_STYLES = [${HAIRS.map((h) => `'${h}'`).join(', ')}] as const;
export type HairStyle = (typeof HAIR_STYLES)[number];

export const HAIR: Record<Exclude<HairStyle, '${HAIRS[0]}'>, Record<Pose, readonly string[]>> = {
${Object.entries(styles).map(([h, poses]) => `  ${h}: {\n${Object.entries(poses).map(([p, fs_]) => `    ${p}: [\n${fs_.map((rows, i) => `      '${patch(all[p][i], rows)}',`).join('\n')}\n    ],`).join('\n')}\n  },`).join('\n')}
};
`,
  );
  console.log('hair.ts', Math.round(fs.statSync(file).size / 1024), 'KB');
}

if (main) {
  const all = await frames();
  if (!only && !still) {
    write(all);
    const styles = {};
    for (const h of HAIRS.slice(1)) styles[h] = await frames(h);
    writeHair(all, styles);
  }
  if (process.argv.includes('--ver')) {
    const svg = (rows, s) => `<svg width="${rows[0].length * s}" height="${rows.length * s}">${spriteSvg(rows, 0, 0, s)}</svg>`;
    fs.writeFileSync(path.join(AQUI, 'sprites.html'), `<!doctype html><body style="margin:0;padding:24px;background:#F2EADB">${Object.values(all).map((fs_) => `<div style="display:flex;gap:16px;align-items:flex-end;margin-bottom:16px">${fs_.map((r) => svg(r, 5)).join('')}</div>`).join('')}</body>`);
  }
}
