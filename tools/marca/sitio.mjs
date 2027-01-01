// La página de Rolar: una sola página, estática, para GitHub Pages. Con el cartel, los colores, los lugares y el Atleta de la
// app (decisiones 0067, 0069, 0079 y 0081). Las capturas (web/*.webp) son las de la ficha de Play, con datos inventados.
// No pide nada a otros sitios: la letra va en la página, sin rastreadores ni formularios, y la CSP lo obliga.
// Uso: node sitio.mjs <carpeta-de-salida>     (CHROME=ruta para la imagen de compartir; SIN_TERMINOS=1 si /legal/ no los trae aún)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { icono } from './logo.mjs';
import { cargarTema } from './tema.mjs';
import { frames, groundOf, PREVIEW_COLORS, STAND } from '../monito/sprites.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '../..');
const OUT = path.resolve(process.argv[2] || path.join(AQUI, 'sitio'));
const URL_SITIO = 'https://gerardobr01.github.io/rolar/';
const CODIGO = 'https://github.com/GERARDOBR01/rolar-app';
const CORREO = 'palestra.dev@gmail.com';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const TERMINOS = !process.env.SIN_TERMINOS && fs.existsSync(path.join(RAIZ, 'web/legal/terminos.html'));

// Todo color sale de apps/mobile/src/theme.ts.
const { themeOf, kindTone, cartelColors } = await cargarTema();
const colores = (modo) => {
  const c = themeOf('sotano', modo).color;
  return { papel: c.bg, celda: c.cell, tinta: c.text, gris: c.muted, linea: c.line, gymTinta: kindTone('gym', modo).text, tapeteTinta: kindTone('bjj', modo).text };
};
const claro = colores('light');
const oscuro = colores('dark');
const gym = themeOf('sotano', 'light').tone.solid;
const tapete = themeOf('tatami', 'light').tone.solid;
const crema = cartelColors.paper;
const marco = themeOf('sotano', 'dark').color.bg;
const variables = (c) => Object.entries(c).map(([k, v]) => `--${k}:${v}`).join(';');

for (const d of ['img', 'letra']) fs.mkdirSync(path.join(OUT, d), { recursive: true });
const CAPTURAS = ['hoy-gym', 'hoy-jiu-jitsu', 'me-duele', 'la-hoja', 'entreno', 'mapa', 'tu-cuerpo', 'cierre'];
for (const f of CAPTURAS) fs.copyFileSync(path.join(AQUI, 'web', `${f}.webp`), path.join(OUT, 'img', `${f}.webp`));
for (const f of ['hierro-dia', 'hierro-noche', 'tatami-dia', 'tatami-noche']) fs.copyFileSync(path.join(RAIZ, 'apps/mobile/assets/escenas', `${f}.webp`), path.join(OUT, 'img', `${f}.webp`));
fs.cpSync(path.join(AQUI, 'web/letra'), path.join(OUT, 'letra'), { recursive: true });
fs.copyFileSync(path.join(RAIZ, 'apps/mobile/assets/fonts/OFL.txt'), path.join(OUT, 'letra/OFL.txt'));
fs.writeFileSync(path.join(OUT, 'favicon.svg'), icono);
// Las páginas legales (privacidad, borrar cuenta, cuenta confirmada) salen de web/legal: la app y Supabase enlazan a /legal/.
fs.cpSync(path.join(RAIZ, 'web/legal'), path.join(OUT, 'legal'), { recursive: true });

