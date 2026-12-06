// Los interiores de Rolar (decisión 0033): en vez de lugares del mundo, adentro de donde se entrena. Jiu jitsu en la
// academia (tatami en cuadros, cintas colgadas, trofeos, dummy, kimonos) y gym en el hierro: oscuro, un foco, rack,
// discos y gis, como los gyms de la vieja escuela. Sin marcas ni personas reales. Misma imprenta que los lugares: papel,
// la tinta morada de Rolar y una segunda tinta por escena. 390 × 400, sin personaje: el monito va en `ground`, en `x`.
// El rincón de arriba a la izquierda (x < 240, y < 165) va vacío: ahí escribe Hoy la fecha y el título.
import { DEEP, H, halftone, INK, ink, PAPER, W } from './lugares.mjs';

const f = (n) => (+n).toFixed(1);

/** Un piso en perspectiva desde `top` hasta abajo: cuadros que alternan dos rellenos (o uno con menos tinta), con fuga en `vx`. */
function floorGrid(top, vx, vy, cols, rows, fillA, fillB, line, opB = 1) {
  const xAt = (xb, y) => vx + ((xb - vx) * (y - vy)) / (H - vy);
  const ys = Array.from({ length: rows + 1 }, (_, i) => top + (H - top) * (i / rows) ** 1.35);
  const xs = Array.from({ length: cols + 1 }, (_, i) => -W * 0.9 + (W * 2.8 * i) / cols);
  let s = '';
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const [y0, y1] = [ys[r], ys[r + 1]];
      const pts = [[xAt(xs[c], y0), y0], [xAt(xs[c + 1], y0), y0], [xAt(xs[c + 1], y1), y1], [xAt(xs[c], y1), y1]];
      s += `<path d="M${pts.map(([x, y]) => `${f(x)},${f(y)}`).join(' L')}Z" fill="${(r + c) % 2 ? fillA : fillB}" fill-opacity="${(r + c) % 2 ? 1 : opB}" stroke="${line}" stroke-width="1.4"/>`;
    }
  return s;
}

/** Una cinta colgada de un gancho: dos tiras que caen, con la punta (la barra de grados) de otro color. */
function belt(x, y, len, color, tip, outline = DEEP) {
  return (
    `<path d="M${x - 5},${y} Q${x},${y - 8} ${x + 5},${y} L${x + 7},${y + len} L${x + 1},${y + len} L${x},${y + 8} L${x - 1},${y + len} L${x - 7},${y + len}Z" fill="${color}" stroke="${outline}" stroke-width="1.2"/>` +
    (tip ? `<rect x="${x - 7}" y="${y + len - 12}" width="6" height="8" fill="${tip}"/><rect x="${x + 1}" y="${y + len - 12}" width="6" height="8" fill="${tip}"/>` : '')
  );
}

/** Una copa de trofeo sobre su base. */
function trophy(x, base, h, cup, stand) {
  const w = h * 0.42;
  return (
    `<rect x="${f(x - w * 0.55)}" y="${f(base - h * 0.16)}" width="${f(w * 1.1)}" height="${f(h * 0.16)}" fill="${stand}"/>` +
    `<rect x="${f(x - 2)}" y="${f(base - h * 0.42)}" width="4" height="${f(h * 0.28)}" fill="${cup}"/>` +
    `<path d="M${f(x - w / 2)},${f(base - h)} L${f(x + w / 2)},${f(base - h)} Q${f(x + w / 2)},${f(base - h * 0.42)} ${f(x)},${f(base - h * 0.42)} Q${f(x - w / 2)},${f(base - h * 0.42)} ${f(x - w / 2)},${f(base - h)}Z" fill="${cup}"/>` +
    `<path d="M${f(x - w / 2)},${f(base - h * 0.9)} q${f(-w * 0.35)},0 ${f(-w * 0.3)},${f(h * 0.2)} q${f(w * 0.05)},${f(h * 0.1)} ${f(w * 0.35)},${f(h * 0.12)}" stroke="${cup}" stroke-width="2.4" fill="none"/>` +
    `<path d="M${f(x + w / 2)},${f(base - h * 0.9)} q${f(w * 0.35)},0 ${f(w * 0.3)},${f(h * 0.2)} q${f(-w * 0.05)},${f(h * 0.1)} ${f(-w * 0.35)},${f(h * 0.12)}" stroke="${cup}" stroke-width="2.4" fill="none"/>`
  );
}

