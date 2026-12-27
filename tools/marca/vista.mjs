// Vista previa del perfil de Instagram con las piezas: foto, bio, destacadas y la cuadrícula (recortada a 3:4, como la
// muestra Instagram). Uso: node vista.mjs [Nombre] [usuario]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const NOMBRE = process.argv[2] || 'Rolar';
const USUARIO = process.argv[3] || `${NOMBRE.toLowerCase()}.app`;
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FUENTES = process.env.FUENTES || path.resolve(AQUI, '../../node_modules/@expo-google-fonts/inter');
const png = (n) => pathToFileURL(path.join(AQUI, 'png', `${n}.png`)).href;
const f = (peso, a) => `@font-face{font-family:Inter;font-weight:${peso};src:url("${pathToFileURL(path.join(FUENTES, a)).href}")}`;

const grid = ['1-dia-antes', '2-semana', '3-racha', '4-hoy', '5-apuntes', '6-profe', '7-tapete', '8-hombro', '9-manifiesto'];
const destacadas = [['que-es', 'Qué es'], ['gym', 'Gym'], ['me-duele', 'Me duele'], ['ejercicios', 'Ejercicios']];

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
${f(400, '400Regular/Inter_400Regular.ttf')}${f(600, '600SemiBold/Inter_600SemiBold.ttf')}${f(700, '700Bold/Inter_700Bold.ttf')}
*{box-sizing:border-box}html,body{margin:0}body{width:1080px;background:#000;color:#fff;font-family:Inter,sans-serif}
.top{display:flex;align-items:center;justify-content:space-between;padding:40px 40px 10px;font-weight:700;font-size:44px}
.cab{display:flex;align-items:center;gap:60px;padding:30px 40px}
.foto{width:250px;height:250px;border-radius:50%;background:url(${png('perfil')}) center/cover;border:6px solid #222}
.nums{display:flex;gap:60px;font-size:30px;text-align:center}.nums b{display:block;font-size:44px}
.bio{padding:0 40px;font-size:32px;line-height:1.4}.bio b{font-weight:600}.bio a{color:#e0f1ff;text-decoration:none}
.btns{display:flex;gap:14px;padding:30px 40px}.btns div{flex:1;background:#262626;border-radius:16px;text-align:center;padding:22px;font-weight:600;font-size:30px}
.dest{display:flex;gap:44px;padding:16px 40px 34px}.dest div{text-align:center;font-size:26px}
.dest i{display:block;width:150px;height:150px;border-radius:50%;border:4px solid #333;background-size:300%;background-position:center;margin-bottom:12px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
.grid div{aspect-ratio:3/4;background-size:cover;background-position:center}
</style></head><body>
<div class="top"><span>${USUARIO}</span><span>≡</span></div>
<div class="cab"><div class="foto"></div><div class="nums"><div><b>9</b>publicaciones</div><div><b>0</b>seguidores</div><div><b>0</b>seguidos</div></div></div>
<div class="bio"><b>${NOMBRE}</b><br>Tu gym, acomodado a tu jiu jitsu.<br>Fuerza para quien rueda. La app, muy pronto.</div>
<div class="btns"><div>Seguir</div><div>Mensaje</div></div>
<div class="dest">${destacadas.map(([n, t]) => `<div><i style="background-image:url(${png(`destacada-${n}`)})"></i>${t}</div>`).join('')}</div>
<div class="grid">${grid.map((n) => `<div style="background-image:url(${png(`post-${n}`)})"></div>`).join('')}</div>
</body></html>`;

const archivo = path.join(AQUI, 'html', 'vista-perfil.html');
fs.writeFileSync(archivo, html);
execFileSync(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--allow-file-access-from-files',
  '--window-size=1080,2560', '--virtual-time-budget=3000', `--screenshot=${path.join(AQUI, 'png', 'vista-perfil.png')}`, pathToFileURL(archivo).href], { stdio: 'ignore' });
console.log('ok vista-perfil');
