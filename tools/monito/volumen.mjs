// El motor de los monitos con volumen (decisión 0068): el cuerpo se modela en 3D con formas suaves (distancias), se mira con
// una cámara fija, se ilumina desde arriba a la izquierda y cada pixel se redondea a uno de los seis tonos de su material.
// De ahí salen los músculos, los pliegues, las sombras que una parte echa sobre otra y el contorno. El resultado es una
// cuadrícula de letras; los colores los pone la app (apps/mobile/src/theme.ts, `spritePalette`).
//
// Medidas: una unidad es un pixel. x a la derecha, y hacia arriba (0 es el piso), z hacia quien mira.

/** Las letras de cada material, del más oscuro (línea) al más claro (brillo). Sin números: al guardar, son conteos. */
export const LETTERS = {
  wrap: '()[]{}', skin: 'aAbBcC', hair: 'hHiIjJ', gi: 'gGfFvV', belt: 'eEdDyY', tank: 'tTuUxX', shorts: 'sSrRqQ', shoe: 'wWzZ+*', band: 'nNmMlL', iron: 'pPkK=#', steel: '?!@$%&',
};
export const OUTLINE = 'o';
export const EMPTY = '.';

// ── Vectores ────────────────────────────────────────────────────────────────
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => mul(a, 1 / (len(a) || 1));
export const lerp = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ── Formas: la distancia de un punto a su superficie (negativa adentro) ─────
export const ball = (c, r) => (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r;
export const ovoid = (c, r) => (x, y, z) => {
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2];
  const k0 = Math.hypot(a, b, d), k1 = Math.hypot(a / r[0], b / r[1], d / r[2]);
  return k1 ? (k0 * (k0 - 1)) / k1 : -Math.min(...r);
};
/** Un hueso con carne: de `a` (radio `r1`) a `b` (radio `r2`). */
export const limb = (a, b, r1, r2 = r1) => {
  const d = sub(b, a), dd = dot(d, d);
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const t = cl((px * d[0] + py * d[1] + pz * d[2]) / dd);
    return Math.hypot(px - d[0] * t, py - d[1] * t, pz - d[2] * t) - (r1 + (r2 - r1) * t);
  };
};
/** Un cilindro de tapas planas, de `a` a `b`; `e` redondea la orilla. */
export const rod = (a, b, r, e = 0.4) => {
  const L = len(sub(b, a)), u = norm(sub(b, a));
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const h = px * u[0] + py * u[1] + pz * u[2];
    const rad = Math.sqrt(Math.max(0, px * px + py * py + pz * pz - h * h));
    const dx = rad - r + e, dy = Math.abs(h - L / 2) - L / 2 + e;
    return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - e;
  };
};
/** Un cono de tela, de tapas planas: la manga o la pierna del pantalón. */
export const cuff = (a, b, r1, r2) => {
  const L = len(sub(b, a)), u = norm(sub(b, a));
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const h = px * u[0] + py * u[1] + pz * u[2];
    const rad = Math.sqrt(Math.max(0, px * px + py * py + pz * pz - h * h));
    return Math.max(rad - (r1 + (r2 - r1) * cl(h / L)), -h - 0.5, h - L) * 0.9;
  };
};
export const slab = (c, half, e = 0.6) => (x, y, z) => {
  const a = Math.abs(x - c[0]) - half[0] + e, b = Math.abs(y - c[1]) - half[1] + e, d = Math.abs(z - c[2]) - half[2] + e;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - e;
};
export const cut = (f, g) => (x, y, z) => Math.max(f(x, y, z), g(x, y, z));

/** El codo o la rodilla: dónde queda entre `a` y `b`, doblando hacia `pole`. */
export function bend(a, b, l1, l2, pole) {
  const d = sub(b, a);
  const D = Math.min(len(d), (l1 + l2) * 0.999);
  const u = norm(d);
  const h = (l1 * l1 - l2 * l2 + D * D) / (2 * D);
  const side = norm(sub(pole, mul(u, dot(pole, u))));
  return add(add(a, mul(u, h)), mul(side, Math.sqrt(Math.max(0, l1 * l1 - h * h))));
}