// ── El Atleta: sus cuadros como una tira PNG ────────────────────────────────
const crc = (b) => zlib.crc32(b) >>> 0;
const trozo = (tipo, datos) => {
  const cuerpo = Buffer.concat([Buffer.from(tipo), datos]);
  const largo = Buffer.alloc(4), suma = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  suma.writeUInt32BE(crc(cuerpo));
  return Buffer.concat([largo, cuerpo, suma]);
};
function png(ancho, alto, rgba) {
  const filas = Buffer.alloc((ancho * 4 + 1) * alto);
  for (let y = 0; y < alto; y++) rgba.copy(filas, y * (ancho * 4 + 1) + 1, y * ancho * 4, (y + 1) * ancho * 4);
  const cabeza = Buffer.alloc(13);
  cabeza.writeUInt32BE(ancho, 0);
  cabeza.writeUInt32BE(alto, 4);
  cabeza.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), trozo('IHDR', cabeza), trozo('IDAT', zlib.deflateSync(filas, { level: 9 })), trozo('IEND', Buffer.alloc(0))]);
}
function tira(cuadros) {
  const w = cuadros[0][0].length, h = cuadros[0].length;
  const datos = Buffer.alloc(w * cuadros.length * h * 4);
  cuadros.forEach((filas, n) => filas.forEach((fila, y) => [...fila].forEach((letra, x) => {
    const color = PREVIEW_COLORS[letra];
    if (color) datos.set([...Buffer.from(color.slice(1), 'hex'), 255], (y * w * cuadros.length + n * w + x) * 4);
  })));
  return { w, h, n: cuadros.length, ground: groundOf(cuadros[0]), archivo: png(w * cuadros.length, h, datos) };
}
const todos = await frames();
const atleta = { gym: tira(todos.push), tapete: tira(todos.bjj) };
for (const [k, t] of Object.entries(atleta)) fs.writeFileSync(path.join(OUT, 'img', `atleta-${k}.png`), t.archivo);

// El mismo ritmo que en la app (components/Sprite.tsx): cada cuadro, lo que aguanta arriba y lo que descansa.
const RITMO = { gym: { paso: 90, arriba: 420, reposo: 1100 }, tapete: { paso: 130, arriba: 260, reposo: 260 } };
/** Dónde va parado en la caja de la escena (390 × 400, el piso en 370 y el centro en 196), como en components/Scene.tsx. */
function cssAtleta(k) {
  const t = atleta[k], r = RITMO[k];
  const e = 142 / STAND;
  const pct = (v, de) => `${((v / de) * 100).toFixed(3)}%`;
  const ida = [...Array(t.n).keys()];
  const pasos = [...ida.map((i) => [i, i === t.n - 1 ? r.arriba : r.paso]), ...ida.slice(1, -1).reverse().map((i) => [i, r.paso]), [0, r.reposo]];
  const total = pasos.reduce((s, [, ms]) => s + ms, 0);
  let van = 0;
  const llaves = pasos.map(([i, ms]) => {
    const k0 = `${pct(van, total)}{background-position:${pct(i, t.n - 1)} 0}`;
    van += ms;
    return k0;
  });
  return `.atleta.${k}{left:${pct(196 - (t.w * e) / 2, 390)};top:${pct(370 - t.ground * e, 400)};width:${pct(t.w * e, 390)};aspect-ratio:${t.w}/${t.h};background-image:url(img/atleta-${k}.png);background-size:${t.n * 100}% 100%;animation:${k} ${total}ms step-end infinite}
@keyframes ${k}{${llaves.join('')}}`;
}

const revisar = `mailto:${CORREO}?subject=${encodeURIComponent('Puedo revisar algo de Rolar')}&body=${encodeURIComponent('Soy: fisioterapeuta / entrenador / profe de jiu jitsu / otra cosa\n').replace(/'/g, '%27')}`;
const probar = `mailto:${CORREO}?subject=${encodeURIComponent('Quiero probar Rolar')}`;

