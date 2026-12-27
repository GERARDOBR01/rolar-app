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

// Textos a la vista que no caben: cortados con «…», más altos que su caja, o fuera de la orilla.
function cortados() {
  const out = new Set();
  for (const el of document.querySelectorAll('div, span, button, a, h1, h2, h3')) {
    if (![...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const dice = el.textContent.trim().slice(0, 50);
    if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') out.add(`cortado: ${dice}`);
    else if (el.scrollHeight > el.clientHeight + 3 && getComputedStyle(el).overflow !== 'visible') out.add(`sin renglones: ${dice}`);
    for (let p = el.parentElement, k = 0; p && k < 4; p = p.parentElement, k++) {
      const q = p.getBoundingClientRect();
      const s = getComputedStyle(p);
      if (/auto|scroll/.test(s.overflowX + s.overflowY)) break;
      if (q.width && (r.right > q.right + 2 || r.left < q.left - 2 || (s.backgroundColor !== 'rgba(0, 0, 0, 0)' && (r.bottom > q.bottom + 2 || r.top < q.top - 2)))) {
        out.add(`se sale: ${dice}`);
        break;
      }
    }
  }
  return [...out];
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  // Sin esta opción, la base del teléfono (expo-sqlite en WebAssembly) no abre en Chromium sin pantalla.
  const browser = await chromium.launch({ args: ['--enable-features=SharedArrayBuffer'] });
  const context = await browser.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1, ...(process.env.CHICO ? { viewport: { width: 360, height: 640 } } : {}), colorScheme: process.env.OSCURO ? 'dark' : 'light' });
  // OSCURO=1, en modo oscuro. CHICO=1, en un teléfono de 360 x 640. DIA=2026-12-15 abre la app en otro día, a las 10 de la mañana (o a la HORA=21 que digas).
  if (process.env.DIA) await context.clock.setSystemTime(new Date(`${process.env.DIA}T${process.env.HORA ?? "10"}:00:00`));
  // LETRA=1.3: la letra grande del teléfono. Además de la foto, dice qué texto se corta o se sale de la pantalla.
  if (process.env.LETRA) await context.addInitScript(`globalThis.__LETRA = ${Number(process.env.LETRA)}`);
  const page = await context.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));

  let n = 0;
  const foto = async (nombre) => {
    await page.waitForTimeout(2500);
    const archivo = `${out}/${String(++n).padStart(2, '0')}-${nombre.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 60)}.png`;
    await page.screenshot({ path: archivo });
    console.log(archivo);
    if (process.env.LETRA) for (const t of await page.evaluate(cortados)) console.log(`  ${t}`);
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
