// La página de Rolar: una sola página, estática, para GitHub Pages. Con el cartel, los colores y los lugares de la app
// (decisiones 0067, 0069, 0079 y 0081); las capturas son las de docs/capturas, con datos inventados (capturas.mjs).
// Uso: node sitio.mjs <carpeta-de-salida>
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { icono } from './logo.mjs';
import { cargarTema } from './tema.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '../..');
const OUT = path.resolve(process.argv[2] || path.join(AQUI, 'sitio'));
const URL_SITIO = 'https://gerardobr01.github.io/rolar/';
const CODIGO = 'https://github.com/GERARDOBR01/rolar-app';
const CORREO = 'palestra.dev@gmail.com';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
/** La página para donar (Ko-fi, PayPal…). Vacía, la opción de donar no sale. */
const DONAR = '';

// Todo color sale de apps/mobile/src/theme.ts.
const { themeOf, kindTone, cartelColors } = await cargarTema();
const dia = themeOf('sotano', 'light').color;
const C = { papel: dia.bg, celda: dia.cell, tinta: dia.text, gris: dia.muted, linea: dia.line, noche: themeOf('sotano', 'dark').color.bg, gym: themeOf('sotano', 'light').tone.solid, tapete: themeOf('tatami', 'light').tone.solid, gymTinta: kindTone('gym', 'light').text, tapeteTinta: kindTone('bjj', 'light').text, crema: cartelColors.paper };

fs.mkdirSync(path.join(OUT, 'img'), { recursive: true });
for (const f of ['hoy', 'gym', 'me-duele', 'hoja', 'hecho', 'mapa']) fs.copyFileSync(path.join(RAIZ, 'docs/capturas', `${f}.jpg`), path.join(OUT, 'img', `${f}.jpg`));
fs.copyFileSync(path.join(RAIZ, 'apps/mobile/assets/escenas/tatami-dia.webp'), path.join(OUT, 'img/tatami.webp'));
// La letra de los títulos va en la página, con su licencia; el ícono, el de la app.
fs.mkdirSync(path.join(OUT, 'letra'), { recursive: true });
for (const f of ['Archivo_900Black_Expanded.ttf', 'OFL.txt']) fs.copyFileSync(path.join(RAIZ, 'apps/mobile/assets/fonts', f), path.join(OUT, 'letra', f));
fs.writeFileSync(path.join(OUT, 'favicon.svg'), icono);
// Las páginas legales (privacidad, borrar cuenta, cuenta confirmada) salen de web/legal: la app y Supabase enlazan a /legal/.
fs.cpSync(path.join(RAIZ, 'web/legal'), path.join(OUT, 'legal'), { recursive: true });

