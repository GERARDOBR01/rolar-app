// Piezas de la campaña «Tu gym no sabe que peleas»: perfil, 9 publicaciones, portadas de destacadas, una historia y
// la vista previa del perfil. El arte es el atardecer de la app (Persona.tsx, figures/pictos.ts), pintado aquí en SVG.
// Uso: node campana.mjs [Nombre]   → html/ y png/ (con Chrome sin ventana)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { C, disco } from './disco.mjs';
import { logo, redondo } from './logo.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const NOMBRE = process.argv[2] || 'Rolar';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FUENTES = process.env.FUENTES || path.resolve(AQUI, '../../node_modules/@expo-google-fonts/inter');
const CAPTURA = path.resolve(AQUI, '../../docs/capturas/gym.jpg');
const ARCHIVO = path.resolve(AQUI, '../../apps/mobile/assets/fonts/Archivo_900Black_Expanded.ttf');

const fuente = (peso, archivo) =>
  `@font-face{font-family:Inter;font-weight:${peso};src:url("${pathToFileURL(path.join(FUENTES, archivo)).href}")}`;
// La letra de los títulos de la app es más ancha que Inter: se achica para que cada frase quepa en su renglón.
const BASE = `@font-face{font-family:Archivo;size-adjust:80%;src:url("${pathToFileURL(ARCHIVO).href}")}${fuente(500, '500Medium/Inter_500Medium.ttf')}${fuente(600, '600SemiBold/Inter_600SemiBold.ttf')}${fuente(700, '700Bold/Inter_700Bold.ttf')}${fuente(800, '800ExtraBold/Inter_800ExtraBold.ttf')}${fuente(900, '900Black/Inter_900Black.ttf')}
*{box-sizing:border-box}html,body{margin:0;overflow:hidden}body{font-family:Inter,sans-serif;color:${C.paper};position:relative}
.grano{position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.07) 1px,transparent 1.2px);background-size:6px 6px;pointer-events:none}
.sol{background:linear-gradient(180deg,${C.sun[0]},${C.sun[1]});-webkit-background-clip:text;background-clip:text;color:transparent}
.marca{position:absolute;left:84px;bottom:78px;display:flex;align-items:center;gap:18px;font-weight:700;font-size:30px;letter-spacing:7px;text-transform:uppercase;opacity:.92}
.marca svg{width:58px;height:58px}
.disco{position:absolute}.disco svg{width:100%;height:100%;display:block;filter:drop-shadow(0 40px 90px ${C.ember}40)}
h1{margin:0;font-family:Archivo;font-weight:400;letter-spacing:-2px!important;line-height:.98}
.num,.remate{font-family:Archivo;font-weight:400!important;letter-spacing:-2px!important}
p{margin:0}`;

// Los fondos: noche (con un brillo cálido abajo) y atardecer (el cielo de la app).
const FONDO = {
  noche: `background:radial-gradient(120% 70% at 75% 100%,${C.gym}B3,transparent 60%),radial-gradient(90% 60% at 20% 0%,${C.tapete}66,transparent 60%),${C.night}`,
  sol: `background:linear-gradient(170deg,${C.sky[0]} 0%,${C.sky[1]} 58%,${C.sky[2]} 100%)`,
};

/** Sobre el atardecer, el degradado no se lee: la segunda frase va en un solo color claro. */
const sobre = (fondo) => (fondo === 'sol' ? `.sol{background:${C.rim};-webkit-background-clip:text;background-clip:text}` : '');

const marca = () => `<div class="marca">${redondo}<span>${NOMBRE}</span></div>`;

