// El motor de los lugares con profundidad (decisión 0068): cada lugar es un cuarto en 3D descrito con distancias (GLSL), que
// Chrome pinta rayo por rayo: luz de lámpara o de ventana, sombras, reflejos en el piso y en el espejo. Al final pasa por la
// imprenta de Rolar: la luz se reduce a pocos tonos con trama de puntos, las sombras se van al morado y lleva grano.
//
// Medidas en metros: x a la derecha, y hacia arriba, z hacia quien mira. El monito mide 1.72 y pisa en (0, 0, 0). La cámara
// está a 6 m y a 1.7 de alto, con la mira derecha: las verticales salen verticales.
export const W = 390;
export const H = 400;
/** Dónde cae el monito en la imagen y cuántos puntos mide un metro ahí. */
export const SPOT = { x: 196, ground: 370, meter: 81 };

const COMMON = /* glsl */ `#version 300 es
precision highp float;
out vec4 frag;
uniform vec2 uSize, uOff; uniform float uScale; uniform int uAA; uniform sampler2D uWall;
const vec3 CAM = vec3(0., 1.7, 6.);
// Para ir rápido, lo chico se calcula solo cuando el rayo anda cerca de su caja; para la luz se calcula todo (FULL).
bool FULL = false; float bb;
#define B(c, h) bb = FULL ? 0. : box(p - (c), h, 0.); if (bb > .1) { r.x = min(r.x, bb); } else
#define U(d, m) { float d_ = (d); if (d_ < r.x) r = vec2(d_, m); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * .5 + noise(p * 2.1) * .3 + noise(p * 4.3) * .2; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float box(vec3 p, vec3 b, float e) { vec3 q = abs(p) - b + e; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - e; }
float cyl(vec3 p, float h, float r, float e) { vec2 d = vec2(length(p.xz) - r, abs(p.y) - h) + e; return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - e; }
float cylx(vec3 p, float h, float r, float e) { return cyl(p.yxz, h, r, e); }
float cylz(vec3 p, float h, float r, float e) { return cyl(p.xzy, h, r, e); }
float cap(vec3 p, vec3 a, vec3 b, float r) { vec3 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)) - r; }
float cone(vec3 p, vec3 a, vec3 b, float r1, float r2) { vec3 q = p - a, d = b - a; float t = clamp(dot(q, d) / dot(d, d), 0., 1.); return (length(q - d * t) - mix(r1, r2, t)) * .85; }
float egg(vec3 p, vec3 r) { float k = length(p / r); return k * (k - 1.) / max(length(p / (r * r)), 1e-4); }
float torus(vec3 p, float R, float r) { return length(vec2(length(p.xy) - R, p.z)) - r; }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
/** Un disco de pesas parado, con el aro y el centro en relieve. */
float plate(vec3 p, float R, float w) { float q = length(p.yz); float d = cylx(p, w, R, .015); d = max(d, -max(abs(q - R * .55) - R * .24, w * .55 - abs(p.x))); return d; }
/** Una mancuerna acostada a lo largo de z. */
float bell(vec3 p, float s) { p /= s; float d = cylz(p, .16, .022, .004); vec3 q = vec3(p.xy, abs(p.z) - .15); return min(d, cylz(q, .06, .085, .02)) * s; }
float kettle(vec3 p, float s) { p /= s; float d = max(length(p - vec3(0, .12, 0)) - .13, -p.y); return min(d, max(torus(p - vec3(0, .27, 0), .085, .021), .22 - p.y)) * s; }
float chain(vec3 p, float top, float bot) { if (p.y > top || p.y < bot) return max(length(p.xz) - .05, max(p.y - top, bot - p.y)) ; float c = .1, i = floor(p.y / c); vec3 q = vec3(p.x, (p.y - (i + .5) * c) * .62, p.z); if (mod(i, 2.) > .5) q.xz = q.zx; return torus(q, .034, .012) * .8; }
struct Mat { vec3 c; float gloss; float refl; vec3 glow; };
vec3 lamp(vec3 p, vec3 n, vec3 v, vec3 at, vec3 col, float reach, float cosA, float k, float gloss);
vec3 sunlight(vec3 p, vec3 n, vec3 v, vec3 l, vec3 col, float k, float gloss);
`;

