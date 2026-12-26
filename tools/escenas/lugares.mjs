// Los lugares de descanso de Rolar (decisiones 0029 y 0068): afuera, con el mismo motor que los interiores (luz.mjs). El lago
// al amanecer desde su muelle, la hamaca en la playa y el atardecer del disco. Sin personaje: el monito lo pone la app.
const SEA = /* glsl */ `
const vec3 INK = vec3(.085, .035, .62), PAPER = vec3(.86, .79, .66);
vec3 cloud(vec3 c, vec3 d, vec3 lit) { vec2 q = d.xy / max(-d.z, .05); float a = fbm(vec2(q.x * 5. + 3., q.y * 17.)); return mix(c, lit, smoothstep(.52, .74, a) * smoothstep(.03, .12, q.y) * .7); }
float ridge(float x, float s, float f) { return (noise(vec2(x * f + s, s)) * .6 + noise(vec2(x * f * 2.3 + s, s + 4.)) * .28 + noise(vec2(x * f * 5.1, s + 9.)) * .12); }
/** Una palma: tronco curvo con anillos y hojas que caen. */
vec2 palm(vec3 p, float h, float lean, float s) {
  float t = clamp(p.y / h, 0., 1.); vec3 q = p; q.x -= lean * t * t; float d = (length(q.xz) - mix(.13, .075, t) - .012 * abs(sin(p.y * 13.))) * .7; d = max(d, p.y - h); d = max(d, -p.y);
  vec2 r = vec2(d, 1.); vec3 c = p - vec3(lean, h, 0); float R = length(c); if (R > 2.4) return vec2(min(d, R - 2.1), 1.);
  float a = atan(c.z, c.x) + s, n = 9., k = floor(a / 6.2831 * n + .5); 
  for (int j = -1; j <= 1; j++) { float i = k + float(j); float w = i * 6.2831 / n - s; vec3 l = c; l.xz = rot(w) * l.xz; float L = 1.65 + .25 * sin(i * 4.3); float u = clamp(l.x / L, 0., 1.); l.y -= .62 * u * (1. - u * 1.75) + .12 * sin(i * 2.7) * u; float wd = .3 * sin(pow(u, .6) * 3.05) + .012; l.y += abs(l.z) * .75; float cutl = .06 * abs(sin(l.x * 24.)) * u; float e = max(max(abs(l.z) - wd + cutl, abs(l.y) - .014), max(-l.x, l.x - L)) * .5; if (e < r.x) r = vec2(e, 2.); }
  for (int i = 0; i < 3; i++) { float w = float(i) * 2.1; float e = length(c - vec3(.13 * cos(w), -.12, .13 * sin(w))) - .1; if (e < r.x) r = vec2(e, 3.); }
  return r;
}
float pine(vec3 p, float h) { float d = cyl(p - vec3(0, h * .1, 0), h * .1, h * .025, .01); float a = atan(p.z, p.x); for (int i = 0; i < 4; i++) { float f = float(i), y0 = h * (.16 + f * .19), hh = h * (.36 - f * .03), R = h * (.23 - f * .045); float y = (p.y - y0) / hh; float rr = R * (1. - y) * (1. + .1 * sin(a * 9. + f * 2.)); d = min(d, max((length(p.xz) - rr) * .8, max(-(p.y - y0) - .02 * sin(a * 7.), p.y - y0 - hh))); } return d * .8; }`;