/** El dummy de grappling: tronco con brazos abiertos y piernas, sin cara. */
function dummy(x, base, s, fill) {
  const k = (n) => f(n * s);
  return `<g transform="translate(${x} ${base})" fill="${fill}"><ellipse cx="0" cy="${k(-112)}" rx="${k(13)}" ry="${k(15)}"/><path d="M${k(-20)},${k(-96)} Q0,${k(-104)} ${k(20)},${k(-96)} L${k(46)},${k(-80)} L${k(42)},${k(-70)} L${k(18)},${k(-78)} L${k(16)},${k(-40)} L${k(22)},0 L${k(6)},0 L0,${k(-36)} L${k(-6)},0 L${k(-22)},0 L${k(-16)},${k(-40)} L${k(-18)},${k(-78)} L${k(-42)},${k(-70)} L${k(-46)},${k(-80)}Z"/></g>`;
}

/** Un kimono colgado de su gancho, con la cinta amarrada. */
function hangingGi(x, y, color, beltColor) {
  return (
    `<circle cx="${x}" cy="${y - 4}" r="3" fill="${DEEP}"/>` +
    `<path d="M${x - 26},${y + 8} L${x - 8},${y} L${x},${y + 10} L${x + 8},${y} L${x + 26},${y + 8} L${x + 36},${y + 40} L${x + 24},${y + 44} L${x + 18},${y + 30} L${x + 18},${y + 78} L${x - 18},${y + 78} L${x - 18},${y + 30} L${x - 24},${y + 44} L${x - 36},${y + 40}Z" fill="${color}" stroke="${DEEP}" stroke-width="1.4"/>` +
    `<path d="M${x - 8},${y} L${x + 6},${y + 34} M${x + 8},${y} L${x - 4},${y + 22}" stroke="${DEEP}" stroke-width="1.2" fill="none"/>` +
    `<rect x="${x - 18}" y="${y + 50}" width="36" height="6" fill="${beltColor}"/>`
  );
}

/** Un disco de pesas visto de frente: aro, cara y centro. */
function plate(cx, cy, r, face, rim) {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${rim}"/><circle cx="${cx}" cy="${cy}" r="${f(r * 0.78)}" fill="${face}"/><circle cx="${cx}" cy="${cy}" r="${f(r * 0.2)}" fill="${rim}"/><circle cx="${cx}" cy="${cy}" r="${f(r * 0.08)}" fill="${face}"/>`;
}

/** Una mancuerna de lado: dos cabezas y el mango. */
function dumbbell(x, y, w, h, c) {
  return `<rect x="${x}" y="${y}" width="${f(w * 0.28)}" height="${h}" rx="2" fill="${c}"/><rect x="${f(x + w * 0.72)}" y="${y}" width="${f(w * 0.28)}" height="${h}" rx="2" fill="${c}"/><rect x="${f(x + w * 0.28)}" y="${f(y + h * 0.38)}" width="${f(w * 0.44)}" height="${f(h * 0.24)}" fill="${c}"/>`;
}

/** Una cadena que cuelga: eslabones alternados. */
function chain(x, y0, y1, c) {
  let s = '';
  for (let y = y0, i = 0; y < y1; y += 9, i++) s += i % 2 ? `<rect x="${x - 1.5}" y="${y}" width="3" height="11" rx="1.5" fill="${c}"/>` : `<ellipse cx="${x}" cy="${y + 5}" rx="4" ry="6" fill="none" stroke="${c}" stroke-width="2.2"/>`;
  return s;
}

const text = (x, y, size, fill, t, anchor = 'middle', spacing = 2) =>
  `<text x="${x}" y="${y}" font-family="Inter" font-weight="900" font-size="${size}" letter-spacing="${spacing}" text-anchor="${anchor}" fill="${fill}">${t}</text>`;

