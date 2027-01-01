// Las capturas de la página y del README (docs/capturas), con la app de hoy y la cuenta inventada de apps/mobile/dobles.
//   cd apps/mobile && ROLAR_DOBLES=1 EXPO_PUBLIC_SUPABASE_URL=https://prueba.supabase.co EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_prueba npx expo export --platform web --output-dir /tmp/rolar-web && cd ../..
//   node tools/marca/capturas.mjs /tmp/rolar-web
// Necesita Playwright.
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';

import { RAIZ } from './tema.mjs';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const APP = process.argv[2] && path.resolve(process.argv[2]);
if (!APP || !fs.existsSync(path.join(APP, 'index.html'))) {
  console.error('Uso: node capturas.mjs <carpeta de la app exportada con ROLAR_DOBLES=1>');
  process.exit(2);
}

const TIPO = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json', '.webp': 'image/webp' };
// Con estos encabezados el navegador deja usar la base del teléfono (expo-sqlite).
const servidor = http.createServer((req, res) => {
  const pedido = path.join(APP, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  const f = pedido.startsWith(APP) && fs.existsSync(pedido) && fs.statSync(pedido).isFile() ? pedido : path.join(APP, 'index.html');
  res.writeHead(200, { 'content-type': TIPO[path.extname(f)] ?? 'application/octet-stream', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'credentialless' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
const url = `http://localhost:${servidor.address().port}`;

const LUNES = '2026-12-28T10:00:00';
const MARTES = '2026-12-29T19:00:00';
/** Nombre, a qué hora, por dónde se empieza y qué se toca. */
const CAPTURAS = [
  ['gym', LUNES, '/', []],
  ['me-duele', LUNES, '/', ['Me duele', 'Hombro', 'Listo']],
  ['hoy', MARTES, '/', []],
  ['hoja', LUNES, '/', ['Ver la hoja']],
  ['hecho', LUNES, '/', ['Ver la hoja', 'Salió como en la hoja']],
  ['mapa', MARTES, '/mapa', []],
];

const b = await chromium.launch({ args: ['--enable-features=SharedArrayBuffer'] });
let mal = 0;
for (const [nombre, hora, ruta, pasos] of CAPTURAS) {
  const context = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 733 }, deviceScaleFactor: 2, colorScheme: 'light', locale: 'es-MX' });
  await context.clock.setSystemTime(new Date(hora));
  const page = await context.newPage();
  await page.goto(url + ruta, { waitUntil: 'load' });
  try {
    await page.waitForFunction(() => document.body.innerText.trim().length >= 40, null, { timeout: 20_000 });
    // Un momento para que lleguen los dibujos y la letra.
    await page.waitForTimeout(2500);
    for (const p of pasos) {
      await page.getByText(p, { exact: true }).or(page.getByLabel(p, { exact: true })).filter({ visible: true }).last().click({ timeout: 10_000 });
      await page.waitForTimeout(1800);
    }
    await page.screenshot({ path: path.join(RAIZ, 'docs/capturas', `${nombre}.jpg`), type: 'jpeg', quality: 86 });
    console.log('ok', nombre);
  } catch (e) {
    mal++;
    console.error(`${nombre}: ${e.message.split('\n')[0]}`);
    await page.screenshot({ path: path.join(APP, `mal-${nombre}.png`) });
  }
  await context.close();
}
await b.close();
servidor.close();
process.exit(mal ? 1 : 0);