/** Una publicación de 1080 × 1350: frase grande arriba, el disco abajo a la derecha. */
function post({ fondo, h1, sol, nota, remate, pose, belt, tam = 112, discoTam = 600 }) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}
body{width:1080px;height:1350px;${FONDO[fondo]}}${sobre(fondo)}
h1{position:absolute;left:84px;right:84px;top:110px;font-size:${tam}px}
.nota{position:absolute;left:86px;right:400px;top:${110 + (h1.split('<br>').length + (sol ? sol.split('<br>').length : 0)) * tam * 0.98 + 44}px;font-size:40px;line-height:1.3;font-weight:500;opacity:.88}
.disco{right:-40px;bottom:70px;width:${discoTam}px;height:${discoTam}px}
.remate{position:absolute;left:86px;top:${110 + (h1.split('<br>').length + (sol ? sol.split('<br>').length : 0)) * tam * 0.98 + 40}px;font-size:66px;font-weight:800;letter-spacing:-2px}
</style></head><body><div class="grano"></div>
<h1>${h1}${sol ? `<br><span class="sol">${sol}</span>` : ''}</h1>${nota ? `<p class="nota">${nota}</p>` : ''}${remate ? `<p class="remate sol">${remate}</p>` : ''}
<div class="disco">${disco(pose, belt, fondo === 'sol')}</div>${marca()}</body></html>`;
}

/** La semana de quien pela: siete discos pequeños, gym y tapete. */
function semana() {
  const dias = [['L', 'push'], ['M', 'bjj'], ['M', 'rest'], ['J', 'legs'], ['V', 'bjj'], ['S', 'pull'], ['D', 'rest']];
  return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}
body{width:1080px;height:1350px;${FONDO.noche}}
h1{position:absolute;left:84px;right:84px;top:110px;font-size:112px}
.fila{position:absolute;left:60px;right:60px;top:690px;display:flex;justify-content:space-between}
.dia{width:128px;text-align:center;font-weight:700;font-size:30px;opacity:.9}.dia svg{width:128px;height:128px;display:block;margin-top:16px}
.nota{position:absolute;left:86px;right:86px;top:930px;font-size:38px;line-height:1.3;font-weight:500;opacity:.86}
</style></head><body><div class="grano"></div>
<h1>Tu gym,<br><span class="sol">acomodado<br>a tu tapete.</span></h1>
<div class="fila">${dias.map(([d, p]) => `<div class="dia">${d}${disco(p)}</div>`).join('')}</div>
<p class="nota">El día antes de rolar, menos series de pierna y espalda, sin llegar al fallo. El día después, te pregunta cómo te fue.</p>
${marca()}</body></html>`;
}

/** La pantalla real de Hoy en un teléfono. */
function telefono() {
  const img = `data:image/jpeg;base64,${fs.readFileSync(CAPTURA).toString('base64')}`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}
body{width:1080px;height:1350px;${FONDO.noche}}
h1{position:absolute;left:84px;right:84px;top:100px;font-size:96px;letter-spacing:-3px}
.tel{position:absolute;left:440px;top:400px;width:500px;border-radius:60px;overflow:hidden;border:12px solid ${C.night};box-shadow:0 40px 120px ${C.gym}80}
.tel img{display:block;width:100%}
.nota{position:absolute;left:86px;width:320px;top:440px;font-size:40px;line-height:1.3;font-weight:500;opacity:.88}
</style></head><body><div class="grano"></div>
<h1>Qué toca hoy,<br><span class="sol">en una frase.</span></h1>
<p class="nota">Según tu semana, cómo llegas, cuándo ruedas y lo que te duele.</p>
<div class="tel"><img src="${img}"></div>${marca()}</body></html>`;
}

/** Foto de perfil: el logo. Instagram lo recorta en círculo. */
const perfil = () => `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}
body{width:1080px;height:1080px;background:${logo.color}}svg{display:block;width:1080px}</style></head><body>${redondo}</body></html>`;

/** Portada de historia destacada: el disco al centro (Instagram la recorta en círculo). */
const portada = (pose) => `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}
body{width:1080px;height:1920px;background:${C.night}}
.disco{left:240px;top:660px;width:600px;height:600px}</style></head><body><div class="disco">${disco(pose)}</div></body></html>`;

/** Historia de estreno: la frase de la marca, en grande. */
const historia = () => `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}
body{width:1080px;height:1920px;${FONDO.noche}}
h1{position:absolute;left:84px;right:84px;top:250px;font-size:136px;letter-spacing:-5px}
.remate{position:absolute;left:88px;top:830px;font-size:96px;font-weight:900;letter-spacing:-4px}
.disco{left:220px;bottom:250px;width:640px;height:640px}
.marca{bottom:120px}</style></head><body><div class="grano"></div>
<h1>Tu gym<br>no sabe<br>que peleas.</h1>
<p class="remate sol">${NOMBRE} sí.</p>
<div class="disco">${disco('bjj')}</div>${marca()}</body></html>`;

/** Una lámina de carrusel: el número grande, la idea y una línea de cuidado. */
function lamina({ serie, n, total, titulo, texto, ojo }) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}
body{width:1080px;height:1350px;${FONDO.noche}}
.serie{position:absolute;left:86px;right:86px;top:96px;font-size:28px;font-weight:700;letter-spacing:3px;text-transform:uppercase;opacity:.8;display:flex;justify-content:space-between}
.num{position:absolute;left:78px;top:170px;font-size:300px;font-weight:900;letter-spacing:-12px;line-height:1}
h1{position:absolute;left:84px;right:84px;top:520px;font-size:92px;letter-spacing:-3px}
.texto{position:absolute;left:86px;right:86px;top:${titulo.split('<br>').length * 92 + 580}px;font-size:46px;line-height:1.3;font-weight:500;opacity:.92}
.ojo{position:absolute;left:86px;right:86px;bottom:190px;font-size:36px;line-height:1.3;font-weight:600;color:${C.rim}}
</style></head><body><div class="grano"></div>
<div class="serie"><span>${serie}</span><span>${n}/${total}</span></div>
<div class="num sol">${n}</div><h1>${titulo}</h1><p class="texto">${texto}</p>${ojo ? `<p class="ojo">${ojo}</p>` : ''}${marca()}</body></html>`;
}