const TRACE = /* glsl */ `
float field(vec3 p) { return map(p).x; }
vec3 nor(vec3 p) { FULL = true; vec2 e = vec2(.0018, 0); vec3 g = vec3(field(p + e.xyy) - field(p - e.xyy), field(p + e.yxy) - field(p - e.yxy), field(p + e.yyx) - field(p - e.yyx)); FULL = false; return normalize(g); }
float shadow(vec3 p, vec3 l, float far, float k) { float t = .03, s = 1.; FULL = true; for (int i = 0; i < 80; i++) { float d = field(p + l * t); s = min(s, k * d / t); if (s < .01 || t > far) break; t += clamp(d * .7, .015, .4); } FULL = false; return clamp(s, 0., 1.); }
float ao(vec3 p, vec3 n) { float o = 0., w = 1.; FULL = true; for (int i = 1; i <= 5; i++) { float h = .07 * float(i) * float(i) * .55; o += (h - field(p + n * h)) * w; w *= .62; } FULL = false; return clamp(1. - 1.5 * o, .12, 1.); }
/** Una lámpara: punto con alcance; si \`cosA\` es mayor que -1, solo alumbra hacia abajo en cono. */
vec3 lamp(vec3 p, vec3 n, vec3 v, vec3 at, vec3 col, float reach, float cosA, float k, float gloss) {
  vec3 l = at - p; float d = length(l); l /= d;
  float a = cosA > -1. ? smoothstep(cosA, cosA + .4, l.y) : 1.;
  float dif = max(dot(n, l), 0.); if (a * dif <= .001) return vec3(0);
  float sp = pow(max(dot(n, normalize(l - v)), 0.), 40.) * gloss;
  return col * a * (dif + sp * 1.6) * shadow(p + n * .02, l, d - min(1.2, d * .4), k) / (1. + d * d / (reach * reach));
}
vec3 sunlight(vec3 p, vec3 n, vec3 v, vec3 l, vec3 col, float k, float gloss) {
  float dif = max(dot(n, l), 0.); if (dif <= .001) return vec3(0);
  return col * (dif + pow(max(dot(n, normalize(l - v)), 0.), 40.) * gloss * 1.6) * shadow(p + n * .02, l, 14., k);
}
vec3 light(vec3 p, vec3 n, vec3 v, float o, float gloss);
vec3 sky(vec3 o, vec3 d);
vec3 haze(vec3 o, vec3 d, float t);
bool hit(vec3 o, vec3 d, out float t, out float m) { t = 0.; for (int i = 0; i < 190; i++) { vec2 r = map(o + d * t); if (r.x < .0012 * (1. + t * .25)) { m = r.y; return true; } t += r.x * .92; if (t > FAR) break; } return false; }
vec3 shadeAt(vec3 o, vec3 d, float t, float m, out Mat k, out vec3 p, out vec3 n) {
  p = o + d * t; n = nor(p); k = Mat(vec3(.5), .1, 0., vec3(0)); material(m, p, n, k); n = normalize(n);
  return k.c * light(p, n, d, ao(p, n), k.gloss) + k.glow;
}
vec3 trace(vec3 o, vec3 d) {
  float t, m; Mat k; vec3 p, n;
  if (!hit(o, d, t, m)) return sky(o, d) + haze(o, d, FAR);
  vec3 c = shadeAt(o, d, t, m, k, p, n);
  if (k.refl > .003) {
    vec3 q = reflect(d, n); float t2, m2; Mat k2; vec3 p2, n2;
    vec3 b = hit(p + n * .02, q, t2, m2) ? shadeAt(p + n * .02, q, t2, m2, k2, p2, n2) : sky(p, q);
    float fr = k.refl >= .8 ? k.refl : k.refl * (.35 + .65 * pow(1. - max(dot(n, -d), 0.), 3.));
    c = mix(c, b, fr);
  }
  return c + haze(o, d, t);
}
/** La imprenta: curva de luz, tonos contados con trama de puntos y sombras moradas. */
vec3 press(vec3 c, vec2 pt) {
  c = 1. - exp(-c * EXPO * 1.45); c = mix(c, c * c * (3. - 2. * c), .3); c = max(mix(vec3(dot(c, vec3(.3, .52, .18))), c, 1.16), 0.);
  float l = max(dot(c, vec3(.3, .52, .18)), 1e-4);
  vec2 g = rot(.785) * pt * (6.2831 / 3.4);
  float dot_ = .5 + .25 * (cos(g.x) + cos(g.y));
  const float N = 13.; float e = pow(l, .55) * N; float q = floor(e + mix(.5, dot_, .96)) / N;
  c *= mix(1., pow(max(q, .02), 1. / .55) / l, .8);
  c = pow(max(c, 0.), vec3(1. / 2.2));
  float s = smoothstep(.42, .0, pow(l, .4545));
  c = mix(c, c * .7 + vec3(.06, .035, .15), s);
  return c + (hash(floor(pt * 3.)) - .5) * .035;
}
void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) + uOff;
  vec3 c = vec3(0); vec2 mid = (px) / uScale;
  for (int j = 0; j < uAA; j++) for (int i = 0; i < uAA; i++) {
    vec2 s = (px - .5 + (vec2(i, j) + .5) / float(uAA)) / uScale;
    vec3 d = normalize(vec3((s.x - VX) / FOC, -(s.y - HOR) / FOC, -1.));
    c += press(trace(CAM, d), mid);
  }
  frag = vec4(c / float(uAA * uAA), 1.);
}`;

