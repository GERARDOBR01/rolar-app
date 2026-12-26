// Los interiores de Rolar (decisiones 0033 y 0068): adentro de donde se entrena. Jiu jitsu en la academia (tatami, cintas,
// trofeos, dummy, kimonos) y gym en el hierro: oscuro, lámparas, rack, discos y gis. Sin marcas ni personas reales.
// Cada lugar dice sus formas (`map`), sus materiales (`material`), su luz (`light`) y su aire (`haze`); el motor es luz.mjs.
// El centro va libre: ahí se para el monito.
const COLORS = /* glsl */ `
const vec3 INK = vec3(.085, .035, .62), DEEP = vec3(.028, .014, .11), PAPER = vec3(.86, .79, .66), STEEL = vec3(.42, .4, .52);
`;
const NO_SKY = 'vec3 sky(vec3 o, vec3 d) { return vec3(.01, .006, .03); }';
/** El aire con luz bajo una lámpara: un cono que se ve por el polvo. */
const BEAM = /* glsl */ `
float beam(vec3 o, vec3 d, float far, vec3 at, float slope, float drop) {
  float s = 0.; const int N = 26; float a = max(0., o.z - at.z - drop * slope - .4), b = min(far, o.z - at.z + drop * slope + .6);
  if (b <= a) return 0.;
  for (int i = 0; i < N; i++) { vec3 p = o + d * (a + (b - a) * (float(i) + .5) / float(N)); float h = at.y - p.y; if (h < 0. || h > drop) continue; float q = length(p.xz - at.xz) / (h * slope + .16); s += smoothstep(1., .35, q) / (1. + h * h * .35); }
  return s * (b - a) / float(N);
}`;

