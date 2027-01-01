// Con qué mide la oficina de diseño: colores (morado, contraste), íconos (un PNG, pixel por pixel) y botones sin nombre.
import { createRequire } from 'node:module';
import zlib from 'node:zlib';

const canales = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Los colores escritos en un texto, como #RRGGBB. */
export const coloresDe = (s) => [
  ...[...s.matchAll(/(?<![&\w])#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?:[0-9a-fA-F]{2})?(?![0-9a-zA-Z])/g)].map((m) => [m[0], `#${m[1].length === 3 ? [...m[1]].map((x) => x + x).join('') : m[1]}`]),
  ...[...s.matchAll(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)[^)]*\)/g)].map((m) => [m[0], `#${m.slice(1, 4).map((x) => (+x).toString(16).padStart(2, '0')).join('')}`]),
];

/** El azul y el morado de antes de Barrio: vivos, ni casi negros ni casi blancos. La ciruela de hoy es apagada y no cuenta. */
export function esMorado(hex) {
  const [r, g, b] = canales(hex).map((x) => x / 255);
  const [hi, lo] = [Math.max(r, g, b), Math.min(r, g, b)];
  const d = hi - lo;
  if (!d) return false;
  const l = (hi + lo) / 2;
  const tono = (60 * (hi === r ? (g - b) / d : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) + 360) % 360;
  return tono >= 232 && tono <= 325 && d / (1 - Math.abs(2 * l - 1)) > 0.45 && l > 0.2 && l < 0.93;
}

const luz = (hex) => canales(hex).reduce((s, x, i) => s + [0.2126, 0.7152, 0.0722][i] * (x / 255 <= 0.04045 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4), 0);
export function contraste(a, b) {
  const [hi, lo] = [luz(a), luz(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Un PNG de 8 bits sin entrelazar (los de los íconos): medida, si trae transparencia y qué tan opaco es cada punto. */
export function abrirPng(b) {
  if (b.toString('latin1', 1, 4) !== 'PNG' || b[24] !== 8 || ![2, 6].includes(b[25]) || b[28]) throw new Error('no es un PNG de 8 bits, RGB o RGBA');
  const [ancho, alto, n] = [b.readUInt32BE(16), b.readUInt32BE(20), b[25] === 6 ? 4 : 3];
  const trozos = [];
  for (let i = 8; i < b.length; ) {
    const largo = b.readUInt32BE(i);
    if (b.toString('latin1', i + 4, i + 8) === 'IDAT') trozos.push(b.subarray(i + 8, i + 8 + largo));
    i += largo + 12;
  }
  const crudo = zlib.inflateSync(Buffer.concat(trozos));
  const fila = ancho * n;
  const px = Buffer.alloc(fila * alto);
  for (let y = 0; y < alto; y++) {
    const filtro = crudo[y * (fila + 1)];
    for (let x = 0; x < fila; x++) {
      const [a, u] = [x >= n ? px[y * fila + x - n] : 0, y ? px[(y - 1) * fila + x] : 0];
      const c = x >= n && y ? px[(y - 1) * fila + x - n] : 0;
      const [pa, pb, pc] = [Math.abs(u - c), Math.abs(a - c), Math.abs(a + u - 2 * c)];
      const suma = [0, a, u, (a + u) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][filtro];
      px[y * fila + x] = crudo[y * (fila + 1) + 1 + x] + suma;
    }
  }
  return { ancho, alto, conFondo: n === 3, alfa: (x, y) => (n === 3 ? 255 : px[(y * ancho + x) * 4 + 3]) };
}

/** Cuántos puntos del dibujo quedan fuera del círculo seguro. `sangra`: hacia dónde sí puede salirse (el brazo), en grados. */
export function fueraDelCirculo({ ancho, alto, alfa }, radio, sangra = null) {
  let n = 0;
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
    const [dx, dy] = [x + 0.5 - ancho / 2, y + 0.5 - alto / 2];
    if (alfa(x, y) < 24 || Math.hypot(dx, dy) <= (radio * ancho) / 2 + 1) continue;
    const giro = Math.abs(((Math.atan2(dy, dx) * 180) / Math.PI - (sangra?.hacia ?? 0) + 540) % 360 - 180);
    if (!sangra || giro > sangra.ancho) n++;
  }
  return n;
}

/** Los botones que solo traen un dibujo y no dicen qué hacen: quien usa el lector de pantalla oye «botón». Regresa sus renglones. */
export function sinNombre(texto) {
  const ts = createRequire(import.meta.url)('typescript');
  const f = ts.createSourceFile('x.tsx', texto, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const DIBUJO = /^(Icon|Disc|Svg|Path|Circle|Rect|G|Line|Image|View|Animated\.View|Fragment|React\.Fragment)$/;
  const out = [];
  // Algo que se lee: letra suelta, un valor ({title}) o un componente que no es dibujo y puede traer la suya.
  const seLee = (n) => {
    if (ts.isJsxText(n)) return !!n.text.trim();
    if (ts.isJsxExpression(n)) return !!n.expression && seLee(n.expression);
    if (ts.isParenthesizedExpression(n)) return seLee(n.expression);
    if (ts.isConditionalExpression(n)) return seLee(n.whenTrue) || seLee(n.whenFalse);
    if (ts.isBinaryExpression(n)) return seLee(n.right);
    if (ts.isArrowFunction(n)) return seLee(n.body);
    if (ts.isJsxFragment(n)) return n.children.some(seLee);
    if (ts.isJsxElement(n)) return !DIBUJO.test(n.openingElement.tagName.getText(f)) || n.children.some(seLee);
    if (ts.isJsxSelfClosingElement(n)) return !DIBUJO.test(n.tagName.getText(f)) || (/Image$/.test(n.tagName.getText(f)) && tiene(n, /^(alt|accessibilityLabel|aria-label)$/));
    return n.kind !== ts.SyntaxKind.NullKeyword && n.kind !== ts.SyntaxKind.FalseKeyword;
  };
  const tiene = (abre, cual) => abre.attributes.properties.some((p) => ts.isJsxSpreadAttribute(p) || (cual.test(p.name.getText(f)) && !(p.initializer && ts.isStringLiteral(p.initializer) && !p.initializer.text.trim())));
  const ver = (n) => {
    const abre = ts.isJsxElement(n) ? n.openingElement : ts.isJsxSelfClosingElement(n) ? n : null;
    if (abre && /(^|\.)(Animated)?(Pressable|Touchable\w*)$/.test(abre.tagName.getText(f))) {
      const callado = abre.attributes.properties.some((p) => p.name?.getText(f) === 'accessible' && /false/.test(p.getText(f)));
      if (!callado && !tiene(abre, /^(accessibilityLabel|aria-label)$/) && !(n.children ?? []).some(seLee)) out.push(f.getLineAndCharacterOfPosition(n.getStart(f)).line + 1);
    }
    ts.forEachChild(n, ver);
  };
  ver(f);
  return out;
}