const distintas = [
  ['gym', 'hoy-gym', 'Mañana ruedas', 'La pierna y la espalda van con menos series y sin llegar al fallo.', 'Hoy, un día de gym: cuerpo completo, suave, porque mañana hay jiu jitsu'],
  ['gym', 'me-duele', 'Te duele algo', 'Lo marcas y se quitan los ejercicios que cargan esa zona.', 'Me duele: la zona marcada y el día sin los ejercicios que la cargan'],
  ['tapete', 'hoy-jiu-jitsu', 'Hoy hay clase', 'Te pone enfrente en qué ibas a trabajar, y anotas cómo te fue.', 'Hoy, un día de jiu jitsu, con lo que ibas a trabajar'],
];
const vueltas = [
  ['la-hoja', 'El entreno completo de un vistazo.', 'La hoja del día, con cada ejercicio y su peso'],
  ['entreno', 'Inicias tu entreno y la pantalla baja la luz.', 'Entreno iniciado, en oscuro'],
  ['mapa', 'Las posiciones y cómo se conectan.', 'El mapa de posiciones de jiu jitsu'],
  ['tu-cuerpo', 'Cómo está cada zona, en palabras.', 'Diario, Tu cuerpo'],
  ['cierre', 'Guardado. A descansar.', 'La pantalla de cierre del entreno'],
];
const puntos = [
  ['Tu rutina o la de tu coach', 'Ármala, pégala como te la mandaron o toma un programa del libro, con más de 150 ejercicios.'],
  ['Sin señal', 'Lo que anotas sube cuando vuelve.'],
  ['Voz, en beta', 'Cuenta tu sesión y revisa lo que entendió antes de guardar.'],
  ['Health Connect, si quieres', 'Tu sueño y tu pulso en reposo ayudan a saber cómo llegas. No salen del teléfono.'],
  ['Sin anuncios', 'Tus datos no se venden.'],
];
const preguntas = [
  ['¿Ya la puedo descargar?', 'Todavía no. Está en pruebas y va a salir en Google Play.'],
  ['¿Cuánto cuesta?', 'Es gratis y no tiene anuncios.'],
  ['¿Hay para iPhone?', 'No. Por ahora solo Android.'],
  ['¿Necesito internet?', 'Para crear tu cuenta, sí. Después puedes anotar sin señal.'],
  ['¿Me dice qué tengo si algo me duele?', 'No. Rolar no diagnostica. Si duele fuerte o dura más de una semana, que lo vea un profesional.'],
  ['¿Quién la puede usar?', 'Personas de 18 años o más.'],
  ['¿En qué idioma está?', 'En español.'],
  ['¿Qué pasa con mis datos?', 'Está en la <a href="legal/">política de privacidad</a>. Puedes borrar tu cuenta desde la app.'],
  ['¿Quién la hace?', 'Una sola persona, que también rueda.'],
];

const telefono = (f, alt) => `<div class="tel"><img src="img/${f}.webp" width="540" height="960" alt="${alt}" loading="lazy" decoding="async"></div>`;
const escena = (lugar, k, alt) => `<div class="escena" role="img" aria-label="${alt}">
        <picture><source srcset="img/${lugar}-noche.webp" media="(prefers-color-scheme: dark)"><img src="img/${lugar}-dia.webp" width="1380" height="1416" alt=""></picture>
        <span class="atleta ${k}"></span>
      </div>`;