export const INTERIORS = [
  {
    // La academia de día: tatami en cuadros, la pared con las cinco cintas, la repisa de trofeos, el dummy y el «OSS».
    id: 'academia', kind: 'bjj', name: 'Academia', spot: '#E5352B', ground: 368, x: 196,
    draw(S) {
      let s = `<rect width="${W}" height="${H}" fill="${PAPER}"/>${halftone(0, 286, INK, 0.28, 0.8, 7)}`;
      // Las colchonetas de la pared (protección), a media altura.
      s += ink(`<rect y="196" width="${W}" height="92" fill="${INK}" fill-opacity=".22"/>` + Array.from({ length: 7 }, (_, i) => `<rect x="${i * 58 - 4}" y="196" width="2" height="92" fill="${INK}" fill-opacity=".45"/>`).join(''));
      // El tatami: cuadros de la segunda tinta, uno lleno y otro más claro, con fuga en el centro.
      s += ink(floorGrid(286, 195, 120, 9, 4, S, S, PAPER, 0.72));
      s += `<rect y="284" width="${W}" height="4" fill="${DEEP}"/>`;
      // La barra de las cintas, sobre las colchonetas: blanca, azul, morada, café y negra (con su barra roja).
      s += `<rect x="16" y="172" width="128" height="7" rx="3" fill="${DEEP}"/>`;
      s += belt(32, 182, 66, PAPER, DEEP) + belt(56, 182, 66, INK, DEEP) + belt(80, 182, 66, '#5B2FA0', DEEP) + belt(104, 182, 66, '#6B4226', DEEP) + belt(128, 182, 66, '#16102E', S, PAPER);
      // La repisa de trofeos.
      s += `<rect x="236" y="138" width="138" height="6" fill="${DEEP}"/>` + trophy(256, 138, 40, S, DEEP) + trophy(292, 138, 56, INK, DEEP) + trophy(330, 138, 46, S, DEEP) + trophy(360, 138, 32, INK, DEEP);
      // El estandarte «OSS».
      s += `<path d="M300,14 L354,14 L354,58 L327,50 L300,58Z" fill="${S}"/>` + text(327, 42, 20, PAPER, 'OSS', 'middle', 1);
      // El dummy a la derecha.
      s += dummy(338, 330, 1.05, DEEP);
      return s;
    },
  },
  {
    // La academia de noche: luz de foco sobre el tatami, kimonos colgados en fila, el pizarrón con la técnica del día.
    id: 'tatami', kind: 'bjj', name: 'Tatami', spot: '#1F8F6A', ground: 368, x: 196,
    draw(S) {
      let s = `<rect width="${W}" height="${H}" fill="${PAPER}"/>`;
      s += ink(`<rect width="${W}" height="288" fill="${DEEP}" fill-opacity=".9"/>${halftone(0, 288, INK, 0.5, 1.2, 6)}`);
      // Los focos del techo y su luz.
      for (const x of [80, 195, 310]) s += `<rect x="${x - 16}" y="0" width="32" height="8" fill="${DEEP}"/><path d="M${x - 16},8 L${x + 16},8 L${x + 70},288 L${x - 70},288Z" fill="${PAPER}" fill-opacity=".12"/>`;
      s += ink(floorGrid(288, 195, 100, 9, 4, S, S, DEEP, 0.7));
      s += `<rect y="286" width="${W}" height="4" fill="${DEEP}"/>`;
      // Los kimonos colgados a la izquierda, abajo del título; el pizarrón a la derecha.
      s += hangingGi(40, 180, PAPER, INK) + hangingGi(104, 186, '#2B2357', '#16102E');
      s += `<rect x="236" y="96" width="132" height="92" fill="${DEEP}" stroke="${PAPER}" stroke-opacity=".5" stroke-width="3"/>` + text(302, 124, 13, PAPER, 'HOY', 'middle', 3);
      s += `<path d="M252,150 q20,-16 40,0 t40,0" stroke="${S}" stroke-width="3" fill="none"/><circle cx="262" cy="166" r="5" fill="none" stroke="${PAPER}" stroke-width="2"/><path d="M276,166 L344,166" stroke="${PAPER}" stroke-width="2" stroke-dasharray="5 5"/>`;
      // Dos dummies al fondo, a la derecha.
      s += dummy(340, 300, 0.8, DEEP) + dummy(372, 298, 0.72, DEEP);
      return s;
    },
  },
  {
    // El hierro: gym oscuro de la vieja escuela. Un foco, el rack con la barra cargada, discos, mancuernas, cadena y gis.
    id: 'hierro', kind: 'gym', name: 'Hierro', spot: '#F2A900', ground: 370, x: 196,
    draw(S) {
      let s = `<rect width="${W}" height="${H}" fill="${DEEP}"/>`;
      // Ladrillo de la pared, apenas.
      for (let y = 10, r = 0; y < 290; y += 18, r++) for (let x = r % 2 ? -20 : 0; x < W; x += 40) s += `<rect x="${x + 1}" y="${y}" width="38" height="16" fill="${INK}" fill-opacity=".16"/>`;
      // El foco y su luz.
      s += `<rect x="304" y="0" width="2" height="34" fill="${PAPER}" fill-opacity=".5"/><path d="M286,48 L324,48 L314,34 L296,34Z" fill="${INK}"/><circle cx="305" cy="50" r="6" fill="${S}"/>`;
      s += `<path d="M288,50 L322,50 L370,372 L60,372Z" fill="${S}" fill-opacity=".14"/>`;
      // El piso de hule.
      s += `<rect y="300" width="${W}" height="100" fill="#120C26"/>` + Array.from({ length: 5 }, (_, i) => `<rect x="${i * 86 - 20}" y="300" width="1.5" height="100" fill="${INK}" fill-opacity=".5"/>`).join('') + `<rect y="340" width="${W}" height="1.5" fill="${INK}" fill-opacity=".5"/>`;
      // El rack: dos postes, travesaño, ganchos y la barra cargada.
      s += `<rect x="108" y="172" width="10" height="134" fill="${INK}"/><rect x="272" y="172" width="10" height="134" fill="${INK}"/><rect x="100" y="166" width="190" height="10" fill="${INK}"/>`;
      for (let y = 188; y < 300; y += 14) s += `<circle cx="113" cy="${y}" r="1.6" fill="${DEEP}"/><circle cx="277" cy="${y}" r="1.6" fill="${DEEP}"/>`;
      s += `<rect x="40" y="212" width="310" height="5" fill="${PAPER}" fill-opacity=".85"/>` + plate(70, 214, 40, INK, '#16102E') + plate(320, 214, 40, INK, '#16102E') + plate(88, 214, 30, S, '#16102E') + plate(302, 214, 30, S, '#16102E');
      s += chain(258, 0, 160, PAPER);
      // El árbol de discos a la derecha y el rack de mancuernas a la izquierda.
      s += `<rect x="352" y="252" width="6" height="54" fill="${INK}"/><rect x="336" y="302" width="38" height="6" fill="${INK}"/>` + plate(355, 272, 18, INK, '#16102E') + plate(355, 290, 13, S, '#16102E');
      s += `<rect x="8" y="270" width="84" height="5" fill="${INK}"/><rect x="8" y="300" width="84" height="5" fill="${INK}"/><rect x="10" y="275" width="4" height="30" fill="${INK}"/><rect x="86" y="275" width="4" height="30" fill="${INK}"/>`;
      for (const [x, w, h] of [[14, 22, 13], [40, 22, 15], [66, 22, 17]]) s += dumbbell(x, 270 - h, w, h, PAPER) + dumbbell(x, 300 - h - 1, w, h + 2, S);
      // El cartel de la pared y el gis en el aire.
      s += `<rect x="284" y="90" width="92" height="40" fill="none" stroke="${S}" stroke-width="2.5"/>` + text(330, 116, 15, S, 'HIERRO', 'middle', 3);
      for (let i = 0; i < 70; i++) {
        const x = 120 + ((i * 53) % 160), y = 250 + ((i * 37) % 110);
        s += `<circle cx="${x}" cy="${y}" r="${f(0.8 + (i % 3) * 0.5)}" fill="${PAPER}" fill-opacity=".35"/>`;
      }
      return s;
    },
  },
  {
    // El sótano: costal, banca plana, pesas rusas y espejo con su reflejo. Para el día de empuje o de pierna.
    id: 'sotano', kind: 'gym', name: 'Sótano', spot: '#E5352B', ground: 370, x: 196,
    draw(S) {
      let s = `<rect width="${W}" height="${H}" fill="#1B1340"/>${halftone(0, 300, INK, 0.45, 0.6, 6)}`;
      // El espejo grande a la derecha, con dos rayas de reflejo.
      s += `<rect x="244" y="80" width="132" height="186" fill="${INK}" fill-opacity=".35" stroke="${PAPER}" stroke-opacity=".35" stroke-width="3"/><path d="M262,98 L298,98 L272,250 L254,250Z" fill="${PAPER}" fill-opacity=".08"/><path d="M314,98 L326,98 L298,250 L290,250Z" fill="${PAPER}" fill-opacity=".06"/>`;
      // El costal colgado a la izquierda, abajo del título (la cadena, en la tinta morada, casi no se ve).
      s += chain(52, 0, 166, INK) + `<rect x="30" y="164" width="44" height="100" rx="16" fill="${S}"/><rect x="30" y="184" width="44" height="6" fill="#16102E"/><rect x="30" y="242" width="44" height="6" fill="#16102E"/>`;
      // Piso y banca plana.
      s += `<rect y="296" width="${W}" height="104" fill="#100A22"/><rect y="296" width="${W}" height="3" fill="${INK}"/>`;
      s += `<rect x="248" y="270" width="110" height="14" rx="5" fill="${S}"/><rect x="262" y="284" width="8" height="30" fill="${INK}"/><rect x="336" y="284" width="8" height="30" fill="${INK}"/><rect x="254" y="312" width="96" height="5" fill="${INK}"/>`;
      // Pesas rusas en el piso.
      for (const [x, r] of [[44, 15], [82, 12], [114, 10]]) s += `<path d="M${x - r * 0.6},${300 - r * 1.6} q${r * 0.6},${-r * 1.1} ${r * 1.2},0" stroke="${PAPER}" stroke-width="4" fill="none"/><circle cx="${x}" cy="${300 - r * 0.6}" r="${r}" fill="${PAPER}"/>`;
      // La palabra de la pared.
      s += text(310, 62, 18, S, 'UNA MÁS', 'middle', 4);
      return s;
    },
  },
];