export const INTERIORS = [
  {
    // La academia de día: ventanales a la izquierda que dejan cuadros de sol en el tatami, colchonetas en la pared, las
    // cinco cintas, los trofeos, el estandarte y el dummy sentado.
    id: 'academia', kind: 'bjj', name: 'Academia', view: { expo: 2.05 },
    wall: `g.fillStyle='#fff';g.font='900 300px Rolar';g.textAlign='center';g.fillText('OSS',512,420);`,
    glsl: COLORS + /* glsl */ `
vec2 map(vec3 p) {
  vec2 r = vec2(p.y, 1.);
  // Al fondo, un ventanal entre las cintas y los trofeos.
  { vec3 q = p - vec3(.12, 2.95, -4.); U(max(max(p.z + 4., -4.35 - p.z), -box(q, vec3(.86, 1.12, 9.), .01)), 2.) vec3 f = vec3(q.xy, q.z + .06);
    U(min(min(box(vec3(abs(f.x) - .29, f.yz), vec3(.022, 1.12, .03), .004), box(vec3(f.x, abs(f.y) - .37, f.z), vec3(.86, .022, .03), .004)), max(box(f, vec3(.94, 1.2, .09), .01), -box(f, vec3(.85, 1.11, .3), .01))), 5.) }
  U(max(3.7 - p.x, -4.3 - p.z), 3.) U(max(4.9 - p.y, max(-3.9 - p.x, -4.2 - p.z)), 4.)
  // La pared de las ventanas, con sus huecos.
  { vec3 q = p - vec3(-3.75, 2.75, 0); q.z = mod(p.z + 4.1, 2.) - 1.; float w = box(q, vec3(.4, 1.25, .8), .02); float s = max(p.x + 3.55, -w); U(max(s, -p.x - 3.95), 3.)
    vec3 f = vec3(p.x + 3.72, q.yz); U(min(box(f, vec3(.03, 1.25, .03), .005), min(box(vec3(f.x, f.y - .35, f.z), vec3(.03, .025, .8), .005), box(vec3(f.x, abs(f.y) - 1.25, f.z), vec3(.05, .04, .84), .005))), 5.) }
  // Colchonetas de la pared, una por metro.
  if (p.y < 1.6) { vec3 q = p - vec3(0, .72, -3.93); q.x = mod(p.x + .5, 1.) - .5; U(box(q, vec3(.487, .7, .08), .05), 6.)
    vec3 s = p - vec3(3.63, .72, 0); s.z = mod(p.z, 1.) - .5; U(box(s, vec3(.08, .7, .487), .05), 6.) }
  // Vigas del techo.
  { vec3 q = p - vec3(0, 4.75, 0); q.z = mod(p.z + 1., 2.) - 1.; U(max(box(q, vec3(3.5, .16, .09), .01), -4.2 - p.z), 5.) }
  // La barra de las cintas.
  B(vec3(-1.95, 2.55, -3.76), vec3(1.1, .62, .16)) { vec3 b = p - vec3(-1.95, 2.95, -3.82); U(cylx(b, 1.02, .032, .01), 7.) U(min(box(b - vec3(-1.0, 0, -.09), vec3(.03, .06, .1), .01), box(b - vec3(1.0, 0, -.09), vec3(.03, .06, .1), .01)), 5.)
    float i = clamp(floor((b.x + 1.) / .4), 0., 4.); vec3 q = b - vec3(-.8 + i * .4, 0, 0); float lean = .05 * sin(i * 2.4);
    float k = box(q - vec3(0, -.02, 0), vec3(.062, .06, .055), .02);
    vec3 a = q - vec3(-.055 - lean * -q.y * .4, -.52, .045), c = q - vec3(.055 + lean * -q.y * .3, -.46, .06); a.z += .02 * sin(q.y * 7. + i); c.z -= .02 * sin(q.y * 6. + i);
    U(min(k, min(box(a, vec3(.05, .52, .012), .008), box(c, vec3(.05, .46, .012), .008))) * .8, 10. + i) }
  // La repisa y sus trofeos.
  B(vec3(2.35, 2.65, -3.78), vec3(1.06, .4, .22)) { U(box(p - vec3(2.35, 2.32, -3.78), vec3(1.02, .035, .2), .01), 7.)
    for (int i = 0; i < 4; i++) { float f = float(i), s = i == 1 ? 1.35 : i == 2 ? 1.08 : i == 3 ? .8 : .95; vec3 q = (p - vec3(1.62 + f * .49, 2.355, -3.76)) / s;
      float d = box(q - vec3(0, .05, 0), vec3(.09, .05, .09), .01); U(d * s, 5.)
      float c = min(cyl(q - vec3(0, .15, 0), .06, .022, .005), max(abs(egg(q - vec3(0, .36, 0), vec3(.12, .18, .12))) - .012, q.y - .39));
      vec3 h = q - vec3(0, .31, 0); h.x = abs(h.x) - .125; c = min(c, torus(h, .05, .013)); U(c * s * .8, i == 1 || i == 3 ? 9. : 8.) } }
  // El estandarte.
  B(vec3(2.35, 3.72, -3.88), vec3(.62, .6, .07)) { vec3 q = p - vec3(2.35, 3.72, -3.9); q.z += .02 * sin(q.x * 9.); float d = box(q, vec3(.52, .52, .015), .005); d = max(d, -(q.y + .52 - .2 * (1. - abs(q.x) / .52))); U(d * .8, 20.) U(cylx(q - vec3(0, .53, .02), .6, .025, .01), 7.) }
  // El dummy, sentado contra la pared.
  { vec3 q = p - vec3(2.35, 0, -2.75); B(vec3(2.35, .65, -2.75), vec3(.75, .75, 1.05)) { q.xz = rot(.3) * q.xz; float d = cone(q, vec3(0, .22, -.1), vec3(0, .8, -.3), .22, .26); d = smin(d, egg(q - vec3(0, 1.16, -.33), vec3(.16, .2, .17)), .06); vec3 a = vec3(abs(q.x), q.yz);
      d = smin(d, cone(a, vec3(.24, .86, -.3), vec3(.46, .5, -.12), .12, .09), .05); d = smin(d, cone(a, vec3(.46, .5, -.12), vec3(.4, .34, .22), .09, .08), .04);
      d = smin(d, cone(a, vec3(.14, .17, 0.), vec3(.34, .15, .72), .16, .11), .06); U(d, 21.) } }
  // Un rollo de cinta y un balón en la esquina.
  { vec3 q = p - vec3(-2.75, .34, -3.1); U(length(q) - .34, 22.) }
  return r;
}
void material(float m, vec3 p, inout vec3 n, inout Mat k) {
  if (m < 1.5) { vec2 g = p.xz + vec2(.5, .5); vec2 c = floor(g), f = abs(fract(g) - .5); float e = max(f.x, f.y);
    bool edge = max(abs(p.x), 0.) > 2.5; k.c = mod(c.x + c.y, 2.) > .5 ? vec3(.72, .075, .05) : vec3(.86, .2, .13); if (edge) k.c = INK * 1.15;
    k.c *= .92 + .1 * fbm(p.xz * 26.); k.c *= 1. - .55 * smoothstep(.482, .497, e); k.gloss = .12; k.refl = .1; n.xz += (vec2(noise(p.xz * 60.), noise(p.zx * 60.)) - .5) * .05; }
  else if (m < 2.5) { k.c = PAPER * .9; if (p.y > 1.5 && p.y < 1.56) k.c = INK; }
  else if (m < 3.5) k.c = PAPER * .85; else if (m < 4.5) k.c = PAPER * .6;
  else if (m < 5.5) k.c = DEEP * 1.6; else if (m < 6.5) { k.c = mix(INK, vec3(.2, .13, .75), .3); k.gloss = .35; k.refl = .06; }
  else if (m < 7.5) { k.c = vec3(.34, .15, .07); k.gloss = .2; }
  else if (m < 8.5) { k.c = vec3(.95, .55, .12); k.gloss = 1.4; k.refl = .3; } else if (m < 9.5) { k.c = vec3(.62, .6, .72); k.gloss = 1.4; k.refl = .3; }
  else if (m < 14.5) { float i = m - 10.; k.c = i < .5 ? vec3(.88) : i < 1.5 ? vec3(.03, .12, .62) : i < 2.5 ? vec3(.2, .05, .5) : i < 3.5 ? vec3(.2, .08, .03) : vec3(.02, .015, .03); float y = p.y - 2.95; if (y < -.76 && y > -.9) k.c = i > 3.5 ? vec3(.75, .05, .04) : vec3(.02, .015, .03); }
  else if (m < 20.5) { vec2 t = (p.xy - vec2(2.35, 3.72)) / 1.1 + .5; float a = texture(uWall, vec2(t.x, 1. - t.y)).a; k.c = mix(vec3(.72, .06, .04), PAPER, a); }
  else if (m < 21.5) { k.c = vec3(.09, .06, .24); k.gloss = .3; } else { k.c = vec3(.75, .08, .05); k.gloss = .5; }
}
vec3 haze(vec3 o, vec3 d, float t) {
  // Los rayos que entran por las ventanas.
  vec3 L = normalize(vec3(-.78, .62, -.06)); float s = 0.; for (int i = 0; i < 40; i++) { vec3 p = o + d * (t * (float(i) + .5) / 40.); if (p.z < -4. || p.z > 2.) continue; float u = (-3.6 - p.x) / L.x; vec3 q = p + L * u; float z = abs(mod(q.z + 4.1, 2.) - 1.); s += smoothstep(.85, .7, z) * smoothstep(1.3, 1.15, abs(q.y - 2.75)) * step(-3.6, p.x); }
  return vec3(1., .8, .55) * s * t / 40. * .028;
}
vec3 light(vec3 p, vec3 n, vec3 v, float o, float gloss) {
  vec3 c = (vec3(.42, .35, .4) + vec3(.16, .13, .1) * n.y + vec3(.16, .13, .1) * max(-n.x, 0.)) * o;
  c += sunlight(p, n, v, normalize(vec3(-.78, .62, -.06)), vec3(2.9, 2.2, 1.4), 30., gloss);
  c += lamp(p, n, v, vec3(.6, 4.2, 3.2), vec3(.8, .72, .7), 6., -2., 7., gloss);
  return c;
}
vec3 sky(vec3 o, vec3 d) { vec2 q = d.xy / max(-d.z, .05); vec3 c = mix(vec3(1.05, .72, .5), vec3(.3, .34, .95), clamp(q.y * 4.5, 0., 1.)); c = mix(c, vec3(1.2, 1.05, .95), smoothstep(.5, .72, fbm(q * vec2(9., 22.) + 2.)) * .8); float b = .07 + .05 * step(.5, fract(q.x * 14.)) * hash(vec2(floor(q.x * 14.), 1.)) + .05 * hash(vec2(floor(q.x * 22.), 4.)); if (d.z < 0. && q.y < b) c = mix(vec3(.2, .14, .6), vec3(.95, .6, .5), smoothstep(b, -.02, q.y)); return c; }`,
  },
  {
    // La academia de noche: pared de duela, lámparas de papel, la luna en la ventana redonda, kimonos colgados y pizarrón.
    id: 'tatami', kind: 'bjj', name: 'Tatami',
    wall: `g.strokeStyle=g.fillStyle='#fff';g.font='900 110px Rolar';g.textAlign='center';g.fillText('HOY',512,250);g.lineWidth=16;g.lineCap='round';g.beginPath();g.arc(300,470,60,0,7);g.moveTo(380,520);g.bezierCurveTo(480,360,560,640,700,470);g.lineTo(650,450);g.moveTo(700,470);g.lineTo(700,530);g.moveTo(240,640);g.lineTo(780,640);g.moveTo(240,710);g.lineTo(640,710);g.stroke();`,
    glsl: COLORS + /* glsl */ `
float gi(vec3 q, float s) { q.z += .018 * sin(q.x * 26. + q.y * 5. + s) * smoothstep(0., -.4, q.y); vec3 a = vec3(abs(q.x), q.yz);
  float d = box(q - vec3(0, -.42, 0), vec3(.27 + .05 * -q.y, .42, .05), .045); d = smin(d, cone(a, vec3(.2, -.07, 0), vec3(.5, -.42, .02), .1, .105), .06); return d * .75; }
vec2 map(vec3 p) {
  vec2 r = vec2(p.y, 1.); U(max(3.7 - abs(p.x), -4.3 - p.z), 3.) U(max(4.7 - p.y, -4.2 - p.z), 4.)
  // Pared de duela, con la ventana redonda.
  { float g = abs(fract(p.x * 2.) - .5); float w = p.z + 4. - .02 * smoothstep(.5, .46, g); float hole = length(p.xy - vec2(-.1, 3.05)) - .82; U(max(max(w, -4.35 - p.z), -hole), 2.) U(torus(p - vec3(-.1, 3.05, -3.97), .84, .055), 5.)
    if (hole < .1) U(min(box(p - vec3(-.1, 3.05, -4.05), vec3(.85, .018, .02), .005), box(p - vec3(-.1, 3.05, -4.05), vec3(.018, .85, .02), .005)), 5.) }
  U(box(p - vec3(0, .1, -3.95), vec3(4., .12, .08), .01), 5.)
  // Lámparas de papel.
  for (int i = 0; i < 3; i++) { vec3 a = i == 0 ? vec3(-2.1, 3.35, -2.4) : i == 1 ? vec3(2.05, 3.55, -2.) : vec3(.95, 4., -3.3); vec3 q = p - a; float s = i == 2 ? .8 : 1.; if (!FULL && length(q.xz) > .5) { r.x = min(r.x, length(q.xz) - .38); continue; } float d = egg(q, vec3(.36, .3, .36) * s) + .008 * sin(q.y * 62.); U(d * .8, 8.) U(min(cyl(q - vec3(0, .29 * s, 0), .025, .13, .01), cyl(q + vec3(0, .29 * s, 0), .025, .12, .01)), 5.) U(cyl(q - vec3(0, 1., 0), .75, .008, .001), 5.) }
  // Kimonos en su barra.
  B(vec3(-2.3, 1.75, -3.7), vec3(1.42, .66, .16)) { vec3 b = p - vec3(-2.3, 2.2, -3.72); U(cylx(b, 1.25, .03, .01), 7.) float i = clamp(floor((b.x + 1.2) / .82), 0., 2.); vec3 q = b - vec3(-.8 + i * .82, -.1, .04); U(gi(q, i), 10. + i) U(box(q - vec3(0, -.5, .03), vec3(.32, .032, .062), .015), 14. + i) U(max(torus(q - vec3(0, .06, 0), .05, .009), -q.x - .03), 5.) }
  // El pizarrón.
  B(vec3(2.3, 2.1, -3.85), vec3(1.02, .78, .14)) { vec3 q = p - vec3(2.3, 2.12, -3.9); U(box(q, vec3(.94, .64, .03), .01), 20.) U(max(box(q, vec3(1., .7, .05), .01), -box(q, vec3(.93, .63, .2), .01)), 7.) U(box(q - vec3(0, -.72, .08), vec3(.7, .02, .07), .005), 7.) }
  // Colchonetas enrolladas y un banco bajo.
  { vec3 q = p - vec3(2.5, 0, -3.1); U(box(q - vec3(0, .4, 0), vec3(.85, .035, .2), .01), 7.) q.x = abs(q.x) - .68; U(box(q - vec3(0, .19, 0), vec3(.04, .19, .16), .01), 7.)
    vec3 e = p - vec3(2.9, .56, -3.1); U(cylz(e, .16, .13, .02), 21.) e = p - vec3(2.58, .56, -3.08); U(cylz(e, .15, .12, .02), 22.) }
  // Dummy de pie, a la izquierda, en su base.
  return r;
}
void material(float m, vec3 p, inout vec3 n, inout Mat k) {
  if (m < 1.5) { vec2 g = vec2(p.x + .5, p.z * .5 + (mod(floor(p.x + .5), 2.) > .5 ? .5 : 0.)); vec2 c = floor(g), f = abs(fract(g) - .5); k.c = mod(c.x + c.y, 2.) > .5 ? vec3(.035, .36, .23) : vec3(.07, .5, .32); if (abs(p.x) > 2.5) k.c = INK;
    k.c *= .85 + .2 * noise(vec2(p.x * 90., p.z * 5.)); k.c *= 1. - .6 * smoothstep(.475, .495, max(f.x, 0.)) ; k.c *= 1. - .6 * smoothstep(.487, .497, f.y); k.gloss = .25; k.refl = .22; n.xz += (vec2(noise(p.xz * 50.), noise(p.zx * 50.)) - .5) * .06; }
  else if (m < 2.5) { float i = floor(p.x * 2.); k.c = vec3(.3, .13, .16) * (.75 + .5 * hash(vec2(i, 3.))) * (.8 + .4 * noise(vec2(p.x * 30., p.y * 2.))); k.gloss = .2; }
  else if (m < 3.5) k.c = vec3(.1, .06, .22); else if (m < 4.5) k.c = vec3(.05, .03, .12); else if (m < 5.5) k.c = vec3(.02, .012, .05);
  else if (m < 7.5) { k.c = vec3(.3, .13, .07); k.gloss = .3; } else if (m < 8.5) { k.c = vec3(.9, .7, .45); k.glow = vec3(1.7, 1.05, .5) * (.72 + .28 * sin(p.y * 62.)); }
  else if (m < 12.5) { float i = m - 10.; k.c = i < .5 ? vec3(.85, .83, .9) : i < 1.5 ? vec3(.05, .09, .45) : vec3(.85, .83, .9); vec2 q = vec2(p.x - (-3.1 + i * .82), p.y - 2.1); float l = abs(abs(q.x - (q.y + .3) * .0) - (.02 + max(0., q.y + .42) * .22)); if (q.y > -.42 && l < .022) k.c *= .55; if (abs(q.x) < max(0., q.y + .36) * .2 - .02) k.c *= .3; }
  else if (m < 16.5) { float i = m - 14.; k.c = i < .5 ? vec3(.04, .16, .7) : i < 1.5 ? vec3(.02) : vec3(.24, .06, .55); }
  else if (m < 20.5) { vec2 t = (p.xy - vec2(2.3, 2.12)) / vec2(1.9, 1.75) + .5; float a = texture(uWall, vec2(t.x, 1. - t.y)).a; k.c = mix(vec3(.025, .075, .07), vec3(.8, .85, .8), a * (.6 + .4 * noise(p.xy * 80.))); }
  else if (m < 21.5) k.c = vec3(.85); else k.c = INK * 1.3;
}
vec3 haze(vec3 o, vec3 d, float t) { vec3 s = vec3(0); for (int i = 0; i < 3; i++) { vec3 a = i == 0 ? vec3(-2.1, 3.35, -2.4) : i == 1 ? vec3(2.05, 3.55, -2.) : vec3(.95, 4., -3.3); vec3 q = a - o; float u = clamp(dot(q, d), 0., t); s += vec3(1., .6, .28) * .02 / (dot(q - d * u, q - d * u) + .06); } return s; }
vec3 light(vec3 p, vec3 n, vec3 v, float o, float gloss) {
  vec3 c = (vec3(.2, .16, .36) + vec3(.06, .05, .12) * n.y) * o;
  c += lamp(p, n, v, vec3(-2.1, 2.95, -2.4), vec3(2.4, 1.5, .8), 1.9, -2., 6., gloss) + lamp(p, n, v, vec3(2.05, 3.15, -2.), vec3(2.4, 1.5, .8), 1.9, -2., 6., gloss);
  c += lamp(p, n, v, vec3(-.4, 4.5, .8), vec3(2.8, 2.4, 2.1), 3.8, .7, 9., gloss);
  return c + max(-n.z, 0.) * .0;
}
vec3 sky(vec3 o, vec3 d) { vec3 c = mix(vec3(.12, .07, .4), vec3(.03, .02, .16), clamp(d.y * 4., 0., 1.)); vec2 q = d.xy / -d.z - vec2(-.034, .162); float l = length(q); c += vec3(1., .93, .75) * 1.5 * smoothstep(.034, .031, l) * (1. - .22 * smoothstep(.45, .6, noise(q * 90. + 4.))); c += vec3(.35, .25, .6) * .02 / (l + .03); c += step(.985, hash(floor(d.xy / -d.z * 160.))) * .7; return c; }`,
  },
  {
    // El hierro: gym oscuro de la vieja escuela. Ladrillo, lámparas de campana, el rack con la barra cargada, el mueble de
    // mancuernas, el árbol de discos, la banca y el gis en el aire.
    id: 'hierro', kind: 'gym', name: 'Hierro',
    wall: `g.fillStyle='#fff';g.font='900 200px Rolar';g.textAlign='center';g.letterSpacing='14px';g.fillText('HIERRO',512,560);`,
    glsl: COLORS + BEAM + /* glsl */ `
const vec3 L1 = vec3(0., 3.7, -.6), L2 = vec3(-2.35, 3.5, -2.7), L3 = vec3(2.35, 3.5, -2.7);
float shadeL(vec3 q) { float d = max(abs(length(q - vec3(0, -.32, 0)) - .42) - .012, -(q.y + .1)); return min(d, cyl(q - vec3(0, .12, 0), .06, .06, .02)); }
vec2 map(vec3 p) {
  vec2 r = vec2(p.y, 1.); U(p.z + 4., 2.) U(3.75 - abs(p.x), 3.) U(4.8 - p.y, 4.)
  // Vigas y ductos.
  { vec3 q = p - vec3(0, 4.55, 0); q.z = mod(p.z + 1.1, 2.2) - 1.1; U(min(box(q - vec3(0, .1, 0), vec3(4., .03, .12), .005), box(q, vec3(4., .12, .02), .005)), 5.) U(cylx(p - vec3(0, 4.15, -3.7), 5., .15, .01), 6.) }
  for (int i = 0; i < 3; i++) { vec3 a = i == 0 ? L1 : i == 1 ? L2 : L3; vec3 q = p - a; if (!FULL && length(q.xz) > .6) r.x = min(r.x, length(q.xz) - .48); else { U(shadeL(q), 7.) U(cyl(q - vec3(0, .7, 0), .6, .01, .001), 5.) U(length(q + vec3(0, .02, 0)) - .1, 8.) } }
  // El mueble de mancuernas, contra la pared de la izquierda.
  B(vec3(-2.28, .64, -3.3), vec3(1.28, .66, .5)) { vec3 q = p - vec3(-2.28, 0, -3.35);
    for (int j = 0; j < 3; j++) { float f = float(j); vec3 s = q - vec3(0, .3 + f * .42, .22 - f * .16); s.yz = rot(-.25) * s.yz; U(box(s, vec3(1.18, .025, .2), .01), 5.) vec3 b = s - vec3(0, .11, 0); float c = .29 + 0. * f, i = clamp(floor(b.x / c + .5), -3.5, 3.5); i = clamp(floor(b.x / c), -4., 3.) + .5; b.x -= i * c; U(bell(b, 1.12 - f * .1 + i * .015), 9. + mod(f, 2.)) }
    vec3 e = vec3(abs(q.x) - 1.2, q.y - .62, q.z - .03); U(box(e, vec3(.035, .62, .27), .01), 11.) }
  // El rack, atrás a la derecha, con su barra cargada.
  B(vec3(2.05, 1.32, -2.5), vec3(1.3, 1.32, 1.2)) { vec3 q = p - vec3(2.05, 0, -2.75); vec3 a = vec3(abs(q.x) - .62, q.y, abs(q.z) - .5); U(box(a - vec3(0, 1.3, 0), vec3(.045, 1.3, .045), .008), 11.) U(min(box(vec3(q.x, q.y - 2.56, a.z), vec3(.66, .045, .045), .008), min(box(vec3(a.x, q.y - 2.56, q.z), vec3(.045, .045, .5), .008), box(vec3(a.x, q.y - .05, q.z), vec3(.05, .05, .62), .008))), 11.)
    vec3 b = q - vec3(0, 1.42, .62); U(cylx(b, 1.25, .018, .004), 12.) U(box(vec3(abs(b.x) - .62, b.y + .03, b.z + .02), vec3(.05, .05, .08), .01), 5.) vec3 s = vec3(abs(b.x), b.yz); U(plate(s - vec3(.88, 0, 0), .33, .035), 13.) U(plate(s - vec3(.965, 0, 0), .33, .035), 14.) U(plate(s - vec3(1.035, 0, 0), .22, .025), 13.)
    // La banca del rack.
    vec3 k = q - vec3(0, 0, .75); U(box(k - vec3(0, .46, 0), vec3(.16, .06, .62), .04), 14.) U(box(vec3(k.x, k.y - .22, abs(k.z) - .45), vec3(.2, .2, .03), .01), 11.) }
  // Discos recargados y en el piso.
  { vec3 q = p - vec3(-.62, .34, -3.72); q.yz = rot(.18) * q.yz; U(plate(q.zyx, .34, .04), 13.) q = p - vec3(-.2, .24, -3.55); q.yz = rot(.22) * q.yz; U(plate(q.zyx, .24, .035), 14.) q = p - vec3(2.0, .045, -.7); U(plate(q.yxz, .3, .04), 13.) q = p - vec3(2.06, .12, -.68); U(plate(q.yxz, .22, .035), 14.) }
  // El bote de gis.
  { vec3 q = p - vec3(-1.95, 0, -1.); float b = cyl(q - vec3(0, .3, 0), .3, .2, .03); b = max(b, -cyl(q - vec3(0, .62, 0), .1, .17, .01)); U(b, 11.) U(egg(q - vec3(0, .53, 0), vec3(.17, .05, .17)), 15.) }
  return r;
}
void material(float m, vec3 p, inout vec3 n, inout Mat k) {
  if (m < 1.5) { vec2 f = abs(fract(p.xz) - .5); float s = smoothstep(.49, .498, max(f.x, f.y)); k.c = vec3(.055, .045, .095) * (.8 + .5 * fbm(p.xz * 3.)); k.c += step(.965, hash(floor(p.xz * 46.))) * vec3(.06, .04, .22); k.c *= 1. - .6 * s; float gis = smoothstep(.5, .8, fbm(p.xz * 2.4 + 3.)) * smoothstep(1.9, .5, length(p.xz * vec2(.8, 1.2))); k.c += gis * .12; k.gloss = .35; k.refl = .3; n.xz += (vec2(noise(p.xz * 40.), noise(p.zx * 40.)) - .5) * .05; }
  else if (m < 3.5) { vec2 q = m < 2.5 ? p.xy : p.zy; float row = floor(q.y / .15); q.x += mod(row, 2.) * .21; vec2 id = vec2(floor(q.x / .42), row), f = abs(vec2(fract(q.x / .42), fract(q.y / .15)) - .5); float mo = max(smoothstep(.465, .485, f.x), smoothstep(.4, .45, f.y)); vec3 b = mix(vec3(.17, .07, .2), vec3(.3, .1, .16), hash(id)); if (hash(id + 7.) > .9) b *= .5; k.c = mix(b * (.75 + .5 * noise(q * 22.)), vec3(.05, .035, .09), mo); if (m < 2.5) { n.xy += (hash(id + 3.) - .5) * vec2(.16, .22); vec2 t = (p.xy - vec2(.05, 2.72)) / 2.9 + .5; float a = texture(uWall, vec2(t.x, 1. - t.y)).a * smoothstep(.2, .45, noise(p.xy * 14.) + .25) * (1. - mo * .6); k.c = mix(k.c, vec3(.95, .55, .08), a * .95); } }
  else if (m < 4.5) k.c = vec3(.03, .02, .07); else if (m < 5.5) k.c = vec3(.035, .025, .08); else if (m < 6.5) { k.c = vec3(.2, .18, .3); k.gloss = .6; }
  else if (m < 7.5) { k.c = INK * .8; k.gloss = .6; if (n.y < .1) k.glow = vec3(.5, .3, .1) * .35; } else if (m < 8.5) k.glow = vec3(3.2, 2.1, 1.);
  else if (m < 10.5) { k.c = m < 9.5 ? vec3(.2, .18, .3) : vec3(.9, .45, .05); k.gloss = 1.1; k.refl = .1; }
  else if (m < 11.5) { k.c = mix(INK, vec3(.16, .09, .75), .35); k.gloss = .6; } else if (m < 12.5) { k.c = vec3(.6, .58, .7); k.gloss = 1.5; k.refl = .3; }
  else if (m < 13.5) { k.c = vec3(.05, .04, .09); k.gloss = .6; } else if (m < 14.5) { k.c = vec3(.95, .5, .05); k.gloss = .5; } else k.c = vec3(.9);
}
vec3 haze(vec3 o, vec3 d, float t) { return vec3(1., .72, .4) * (beam(o, d, t, L1, .52, 3.7) * .085 + (beam(o, d, t, L2, .5, 3.5) + beam(o, d, t, L3, .5, 3.5)) * .07); }
vec3 light(vec3 p, vec3 n, vec3 v, float o, float gloss) {
  vec3 c = (vec3(.2, .16, .38) + vec3(.05, .04, .12) * n.y) * o;
  c += lamp(p, n, v, L1 - vec3(0, .1, 0), vec3(10.5, 7.6, 4.8), 2.2, .55, 10., gloss) + lamp(p, n, v, L2 - vec3(0, .1, 0), vec3(5.2, 3.6, 2.1), 1.9, .3, 9., gloss) + lamp(p, n, v, L3 - vec3(0, .1, 0), vec3(5.2, 3.6, 2.1), 1.9, .3, 9., gloss);
  c += vec3(.3, .22, .75) * max(dot(n, normalize(vec3(-.5, .3, .8))), 0.) * .5 * o;
  return c;
}
${NO_SKY}`,
  },
  {
    // El sótano: el costal en su cadena, el espejo que devuelve el cuarto, la banca, las pesas rusas y el letrero de neón.
    id: 'sotano', kind: 'gym', name: 'Sótano',
    wall: `g.strokeStyle=g.fillStyle='#fff';g.font='900 190px Rolar';g.textAlign='center';g.lineWidth=15;g.lineJoin='round';g.letterSpacing='18px';g.strokeText('UNA',512,395);g.strokeText('MÁS',512,650);g.globalAlpha=.42;g.filter='blur(34px)';g.fillText('UNA',512,395);g.fillText('MÁS',512,650);`,
    glsl: COLORS + BEAM + /* glsl */ `
const vec3 L1 = vec3(0., 3.45, -.5);
vec2 map(vec3 p) {
  vec2 r = vec2(p.y, 1.); U(p.z + 4., 2.) U(3.75 - abs(p.x), 3.) U(3.9 - p.y, 4.)
  // Tubos del techo.
  U(min(cylx(p - vec3(0, 3.62, -3.3), 5., .1, .01), min(cylx(p - vec3(0, 3.7, -2.95), 5., .055, .01), cylz(p - vec3(-3.3, 3.5, 0), 6., .13, .01))), 6.)
  { vec3 q = p - vec3(-3.3, 3.5, 0); q.z = mod(p.z, 1.6) - .8; U(cylz(q, .05, .16, .01), 6.) }
  // La lámpara: una rejilla con su foco.
  { vec3 q = p - L1; U(cyl(q - vec3(0, .25, 0), .2, .012, .001), 5.) U(max(abs(length(q - vec3(0, -.26, 0)) - .36) - .012, -(q.y + .08)), 7.) U(length(q + vec3(0, .01, 0)) - .09, 8.) }
  // El costal.
  { vec3 q = p - vec3(-1.72, 0, -1.55); U(chain(q, 3.9, 2.62), 12.) vec3 s = q - vec3(0, 1.62, 0); float d = cyl(s, .72, .3 + .012 * sin(s.y * 5.), .09); d -= .012 * smoothstep(.02, .0, abs(abs(s.y) - .46) - .03); U(d, 9.) for (int i = 0; i < 3; i++) { float a = 2.09 * float(i) + .5; U(cap(q, vec3(0, 2.66, 0), vec3(.24 * cos(a), 2.32, .24 * sin(a)), .013), 12.) } }
  // El espejo, con marco.
  B(vec3(2.28, 1.72, -3.94), vec3(1.27, 1.41, .09)) { vec3 q = p - vec3(2.28, 1.72, -3.96); U(box(q, vec3(1.18, 1.32, .03), .005), 10.) U(max(box(q, vec3(1.25, 1.39, .06), .01), -box(q, vec3(1.17, 1.31, .2), .01)), 11.) }
  // La banca, de tres cuartos.
  { vec3 q = p - vec3(2.1, 0, -1.75); q.xz = rot(-.5) * q.xz; U(box(q - vec3(0, .48, 0), vec3(.72, .065, .17), .05), 9.) U(min(box(vec3(abs(q.x) - .5, q.y - .22, q.z), vec3(.035, .22, .035), .01), min(box(vec3(abs(q.x) - .5, q.y - .03, q.z), vec3(.045, .03, .26), .01), box(q - vec3(0, .36, 0), vec3(.5, .03, .03), .01))), 11.) }
  // Pesas rusas en fila y una caja de salto.
  { vec3 q = p - vec3(-2.95, 0, -2.6); U(kettle(p - vec3(-2.62, 0, -.85), 1.25), 13.) U(kettle(p - vec3(-2.2, 0, -.55), 1.0), 14.) U(kettle(p - vec3(-1.86, 0, -.3), .82), 13.) U(box(p - vec3(-2.9, .32, -3.2), vec3(.5, .32, .4), .01), 15.) U(box(p - vec3(-2.95, .79, -3.25), vec3(.34, .15, .28), .01), 15.) }
  // Una cuerda enrollada.
  { vec3 q = p - vec3(.98, 0, -3.35); float d = 1e3; for (int i = 0; i < 4; i++) { float f = float(i); d = min(d, torus((q - vec3(.02 * sin(f * 2.), .05 + f * .085, 0)).xzy, .24 - .012 * f, .045)); } U(d, 16.) }
  return r;
}
void material(float m, vec3 p, inout vec3 n, inout Mat k) {
  if (m < 1.5) { vec2 f = abs(fract(p.xz + .5) - .5); k.c = vec3(.07, .055, .13) * (.7 + .6 * fbm(p.xz * 2.6)); k.c += step(.97, hash(floor(p.xz * 46.))) * vec3(.22, .02, .03); k.c *= 1. - .6 * smoothstep(.49, .498, max(f.x, f.y)); k.gloss = .5; k.refl = .38; n.xz += (vec2(noise(p.xz * 36.), noise(p.zx * 36.)) - .5) * .045; }
  else if (m < 3.5) { vec2 q = m < 2.5 ? p.xy : p.zy; vec2 b = vec2(q.x / .8 + mod(floor(q.y / .4), 2.) * .5, q.y / .4), f = abs(fract(b) - .5); float mo = max(smoothstep(.482, .492, f.x), smoothstep(.464, .484, f.y)); k.c = vec3(.17, .12, .36) * (.7 + .45 * fbm(q * 2.6)) * (.9 + .2 * hash(floor(b))); k.c *= 1. - .5 * mo; if (q.y < 1.) k.c *= vec3(.55, .5, .62); if (abs(q.y - 1.) < .03) k.c = vec3(.7, .08, .05);
    if (m < 2.5) { vec2 t = (p.xy - vec2(-.42, 2.55)) / 2.3 + .5; float a = texture(uWall, vec2(t.x, 1. - t.y)).a; k.glow = mix(vec3(1.5, .1, .1) * a * 1.1, vec3(3., 1.25, .95), smoothstep(.75, .95, a)); } }
  else if (m < 4.5) k.c = vec3(.05, .035, .12); else if (m < 5.5) k.c = vec3(.03, .02, .07); else if (m < 6.5) { k.c = vec3(.24, .2, .4); k.gloss = .7; }
  else if (m < 7.5) { k.c = INK * .8; k.gloss = .6; } else if (m < 8.5) k.glow = vec3(3., 2.2, 1.4);
  else if (m < 9.5) { k.c = vec3(.78, .06, .035); k.gloss = .55; k.refl = .05; float y = p.y - 1.62; if (p.x < 0. && (abs(abs(y) - .46) < .035)) k.c = vec3(.03, .02, .05); if (p.x < 0. && abs(y) < .1) k.c = PAPER * .8; }
  else if (m < 10.5) { k.c = vec3(.05, .05, .12); k.refl = .86; } else if (m < 11.5) { k.c = mix(INK, vec3(.16, .09, .75), .35); k.gloss = .6; } else if (m < 12.5) { k.c = vec3(.6, .58, .7); k.gloss = 1.3; }
  else if (m < 14.5) { k.c = m < 13.5 ? vec3(.1, .08, .17) : vec3(.95, .5, .05) * .9; k.gloss = 1.; k.refl = .1; } else if (m < 15.5) { k.c = vec3(.42, .22, .11) * (.8 + .4 * noise(vec2(p.x * 5., p.y * 40.))); } else k.c = vec3(.5, .36, .2) * (.7 + .4 * sin((p.x + p.y + p.z) * 60.));
}
vec3 haze(vec3 o, vec3 d, float t) { return vec3(1., .75, .5) * beam(o, d, t, L1, .55, 3.45) * .085; }
vec3 light(vec3 p, vec3 n, vec3 v, float o, float gloss) {
  vec3 c = (vec3(.17, .12, .36) + vec3(.06, .04, .12) * n.y) * o;
  c += lamp(p, n, v, L1 - vec3(0, .1, 0), vec3(12., 8.8, 6.), 2.4, .34, 10., gloss);
  c += lamp(p, n, v, vec3(-.42, 2.5, -3.3), vec3(2.6, .3, .32), 1.5, -2., 5., gloss);
  c += lamp(p, n, v, vec3(2.6, 3.3, .6), vec3(.9, .65, 1.9), 2.4, -2., 6., gloss);
  return c;
}
${NO_SKY}`,
  },
];