const correo = (asunto, cuerpo) => `mailto:${CORREO}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
const probar = correo('Quiero probar Rolar', 'Mi correo de Google Play: \nEntreno: jiu jitsu / MMA / los dos\nDías de gym y de tapete por semana: \nMi teléfono: \n');
const revisar = correo('Puedo revisar algo de Rolar', 'Soy: fisioterapeuta / entrenador / profe de jiu jitsu / otra cosa\n');

const dias = [
  ['gym', 'gym', 'Lunes', 'Mañana ruedas', 'Hoy va un poco de todo, suave y sin llegar al fallo, para que llegues entero al tapete.', 'Hoy: cuerpo completo, suave, porque mañana hay jiu jitsu'],
  ['gym', 'me-duele', 'El mismo lunes', 'Te duele el hombro', 'Lo tocas en «Me duele» y lo que carga el hombro sale del día. Lo demás sigue.', 'Con el hombro marcado, el día queda sin ejercicios que lo carguen'],
  ['tapete', 'hoy', 'Martes', 'Hay jiu jitsu', 'Hoy manda la clase. Te recuerda en qué ibas a trabajar y anotas cómo te fue.', 'Hoy: jiu jitsu, con tu intención para la clase'],
];

const mas = [
  ['Sin señal', 'En el gym del sótano también. Lo que anotas sube cuando vuelve la señal.'],
  ['Tu rutina o la de tu coach', 'Ármala, pégala como te la mandaron o toma un programa del libro. Más de 150 ejercicios con cómo se hacen.'],
  ['Tu torneo', 'En las dos semanas antes de competir baja el volumen, para que llegues entero.'],
  ['Tu sueño y tu pulso', 'Si activas Health Connect, un mal sueño afloja el día. Esos datos no salen de tu teléfono.'],
  ['Rachas de semanas', 'Descansar no las rompe.'],
  ['Sin anuncios', 'Tus datos no se venden. Puedes borrar tu cuenta desde la app.'],
];

const apoyos = [
  ...(DONAR ? [['Dona', 'Rolar no cobra ni pone anuncios. Lo que llegue paga la cuenta de Google Play y la nube, que hoy corre en planes gratis.', 'Apoyar con dinero', DONAR]] : []),
  ['Pruébala', 'Google pide 12 personas con Android usándola 14 días antes de dejarla publicar. Si tienes 18 o más, entrenas y usas Android, una puedes ser tú.', 'Quiero probarla', probar],
  ['Revísala', 'Falta que un fisioterapeuta lea la parte de dolores, un entrenador la de cargas y un profe el mapa de jiu jitsu.', 'Puedo revisar algo', revisar],
  ['Pásala', 'Mándale esta página a alguien de tu academia que también levante.', 'Compartir', '#compartir'],
];

const fila = ([titulo, texto]) => `<div><dt>${titulo}</dt><dd>${texto}</dd></div>`;
const captura = (n, alt, extra = '') => `<img src="img/${n}.jpg" width="720" height="1466" alt="${alt}"${extra}>`;

const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rolar · Tu gym, acomodado a tu jiu jitsu</title>
<meta name="description" content="La app de gym para quien entrena jiu jitsu: qué entrenar hoy según cuándo ruedas, cómo llegas y lo que te duele. Gratis, para Android.">
<meta name="theme-color" content="${C.gym}">
<link rel="canonical" href="${URL_SITIO}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:locale" content="es_MX">
<meta property="og:title" content="Rolar · Tu gym no sabe que peleas. Rolar sí.">
<meta property="og:description" content="La app de gym para jiu jitsu. Buscamos a las primeras personas que la prueben.">
<meta property="og:image" content="${URL_SITIO}og.png">
<meta property="og:url" content="${URL_SITIO}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
<style>
@font-face{font-family:Archivo;src:url(letra/Archivo_900Black_Expanded.ttf);font-display:swap}
*{box-sizing:border-box}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;background:${C.papel};color:${C.tinta};font:400 18px/1.5 Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
img{display:block;max-width:100%;height:auto}
a{color:inherit}
a:focus-visible,button:focus-visible{outline:3px solid ${C.tinta};outline-offset:3px;border-radius:8px}
.cartel a:focus-visible{outline-color:${C.crema}}
.ancho{max-width:1120px;margin:0 auto;padding-inline:24px}
.cartel{color:${C.crema};background-color:var(--tono);position:relative;overflow:hidden}
.cartel::after{content:"";position:absolute;inset:auto 0 0;height:12px;background:repeating-conic-gradient(${C.papel} 0 25%,transparent 0 50%) 0 0/12px 12px;pointer-events:none}
.cartel>*{position:relative}
.gym{--tono:${C.gym};--tinta:${C.gymTinta}}.tapete{--tono:${C.tapete};--tinta:${C.tapeteTinta}}
h1,h2,.dia h3,.marca,.apoyos strong{font-family:Archivo,Inter,system-ui,sans-serif;font-weight:400;text-transform:uppercase;letter-spacing:-.02em}
h1,h2,.dia h3{line-height:1.04;margin:0;text-wrap:balance}
h1{font-size:clamp(34px,4.9vw,66px)}
h2{font-size:clamp(27px,3.5vw,46px)}
p{margin:0}
.barra{display:flex;align-items:center;justify-content:space-between;gap:16px;padding-block:20px}
.marca{display:flex;align-items:center;gap:12px;font-size:21px;text-decoration:none}
.marca svg{width:44px;height:44px;border-radius:11px;box-shadow:0 0 0 2px ${C.crema}}
.barra nav{display:flex;gap:22px;font-size:16px;font-weight:600}
.barra nav a{text-decoration:none;padding-block:10px}
.boton{display:inline-block;background:${C.crema};color:${C.gym};font-weight:700;font-size:18px;text-decoration:none;padding:16px 28px;border-radius:999px;border:0;cursor:pointer;font-family:inherit}
.boton:hover{background:${C.celda}}
.heroe{display:grid;grid-template-columns:1.15fr .85fr;gap:48px;align-items:end;padding-top:56px}
.heroe-texto{padding-bottom:88px}
.heroe p{font-size:clamp(18px,1.8vw,21px);max-width:33em;margin:24px 0 32px}
.heroe small{display:block;margin-top:16px;font-size:16px}
.tel{border:7px solid ${C.noche};border-radius:38px;overflow:hidden;background:${C.noche};box-shadow:0 24px 50px ${C.linea}}
.heroe .tel{width:min(100%,340px);justify-self:end;border-bottom:0;border-radius:38px 38px 0 0;height:600px;box-shadow:none}
section{padding-block:96px}
.intro{max-width:36em;margin-top:18px;color:${C.gris}}
.dias{display:grid;grid-template-columns:repeat(3,1fr);gap:40px 32px;margin-top:56px}
.dia .cuando{font-weight:700;color:var(--tinta);margin-bottom:6px}
.dia h3{font-size:clamp(21px,2vw,26px)}
.dia .que{margin:12px 0 24px;color:${C.gris}}
.dias{grid-template-rows:auto auto}
.dia{display:grid;grid-template-rows:subgrid;grid-row:span 2;gap:0}
.dia .tel{max-width:320px}
.hoja{display:grid;grid-template-columns:1fr 1fr;gap:64px;align-items:center}
.pareja{display:flex;gap:20px}
.pareja .tel{flex:1;border-radius:30px;border-width:6px}
.pareja .tel:last-child{margin-top:56px;margin-bottom:-56px}
dl{display:grid;grid-template-columns:repeat(3,1fr);margin:0;border-top:1px solid ${C.linea}}
dl div{padding:28px 28px 28px 0;border-bottom:1px solid ${C.linea}}
dt{font-weight:700;font-size:20px;letter-spacing:-.01em}
dd{margin:6px 0 0;color:${C.gris}}
.mas{padding-top:0}
.apoya .ancho{padding-block:96px}
.apoya .intro{color:inherit}
.apoyos{list-style:none;padding:0;margin:48px 0 0;border-top:1px solid ${C.crema}59}
.apoyos li{display:grid;grid-template-columns:200px 1fr auto;gap:12px 32px;align-items:center;padding-block:26px;border-bottom:1px solid ${C.crema}59}
.apoyos strong{font-size:22px}
.apoyos .boton{color:${C.tapete};text-align:center;min-width:220px;font-size:17px}
.nombre{display:grid;grid-template-columns:1fr 1fr;gap:64px;align-items:center}
.nombre img{border-radius:24px;width:100%;image-rendering:pixelated}
.nombre p{margin-top:20px;color:${C.gris};font-size:19px}
footer{border-top:1px solid ${C.linea};padding-block:36px 56px;color:${C.gris};font-size:16px}
footer .ancho{display:grid;gap:14px}
footer a{display:inline-block;margin-right:20px}
@media (max-width:900px){
  .heroe{grid-template-columns:1fr;gap:0;padding-top:32px}
  .heroe-texto{padding-bottom:48px}
  .heroe .tel{justify-self:center;height:430px}
  .dias,.hoja,.nombre{grid-template-columns:1fr}
  .dias{grid-template-rows:none;gap:64px}
  .dia{grid-template-rows:auto;grid-row:auto}
  .dia .tel{margin-inline:auto}
  dl{grid-template-columns:1fr 1fr}
  .apoyos li{grid-template-columns:1fr}
  .apoyos .boton{justify-self:start;margin-top:8px}
  section{padding-block:72px}
}
@media (max-width:560px){
  .barra nav a:first-child{display:none}
  dl{grid-template-columns:1fr}
  .pareja{gap:12px}
}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
</style>
</head>
<body>
<div class="cartel gym">
  <header class="ancho barra">
    <a class="marca" href="./">${icono.replace('<svg ', '<svg aria-hidden="true" ')}Rolar</a>
    <nav><a href="#como">Cómo funciona</a><a href="#apoya">Apoyar</a></nav>
  </header>
  <div class="ancho heroe">
    <div class="heroe-texto">
      <h1>Tu gym no sabe que peleas. Rolar sí.</h1>
      <p>Una app de gym para quien entrena jiu jitsu. Te dice qué toca hoy según cuándo ruedas, cómo llegas y lo que te duele.</p>
      <a class="boton" href="#apoya">Quiero probarla</a>
      <small>Gratis, para Android. En pruebas antes de llegar a Google Play.</small>
    </div>
    <div class="tel">${captura('gym', 'La pantalla Hoy: cuerpo completo, suave, porque mañana hay jiu jitsu', ' fetchpriority="high"')}</div>
  </div>
</div>
<main>
  <section id="como" class="ancho">
    <h2>La misma semana, tres respuestas</h2>
    <p class="intro">Tu app de series no sabe que mañana ruedas. Rolar acomoda el gym alrededor del tapete, y te dice por qué.</p>
    <div class="dias">
${dias.map(([tono, img, cuando, titulo, texto, alt]) => `      <article class="dia ${tono}">
        <div><p class="cuando">${cuando}</p><h3>${titulo}</h3><p class="que">${texto}</p></div>
        <div class="tel">${captura(img, alt, ' loading="lazy"')}</div>
      </article>`).join('\n')}
    </div>
  </section>

  <section class="ancho hoja">
    <div>
      <h2>Guarda el teléfono y entrena</h2>
      <p class="intro">El día entero cabe en una hoja: cada ejercicio con su peso. Al terminar, si salió como estaba, un toque lo guarda. Si cambió algo, corriges solo eso o lo cuentas con la voz (en beta).</p>
    </div>
    <div class="pareja">
      <div class="tel">${captura('hoja', 'La hoja del día, con el peso de cada ejercicio', ' loading="lazy"')}</div>
      <div class="tel">${captura('hecho', 'Hecho: tu entreno número diez', ' loading="lazy"')}</div>
    </div>
  </section>

  <section class="ancho mas">
    <dl>${mas.map(fila).join('')}</dl>
  </section>

  <div class="cartel tapete apoya" id="apoya">
    <div class="ancho">
      <h2>Ayuda a que salga</h2>
      <p class="intro">Rolar la hace una sola persona, que también rueda. La app ya funciona; esto es lo que falta para que la use cualquiera.</p>
      <ul class="apoyos">
${apoyos.map(([t, d, b, href]) => `        <li><strong>${t}</strong><span>${d}</span>${href === '#compartir' ? `<button class="boton" type="button" id="compartir">${b}</button>` : `<a class="boton" href="${href.replace(/&/g, '&amp;')}">${b}</a>`}</li>`).join('\n')}
      </ul>
    </div>
  </div>

  <section class="ancho nombre">
    <img src="img/tatami.webp" alt="El tatami de una academia, dibujado para la app" loading="lazy">
    <div>
      <h2>Por qué Rolar</h2>
      <p>Así se le dice en el tapete al sparring: probar lo que entrenaste contra alguien que no se deja. Todo lo demás, el gym incluido, está para llegar bien ahí.</p>
    </div>
  </section>
</main>
<footer>
  <div class="ancho">
    <span><a href="legal/">Privacidad</a><a href="legal/terminos.html">Términos</a><a href="${CODIGO}">Código</a><a href="mailto:${CORREO}">Contacto</a></span>
    <span>Rolar no diagnostica: si algo duele fuerte o dura más de una semana, que lo vea un profesional.</span>
    <span lang="en">Rolar is a strength app for BJJ that plans your lifting around your mat days. Spanish only for now. <a href="${CODIGO}#in-english">Read more in English</a></span>
    <span>© 2026 Gerardo Barrera</span>
  </div>
</footer>
<script>
document.getElementById('compartir').addEventListener('click', async (e) => {
  const boton = e.currentTarget;
  const datos = { title: 'Rolar', text: 'Una app de gym que sabe cuándo ruedas.', url: '${URL_SITIO}' };
  try {
    if (navigator.share) return await navigator.share(datos);
    await navigator.clipboard.writeText(datos.url);
    boton.textContent = 'Enlace copiado';
  } catch (err) {
    if (err.name !== 'AbortError') boton.textContent = 'gerardobr01.github.io/rolar';
  }
});
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(OUT, 'index.html'), html);

// La imagen para cuando se comparte el enlace (1200 × 630).
const og = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Archivo;src:url("${pathToFileURL(path.join(OUT, 'letra/Archivo_900Black_Expanded.ttf')).href}")}
html,body{margin:0;width:1200px;height:630px;overflow:hidden;font:400 66px/1.06 Archivo;letter-spacing:-.02em;text-transform:uppercase;color:${C.crema};background:${C.gym}}
h1{position:absolute;left:64px;top:120px;width:720px;margin:0;font-size:inherit;font-weight:400}
b{position:absolute;left:64px;bottom:56px;font-size:34px;font-weight:400;display:flex;align-items:center;gap:20px}
b svg{width:84px;border-radius:20px;box-shadow:0 0 0 3px ${C.crema}}
img{position:absolute;right:64px;top:64px;width:350px;border:8px solid ${C.noche};border-radius:42px}
</style><h1>Tu gym no<br>sabe que<br>peleas.<br>Rolar sí.</h1><b>${icono}Rolar</b><img src="${pathToFileURL(path.join(OUT, 'img/gym.jpg')).href}">`;
const ogHtml = path.join(AQUI, 'html', 'og.html');
fs.mkdirSync(path.dirname(ogHtml), { recursive: true });
fs.writeFileSync(ogHtml, og);
execFileSync(CHROME, ['--headless', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--allow-file-access-from-files',
  '--window-size=1200,630', '--virtual-time-budget=3000', `--screenshot=${path.join(OUT, 'og.png')}`, pathToFileURL(ogHtml).href], { stdio: 'ignore' });
console.log('ok', OUT);