/** Cierre de carrusel: guárdalo, y la app. */
const cierre = ({ fondo, serie, titulo, texto, pose, belt }) => `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}
body{width:1080px;height:1350px;${FONDO[fondo]}}${sobre(fondo)}
.serie{position:absolute;left:86px;top:96px;font-size:28px;font-weight:700;letter-spacing:3px;text-transform:uppercase;opacity:.8}
h1{position:absolute;left:84px;right:84px;top:190px;font-size:100px}
.texto{position:absolute;left:86px;right:420px;top:${titulo.split('<br>').length * 98 + 250}px;font-size:42px;line-height:1.3;font-weight:500;opacity:.92}
.disco{right:-40px;bottom:70px;width:540px;height:540px}
</style></head><body><div class="grano"></div><div class="serie">${serie}</div>
<h1>${titulo}</h1><p class="texto">${texto}</p><div class="disco">${disco(pose, belt, fondo === 'sol')}</div>${marca()}</body></html>`;

// Los tres carruseles: lo que más se guarda en Instagram. Los ejercicios y lo que se evita salen del catálogo de la app.
const CARRUSELES = {
  'dia-antes': {
    fondo: 'sol',
    serie: 'El día antes de rolar',
    portada: { h1: 'El día antes<br>de rolar:', sol: 'qué sí y qué no<br>en el gym.', pose: 'legs', tam: 100 },
    laminas: [
      ['No: pierna<br>pesada.', 'Sentadilla y peso muerto pesados te dejan las piernas cargadas para el tapete.', null],
      ['No: agarre<br>hasta el fallo.', 'Dominadas, remo y granjero hasta no poder: llegas a clase sin manos.', null],
      ['Sí: empuje<br>y tronco.', 'Press, hombro y abdomen, sin llegar al fallo.', null],
      ['Sí: moverte<br>suave.', 'Movilidad y cardio ligero. Llegas suelto, no cansado.', null],
    ],
    cierre: { titulo: 'Guárdalo para<br>tu próximo<br><span class="sol">día de gym.</span>', texto: `${NOMBRE} lo acomoda solo: sabe cuándo ruedas.`, pose: 'bjj' },
  },
  tapete: {
    fondo: 'sol',
    serie: 'Gym que se nota en el tapete',
    portada: { h1: '5 ejercicios', sol: 'que se notan<br>en el tapete.', pose: 'pull', tam: 112 },
    laminas: [
      ['Dominadas<br>con toalla', 'Agarre de solapa y jalón: lo que usas para controlar.', 'Evita: hacerla el día antes de rolar fuerte.'],
      ['Paseo del<br>granjero', 'Agarre que aguanta y tronco firme bajo carga.', 'Evita: encorvarte.'],
      ['Peso muerto<br>rumano', 'Cadera fuerte para levantar, derribar y aguantar la postura.', 'Evita: redondear la espalda para bajar más.'],
      ['Empuje<br>de cadera', 'El puente que usas para sacarte a alguien de encima.', 'Evita: arquear la espalda baja en vez de extender la cadera.'],
      ['Levantada<br>turca', 'Del suelo a de pie, con control y con peso.', 'Evita: apresurarla.'],
    ],
    cierre: { titulo: 'Guárdalo y<br>mándaselo a tu<br><span class="sol">compañero.</span>', texto: `${NOMBRE} trae más de 150 ejercicios con cómo se hacen y qué evitar.`, pose: 'pull' },
  },
  apuntes: {
    fondo: 'sol',
    serie: 'Para la próxima',
    portada: { h1: 'Sal de clase', sol: 'con esto<br>anotado.', pose: 'bjj', belt: 'blue', tam: 112 },
    laminas: [
      ['¿Qué técnica<br>vimos?', 'Una línea basta: «Salida de la montada con codo y rodilla».', null],
      ['¿Dónde<br>me ganaron?', 'La posición, no el nombre: «Me pasaron la media guardia».', null],
      ['¿Qué intento<br>la próxima?', 'Una sola cosa: «Enmarcar antes de que me pasen».', null],
    ],
    cierre: { titulo: 'Lo que no<br>se anota,<br><span class="sol">se olvida.</span>', texto: `${NOMBRE} te lo recuerda antes de tu siguiente clase.`, pose: 'bjj', belt: 'blue' },
  },
};

