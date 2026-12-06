// Los lugares de Rolar (decisión 0029): escenas impresas a dos tintas sobre papel. La morada es de Rolar y va en todas;
// la segunda cambia con el lugar. Cada escena es un SVG de 390 × 400 sin personaje: el monito lo pone la app encima,
// parado en `ground`, centrado en `x`. Japón, Brasil y California son de jiu jitsu; playa, Miami y azotea, de gym;
// lago y hamaca, de descanso. Arriba a la izquierda queda aire para la fecha y el «Hoy».
export const W = 390;
export const H = 400;
export const PAPER = '#F2EADB';
export const INK = '#4B2FD1';
export const DEEP = '#2A1E5C';

const f = (n) => (+n).toFixed(1);

// ── Piezas de imprenta ──────────────────────────────────────────────────────
/** Trama de puntos que crece hacia abajo, como el cielo de un cartel impreso. */
export function halftone(y0, y1, ink, dens = 1, pow = 1.6, step = 6.5, w = W) {
  let d = '';
  for (let y = y0 + step / 2; y < y1; y += step) {
    for (let x = (Math.round(y / step) % 2) * (step / 2); x < w; x += step) {
      const r = step * 0.44 * Math.pow((y - y0) / (y1 - y0), pow) * dens;
      if (r > 0.3) d += `<circle cx="${f(x)}" cy="${f(y)}" r="${r.toFixed(2)}"/>`;
    }
  }
  return `<g fill="${ink}">${d}</g>`;
}
export const ridge = (y, amp, seed, attrs, freq = 8, w = W, h = H) => {
  let d = `M0,${y}`;
  for (let x = 0; x <= w + 13; x += 13) d += `L${x},${f(y - amp * (0.5 + 0.5 * Math.sin((x / w) * freq + seed) * Math.cos((x / w) * 5 + seed * 2)))}`;
  return `<path d="${d}L${w},${h}L0,${h}Z" ${attrs}/>`;
};
export const ground = (y, attrs) => `<path d="M0,${y} C100,${y - 10} 220,${y - 6} 300,${y - 14} C340,${y - 18} 370,${y - 14} ${W},${y - 12} L${W},${H} L0,${H}Z" ${attrs}/>`;
/** Las tintas se enciman como en la imprenta: multiplicar. */
export const ink = (s) => `<g style="mix-blend-mode:multiply">${s}</g>`;
function palm(x, y, h, c, lean = 0.12) {
  const top = [x + h * lean, y - h];
  let s = `<path d="M${x - 3},${y} Q${x + h * lean * 0.3},${y - h * 0.5} ${top[0] - 1.5},${top[1]} L${top[0] + 1.5},${top[1]} Q${x + h * lean * 0.3 + 4},${y - h * 0.5} ${x + 3},${y}Z" fill="${c}"/>`;
  for (const [a, l] of [[-160, 1], [-120, 0.9], [-70, 0.95], [-20, 1], [20, 0.9], [60, 0.85], [160, 0.7], [110, 0.75]]) {
    const r = (a * Math.PI) / 180, L = h * 0.42 * l;
    const ex = top[0] + Math.cos(r) * L, ey = top[1] + Math.sin(r) * L * 0.55 + L * 0.35;
    const mx = top[0] + Math.cos(r) * L * 0.5, my = top[1] + Math.sin(r) * L * 0.4 - 4;
    s += `<path d="M${f(top[0])},${f(top[1])} Q${f(mx)},${f(my - 5)} ${f(ex)},${f(ey)} Q${f(mx)},${f(my + 2)} ${f(top[0])},${f(top[1] + 2)}Z" fill="${c}"/>`;
  }
  return s;
}
function pine(x, y, h, c) {
  let s = `<rect x="${x - 2}" y="${y - h * 0.2}" width="4" height="${h * 0.2}" fill="${c}"/>`;
  for (let k = 0; k < 3; k++) {
    const top = y - h + k * h * 0.25, bw = h * (0.22 + k * 0.1);
    s += `<path d="M${x},${top} L${x + bw},${top + h * 0.42} L${x - bw},${top + h * 0.42}Z" fill="${c}"/>`;
  }
  return s;
}