const css = `@font-face{font-family:Archivo;src:url(letra/archivo-900.woff2) format("woff2");font-display:swap}
${[400, 600, 700].map((p) => `@font-face{font-family:Inter;font-weight:${p};src:url(letra/inter-${p}.woff2) format("woff2");font-display:swap}`).join('\n')}
:root{color-scheme:light dark;${variables(claro)}}
@media (prefers-color-scheme:dark){:root{${variables(oscuro)}}}
*{box-sizing:border-box}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{margin:0;background:var(--papel);color:var(--tinta);font:400 1.125rem/1.55 Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
img{display:block;max-width:100%;height:auto}
a{color:inherit}
:focus-visible{outline:3px solid var(--tinta);outline-offset:3px;border-radius:6px}
.cartel :focus-visible{outline-color:${crema}}
.saltar{position:absolute;left:12px;top:-80px;z-index:2;background:${crema};color:${gym};padding:12px 18px;border-radius:999px;font-weight:700}
.saltar:focus{top:12px}
.ancho{max-width:1120px;margin:0 auto;padding-inline:24px}
.cartel{color:${crema};background:var(--tono);position:relative}
.cartel::after{content:"";position:absolute;inset:auto 0 0;height:12px;background:repeating-conic-gradient(var(--papel) 0 25%,transparent 0 50%) 0 0/12px 12px}
.gym{--tono:${gym};--marca:var(--gymTinta)}.tapete{--tono:${tapete};--marca:var(--tapeteTinta)}
h1,h2,h3,.marca{font-family:Archivo,Inter,system-ui,sans-serif;font-weight:400;text-transform:uppercase;letter-spacing:-.02em;line-height:1.06;margin:0;text-wrap:balance}
h1{font-size:clamp(2.1rem,5vw,4rem)}
h2{font-size:clamp(1.7rem,3.5vw,2.75rem)}
h3{font-size:clamp(1.35rem,2.2vw,1.65rem)}
p{margin:0}
.barra{display:flex;align-items:center;justify-content:space-between;gap:16px;padding-block:20px}
.marca{display:flex;align-items:center;gap:12px;font-size:1.3rem;text-decoration:none}
.marca svg{width:44px;height:44px;border-radius:11px;box-shadow:0 0 0 2px ${crema}}
.barra nav{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:0 20px;font-size:1rem;font-weight:600}
.barra nav a{text-decoration:none;padding-block:10px}
.boton{display:inline-block;background:${crema};color:var(--tono);font:700 1.125rem/1.3 Inter,system-ui,sans-serif;text-decoration:none;text-align:center;padding:15px 28px;border-radius:999px;border:0;cursor:pointer}
.heroe{display:grid;grid-template-columns:1.1fr .9fr;gap:48px;align-items:center;padding-block:32px 80px}
.heroe p{font-size:clamp(1.125rem,1.8vw,1.3rem);max-width:30em;margin:24px 0 32px}
.heroe small{display:block;margin-top:18px;font-size:1rem}
.escena{position:relative;aspect-ratio:390/400;width:100%;max-width:460px;justify-self:center;border-radius:28px;overflow:hidden;box-shadow:0 0 0 4px ${crema}}
.escena img,.escena picture{display:block;width:100%;height:100%;image-rendering:pixelated}
.atleta{position:absolute;image-rendering:pixelated;background-repeat:no-repeat}
${cssAtleta('gym')}
${cssAtleta('tapete')}
section{padding-block:88px}
.intro{max-width:34em;margin-top:18px;color:var(--gris)}
.dos{display:grid;grid-template-columns:1fr 1fr;gap:64px;align-items:start}
.nombre{background:var(--celda);border-radius:24px;padding:28px 32px}
.nombre p{margin-top:12px;color:var(--gris)}
.tres{display:grid;grid-template-columns:repeat(3,1fr);gap:40px 32px;margin-top:48px;padding:0;list-style:none}
.tres li{display:flex;flex-direction:column;gap:12px}
.tres h3{color:var(--marca)}
.tres p{color:var(--gris)}
.tres .tel{margin-top:auto}
.tel{width:100%;max-width:300px;align-self:center;border:7px solid ${marco};border-radius:34px;overflow:hidden;background:${marco};box-shadow:0 0 0 1px var(--linea)}
.tira{display:flex;gap:24px;margin-top:40px;padding:4px 24px 20px;list-style:none;overflow-x:auto;scroll-snap-type:x mandatory}
.tira li{flex:0 0 min(70%,220px);scroll-snap-align:center;display:flex;flex-direction:column;gap:14px}
.tira .tel{border-width:5px;border-radius:26px}
.tira p{font-size:1rem;color:var(--gris)}
@media (min-width:1120px){.tira{overflow:visible;max-width:1120px;margin-inline:auto}.tira li{flex:1 1 0}}
dl{display:grid;grid-template-columns:repeat(2,1fr);gap:0 48px;margin:40px 0 0}
dl div{padding-block:22px;border-top:1px solid var(--linea)}
dt{font-weight:700}
dd{margin:6px 0 0;color:var(--gris)}
.preguntas{max-width:760px}
.preguntas details{border-bottom:1px solid var(--linea)}
.preguntas summary{cursor:pointer;font-weight:600;padding-block:18px}
.preguntas details p{padding-bottom:20px;color:var(--gris)}
.preguntas h2{margin-bottom:24px}
.salida{display:grid;grid-template-columns:1.1fr .9fr;gap:48px;align-items:center;padding-block:80px 92px}
.salida p{max-width:30em;margin-top:20px}
.salida h3{margin-top:40px}
.salida .botones{display:flex;flex-wrap:wrap;gap:14px;margin-top:24px}
.boton.borde{background:transparent;color:${crema};box-shadow:inset 0 0 0 2px ${crema}}
footer{padding-block:36px 56px;color:var(--gris);font-size:1rem}
footer .ancho{display:grid;gap:14px}
footer a{display:inline-block;margin-right:20px;padding-block:6px}
@media (max-width:860px){
  .heroe,.salida,.dos{grid-template-columns:1fr;gap:40px}
  .tres{grid-template-columns:1fr;gap:64px}
  .tres .tel{margin-top:8px}
  dl{grid-template-columns:1fr}
  section{padding-block:64px}
}
@media (max-width:480px){.barra nav a.extra{display:none}.barra{gap:8px}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.atleta.gym,.atleta.tapete{animation:none}}
`;