const carrusel = (id) => {
  const c = CARRUSELES[id];
  const total = c.laminas.length;
  return [
    [`carrusel-${id}-0-portada`, () => post({ fondo: c.fondo, ...c.portada })],
    ...c.laminas.map(([titulo, texto, ojo], k) => [`carrusel-${id}-${k + 1}`, () => lamina({ serie: c.serie, n: k + 1, total, titulo, texto, ojo })]),
    [`carrusel-${id}-${total + 1}-cierre`, () => cierre({ fondo: c.fondo, serie: c.serie, ...c.cierre })],
  ];
};

// La cuadrícula, de arriba a la izquierda hacia abajo a la derecha. Se publica al revés: la 9 primero.
// La mezcla que funciona: carruseles útiles (se guardan), uno para mandar a un compañero (se comparte) y la marca.
const GRID = [
  ['1-dia-antes', () => post({ fondo: 'sol', ...CARRUSELES['dia-antes'].portada })],
  ['2-semana', semana],
  ['3-racha', () => post({ fondo: 'sol', h1: 'Descansar', sol: 'no rompe<br>tu racha.', nota: 'Cuenta semanas, no días.', pose: 'rest' })],
  ['4-hoy', telefono],
  ['5-apuntes', () => post({ fondo: 'sol', ...CARRUSELES.apuntes.portada })],
  ['6-profe', () => post({ fondo: 'noche', h1: 'Tu profe:<br>«hoy, rolas<br>fuertes».', sol: 'Tu gym, ayer:<br>pierna pesada.', pose: 'legs', tam: 92 })],
  ['7-tapete', () => post({ fondo: 'sol', ...CARRUSELES.tapete.portada })],
  ['8-hombro', () => post({ fondo: 'noche', h1: '¿Te duele<br>el hombro?', sol: 'La rutina<br>cambia sola.', pose: 'push', tam: 104 })],
  ['9-manifiesto', () => post({ fondo: 'sol', h1: 'Tu gym<br>no sabe<br>que peleas.', remate: `${NOMBRE} sí.`, pose: 'bjj', tam: 128 })],
];

const PIEZAS = [
  ...GRID.map(([n, f]) => [`post-${n}`, f, 1080, 1350]),
  ...['dia-antes', 'tapete', 'apuntes'].flatMap(carrusel).map(([n, f]) => [n, f, 1080, 1350]),
  ['perfil', perfil, 1080, 1080],
  ['destacada-que-es', () => portada('bjj'), 1080, 1920],
  ['destacada-gym', () => portada('push'), 1080, 1920],
  ['destacada-me-duele', () => portada('rest'), 1080, 1920],
  ['destacada-ejercicios', () => portada('pull'), 1080, 1920],
  ['historia-estreno', historia, 1080, 1920],
];

const HTML = path.join(AQUI, 'html');
const PNG = path.join(AQUI, 'png');
fs.mkdirSync(HTML, { recursive: true });
fs.mkdirSync(PNG, { recursive: true });
const solo = process.argv[3];
for (const [n, f, w, h] of PIEZAS) {
  if (solo && !n.includes(solo)) continue;
  const archivo = path.join(HTML, `${n}.html`);
  fs.writeFileSync(archivo, f());
  execFileSync(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--allow-file-access-from-files',
    `--window-size=${w},${h}`, '--virtual-time-budget=3000', `--screenshot=${path.join(PNG, `${n}.png`)}`, pathToFileURL(archivo).href], { stdio: 'ignore' });
  console.log('ok', n);
}