// ── Los lugares ─────────────────────────────────────────────────────────────
export const SCENES = [
  {
    id: 'lago', kind: 'rest', name: 'Lago', spot: '#2F95D0', ground: 370, x: 160,
    draw(S) {
      let s = `<rect width="${W}" height="${H}" fill="${PAPER}"/>${halftone(40, 260, S, 0.6, 1.7)}<circle cx="290" cy="186" r="40" fill="${S}"/>`;
      s += ink(
        `<path d="M-20,262 L80,170 L140,222 L210,150 L330,262Z" fill="${INK}" fill-opacity=".3"/><path d="M180,262 L300,186 L410,262Z" fill="${INK}" fill-opacity=".42"/>` +
          `<rect y="262" width="${W}" height="70" fill="${INK}" fill-opacity=".22"/>` + [270, 280, 290, 300, 310].map((y, i) => `<rect x="${250 + i * 6}" y="${y}" width="${80 - i * 12}" height="3" fill="${S}"/>`).join('') +
          [282, 296, 310].map((y) => `<rect x="${20 + (y % 3) * 30}" y="${y}" width="60" height="2" fill="${PAPER}" opacity=".6"/>`).join('') +
          `<g fill="${INK}"><rect x="40" y="304" width="110" height="6"/><rect x="58" y="310" width="4" height="20"/><rect x="130" y="310" width="4" height="20"/></g>` +
          pine(20, 340, 120, INK) + pine(60, 336, 90, INK) + pine(352, 336, 130, INK) +
          `<g fill="${INK}"><rect x="250" y="300" width="60" height="38"/><path d="M242,302 L280,276 L318,302Z"/><rect x="274" y="316" width="12" height="22" fill="${S}"/></g>` +
          ground(352, `fill="${INK}"`),
      );
      return s;
    },
  },
  {
    id: 'hamaca', kind: 'rest', name: 'Hamaca', spot: '#FF9A3C', ground: 372, x: 210,
    draw(S) {
      let s = `<rect width="${W}" height="${H}" fill="${PAPER}"/>${halftone(40, 240, S, 0.7, 1.5)}<path d="M200,240 A62,62 0 0 1 324,240Z" fill="${S}"/>`;
      s += ink(
        `<rect y="240" width="${W}" height="54" fill="${INK}" fill-opacity=".3"/>` + [250, 262, 274].map((y, i) => `<rect x="${206 + i * 10}" y="${y}" width="${112 - i * 20}" height="3" fill="${S}"/>`).join('') +
          `<path d="M0,296 C120,288 260,292 ${W},286 L${W},${H} L0,${H}Z" fill="${INK}" fill-opacity=".18"/>` + halftone(300, 400, INK, 0.55, 0.8, 7) +
          palm(40, 340, 210, INK, 0.12) + palm(160, 336, 190, INK, -0.06) +
          `<path d="M66,180 Q110,250 166,182" stroke="${INK}" stroke-width="2" fill="none"/><path d="M70,190 Q110,262 162,192 L160,198 Q110,272 72,198Z" fill="${INK}"/>` +
          `<g fill="${INK}"><rect x="300" y="300" width="4" height="56"/><path d="M262,304 Q302,272 342,304Z"/><rect x="286" y="340" width="34" height="18" rx="3"/></g>`,
      );
      return s;
    },
  },
];

/** El atardecer en un disco (para el estilo «Atardecer» y las pantallas que no son Hoy): cuadrado de 300. */
export const SUNSET = {
  id: 'atardecer', size: 300, spot: '#FF5A36', ground: 236, x: 150,
  draw(S) {
    const w = 300, h = 300;
    return `<rect width="${w}" height="${h}" fill="${PAPER}"/>${halftone(20, 210, S, 0.85, 1.4, 6, w)}<circle cx="190" cy="150" r="46" fill="${S}"/>` +
      ink(ridge(170, 26, 1, `fill="${INK}" fill-opacity=".22"`, 8, w, h) + ridge(190, 22, 3, `fill="${INK}" fill-opacity=".38"`, 8, w, h) + ridge(212, 16, 5, `fill="${INK}" fill-opacity=".6"`, 8, w, h) +
        `<rect y="232" width="${w}" height="${h - 232}" fill="${INK}"/>`);
  },
};
