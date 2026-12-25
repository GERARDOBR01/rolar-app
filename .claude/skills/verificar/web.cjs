// Fotos de la app en el navegador con la Supabase de mentira. Se usa desde la skill «verificar».
//   node .claude/skills/verificar/web.cjs <carpeta> [texto a tocar ...]
// Toma una foto al abrir y otra después de tocar cada texto, en orden. «atras» regresa y
// «escribe:hola» escribe en el último campo a la vista.
// Necesita el servidor web ya prendido (ver SKILL.md) y Playwright (ya viene en las sesiones en la nube).
const fs = require('node:fs');
const { chromium, devices } = require('playwright');

const [out, ...pasos] = process.argv.slice(2);
if (!out) {
  console.error('Uso: node web.cjs <carpeta> [texto a tocar ...]');
  process.exit(2);
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  // Sin esta opción, la base del teléfono (expo-sqlite en WebAssembly) no abre en Chromium sin pantalla.
  const browser = await chromium.launch({ args: ['--enable-features=SharedArrayBuffer'] });
  const context = await browser.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1, ...(process.env.CHICO ? { viewport: { width: 360, height: 640 } } : {}), colorScheme: process.env.OSCURO ? 'dark' : 'light' });
  // OSCURO=1, en modo oscuro. CHICO=1, en un teléfono de 360 x 640. DIA=2026-12-15 abre la app en otro día, a las 10 de la mañana.
  if (process.env.DIA) await context.clock.setSystemTime(new Date(`${process.env.DIA}T10:00:00`));
  const page = await context.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));

  let n = 0;
  const foto = async (nombre) => {
    await page.waitForTimeout(2500);
    const archivo = `${out}/${String(++n).padStart(2, '0')}-${nombre.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 60)}.png`;
    await page.screenshot({ path: archivo });
    console.log(archivo);
  };

  try {
    await page.goto(process.env.URL_APP || 'http://localhost:8081', { waitUntil: 'networkidle', timeout: 240_000 });
    await page.waitForTimeout(5000);
    await foto('inicio');
    for (const paso of pasos) {
      if (paso === 'atras') await page.goBack();
      else if (paso.startsWith('escribe:')) await page.locator('textarea:visible, input:visible').last().fill(paso.slice(8));
      else await page.getByText(paso, { exact: true }).or(page.getByLabel(paso, { exact: true })).filter({ visible: true }).last().click({ timeout: 15_000 });
      await foto(paso);
    }
  } catch (e) {
    errores.push(e.message.split('\n')[0]);
    await foto('fallo').catch(() => {});
  } finally {
    await browser.close();
  }
  if (errores.length) {
    console.error('Errores:\n' + errores.join('\n'));
    process.exit(1);
  }
})();