export const SCENES = [
  {
    // El lago al amanecer: el muelle, la niebla sobre el agua, los pinos, la cabaña con la luz prendida y la canoa.
    id: 'lago', kind: 'rest', name: 'Lago', view: { far: 60, expo: .95 },
    glsl: SEA + /* glsl */ `
vec2 map(vec3 p) {
  vec2 r = vec2(p.y + .62, 1.);
  // El muelle, tabla por tabla, con sus postes y su farol.
  { vec3 q = p; float i = floor(q.z / .3); q.z = (fract(q.z / .3) - .5) * .3; U(max(box(q - vec3(.012 * sin(i * 5.), -.05 + .006 * sin(i * 9.), 0), vec3(1.55, .05, .136), .012) * .9, -5.1 - p.z), 2. + fract(i * .37) * .9)
    vec3 e = vec3(abs(p.x) - 1.5, p.y, mod(p.z + .3, 2.2) - 1.1); U(max(cyl(e - vec3(0, -.12, 0), .42, .085, .02), -5.1 - p.z), 3.) }
  { vec3 q = p - vec3(1.5, .3, -2.); U(cyl(q - vec3(0, .55, 0), .8, .035, .01), 3.) U(cap(q, vec3(0, 1.32, 0), vec3(-.3, 1.32, 0), .025), 3.) vec3 l = q - vec3(-.3, 1.02, 0); U(cyl(l, .11, .075, .01), 5.) U(min(cone(l, vec3(0, .12, 0), vec3(0, .22, 0), .11, .02), cyl(l + vec3(0, .13, 0), .02, .095, .01)), 3.) }
  // La canoa amarrada.
  { vec3 q = p - vec3(-2.6, -.5, -2.3); q.xz = rot(.25) * q.xz; float w = .36 * sqrt(max(0., 1. - pow(abs(q.z) / 1.55, 2.6))); float up = .1 + .22 * pow(abs(q.z) / 1.55, 3.); float d = max(length(vec2(q.x, min(q.y - up + .02, 0.) * 1.1)) - w, q.y - up); d = max(d, -(max(length(vec2(q.x, min(q.y - up + .02, 0.) * 1.2)) - w + .05, -1.))); U(max(d, abs(q.z) - 1.56) * .55, 6.) U(box(q - vec3(0, .06, .5), vec3(.3, .02, .09), .005), 3.) }
  // Las orillas con pinos y la cabaña.
  { float s = egg(p - vec3(9.5, -1., -13.), vec3(7.6, 1.5, 4.5)); s = min(s, egg(p - vec3(-10.5, -1., -13.), vec3(7.2, 1.4, 5.))); U(s * .7, 7.) }
  if (p.z < -6.) { for (int i = 0; i < 9; i++) { float f = float(i); vec3 a = i < 5 ? vec3(-5. - f * .95, -.1, -11.5 - 1.6 * sin(f * 2.3)) : vec3(6.1 + (f - 5.) * .95, .1, -13. - 1.4 * sin(f * 1.7)); vec3 q = p - a; float h = 3.4 + 1.3 * sin(f * 3.1 + 1.); float b = length(q.xz) - h * .3; if (b > .4) { r.x = min(r.x, b); } else U(pine(q, h), 8.) } 
    vec3 q = p - vec3(4.75, .28, -11.2); q.xz = rot(-.35) * q.xz; float b = length(q - vec3(0, .7, 0)) - 1.7; if (b > .3) r.x = min(r.x, b); else { U(box(q - vec3(0, .55, 0), vec3(.95, .55, .7), .01) - .02 * abs(sin(q.y * 14.)), 9.) vec3 t = vec3(q.x, q.y - 1.62, abs(q.z)); t.yz = rot(.72) * t.yz; U(box(t - vec3(0, -.02, .5), vec3(1.15, .04, .68), .01), 10.) U(max(box(q - vec3(0, 1.3, 0), vec3(.9, .45, .7), .01), abs(q.z) * .9 + q.y - 1.62), 9.) U(box(q - vec3(.62, 1.75, -.1), vec3(.13, .35, .13), .01), 11.) } }
  return r;
}
void material(float m, vec3 p, inout vec3 n, inout Mat k) {
  if (m < 1.5) { float a = 1. / (1. + .02 * dot(p.xz, p.xz)); n = normalize(vec3((fbm(p.xz * vec2(1.6, 5.)) - .5) * .13 * a + .02 * sin(p.z * 9. + p.x) * a, 1., (fbm(p.zx * vec2(5., 1.6) + 7.) - .5) * .1 * a)); k.c = vec3(.03, .05, .22); k.gloss = 1.; k.refl = .82; }
  else if (m < 2.95) { k.c = mix(vec3(.4, .2, .15), vec3(.62, .36, .24), fract(m * 7.3)) * (.7 + .45 * noise(vec2(p.x * 3., p.z * 60.))); k.c *= 1. - .5 * step(length(vec2(abs(p.x) - 1.38, (fract(p.z / .3) - .5) * .3)), .018); k.gloss = .15; }
  else if (m < 3.5) k.c = vec3(.17, .08, .12); else if (m < 5.5) k.glow = vec3(3.2, 1.9, .8); else if (m < 6.5) { k.c = p.y > -.33 ? vec3(.85, .75, .6) : vec3(.75, .09, .06); k.gloss = .5; }
  else if (m < 7.5) k.c = mix(vec3(.06, .13, .16), vec3(.13, .2, .15), noise(p.xz * 3.)); else if (m < 8.5) { k.c = vec3(.035, .1, .15) * (.7 + .7 * noise(p.xy * 9.)); }
  else if (m < 9.5) { k.c = vec3(.42, .19, .12); vec3 q = p - vec3(4.75, .28, -11.2); q.xz = rot(-.35) * q.xz; if (q.z > .5 && ((abs(abs(q.x) - .5) < .2 && abs(q.y - .6) < .2))) k.glow = vec3(3., 1.7, .6) * (min(abs(abs(abs(q.x) - .5)), abs(q.y - .6)) < .018 ? .1 : 1.); if (q.z > .5 && abs(q.x) < .17 && q.y < .8) k.c = vec3(.1, .05, .1); }
  else if (m < 10.5) k.c = INK * .55; else k.c = vec3(.3, .2, .25);
}
vec3 light(vec3 p, vec3 n, vec3 v, float o, float gloss) { vec3 c = (vec3(.42, .36, .56) + vec3(.22, .16, .16) * n.y) * o; c += sunlight(p, n, v, normalize(vec3(.42, .34, -.6)), vec3(2.1, 1.2, .65), 14., gloss); c += lamp(p, n, v, vec3(1.2, 1.3, -1.75), vec3(2.2, 1.2, .5), 1.2, -2., 6., gloss); c += vec3(.75, .6, .62) * max(dot(n, normalize(vec3(-.4, .5, .75))), 0.) * o; return c; }
vec3 haze(vec3 o, vec3 d, float t) { float f = 1. - exp(-max(t - 9., 0.) * .035); return vec3(.95, .55, .42) * f * .16 * smoothstep(.12, -.02, d.y); }
vec3 sky(vec3 o, vec3 d) {
  vec2 q = d.xy / max(-d.z, .05); float y = q.y; vec3 c = mix(vec3(1.35, .72, .36), vec3(.95, .42, .45), smoothstep(.0, .14, y)); c = mix(c, vec3(.32, .2, .72), smoothstep(.1, .34, y)); c = mix(c, vec3(.12, .09, .5), smoothstep(.3, .6, y));
  c = cloud(c, d, vec3(1.5, .85, .6)); vec2 s = q - vec2(.115, .125); float l = length(s); c += vec3(1., .5, .2) * .035 / (l + .05); c = mix(c, vec3(2.6, 1.25, .5), smoothstep(.056, .053, l));
  float a = .02 + .17 * ridge(q.x, 3., 5.5), b = .0 + .12 * ridge(q.x, 11., 7.); if (y < a) { float snow = smoothstep(.095, .115, y + .02 * noise(q * 70.)); c = mix(vec3(.3, .17, .55), vec3(1.2, .8, .75), snow * .8) + vec3(.35, .16, .1) * smoothstep(.09, .0, y); } if (y < b) c = vec3(.15, .1, .42) + vec3(.4, .2, .16) * smoothstep(.07, .0, y); return c; }`,
  },
  {
    // La hamaca: atardecer en la playa, dos palmas con su hamaca, la sombrilla, la tabla y las olas que llegan a la arena.
    id: 'hamaca', kind: 'rest', name: 'Hamaca', view: { far: 70, expo: .95 },
    glsl: SEA + /* glsl */ `
float sand(vec2 q) { return .1 * smoothstep(-2., -7., q.y) * -4.5 + .05 * noise(q * 1.1) + .012 * sin(q.x * 9. + 5. * noise(q * 1.4) + q.y * 3.); }
vec2 map(vec3 p) {
  vec2 r = vec2((p.y - sand(p.xz) + .03) * .8, 1.); U(p.y + .3 + .02 * sin(p.z * 2.2 + .7 * noise(p.xz)), 2.)
  { vec2 a = palm(p - vec3(-2.75, -.05, -1.7), 3.5, .5, .3); U(a.x, 9. + a.y) a = palm(p - vec3(-.62, -.1, -3.5), 3.3, -.42, 1.1); U(a.x, 9. + a.y) a = palm(p - vec3(4.4, -.1, -4.6), 4.1, -.7, 2.); U(a.x, 9. + a.y) }
  // La hamaca: tela colgada entre las dos palmas, con sus cuerdas.
  { vec3 a = vec3(-2.66, 1.42, -1.72), b = vec3(-.71, 1.42, -3.45), u = normalize(b - a); vec3 q = p - a; float L = length(b - a), t = dot(q, u) / L; vec3 s = vec3(0, 0, 0); float sag = .82 * 4. * t * (1. - t); vec3 w = normalize(cross(u, vec3(0, 1, 0))); float z = dot(q, w), y = q.y + sag; float tt = clamp((t - .16) / .68, 0., 1.); float wd = .1 + .36 * sin(tt * 3.1416); y -= z * z * 1.1;
    float d = max(max(abs(y) - .018, abs(z) - wd), max(.15 - t, t - .85) * L); if (t > -.1 && t < 1.1) { U(d * .5, 20.) U(max(length(vec2(y, abs(z) - (t < .5 ? clamp(t / .16, 0., 1.) : clamp((1. - t) / .16, 0., 1.)) * .09)) - .012, max(max(-t, t - 1.) * L, min(t - .17, .83 - t) * L)) * .5, 21.) } else r.x = min(r.x, max(.1, (abs(t - .5) - .5) * L * .5)); }
  // La sombrilla, con su toalla y su pelota.
  { vec3 q = p - vec3(2.3, 0, -2.3); vec3 c = q; c.xy = rot(-.16) * c.xy; U(cyl(c - vec3(0, .95, 0), 1., .025, .005), 22.) vec3 e = c - vec3(0, .95, 0); float d = max(abs(length(e) - 1.12) - .012, .5 - e.y); U(d * .8, 23.) U(length(e - vec3(0, 1.14, 0)) - .045, 22.) vec3 t = q - vec3(-.1, .05, .5); t.xz = rot(.25) * t.xz; U(box(t, vec3(.75, .03, .34), .015), 24.) U(length(q - vec3(.95, .2, .95)) - .2, 25.) }
  // La tabla clavada en la arena.
  { vec3 q = p - vec3(3.25, 1., -3.1); q.xy = rot(-.1) * q.xy; float w = .27 * sqrt(max(0., 1. - pow(abs(q.y - .1) / 1.15, 2.4))); U(max(max(length(vec2(q.x, q.z)) - w, abs(q.z) - .035), abs(q.y - .1) - 1.14) * .7, 26.) }
  return r;
}
void material(float m, vec3 p, inout vec3 n, inout Mat k) {
  if (m < 1.5) { k.c = vec3(.9, .6, .38) * (.84 + .2 * noise(p.xz * 60.)); float w = smoothstep(-.1, -.27, p.y); k.c = mix(k.c, vec3(.42, .24, .24), w); k.refl = w * .5; n.xz += (vec2(noise(p.xz * 26.), noise(p.zx * 26.)) - .5) * .16 * (1. - w); }
  else if (m < 2.5) { n = normalize(vec3((fbm(p.xz * vec2(1.2, 3.4)) - .5) * .22, 1., (fbm(p.zx * vec2(3.4, 1.2)) - .5) * .26)); k.c = vec3(.04, .16, .36); k.gloss = 1.; k.refl = .72; float e = p.y - sand(p.xz); float f = smoothstep(.16, .02, e + .06 * noise(p.xz * 5.)) + smoothstep(.74, .8, fbm(vec2(p.x * .5, p.z * 1.7))) * .7; k.c = mix(k.c, vec3(.95), clamp(f, 0., 1.)); k.refl *= 1. - clamp(f, 0., .85); }
  else if (m < 10.5) k.c = mix(vec3(.3, .15, .14), vec3(.48, .27, .19), .5 + .5 * sin(p.y * 26.)); else if (m < 11.5) { k.c = vec3(.07, .24, .13) * (.75 + .6 * noise(p.xz * 12.)); k.gloss = .3; } else if (m < 12.5) k.c = vec3(.25, .12, .07);
  else if (m < 20.5) { k.c = fract((p.x - p.z) * 2.6) > .5 ? vec3(.8, .12, .07) : PAPER; } else if (m < 21.5) k.c = PAPER * .8; else if (m < 22.5) k.c = vec3(.8, .75, .7);
  else if (m < 23.5) { vec3 c = p - vec3(2.3, 0, -2.3); c.xy = rot(-.16) * c.xy; k.c = mod(floor(atan(c.z, c.x) / 6.2831 * 10. + 10.), 2.) > .5 ? INK * 1.5 : vec3(.92, .87, .8); }
  else if (m < 24.5) k.c = fract(p.x * 4.) > .5 ? vec3(.85, .33, .1) : PAPER; else if (m < 25.5) { k.c = mod(floor(atan(p.y - .2, p.x - 3.25) * 1.27 + 8.), 2.) > .5 ? vec3(.85, .1, .06) : vec3(.93); k.gloss = .5; }
  else { k.c = abs(p.x - 3.25 + (p.y - 1.) * -.1) < .035 ? vec3(.8, .1, .06) : vec3(.92, .85, .7); k.gloss = .5; }
}
vec3 light(vec3 p, vec3 n, vec3 v, float o, float gloss) { vec3 c = (vec3(.46, .36, .52) + vec3(.2, .14, .14) * n.y) * o; c += sunlight(p, n, v, normalize(vec3(.3, .4, -.5)), vec3(2., 1.15, .6), 12., gloss); c += vec3(.95, .72, .62) * max(dot(n, normalize(vec3(-.4, .5, .75))), 0.) * o; return c; }
vec3 haze(vec3 o, vec3 d, float t) { return vec3(1., .5, .3) * (1. - exp(-max(t - 9., 0.) * .03)) * .14 * smoothstep(.1, -.02, d.y); }
vec3 sky(vec3 o, vec3 d) { vec2 q = d.xy / max(-d.z, .05); float y = q.y; vec3 c = mix(vec3(1.6, .72, .2), vec3(1.25, .36, .25), smoothstep(.0, .14, y)); c = mix(c, vec3(.55, .17, .6), smoothstep(.12, .32, y)); c = mix(c, vec3(.16, .08, .52), smoothstep(.28, .58, y)); c = cloud(c, d, vec3(1.7, .75, .4)); float l = length(q - vec2(.1, .06)); c += vec3(1., .45, .12) * .04 / (l + .05); return mix(c, vec3(2.7, 1.2, .38), smoothstep(.086, .083, l)); }`,
  },
];