// ── Pintar ──────────────────────────────────────────────────────────────────
const LIGHT = norm([-0.55, 0.72, 0.62]);
const FILL = norm([0.7, 0.1, 0.5]);
const SHARP = { iron: 0.55, steel: 0.8, hair: 0.35, shoe: 0.2, skin: 0.1 };
/** De qué cantidad de luz en adelante va cada tono (del 1 al 5). */
const STEPS = [0.27, 0.45, 0.68, 0.87];

/**
 * Grupos: { name, k (qué tan suave se unen sus formas), shapes, mat o paint(x, y, z), zone(x, y, z) }. Entre grupos hay línea; dentro, no.
 * `zone`: el nombre de la parte donde cae ese punto (la rodilla), o null. No cambia el dibujo: deja saber qué pixeles son de ella.
 * `view`: { w, h, floor (fila del piso), cx (columna del centro), yaw, pitch (grados), scale }.
 * `marks`: [punto 3D, grupo, dibujo de letras]: la cara, que a este tamaño se pone pixel por pixel.
 */
export const render = (groups, view, marks = []) => renderZones(groups, view, marks).rows;
/** Lo mismo, y además de qué parte es cada pixel y con qué tono quedó: { rows, spots: [{ x, y, zone, tone }] }. */
export function renderZones(groups, view, marks = []) {
  const { w, h, floor, cx, yaw = 0, pitch = 8, scale = 1 } = view;
  const [cy, sy] = [Math.cos((yaw * Math.PI) / 180), Math.sin((yaw * Math.PI) / 180)];
  const [cp, sp] = [Math.cos((pitch * Math.PI) / 180), Math.sin((pitch * Math.PI) / 180)];
  // Del lado de la cámara al del cuerpo, y de regreso.
  const toBody = (x, y, z) => { const y1 = y * cp + z * sp, z1 = -y * sp + z * cp; return [x * cy - z1 * sy, y1, x * sy + z1 * cy]; };
  const toView = ([x, y, z]) => { const x1 = x * cy + z * sy, z1 = -x * sy + z * cy; return [x1, y * cp - z1 * sp, y * sp + z1 * cp]; };
  const near = (g, x, y, z) => {
    let d = 1e9;
    for (const f of g.shapes) {
      const e = f(x, y, z);
      if (g.k) { const q = Math.max(g.k - Math.abs(d - e), 0) / g.k; d = Math.min(d, e) - q * q * g.k * 0.25; } else if (e < d) d = e;
    }
    return d;
  };
  const field = (x, y, z) => { let d = 1e9; for (const g of groups) { const e = near(g, x, y, z); if (e < d) d = e; } return d; };
  const dir = toBody(0, 0, -1), light = toBody(...LIGHT), fill = toBody(...FILL), eye = mul(dir, -1);
  const half = norm(add(light, eye));

  const shoot = (px, py) => {
    const o = toBody((px - cx) / scale, (floor - py) / scale, 90);
    let t = 0;
    for (let i = 0; i < 90 && t < 180; i++) {
      const p = [o[0] + dir[0] * t, o[1] + dir[1] * t, o[2] + dir[2] * t];
      const d = field(...p);
      if (d < 0.04) {
        let gi = 0, best = 1e9;
        groups.forEach((g, k) => { const e = near(g, ...p); if (e < best) { best = e; gi = k; } });
        const g = groups[gi], e = 0.18, f = (a, b, c) => near(g, p[0] + a, p[1] + b, p[2] + c);
        const n = norm([f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e)]);
        const mat = g.paint ? g.paint(...p) : g.mat;
        // La sombra que otra parte echa encima, y lo que se oscurece en los huecos.
        let shade = 1;
        for (let s = 1.6; s < 34;) { const q = field(p[0] + n[0] * 0.5 + light[0] * s, p[1] + n[1] * 0.5 + light[1] * s, p[2] + n[2] * 0.5 + light[2] * s); if (q < 0.05) { shade = 0; break; } shade = Math.min(shade, (5 * q) / s); s += Math.max(0.5, q); }
        let ao = 0;
        for (const s of [1.2, 2.6, 4.6]) ao += (s - field(p[0] + n[0] * s, p[1] + n[1] * s, p[2] + n[2] * s)) / s / 3;
        const lam = Math.max(0, dot(n, light));
        const spec = Math.pow(Math.max(0, dot(n, half)), 26) * (SHARP[mat] ?? 0);
        const l = ((0.2 + 0.72 * lam * (0.35 + 0.65 * shade) + 0.12 * Math.max(0, dot(n, fill)) + 0.1 * Math.max(0, n[1])) * (1 - 0.5 * cl(ao)) + spec * shade) * (g.lit ?? 1);
        return { g: gi, mat, l, t, zone: g.zone?.(...p) ?? null };
      }
      t += d * 0.9;
    }
    return null;
  };

  const N = 3;
  const cells = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // Nueve rayos por pixel: gana la parte que más sale, con la luz promedio de esa parte.
    const by = new Map();
    let hits = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const r = shoot(x + (i + 0.5) / N, y + (j + 0.5) / N);
      if (!r) continue;
      hits++;
      const key = `${r.g}|${r.mat}`, c = by.get(key) ?? { g: r.g, mat: r.mat, l: 0, t: 0, n: 0, zones: {} };
      c.l += r.l; c.t += r.t; c.n++;
      if (r.zone) c.zones[r.zone] = (c.zones[r.zone] ?? 0) + 1;
      by.set(key, c);
    }
    const best = [...by.values()].sort((a, b) => b.n - a.n)[0];
    cells.push(hits >= 5 && best ? { g: best.g, mat: best.mat, t: best.t / best.n, tone: 1 + STEPS.filter((s) => best.l / best.n >= s).length, zone: Object.entries(best.zones).find(([, n]) => n > best.n / 2)?.[0] ?? null } : null);
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? null : cells[y * w + x]);
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // Un pixel suelto, de un tono que no tiene ningún vecino, ensucia: toma el de los de al lado.
  for (let pass = 0; pass < 2; pass++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = at(x, y);
    if (!c) continue;
    const near4 = N4.map(([a, b]) => at(x + a, y + b)).filter((q) => q && q.mat === c.mat && q.g === c.g);
    if (near4.length >= 3 && !near4.some((q) => q.tone === c.tone)) c.tone = near4.map((q) => q.tone).sort()[near4.length >> 1];
  }
  const rows = [], spots = [];
  for (let y = 0; y < h; y++) {
    let row = '';
    for (let x = 0; x < w; x++) {
      const c = at(x, y);
      if (!c) { row += N4.some(([a, b]) => at(x + a, y + b)) ? OUTLINE : EMPTY; continue; }
      // Otra parte más cerca me tapa: mi orilla va en el tono de línea, no en negro. Así se separan sin verse recortadas.
      const line = N4.some(([a, b]) => { const q = at(x + a, y + b); return q && q.g !== c.g && (groups[q.g].over ?? 0) >= (groups[c.g].over ?? 0) && c.t - q.t > 1.1; });
      row += LETTERS[c.mat][line ? 0 : c.tone];
      if (c.zone) spots.push({ x, y, zone: c.zone, tone: line ? 0 : c.tone });
    }
    rows.push(row);
  }
  // La cara: cada marca se proyecta y se pone solo donde de verdad se ve esa parte.
  const out = rows.map((r) => [...r]);
  for (const [p, name, art] of marks) {
    const v = toView(p), x0 = Math.floor(cx + v[0] * scale), y0 = Math.floor(floor - v[1] * scale);
    art.forEach((line, j) => [...line].forEach((ch, i) => {
      if (ch === ' ') return;
      const c = at(x0 + i, y0 + j);
      if (c && groups[c.g].name === name) out[y0 + j][x0 + i] = ch;
    }));
  }
  const done = out.map((r) => r.join(''));
  const edges = { arriba: done[0], abajo: done[h - 1], izquierda: done.map((r) => r[0]).join(''), derecha: done.map((r) => r[w - 1]).join('') };
  const touched = Object.entries(edges).filter(([, l]) => l.replace(/\./g, '')).map(([n]) => n);
  if (touched.length) throw new Error(`El dibujo toca el borde (${touched.join(', ')}): agranda la cuadrícula o mueve las partes.`);
  return { rows: done, spots };
}