const js = `const boton = document.getElementById('compartir');
boton.hidden = false;
boton.addEventListener('click', async () => {
  const datos = { title: 'Rolar', text: 'Tu gym no sabe que peleas. Rolar sí.', url: '${URL_SITIO}' };
  try {
    if (navigator.share) return await navigator.share(datos);
    await navigator.clipboard.writeText(datos.url);
    boton.textContent = 'Enlace copiado';
  } catch (err) {
    if (err.name !== 'AbortError') boton.textContent = 'gerardobr01.github.io/rolar';
  }
});
`;

const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rolar · Tu gym no sabe que peleas</title>
<meta name="description" content="La app de gym para quien entrena jiu jitsu. Acomoda tu entreno a los días que ruedas. Para Android, en pruebas.">
<meta name="theme-color" content="${gym}">
<link rel="canonical" href="${URL_SITIO}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:locale" content="es_MX">
<meta property="og:title" content="Rolar · Tu gym no sabe que peleas">
<meta property="og:description" content="La app de gym para quien entrena jiu jitsu. Acomoda tu entreno a los días que ruedas. Para Android, en pruebas.">
<meta property="og:image" content="${URL_SITIO}og.png">
<meta property="og:image:alt" content="Tu gym no sabe que peleas. Rolar sí.">
<meta property="og:url" content="${URL_SITIO}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="letra/archivo-900.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="pagina.css">
</head>
<body>
<a class="saltar" href="#contenido">Ir al contenido</a>
<div class="cartel gym">
  <header class="ancho barra">
    <a class="marca" href="./">${icono.replace('<svg ', '<svg aria-hidden="true" ')}Rolar</a>
    <nav aria-label="Secciones"><a class="extra" href="#como">Cómo funciona</a><a class="extra" href="#preguntas">Preguntas</a><a href="#enterate">Cuándo sale</a></nav>
  </header>
  <div class="ancho heroe">
    <div>
      <h1>Tu gym no sabe que peleas. Rolar sí.</h1>
      <p>La app de gym para quien también entrena jiu jitsu. Cada día te dice qué toca y por qué, según cuándo ruedas, cómo llegas y lo que te duele.</p>
      <a class="boton" href="#enterate">Quiero probarla</a>
      <small>Para Android. En pruebas, llegará a Google Play. Para mayores de 18.</small>
    </div>
    ${escena('hierro', 'gym', 'El Atleta de Rolar levantando en el gym, en pixeles')}
  </div>
</div>
<main id="contenido">
  <section class="ancho dos">
    <div>
      <h2>Para quien levanta y además rueda</h2>
      <p class="intro">Si vas al gym y también al tapete, sabes lo que es llegar a rolar con las piernas fundidas. Rolar acomoda el gym alrededor de tu jiu jitsu.</p>
    </div>
    <div class="nombre">
      <h3>Por qué Rolar</h3>
      <p>Así se le dice en el tapete al sparring: probar lo que entrenaste contra alguien que no se deja. El gym está para llegar bien ahí.</p>
    </div>
  </section>

  <section id="como" class="ancho">
    <h2>Lo que la hace distinta</h2>
    <ul class="tres">
${distintas.map(([tono, f, t, d, alt]) => `      <li class="${tono}"><h3>${t}</h3><p>${d}</p>${telefono(f, alt)}</li>`).join('\n')}
    </ul>
  </section>

  <section>
    <h2 class="ancho">Del calentamiento al cierre</h2>
    <ul class="tira" tabindex="0" aria-label="Más pantallas de Rolar; se desliza a los lados">