/** El atardecer en un disco (para el estilo «Atardecer» y las pantallas que no son Hoy): cuadrado de 300. */
export const SUNSET = {
  id: 'atardecer', size: 300, ground: 236, x: 150, view: { vx: 150, hor: 236 - 1.7 * 70, foc: 70 * 6, far: 60, expo: .95 },
  glsl: SEA + /* glsl */ `
vec2 map(vec3 p) { vec2 r = vec2(p.y + 1.3, 1.); float e = length(p.xz * vec2(1., 1.) - vec2(0, .6)) - 3.1 - .25 * noise(p.xz * 2.); U(max(p.y, e) * .8 + max(0., .0), 2.) for (int i = 0; i < 5; i++) { float f = float(i); vec3 q = p - vec3(-2.3 + 1.15 * f + (i > 2 ? .35 : 0.), -.02, -1.7 - .5 * sin(f * 2.)); U(egg(q, vec3(.34 + .1 * sin(f * 5.), .22 + .06 * cos(f * 3.), .3)), 3.) } return r; }
void material(float m, vec3 p, inout vec3 n, inout Mat k) { if (m < 1.5) { n = normalize(vec3((fbm(p.xz * vec2(1.3, 4.)) - .5) * .14, 1., (fbm(p.zx * vec2(4., 1.3)) - .5) * .12)); k.c = vec3(.05, .05, .3); k.gloss = 1.; k.refl = .82; } else if (m < 2.5) { k.c = mix(INK * .55, INK * .8, fbm(p.xz * 2.)) * (.85 + .2 * noise(p.xz * 60.)); } else k.c = vec3(.16, .09, .42); }
vec3 light(vec3 p, vec3 n, vec3 v, float o, float gloss) { return (vec3(.5, .36, .6) + vec3(.3, .2, .2) * n.y) * o + sunlight(p, n, v, normalize(vec3(.25, .4, -.5)), vec3(2., 1., .5), 12., gloss) + vec3(.8, .6, .6) * max(dot(n, normalize(vec3(-.4, .5, .75))), 0.) * o; }
vec3 haze(vec3 o, vec3 d, float t) { return vec3(0); }
vec3 sky(vec3 o, vec3 d) { vec2 q = d.xy / max(-d.z, .05); float y = q.y; vec3 c = mix(vec3(1.7, .8, .25), vec3(1.4, .34, .22), smoothstep(.0, .16, y)); c = mix(c, vec3(.6, .16, .55), smoothstep(.14, .34, y)); c = cloud(c, d, vec3(1.8, .85, .45)); float l = length(q - vec2(.09, .1)); c += vec3(1., .45, .12) * .05 / (l + .05); c = mix(c, vec3(2.7, 1.2, .38), smoothstep(.112, .109, l)); float a = .1 * ridge(q.x, 5., 6.) + .02; if (y < a) c = vec3(.42, .16, .45) + vec3(.5, .2, .05) * smoothstep(.08, 0., y); if (y < .07 * ridge(q.x, 12., 8.)) c = vec3(.2, .1, .5) + vec3(.4, .15, .05) * smoothstep(.05, 0., y); return c; }`,
};