/** El programa completo de un lugar. `view`: la mira (`vx`, `hor`) y la distancia focal, en puntos. */
export const program = (scene) => {
  const v = { vx: SPOT.x, hor: SPOT.ground - 1.7 * SPOT.meter, foc: SPOT.meter * 6, far: 30, expo: 1.7, ...scene.view };
  const n = (x) => Number(x).toFixed(4);
  return `${COMMON}\n#define VX ${n(v.vx)}\n#define HOR ${n(v.hor)}\n#define FOC ${n(v.foc)}\n#define FAR ${n(v.far)}\n#define EXPO ${n(v.expo)}\n${scene.glsl}\n${TRACE}`;
};

/** Lo que corre en la página: pinta el lugar por cuadros (para no ahogar a la computadora) en un canvas de 2D. */
export const PAINT = async ({ source, w, h, scale, aa, wall, font }) => {
  if (font && ![...document.fonts].some((f) => f.family === 'Rolar')) { const f = new FontFace('Rolar', `url(data:font/ttf;base64,${font})`); await f.load(); document.fonts.add(f); }
  const T = 128, full = document.createElement('canvas');
  full.width = w * scale; full.height = h * scale;
  const out = full.getContext('2d'), cv = document.createElement('canvas');
  cv.width = cv.height = T;
  const gl = cv.getContext('webgl2', { preserveDrawingBuffer: true });
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.split('\n').map((l, i) => `${i + 1} ${l}`).slice(30, 34).join('\n')); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, source));
  gl.linkProgram(pr); gl.useProgram(pr);
  // Lo pintado en la pared (letreros, pizarrón): un dibujo plano que el lugar usa donde quiere.
  const tex = document.createElement('canvas'); tex.width = tex.height = 1024;
  if (wall) new Function('g', wall)(tex.getContext('2d'));
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const u = (n) => gl.getUniformLocation(pr, n);
  gl.uniform2f(u('uSize'), T, T); gl.uniform1f(u('uScale'), scale); gl.uniform1i(u('uAA'), aa);
  for (let y = 0; y < full.height; y += T) for (let x = 0; x < full.width; x += T) {
    gl.uniform2f(u('uOff'), x, y); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
    out.drawImage(cv, x, y);
    await new Promise((r) => setTimeout(r));
  }
  return full.toDataURL('image/png').split(',')[1];
};