${vueltas.map(([f, t, alt]) => `      <li>${telefono(f, alt)}<p>${t}</p></li>`).join('\n')}
    </ul>
    <div class="ancho"><dl>${puntos.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl></div>
  </section>

  <section id="preguntas" class="ancho preguntas">
    <h2>Preguntas</h2>
${preguntas.map(([p, r]) => `    <details><summary>${p}</summary><p>${r}</p></details>`).join('\n')}
  </section>

  <div class="cartel tapete" id="enterate">
    <div class="ancho salida">
      <div>
        <h2>Cuándo sale</h2>
        <p>No hay lista de correos ni formulario. Vuelve a esta página: cuando salga, aquí va a estar el botón de Google Play.</p>
        <h3>¿Quieres probarla antes?</h3>
        <p>Escribe a ${CORREO}. Usamos tu correo solo para la prueba.</p>
        <div class="botones"><a class="boton" href="${probar}">Quiero probarla</a><button class="boton borde" type="button" id="compartir" hidden>Compartir</button></div>
        <h3>¿Puedes revisar algo?</h3>
        <p>Falta que un fisioterapeuta lea la parte de dolores, un entrenador la de cargas y un profe el mapa de jiu jitsu.</p>
        <div class="botones"><a class="boton borde" href="${revisar}">Puedo revisar algo</a></div>
      </div>
      ${escena('tatami', 'tapete', 'El Atleta de Rolar en kimono, en el tatami')}
    </div>
  </div>
</main>
<footer>
  <div class="ancho">
    <span><a href="legal/">Privacidad</a>${TERMINOS ? '<a href="legal/terminos.html">Términos</a>' : ''}<a href="${CODIGO}">Código</a><a href="mailto:${CORREO}">Contacto</a></span>
    <span>Rolar no diagnostica: si algo duele fuerte o dura más de una semana, que lo vea un profesional.</span>
    <span lang="en">Rolar is a strength app for BJJ that plans your lifting around your mat days. Spanish only for now. <a href="${CODIGO}#in-english">Read more in English</a></span>
    <span>© 2026 Gerardo Barrera</span>
  </div>
</footer>
<script src="pagina.js"></script>
</body>
</html>
`;
fs.writeFileSync(path.join(OUT, 'index.html'), html);
fs.writeFileSync(path.join(OUT, 'pagina.css'), css);
fs.writeFileSync(path.join(OUT, 'pagina.js'), js);

// La imagen para cuando se comparte el enlace (1200 × 630).
const url = (f) => pathToFileURL(path.join(OUT, f)).href;
const g = atleta.gym, e = 500 / 400, k = (142 / STAND) * e;
const og = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Archivo;src:url("${pathToFileURL(path.join(RAIZ, 'apps/mobile/assets/fonts/Archivo_900Black_Expanded.ttf')).href}")}
html,body{margin:0;width:1200px;height:630px;overflow:hidden;font:400 64px/1.08 Archivo;letter-spacing:-.02em;text-transform:uppercase;color:${crema};background:${gym}}
h1{position:absolute;left:64px;top:96px;width:620px;margin:0;font-size:inherit;font-weight:400}
b{position:absolute;left:64px;bottom:56px;font-size:34px;font-weight:400;display:flex;align-items:center;gap:20px}
b svg{width:84px;border-radius:20px;box-shadow:0 0 0 3px ${crema}}
.e{position:absolute;right:56px;top:65px;width:${390 * e}px;height:500px;border-radius:34px;overflow:hidden;box-shadow:0 0 0 5px ${crema};image-rendering:pixelated}
.e img{width:100%;height:100%}
.a{position:absolute;left:${196 * e - (g.w * k) / 2}px;top:${370 * e - g.ground * k}px;width:${g.w * k}px;height:${g.h * k}px;background:url("${url('img/atleta-gym.png')}") 0 0/${g.n * 100}% 100% no-repeat}
</style><h1>Tu gym no<br>sabe que<br>peleas.<br>Rolar sí.</h1><b>${icono}Rolar</b><div class="e"><img src="${url('img/hierro-dia.webp')}"><div class="a"></div></div>`;
const ogHtml = path.join(AQUI, 'html', 'og.html');
fs.mkdirSync(path.dirname(ogHtml), { recursive: true });
fs.writeFileSync(ogHtml, og);
execFileSync(CHROME, ['--headless', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--allow-file-access-from-files',
  '--window-size=1200,630', '--virtual-time-budget=3000', `--screenshot=${path.join(OUT, 'og.png')}`, pathToFileURL(ogHtml).href], { stdio: 'ignore' });
console.log('ok', OUT);
