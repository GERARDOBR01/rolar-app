// El robot de la oficina Técnica: abre la app en el navegador con la Supabase de mentira y la usa como alguien con prisa.
//   node tools/oficinas/tecnica/robot.mjs [url] [--app=carpeta] [--antes=carpeta] [--solo=nombre] [--menos=nombre] [--fotos=carpeta]
// Con --app abre la app exportada (`expo export --platform web`, con ROLAR_DOBLES=1); sin eso, el servidor web de esa url.
// Con --antes, la app exportada de la versión que ya está en los teléfonos: prueba que actualizar no pierde nada.
// Cada prueba abre su propia app, limpia. Sale con error si alguna no pasa.
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const op = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1];
const url = op('app') ? await servir(path.resolve(op('app'))) : (process.argv.slice(2).find((a) => a.startsWith('http')) ?? 'http://localhost:8081');

/** La app exportada, en un puerto libre. Con estos encabezados el navegador deja usar la base local (expo-sqlite). */
function servir(carpeta) {
  const TIPO = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json' };
  // Puede cambiar de carpeta sin cambiar de dirección: así se actualiza la app con lo guardado en su lugar.
  const s = http.createServer((req, res) => {
    const raiz = typeof carpeta === 'function' ? carpeta() : carpeta;
    const pedido = path.join(raiz, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    const existe = pedido.startsWith(raiz) && fs.existsSync(pedido) && fs.statSync(pedido).isFile();
    if (!existe && path.extname(pedido)) return res.writeHead(404).end();
    const f = existe ? pedido : path.join(raiz, 'index.html');
    res.writeHead(200, { 'content-type': TIPO[path.extname(f)] ?? 'application/octet-stream', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'credentialless' });
    fs.createReadStream(f).pipe(res);
  });
  s.unref();
  return new Promise((r) => s.listen(0, '127.0.0.1', () => r(`http://localhost:${s.address().port}`)));
}
const fotos = op('fotos');
if (fotos) fs.mkdirSync(fotos, { recursive: true });

/** Lo más que puede tardar algo en un teléfono modesto (el procesador, seis veces más lento). Pasado esto se siente pesado. */
const LIMITE = { pantalla: 1200 };
const LUNES = '2026-12-14T10:00:00';

const PANTALLAS = [
  '/', '/diario', '/mapa', '/tu', '/atleta', '/comida', '/jiu-jitsu', '/rolas', '/entrenador', '/dolores', '/guia', '/guia/calentar', '/no-me-tocaba', '/rutinas', '/rutinas/libro',
  '/rutinas/pegar', '/tu-ano', '/ejercicio/bench_press', '/entreno?focus=push&suave=0', '/bienvenida', '/licencias', '/grabar',
];

async function abrir(browser, { hora = LUNES, mundo = {}, ruta = '/', sitio = url, reloj = false, cpu = 1, pantalla = {} } = {}) {
  const context = await browser.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1, ...pantalla });
  if (reloj) await context.clock.install({ time: new Date(hora) });
  else await context.clock.setSystemTime(new Date(hora));
  await context.addInitScript((m) => Object.assign(globalThis, m), mundo);
  const page = await context.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/favicon|404|net::ERR/.test(m.text()) && errores.push(m.text().slice(0, 200)));
  if (cpu > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: cpu });
  await page.goto(sitio + ruta, { waitUntil: 'load', timeout: 240_000 });
  return { context, page, errores, foto: (n) => fotos && page.screenshot({ path: `${fotos}/${n}.png` }) };
}

const texto = (page) => page.evaluate(() => document.body.innerText);
const espera = (page, que, ms = 15_000) => page.getByText(que).filter({ visible: true }).first().waitFor({ timeout: ms });
/** En la lista para elegir ejercicio. Al terminar de abrirse borra lo escrito: se espera a que acabe. */
const elige = async (page, nombre) => {
  const busca = page.getByPlaceholder(/^Busca/).filter({ visible: true });
  await busca.waitFor({ timeout: 15_000 });
  await page.waitForTimeout(900);
  await busca.fill(nombre);
  await toca(page, nombre);
  await page.waitForTimeout(700);
};
const toca = (page, que) => page.getByText(que, { exact: true }).or(page.getByLabel(que, { exact: true })).filter({ visible: true }).last().click({ timeout: 15_000 });

/** Guardar la hoja como salió. Si a algo le falta peso pregunta «¿Con cuánto?»: se guarda sin él. */
const salio = async (page) => {
  await toca(page, 'Salió como en la hoja');
  await page.waitForTimeout(600);
  if (/¿Con cuánto\?/.test(await texto(page))) await toca(page, 'Guardar sin peso');
};
/** Empezar de verdad la hoja que está abierta: el botón, y se espera a que abra el telón. */
const empieza = async (page) => {
  await page.waitForTimeout(900);
  await toca(page, 'Iniciar entreno');
  await page.waitForTimeout(1900);
};
/** Moverle algo sin iniciarla: cómo se sintió ese ejercicio. */
const mueve = async (page, que = 'Press banca') => {
  await page.waitForTimeout(900);
  await page.getByText(que, { exact: true }).filter({ visible: true }).last().click({ timeout: 10_000 });
  await toca(page, 'Cómo se sintió');
  await toca(page, 'Fácil');
  await page.waitForTimeout(900);
};

/** Lo que el lector de pantalla dice de cada Atleta a la vista. */
const atletas = (page) => page.evaluate(() => [...document.querySelectorAll('[aria-label^="Tu Atleta"], [aria-label^="Tu monito"]')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && q.left >= 0 && q.right <= innerWidth && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); }).map((e) => e.ariaLabel));

/** Botones sin nombre (para quien usa el lector de pantalla), y botones más chicos que un dedo. */
const revisarBotones = () => {
  const out = [];
  for (const el of document.querySelectorAll('[role=button], button, a, [role=switch], [role=tab], [role=checkbox], [role=radio]')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const nombre = (el.getAttribute('aria-label') || el.innerText || '').trim();
    if (!nombre) out.push(`sin nombre: ${el.outerHTML.slice(0, 120)}`);
    if (r.width < 24 || r.height < 24) out.push(`chico (${Math.round(r.width)}x${Math.round(r.height)}): ${nombre.slice(0, 40)}`);
  }
  return [...new Set(out)];
};

/** Lo que se sale de la pantalla, lo que se corta con puntos y lo que se encima con el de al lado. */
const revisarCabe = () => {
  const out = [];
  const ve = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 0;
  const desliza = (e) => {
    for (let a = e.parentElement; a; a = a.parentElement) if (/auto|scroll/.test(getComputedStyle(a).overflowX) && a.scrollWidth > a.clientWidth + 2) return true;
    return false;
  };
  const nombre = (e) => (e.ariaLabel || e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  const letras = [...document.querySelectorAll('div, span')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && ve(e));
  const botones = [...document.querySelectorAll('[role=button], button, a, [role=tab], [role=radio]')].filter(ve);
  for (const e of [...letras, ...botones]) {
    const q = e.getBoundingClientRect();
    if ((q.right > innerWidth + 1 || q.left < -1) && !desliza(e)) out.push(`se sale: ${nombre(e)}`);
  }
  // Lo que se asoma por el lado de su tarjeta, aunque quepa en la pantalla.
  const fondo = (e) => !/rgba?\(.*, 0\)|transparent/.test(getComputedStyle(e).backgroundColor);
  for (const e of letras) {
    if (desliza(e)) continue;
    let t = e.parentElement;
    while (t && !(fondo(t) && t.getBoundingClientRect().width >= 200)) t = t.parentElement;
    const [q, c] = [e.getBoundingClientRect(), t?.getBoundingClientRect()];
    if (c && getComputedStyle(e).position !== 'absolute' && (q.right > c.right + 1 || q.left < c.left - 1)) out.push(`se sale de su tarjeta: ${nombre(e)}`);
  }
  for (const e of letras) {
    const st = getComputedStyle(e);
    if (st.overflowX !== 'visible' && (e.scrollWidth > e.clientWidth + 2 || (st.webkitLineClamp !== 'none' && e.scrollHeight > e.clientHeight + 4))) out.push(`se corta: ${nombre(e)}`);
  }
  // Dos botones que comparten el lugar, sin que uno viva dentro del otro. Lo de hasta abajo no cuenta: la barra flota encima.
  const libres = botones.filter((e) => e.getBoundingClientRect().bottom < innerHeight - 90);
  // Lo que de verdad se ve: una fila que se desliza debajo del pie está tapada, no encimada.
  const visto = (e) => {
    const q = e.getBoundingClientRect();
    const r = { left: q.left, right: q.right, top: q.top, bottom: q.bottom };
    for (let a = e.parentElement; a; a = a.parentElement) if (/auto|scroll/.test(getComputedStyle(a).overflowY)) {
      const c = a.getBoundingClientRect();
      r.top = Math.max(r.top, c.top); r.bottom = Math.min(r.bottom, c.bottom);
    }
    return r;
  };
  for (let i = 0; i < libres.length; i++) for (let j = i + 1; j < libres.length; j++) {
    const [a, b] = [libres[i], libres[j]];
    if (a.contains(b) || b.contains(a)) continue;
    const [p, q] = [visto(a), visto(b)];
    if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2) out.push(`se enciman: ${nombre(a)} y ${nombre(b)}`);
  }
  return [...new Set(out)];
};

const pruebas = {
  async 'cada pantalla abre, sin errores y con nombre en cada botón'(b) {
    const mal = [];
    const lote = async (rutas) => {
      for (const ruta of rutas) {
        const { context, page, errores, foto } = await abrir(b, { ruta });
        // Que abra (en una máquina ocupada tarda más) y luego un momento para que truene lo que vaya a tronar.
        await page.waitForFunction(() => document.body.innerText.trim().length >= 20, null, { timeout: 15_000 }).catch(() => {});
        await page.waitForTimeout(3000);
        await foto(ruta.replace(/\W+/g, '-'));
        const t = await texto(page);
        if (t.trim().length < 20) mal.push(`${ruta}: vacía`);
        if (/undefined|NaN|\[object|null\b/.test(t)) mal.push(`${ruta}: texto roto (${t.match(/.{0,30}(undefined|NaN|\[object|null\b).{0,20}/)[0]})`);
        for (const e of errores) mal.push(`${ruta}: ${e}`);
        for (const x of await page.evaluate(revisarBotones)) mal.push(`${ruta}: ${x}`);
        await context.close();
      }
    };
    await Promise.all([0, 1, 2].map((k) => lote(PANTALLAS.filter((_, i) => i % 3 === k))));
    return mal;
  },
  async 'en un teléfono chico nada se sale, se corta ni se encima'(b) {
    const mal = [];
    // La cinta negra tiene el mapa completo; la azul, dos columnas.
    const todas = PANTALLAS.filter((r) => r !== '/grabar');
    const casos = [
      ...todas.map((ruta) => [ruta, 'blue', 320, 1]), ['/mapa', 'white', 320, 1], ['/mapa', 'purple', 320, 1], ['/mapa', 'black', 320, 1],
      // Con la letra grande del teléfono, en uno angosto de los comunes.
      ...todas.map((ruta) => [ruta, 'black', 360, 1.3]),
      // Al doble: lo que piden las guías de accesibilidad (WCAG 1.4.4).
      ...todas.map((ruta) => [ruta, 'blue', 360, 2]),
    ];
    const lote = async (l) => {
      for (const [ruta, cinta, width, letra] of l) {
        const { context, page, foto } = await abrir(b, { ruta, mundo: { __CINTA: cinta, __LETRA: letra }, pantalla: { viewport: { width, height: 640 } } });
        await page.waitForFunction(() => document.body.innerText.trim().length >= 20, null, { timeout: 15_000 }).catch(() => {});
        await page.waitForTimeout(1500);
        // En el Diario, el resumen de cada sesión son dos renglones a propósito: al tocarlo se abre completa.
        const x = (await page.evaluate(revisarCabe)).filter((q) => !(ruta === '/diario' && q.startsWith('se corta')));
        if (x.length) await foto(`chico${ruta.replace(/\W+/g, '-')}-${cinta}-${width}`);
        for (const que of x) mal.push(`${ruta} (cinta ${cinta}, ${width} puntos, letra ${letra}): ${que}`);
        await context.close();
      }
    };
    await Promise.all([0, 1, 2].map((k) => lote(casos.filter((_, i) => i % 3 === k))));
    return mal;
  },
  async 'si la app se queda abierta en la noche, en la mañana es otro día'(b) {
    const { context, page } = await abrir(b, { hora: '2026-12-14T22:00:00', reloj: true });
    await context.clock.runFor(8000);
    await espera(page, 'Lunes 14 de diciembre');
    const ver = (v) => page.evaluate((x) => { Object.defineProperty(document, 'visibilityState', { value: x, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
    await ver('hidden');
    await context.clock.setSystemTime(new Date('2026-12-15T08:00:00'));
    await ver('visible');
    await context.clock.runFor(4000);
    await page.waitForTimeout(800);
    const t = await texto(page);
    await context.close();
    return [!t.includes('Martes 15') && 'Hoy sigue en ayer', !t.toUpperCase().includes('JIU JITSU') && 'no propone la clase del martes'].filter(Boolean);
  },
  async 'con la red muy lenta, dice que está preparando el día'(b) {
    const { context, page, foto } = await abrir(b, { mundo: { __RED: 30_000 } });
    // Tiene que salir antes de que llegue nada. Sin segundo fijo: en GitHub la app tarda más en abrir.
    await espera(page, /Preparando tu día/).catch(() => {});
    const t = await texto(page);
    await foto('lenta');
    await context.close();
    return t.includes('Preparando tu día') ? [] : [`no dice nada: «${t.slice(0, 80)}»`];
  },
  async 'sin señal la primera vez, lo dice en español y deja reintentar'(b) {
    const { context, page, foto } = await abrir(b, { mundo: { __SIN_RED: true } });
    await espera(page, /Sin conexión/).catch(() => {});
    const t = await texto(page);
    await foto('sin-red');
    await page.evaluate(() => { globalThis.__SIN_RED = false; });
    const mal = [];
    if (!/Sin conexión/.test(t)) mal.push(`no lo dice: «${t.slice(0, 80)}»`);
    if (/failed|error|network/i.test(t)) mal.push('sale el error en inglés');
    await toca(page, 'Reintentar').catch(() => mal.push('no hay «Reintentar»'));
    await espera(page, 'Ver la hoja').catch(() => mal.push('al volver la señal no sale el día'));
    await context.close();
    return mal;
  },
  async 'un entreno sin señal no se pierde: se cierra la app y sigue ahí'(b) {
    const { context, page, foto } = await abrir(b);
    await espera(page, 'Ver la hoja');
    await page.evaluate(() => { globalThis.__SIN_RED = true; });
    await toca(page, 'Ver la hoja');
    await salio(page);
    await page.waitForTimeout(2500);
    await foto('hecho-sin-red');
    const antes = await texto(page);
    // Se cierra y se abre de nuevo, todavía sin señal: lo de la nube ya no está, solo lo que guardó el teléfono.
    await context.addInitScript(() => { globalThis.__SIN_RED = true; });
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(4500);
    await foto('reabierta-sin-red');
    const t = await texto(page);
    await context.close();
    return [/No se pudo|error/i.test(antes) && 'asusta con un error', /Ver la hoja/.test(t) && 'al abrirla otra vez, no sabe que ya entrenaste', !/Sin conexión/.test(t) && 'no dice que está sin conexión'].filter(Boolean);
  },
  async 'antes de usar tu voz, dice a dónde va'(b) {
    const mal = [];
    const { context, page, foto } = await abrir(b, { ruta: '/' });
    // Un micrófono de mentira que cuenta cuántas veces lo piden, y un dictado que cuenta cuántas veces arranca.
    await context.addInitScript(() => {
      globalThis.__MICRO = 0;
      globalThis.__DICTA = 0;
      Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: () => { globalThis.__MICRO++; return Promise.reject(new DOMException('no', 'NotAllowedError')); } } });
      globalThis.webkitSpeechRecognition = class extends EventTarget { start() { globalThis.__DICTA++; } stop() {} abort() {} };
      globalThis.webkitSpeechGrammarList = class { addFromString() {} };
    });
    const pedidos = () => page.evaluate(() => globalThis.__MICRO + globalThis.__DICTA);
    // En el entreno se dicta marcando series: con la hoja puesta, primero «Cambió algo». Al volver ya abre en la lista.
    const entra = async (ruta) => {
      await page.goto(url + ruta, { waitUntil: 'load' });
      await espera(page, /Cuéntalo como a un amigo|Falta el permiso|Salió como en la hoja|Terminar y guardar/);
      if (/Salió como en la hoja/.test(await texto(page))) await toca(page, 'Cambió algo');
      await page.waitForTimeout(1500);
    };
    const caso = async (ruta, boton, aviso, nombre) => {
      await entra(ruta);
      if (await pedidos()) mal.push(`${ruta}: pide el micrófono antes de avisar`);
      const toco = () => page.getByLabel(boton, { exact: true }).or(page.getByText(boton, { exact: true })).filter({ visible: true }).last().click({ timeout: 5000 });
      for (const vez of ['la primera vez', 'después de «Ahora no»']) {
        await toco().catch(() => mal.push(`${ruta}: «${boton}» no se puede tocar ${vez}`));
        await espera(page, aviso, 4000).catch(() => mal.push(`${ruta}: no avisa ${vez}`));
        await foto(`aviso-${nombre}`);
        if (await pedidos()) mal.push(`${ruta}: pide el micrófono con el aviso puesto`);
        if (vez === 'la primera vez') await toca(page, 'Ahora no').catch(() => mal.push(`${ruta}: no hay «Ahora no»`));
        await page.waitForTimeout(600);
      }
      await toca(page, 'Aceptar').catch(() => mal.push(`${ruta}: no hay «Aceptar»`));
      await page.waitForTimeout(1500);
      if (!(await pedidos())) mal.push(`${ruta}: aceptar no sigue con el micrófono`);
      // Se recuerda: al volver ya no pregunta.
      await entra(ruta);
      if (ruta !== '/grabar') await toco().catch(() => {});
      await page.waitForTimeout(800);
      if ((await texto(page)).includes('Ahora no')) mal.push(`${ruta}: vuelve a preguntar a quien ya aceptó`);
    };
    await caso('/grabar', 'Empezar a grabar', /Cloudflare/, 'grabar');
    await caso('/entreno?focus=push&suave=0', 'Dictar series', /dictado de tu teléfono/, 'dictado');
    // Lo aceptado vale también para el entrenador: es el mismo dictado.
    await page.goto(`${url}/entrenador`, { waitUntil: 'load' });
    await toca(page, 'Dictar');
    await page.waitForTimeout(800);
    if ((await texto(page)).includes('Ahora no')) mal.push('/entrenador: pregunta otra vez por el mismo dictado');
    await context.close();
    return mal;
  },
  async 'en el guiado y con letra grande, lo de cada lado se lee sin deslizar'(b) {
    const { context, page, foto } = await abrir(b, { ruta: '/tu', mundo: { __LETRA: 1.3 }, pantalla: { viewport: { width: 320, height: 640 } } });
    await toca(page, 'Cómo entrenas');
    await toca(page, 'Guiado');
    // Hoy trae tu historial: de ahí sale el peso.
    await page.goto(url, { waitUntil: 'load' });
    await espera(page, 'Empezar entreno');
    await page.goto(`${url}/entreno?focus=push&suave=0`, { waitUntil: 'load' });
    await espera(page, /^Por lado:/);
    await page.waitForTimeout(1000);
    await foto('guiado-chico');
    const debajo = await page.getByText(/^Por lado:/).filter({ visible: true }).first().evaluate((e) => {
      let a = e.parentElement;
      while (a && !/auto|scroll/.test(getComputedStyle(a).overflowY)) a = a.parentElement;
      return Math.round(e.getBoundingClientRect().bottom - (a?.getBoundingClientRect().bottom ?? innerHeight));
    });
    await context.close();
    return debajo > 0 ? [`«Por lado» queda ${debajo} puntos bajo la orilla`] : [];
  },
  async 'sin señal al abrir, tus rutinas llegan cuando vuelve'(b) {
    const { context, page } = await abrir(b, { ruta: '/rutinas', mundo: { __SIN_RED: true } });
    await espera(page, 'Un programa del libro');
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
      globalThis.__TABLAS.user_routines.push({ templates: [{ id: 'r-1', name: 'La de mi otro teléfono', focus: null, exercises: [{ exercise_id: 'bench_press', sets: [{ reps: 8, weight: 60, unit: 'kg' }] }], saved_at: '2026-12-01T10:00:00Z' }], updated_at: '2026-12-01T10:00:00Z' });
      globalThis.__SIN_RED = false;
    });
    const llego = await espera(page, 'La de mi otro teléfono', 25_000).then(() => true, () => false);
    await context.close();
    return llego ? [] : ['no llegan hasta cerrar y abrir la app'];
  },
  async 'con prisa y sin señal, cada cosa sube una sola vez'(b) {
    const mal = [];
    const { context, page, errores, foto } = await abrir(b);
    const cuantos = (t) => page.evaluate((x) => globalThis.__TABLAS[x].filter((r) => String(r.performed_at).startsWith('2026-12-14')).length, t);
    // Tres toques en el mismo instante, como quien no ve que ya respondió.
    const prisa = (que) => page.evaluate((x) => {
      const e = [...document.querySelectorAll('[role=button], button')].filter((k) => k.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && (k.innerText.trim() === x || k.ariaLabel === x)).at(-1);
      if (!e) return false;
      e.click(); e.click(); e.click();
      return true;
    }, que);
    await espera(page, 'Ver la hoja');
    await toca(page, 'Ver la hoja');
    await espera(page, 'Salió como en la hoja');
    await page.evaluate(() => { globalThis.__SIN_RED = true; });
    if (!(await prisa('Salió como en la hoja'))) mal.push('no encontró el botón de la hoja');
    await page.waitForTimeout(1500);
    // Si pregunta con cuánto, también ahí con prisa.
    if (/¿Con cuánto\?/.test(await texto(page))) await prisa('Guardar sin peso');
    await page.waitForTimeout(1500);
    if (await cuantos('gym_sessions')) mal.push('subió sin señal');
    await page.evaluate(() => { globalThis.__SIN_RED = false; });
    // Vuelve la señal y la persona regresa a la app.
    for (let i = 0; i < 40 && !(await cuantos('gym_sessions')); i++) {
      await page.evaluate(() => { for (const v of ['hidden', 'visible']) { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); } window.dispatchEvent(new Event('online')); });
      await page.waitForTimeout(1000);
    }
    await page.waitForTimeout(2500);
    const n = await cuantos('gym_sessions');
    if (n !== 1) mal.push(`el entreno llegó ${n} veces`);
    // Lo mismo al guardar el jiu jitsu y una rutina.
    await page.goto(`${url}/jiu-jitsu`);
    await espera(page, 'Guardar');
    if (!(await prisa('Guardar'))) mal.push('no encontró «Guardar» en jiu jitsu');
    await page.waitForTimeout(2500);
    const j = await cuantos('bjj_sessions');
    if (j !== 1) mal.push(`el jiu jitsu llegó ${j} veces`);
    await page.goto(`${url}/rutinas/nueva`);
    await page.getByLabel('Nombre de la rutina').last().fill('Con prisa');
    await toca(page, '+ Agregar ejercicio');
    await page.getByRole('button', { name: /^Sentadilla/ }).first().click();
    await page.waitForTimeout(600);
    if (!(await prisa('Guardar'))) mal.push('no encontró «Guardar» en la rutina');
    await page.waitForTimeout(2500);
    const rutinas = await page.evaluate(() => globalThis.__TABLAS.user_routines.flatMap((r) => r.templates).filter((t) => t?.name === 'Con prisa').length);
    if (rutinas !== 1) mal.push(`la rutina se guardó ${rutinas} veces`);
    // Lo que sí se toca seguido a propósito cuenta todos los toques: tres vasos son tres.
    await page.goto(`${url}/comida`);
    await page.getByLabel('Sumar un vaso').waitFor({ timeout: 15_000 });
    const vasos = () => texto(page).then((t) => Number(t.match(/Vasos\s*(\d+)/)?.[1] ?? NaN));
    const antes = await vasos();
    for (let i = 0; i < 3; i++) { await page.getByLabel('Sumar un vaso').click(); }
    await page.waitForTimeout(300);
    const van = (await vasos()) - antes;
    if (van !== 3) mal.push(`tres vasos contaron ${van}`);
    if (mal.length || errores.length) await foto('prisa');
    await context.close();
    return [...mal, ...errores];
  },
  async 'tu Atleta se queda como lo escogiste, los recuerdos salen sin señal y los discos se ven'(b) {
    const mal = [];
    const chico = { viewport: { width: 360, height: 640 } };
    const { context, page, errores, foto } = await abrir(b, { ruta: '/tu', mundo: { __DIAS: 60, __LETRA: 1.3 }, pantalla: chico });
    const marcado = (que) => page.getByLabel(que, { exact: true }).filter({ visible: true }).last().getAttribute('aria-checked');
    await toca(page, 'Tu Atleta');
    for (const que of ['Tono 4 de 4', 'Rubio', 'Chongo']) await toca(page, que);
    await page.waitForTimeout(400);
    await foto('atleta-hoja');
    // La hoja va encima de la pantalla: lo que tapa no cuenta como encimado.
    for (const x of (await page.evaluate(revisarCabe)).filter((q) => !q.startsWith('se enciman'))) mal.push(`la hoja de tu Atleta: ${x}`);
    await toca(page, 'Listo');
    await espera(page, 'Pelo rubio, chongo').catch(() => mal.push('la fila no dice lo que escogiste'));
    await page.reload();
    await espera(page, 'Pelo rubio, chongo').catch(() => mal.push('al abrir otra vez se perdió tu Atleta'));
    await toca(page, 'Tu Atleta');
    if ((await marcado('Tono 4 de 4')) !== 'true') mal.push('al abrir otra vez se perdió el tono');

    // Los recuerdos: se ganan al leer el historial y siguen ahí sin señal, en una sola etiqueta con el lugar.
    const lugar = () => page.getByAltText(/^Lugar: /).first().getAttribute('alt', { timeout: 15_000 });
    await page.goto(url);
    await page.getByAltText(/^Lugar: .*una planta/).first().waitFor({ timeout: 15_000 }).catch(async () => mal.push(`con 60 días no sale la planta: «${await lugar()}»`));
    await context.addInitScript(() => { globalThis.__SIN_RED = true; });
    await page.reload();
    if (!/una planta/.test(await lugar())) mal.push(`sin señal se fue la planta: «${await lugar()}»`);
    await foto('recuerdos-sin-senal');

    // La copa pide más sesiones de las que Hoy lee: sale con solo abrir Hoy, sin pasar por Diario.
    // También a quien solo hace gym o solo jiu jitsu. Es lunes: toca un lugar cerrado, que enseña la copa.
    await Promise.all([[undefined, 200], ['gym', 300], ['bjj', 400]].map(async ([solo, dias]) => {
      const viejo = await abrir(b, { mundo: { __DIAS: dias, __SOLO: solo } });
      await viejo.page.getByAltText(/^Lugar: .*una copa/).first().waitFor({ timeout: 15_000 }).catch(() => mal.push(`con más de 100 sesiones no sale la copa en Hoy (${solo ?? 'gym y jiu jitsu'})`));
      mal.push(...viejo.errores);
      await viejo.context.close();
    }));
    // Al salir, el color del lugar se va contigo.
    const sale = await abrir(b, { hora: '2026-12-17T10:00:00' });
    await sale.page.getByAltText(/^Lugar: (Academia|Tatami)/).first().waitFor({ timeout: 15_000 });
    await toca(sale.page, 'Tú');
    await espera(sale.page, 'Tu cinta');
    await sale.page.waitForTimeout(600);
    await toca(sale.page, 'Salir de la cuenta');
    await espera(sale.page, 'Crear una cuenta');
    await sale.page.waitForTimeout(600);
    const tinta = await sale.page.evaluate(() => [...document.querySelectorAll('[role=button], button')].map((e) => getComputedStyle(e).backgroundColor));
    if (tinta.includes('rgb(15, 95, 92)')) mal.push('al salir se queda el verde del tatami');
    if (!tinta.includes('rgb(156, 48, 36)')) mal.push(`al salir no regresa el ladrillo (${[...new Set(tinta)]})`);
    await sale.context.close();

    // Los discos: con la hoja, al tocar el ejercicio; guiado, junto al peso, sin que «Serie hecha» se salga de la pantalla.
    await page.goto(`${url}/entreno?focus=push&suave=0`);
    await toca(page, 'Press banca');
    await espera(page, /^Por lado: /).catch(() => mal.push('con la hoja no salen los discos'));
    await page.waitForTimeout(700);
    await foto('discos-hoja');
    // Con letra grande el menú no cabe entero: se desliza hasta la última opción.
    const quitar = page.getByText('Quitar hoy', { exact: true }).last();
    await quitar.scrollIntoViewIfNeeded();
    const fin = await quitar.boundingBox();
    if (!fin || fin.y + fin.height > 640) mal.push('en un teléfono chico «Quitar hoy» no se alcanza');
    await context.close();
    const otra = await abrir(b, { ruta: '/tu', mundo: { __LETRA: 1.3 }, pantalla: chico });
    await toca(otra.page, 'Con la hoja');
    await toca(otra.page, 'Guiado');
    await otra.page.waitForTimeout(500);
    // Hoy lee el historial, y de ahí sale el peso.
    await otra.page.goto(url);
    await espera(otra.page, 'Me duele');
    await otra.page.waitForTimeout(1000);
    await otra.page.goto(`${url}/entreno?focus=push&suave=0`);
    const hecha = otra.page.getByLabel('Serie hecha').filter({ visible: true }).last();
    await hecha.waitFor({ timeout: 15_000 });
    await espera(otra.page, /^Por lado: /).catch(() => mal.push('en guiado no salen los discos'));
    const q = await hecha.boundingBox();
    if (!q || q.y + q.height > 640) mal.push(`en un teléfono chico «Serie hecha» queda fuera de la pantalla (${JSON.stringify(q)})`);
    await otra.foto('discos-guiado');
    mal.push(...otra.errores);
    await otra.context.close();
    return [...mal, ...errores];
  },
  async 'serie por serie: un toque es una serie, se puede deshacer y el descanso sigue si sales'(b) {
    const mal = [];
    const { context, page, errores, foto } = await abrir(b, { ruta: '/tu' });
    await toca(page, 'Con la hoja');
    await toca(page, 'Guiado');
    await espera(page, 'El descanso arranca').catch(() => mal.push('en guiado no sale cómo arranca el descanso'));
    await page.waitForTimeout(500);
    const hechas = async () => Number((await page.getByLabel(/^Serie \d+ de \d+$/).filter({ visible: true }).last().getAttribute('aria-label').catch(() => null))?.match(/\d+/)?.[0] ?? NaN);
    const pega = (veces) => page.evaluate((n) => {
      const e = [...document.querySelectorAll('[aria-label="Serie hecha"]')].filter((k) => k.checkVisibility()).at(-1);
      for (let i = 0; i < n; i++) e?.click();
      return !!e;
    }, veces);
    const elegir = async (a) => {
      await page.goto(`${url}/tu`);
      await espera(page, 'El descanso arranca');
      await toca(page, 'El descanso arranca');
      await toca(page, a);
      await page.waitForTimeout(500);
      await page.goto(`${url}/entreno?focus=push&suave=0`);
      await page.getByLabel('Serie hecha').waitFor({ timeout: 15_000 });
    };
    // Con el descanso a mano el disco no se va: dos toques pegados marcaban dos series.
    await elegir('Cuando lo pida');
    if (!(await pega(2))) mal.push('no encontró el disco');
    await page.waitForTimeout(700);
    if ((await hechas()) !== 2) mal.push(`tras dos toques pegados va en la serie ${await hechas()}, no en la 2`);
    await toca(page, 'Deshacer');
    await page.waitForTimeout(400);
    if ((await hechas()) !== 1) mal.push('deshacer no regresó la serie');
    // Con el descanso solo: sales a otra pantalla y sigue contando.
    await elegir('Solo');
    await pega(1);
    await page.getByText('Saltar', { exact: true }).last().waitFor({ timeout: 5000 }).catch(() => mal.push('no arrancó el descanso'));
    await page.goto(`${url}/`);
    await page.waitForTimeout(2500);
    await page.goto(`${url}/entreno`);
    await page.getByText('Saltar', { exact: true }).last().waitFor({ timeout: 10_000 }).catch(() => mal.push('al volver, el descanso ya no estaba'));
    await foto('descanso-al-volver');
    await toca(page, 'Saltar');
    await page.getByLabel('Serie hecha').waitFor({ timeout: 5000 }).catch(() => mal.push('saltar no regresa a la serie'));
    // Quitar un ejercicio en la lista también se deshace, entero.
    await page.goto(`${url}/entreno`);
    await toca(page, 'Esfuerzo, tipo de serie y más');
    await toca(page, 'Ver el entreno como lista');
    // La fila de cada serie es lo más apretado de la app: que quepa en los anchos de verdad.
    for (const width of [320, 360, 393]) {
      await page.setViewportSize({ width, height: 760 });
      await page.waitForTimeout(500);
      for (const x of await page.evaluate(revisarCabe)) mal.push(`lista, ${width} puntos: ${x}`);
      await foto(`lista-${width}`);
    }
    const total = () => texto(page).then((t) => t.match(/\d+ de \d+ series/)?.[0]);
    const antes = await total();
    await page.getByLabel(/^Quitar serie 1$/).filter({ visible: true }).first().click({ timeout: 5000 }).catch(() => mal.push('no hay cómo quitar una serie'));
    await page.waitForTimeout(400);
    if ((await total()) === antes) mal.push('quitar la serie no la quitó');
    await toca(page, 'Deshacer');
    await page.waitForTimeout(400);
    if ((await total()) !== antes) mal.push(`deshacer dejó ${await total()} y eran ${antes}`);
    // Cambiar por otro un ejercicio con una serie ya hecha: lo hecho no se borra.
    if (!antes?.startsWith('1 ')) mal.push(`para cambiar un ejercicio hacía falta una serie hecha, y va en «${antes}»`);
    await toca(page, 'Cambiar ejercicio');
    await espera(page, /^Parecidos, por si/);
    const parecido = page.getByText(/^Parecidos, por si/).locator('xpath=following::*[@role="button"][1]');
    const otro = await parecido.innerText();
    await parecido.click();
    await espera(page, /^Cambiaste /).catch(() => mal.push('cambiar un ejercicio no ofrece deshacer'));
    if ((await total()) !== antes) mal.push(`cambiar por ${otro} dejó ${await total()} y eran ${antes}`);
    // «No me gusta» a medio ejercicio: la serie que ya hiciste se queda y se guarda.
    await toca(page, 'Me duele o no me gusta');
    await toca(page, 'No me gusta');
    await page.waitForTimeout(900);
    if (!(await total())?.startsWith('1 ')) mal.push(`«No me gusta» borró la serie hecha: ${await total()}`);
    await foto('cambiado');
    if (mal.length) await foto('serie-por-serie');
    await context.close();
    return [...mal, ...errores];
  },
  async 'lo que corriges después de «Cambió algo» se guarda, con su peso'(b) {
    const mal = [];
    const { context, page, errores, foto } = await abrir(b);
    const guardada = () => page.evaluate(() => globalThis.__TABLAS.gym_sessions.filter((r) => String(r.performed_at).startsWith('2026-12-14')).map((r) => r.gym_exercises.map((e) => ({ id: e.exercise_id, series: e.gym_sets.length, peso: e.gym_sets[0]?.weight ?? null })))[0]);
    await espera(page, 'Ver la hoja');
    await page.goto(`${url}/entreno?focus=legs&suave=0`);
    await toca(page, 'Cambió algo');
    await toca(page, '+ Agregar ejercicio');
    await elige(page, 'Curl con barra');
    // El primero se cambia por otro: no se queda con el peso del que se fue.
    await page.getByRole('button', { name: /^Sentadilla/ }).filter({ visible: true }).first().click();
    await toca(page, 'Cambiar ejercicio');
    await elige(page, 'Curl martillo');
    await espera(page, /^Cambiaste /).catch(() => mal.push('cambiar no ofrece deshacer'));
    if (!(await page.getByLabel('Serie 1 hecha').filter({ visible: true }).count())) mal.push('al cambiar no queda abierta su fila');
    // «Me duele» ya no mete a nadie.
    const filas = async () => (await page.getByText(/^\d+\/\d+$/).filter({ visible: true }).count());
    const antes = await filas();
    await toca(page, 'Me duele o no me gusta');
    await toca(page, 'No me gusta');
    await espera(page, /Lo que hiciste se queda/).catch(() => mal.push('«No me gusta» no dice qué pasó'));
    if ((await filas()) !== antes) mal.push(`«No me gusta» dejó ${await filas()} ejercicios y eran ${antes}`);
    if (/hoy puedes subir/.test(await texto(page))) mal.push('sugiere subir en lo que ya está hecho');
    // Una serie que no hiciste, y se cierra la app.
    await page.getByLabel('Serie 2 hecha').filter({ visible: true }).first().click();
    await page.waitForTimeout(400);
    await foto('corregir');
    await page.goto(`${url}/entreno`);
    await espera(page, 'Terminar y guardar').catch(() => mal.push('al reabrir no vuelve a la lista'));
    if (/Salió como en la hoja/.test(await texto(page))) mal.push('al reabrir vuelve a la hoja, que marca todo otra vez');
    await toca(page, 'Terminar y guardar');
    await page.waitForTimeout(2500);
    const g = (await guardada()) ?? [];
    const curl = g.find((e) => e.id === 'barbell_curl');
    if (!curl?.series) mal.push(`lo agregado no se guardó: ${JSON.stringify(g)}`);
    if (g.length !== antes) mal.push(`se guardaron ${g.length} ejercicios de ${antes}`);
    const otro = g.find((e) => e.id === 'hammer_curl');
    if (!otro || otro.peso === 90) mal.push(`el cambiado no se guardó, o con el peso de la sentadilla: ${JSON.stringify(g)}`);
    await context.close();
    return [...mal, ...errores];
  },
  async 'el lápiz tocado antes de entrenar tiene regreso a la hoja'(b) {
    const mal = [];
    const { context, page, errores, foto } = await abrir(b);
    await espera(page, 'Ver la hoja');
    await page.goto(`${url}/entreno?focus=push&suave=0`);
    // Un doble toque en el lápiz cae en «Terminar y guardar», que sale ahí mismo: no debe guardar.
    const caja = await page.getByLabel('Cambió algo').filter({ visible: true }).first().boundingBox();
    const [x, y] = [caja.x + caja.width / 2, caja.y + caja.height / 2];
    await page.mouse.click(x, y);
    await page.waitForTimeout(250);
    await page.mouse.click(x, y);
    await espera(page, /^Todo quedó como hecho/).catch(() => mal.push('no dice que marcó todo, o el doble toque guardó'));
    await foto('lapiz');
    // También al cerrar y abrir la app.
    await page.goto(`${url}/entreno`);
    await toca(page, 'Deshacer');
    await espera(page, 'Salió como en la hoja').catch(() => mal.push('deshacer no regresa a la hoja'));
    await page.goto(`${url}/entreno`);
    await espera(page, 'Salió como en la hoja').catch(() => mal.push('al reabrir no está la hoja'));
    await toca(page, 'Press banca');
    await toca(page, 'Me duele');
    await toca(page, 'Hombro');
    await page.waitForTimeout(900);
    const t = await texto(page);
    if (/^Press banca$/m.test(t)) mal.push('«Me duele» no cambió el ejercicio');
    if (/Lo que hiciste se queda/.test(t)) mal.push('sigue creyendo que ya terminaste');
    if (await page.getByText('Cambiarlos', { exact: true }).filter({ visible: true }).count()) await toca(page, 'Cambiarlos');
    // Con algo corregido ya no se ofrece: se perdería.
    await toca(page, 'Cambió algo');
    await espera(page, /^Todo quedó como hecho/);
    await page.getByText(/^\d+\/\d+$/).filter({ visible: true }).first().click();
    await page.getByLabel('Serie 1 hecha').filter({ visible: true }).first().click();
    await page.waitForTimeout(400);
    if (/Todo quedó como hecho/.test(await texto(page))) mal.push('ya corregiste y todavía ofrece regresar');
    await context.close();
    return [...mal, ...errores];
  },
  async 'acomodar la hoja y dejarlo en tu rutina, sin que un día suave la recorte'(b) {
    const mal = [];
    const { context, page, errores, foto } = await abrir(b, { ruta: '/rutinas', mundo: { __SIN_RED: true, __LETRA: 1.3 }, pantalla: { viewport: { width: 360, height: 640 } } });
    await espera(page, 'Un programa del libro');
    await page.evaluate(() => {
      const de = (exercise_id, g) => ({ exercise_id, sets: Array.from({ length: 4 }, () => ({ reps: 8 })), ...(g ? { superset_group: g } : {}) });
      globalThis.__TABLAS.user_routines.push({ templates: [{ id: 'dia-a', name: 'Día A', focus: 'push', in_plan: true, exercises: [de('bench_press'), de('overhead_press'), de('triceps_pushdown')], saved_at: '2026-12-01T10:00:00Z' }], updated_at: '2026-12-01T10:00:00Z' });
      globalThis.__SIN_RED = false;
    });
    await context.addInitScript(() => { globalThis.__SIN_RED = false; });
    await espera(page, 'Día A', 25_000);
    const rutina = () => page.evaluate(() => globalThis.__TABLAS.user_routines.flatMap((r) => r.templates).find((t) => t.id === 'dia-a')?.exercises.map((e) => `${e.exercise_id} ${e.sets.length}`).join(', '));
    const abre = async () => {
      await page.goto(`${url}/entreno?rutina=dia-a&focus=push&suave=1`);
      await espera(page, 'Salió como en la hoja');
      await page.waitForTimeout(800);
    };
    // Sin tocar nada no se ofrece nada.
    await abre();
    await salio(page);
    await espera(page, 'Listo');
    if (/Dejarlo en/.test(await texto(page))) mal.push('ofrece cambios y no cambiaste nada');

    await abre();
    await foto('hoja-letra');
    await page.getByRole('button', { name: /^Press militar/ }).filter({ visible: true }).first().click();
    await page.waitForTimeout(700);
    const menu = async (donde) => {
      for (const x of (await page.evaluate(revisarCabe)).filter((q) => !q.startsWith('se enciman'))) mal.push(`${donde}: ${x}`);
      await foto(donde.replace(/\W+/g, '-'));
    };
    await menu('el menú');
    await toca(page, 'Acomodar');
    await page.waitForTimeout(500);
    await menu('acomodar');
    const alcanza = async (que) => {
      const e = page.getByText(que, { exact: true }).filter({ visible: true }).last();
      await e.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {});
      const q = await e.boundingBox().catch(() => null);
      if (!q || q.y < 0 || q.y + q.height > 640) mal.push(`«${que}» no se alcanza (${JSON.stringify(q)})`);
    };
    for (const que of ['Una serie más', 'Una serie menos', 'Subir', 'Bajar', 'Superserie con el siguiente', 'Listo']) await alcanza(que);
    await toca(page, 'Subir');
    await espera(page, /^Va el 1 de 3, con 2 series/).catch(() => mal.push('al subir, el menú no sigue al ejercicio'));
    const apagado = (que) => page.getByRole('button', { name: que, exact: true }).filter({ visible: true }).last().getAttribute('aria-disabled').then((v) => v === 'true');
    if (!(await apagado('Subir'))) mal.push('el primero ofrece subir');
    await toca(page, 'Una serie menos');
    await espera(page, /con 1 serie\./).catch(() => mal.push('«Una serie menos» no la quitó'));
    if (!(await apagado('Una serie menos'))) mal.push('con una sola serie ofrece quitarla');
    await foto('acomodado');
    await toca(page, 'Listo');
    await page.waitForTimeout(500);
    await toca(page, '+ Agregar ejercicio');
    await elige(page, 'Curl con barra');
    await page.waitForTimeout(800);
    await foto('hoja-acomodada');
    await salio(page);
    await espera(page, 'Cambiaste 2 cosas.').catch(() => mal.push('al terminar no dice qué cambiaste'));
    await page.getByText('Dejarlo en Día A', { exact: true }).scrollIntoViewIfNeeded();
    await foto('dejarlo');
    if ((await rutina()) !== undefined && !/^bench_press 4, overhead_press 4, triceps_pushdown 4$/.test(await rutina())) mal.push(`cambió la rutina sin que lo pidieras: ${await rutina()}`);
    await toca(page, 'Dejarlo en Día A');
    // Dos toques pegados no lo deshacen (lib/once.ts): se lee y luego se toca.
    await espera(page, /Así queda/);
    await page.waitForTimeout(700);
    await foto('deshacer');
    await toca(page, 'Deshacer');
    await espera(page, 'Cambiaste 2 cosas.').catch(() => mal.push('deshacer no vuelve a ofrecerlo'));
    await page.waitForTimeout(2000);
    if (!/^bench_press 4, overhead_press 4, triceps_pushdown 4$/.test(await rutina())) mal.push(`deshacer no dejó la rutina como estaba: ${await rutina()}`);
    await page.evaluate(() => { globalThis.__SIN_RED = true; });
    await toca(page, 'Dejarlo en Día A');
    await espera(page, /Así queda/).catch(() => mal.push('no dice que quedó'));
    // Sin señal queda en el teléfono, y sube cuando vuelve.
    await page.goto(`${url}/rutinas/dia-a`);
    await espera(page, 'Curl con barra').catch(() => mal.push('sin señal no quedó guardada'));
    for (let i = 0; i < 20 && !(await rutina()); i++) await page.waitForTimeout(1000);
    if ((await rutina()) !== 'overhead_press 4, bench_press 4, triceps_pushdown 4, barbell_curl 3') mal.push(`la rutina quedó: ${await rutina()}`);
    await context.close();
    return [...mal, ...errores];
  },
  async 'tocar el micrófono de la hoja y regresar no pierde lo agregado'(b) {
    const mal = [];
    const { context, page, errores, foto } = await abrir(b, { ruta: '/rutinas', mundo: { __SIN_RED: true } });
    await espera(page, 'Un programa del libro');
    await page.evaluate(() => {
      globalThis.__TABLAS.user_routines.push({ templates: [{ id: 'dia-a', name: 'Día A', focus: 'push', in_plan: true, exercises: [{ exercise_id: 'bench_press', sets: [{ reps: 8 }, { reps: 8 }] }], saved_at: '2026-12-01T10:00:00Z' }], updated_at: '2026-12-01T10:00:00Z' });
      globalThis.__SIN_RED = false;
    });
    await context.addInitScript(() => {
      globalThis.__SIN_RED = false;
      // Un micrófono que suena: un tono, sin la voz de nadie.
      Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => { const a = new AudioContext(), o = a.createOscillator(), d = a.createMediaStreamDestination(); o.connect(d); o.start(); return d.stream; }, enumerateDevices: async () => [], addEventListener() {}, removeEventListener() {} } });
    });
    await espera(page, 'Día A', 25_000);
    await page.goto(`${url}/entreno?rutina=dia-a&focus=push&suave=0`);
    await espera(page, 'Salió como en la hoja');
    await toca(page, '+ Agregar ejercicio');
    await elige(page, 'Curl con barra');
    const igual = async (cuando) => {
      await espera(page, 'Salió como en la hoja').catch(() => mal.push(`${cuando}, no regresa a la hoja`));
      if (!/Curl con barra/.test(await texto(page))) mal.push(`${cuando}, se perdió el ejercicio que agregaste`);
    };
    await toca(page, 'Contarlo con la voz');
    await espera(page, /Cuéntalo como a un amigo/);
    await page.goBack();
    await page.getByText(/Cuéntalo como a un amigo/).waitFor({ state: 'hidden' });
    await page.waitForTimeout(700);
    await igual('al regresar sin grabar');
    // En el navegador no hay dónde guardar el audio: graba y dice que no se pudo. La hoja tiene que seguir ahí.
    await toca(page, 'Contarlo con la voz');
    await toca(page, 'Empezar a grabar');
    await toca(page, 'Aceptar');
    await page.getByLabel('Terminar de grabar').waitFor({ timeout: 8000 }).catch(() => mal.push('no empezó a grabar'));
    await page.waitForTimeout(3500);
    await toca(page, 'Terminar de grabar').catch(() => {});
    await page.waitForTimeout(1000);
    if (/Enviar igual/.test(await texto(page))) await toca(page, 'Enviar igual');
    await espera(page, 'No se pudo guardar el audio').catch(() => mal.push('no dice que el audio no se guardó'));
    await foto('voz-sin-guardar');
    await page.goto(`${url}/entreno`);
    await igual('si el audio no se guardó');
    await page.goto(`${url}/rutinas/dia-a`);
    await page.waitForTimeout(1500);
    const usada = await page.evaluate(() => globalThis.__TABLAS.user_routines.flatMap((r) => r.templates).some((t) => t.used_at));
    if (usada) mal.push('tu plan avanzó sin que entrenaras');
    await context.close();
    return [...mal, ...errores.filter((e) => !/audio|File|recorder/i.test(e))];
  },
  async 'mirar la hoja no es empezar: Hoy sigue como estaba'(b) {
    const mal = [];
    const { context, page, errores, foto } = await abrir(b);
    await espera(page, 'Ver la hoja');
    const mira = async () => {
      await toca(page, 'Ver la hoja');
      await espera(page, 'Salió como en la hoja');
      await page.waitForTimeout(900);
      await toca(page, 'Volver a Hoy');
      await page.waitForTimeout(1200);
    };
    await mira();
    await foto('hoy-hoja-mirada');
    for (const que of ['Ver la hoja', 'Me duele', 'Cambiar el día']) await espera(page, que, 4000).catch(() => mal.push(`después de mirarla, Hoy no tiene «${que}»`));
    if (/Entreno en curso|Seguir/.test(await texto(page))) mal.push('mirar la hoja cuenta como empezar');
    // Un dolor la vuelve a armar.
    await toca(page, 'Me duele');
    await toca(page, 'Hombro');
    await toca(page, 'Listo');
    await page.waitForTimeout(900);
    await toca(page, 'Ver la hoja');
    await espera(page, 'Salió como en la hoja');
    await page.waitForTimeout(900);
    await foto('hoja-rearmada');
    if (await page.getByText('Press banca', { exact: true }).filter({ visible: true }).count()) mal.push('con el hombro anotado, la hoja sigue trayendo press banca');
    // Movida sin iniciar: no se pierde, y Hoy no dice que entrenas. Iniciada, sí.
    await mueve(page, 'Remo con barra');
    await toca(page, 'Volver a Hoy');
    await espera(page, 'Todavía no lo inicias.').catch(() => mal.push('con la hoja movida, Hoy no dice que falta iniciarla'));
    if (/Entreno en curso/.test(await texto(page))) mal.push('mover la hoja cuenta como empezar');
    await foto('hoy-hoja-movida');
    await toca(page, 'Seguir');
    await empieza(page);
    await toca(page, 'Volver a Hoy');
    await espera(page, 'Entreno en curso').catch(() => mal.push('con la hoja iniciada, Hoy no dice que hay un entreno en curso'));
    await context.close();
    return [...mal, ...errores];
  },
  async '«Iniciar entreno» pone la app en modo gym, una sola vez'(b) {
    const mal = [];
    /** Qué tan clara es la pantalla del entreno: el color de atrás de la lista. */
    const oscura = (page) => page.evaluate(() => {
      let e = [...document.querySelectorAll('*')].filter((x) => x.childElementCount === 0 && x.textContent === 'Calentar' && x.checkVisibility()).at(-1);
      for (; e; e = e.parentElement) {
        const [r, g, a] = (getComputedStyle(e).backgroundColor.match(/[\d.]+/g) ?? []).map(Number).filter((_, k) => k !== 2);
        if (r !== undefined && a !== 0) return r + g < 200;
      }
      return null;
    });
    const casos = [
      ['claro', {}, {}],
      ['oscuro', {}, { colorScheme: 'dark' }],
      ['letra', { __LETRA: 1.3 }, { viewport: { width: 360, height: 640 } }],
      ['quieto', {}, { reducedMotion: 'reduce' }],
    ];
    for (const [cual, mundo, pantalla] of casos) {
      const { context, page, errores, foto } = await abrir(b, { mundo, pantalla });
      const di = (x) => mal.push(`${cual}: ${x}`);
      await espera(page, 'Ver la hoja');
      await toca(page, 'Ver la hoja');
      await espera(page, /ejercicios, unos \d+ min/);
      await page.waitForTimeout(1200);
      if (/Empezaste a las|Entrenando/.test(await texto(page))) di('antes de iniciar ya corre el reloj');
      if ((await oscura(page)) !== (cual === 'oscuro')) di('antes de iniciar la luz no es la del teléfono');
      for (const x of await page.evaluate(revisarCabe)) di(`antes de iniciar, ${x}`);
      await foto(`gym-${cual}-antes`);
      // Con prisa: el segundo toque no guarda el entreno.
      const caja = await page.getByRole('button', { name: 'Iniciar entreno' }).filter({ visible: true }).last().boundingBox();
      const [x, y] = [caja.x + caja.width / 2, caja.y + caja.height / 2];
      await page.mouse.click(x, y);
      await page.waitForTimeout(120);
      await page.mouse.click(x, y);
      // A la derecha sale «Deshacer» en cuanto inicia.
      await page.mouse.click(caja.x + caja.width - 30, y);
      await page.mouse.click(x, y + 60);
      await page.waitForTimeout(cual === 'quieto' ? 100 : 500);
      const telon = /A entrenar/i.test(await texto(page));
      if (telon === (cual === 'quieto')) di(telon ? 'con movimiento reducido sale el telón' : 'no salió el telón');
      await foto(`gym-${cual}-telon`);
      await page.waitForTimeout(1700);
      await espera(page, /^Empezaste a las/).catch(() => di('no dice a qué hora empezaste, o el doble toque guardó'));
      const t = await texto(page);
      if (!/Entrenando/.test(t) || /Iniciar entreno|A entrenar/i.test(t)) di('no quedó en modo gym');
      if (!(await oscura(page))) di('no bajó la luz');
      for (const e of await page.evaluate(revisarCabe)) di(`ya iniciado, ${e}`);
      await foto(`gym-${cual}-despues`);
      // Se cierra la app y sigue entrenando, sin otro telón.
      const hora = t.match(/Empezaste a las [\d:]+/)?.[0];
      await page.goto(`${url}/entreno`);
      await espera(page, 'Salió como en la hoja');
      await page.waitForTimeout(600);
      const u = await texto(page);
      if (!u.includes(hora) || /Iniciar entreno|A entrenar/i.test(u) || !(await oscura(page))) di('al reabrir no sigue en modo gym con su hora');
      await page.goto(url);
      await espera(page, 'Entreno en curso');
      await page.waitForTimeout(700);
      await foto(`gym-${cual}-hoy`);
      mal.push(...errores);
      await context.close();
    }
    // Con el tiempo corriendo (el reloj avanza cada medio minuto), en el teléfono angosto: los minutos en grande, contados desde «Iniciar» y no desde que la abriste.
    const { context, page, foto } = await abrir(b, { reloj: true, mundo: { __LETRA: 1.3 }, pantalla: { viewport: { width: 360, height: 640 } } });
    await espera(page, 'Ver la hoja');
    await context.clock.runFor(8000);
    await toca(page, 'Ver la hoja');
    await espera(page, 'Iniciar entreno');
    await context.clock.runFor(10 * 60_000);
    await toca(page, 'Iniciar entreno');
    await espera(page, 'Entreno iniciado.').catch(() => mal.push('iniciar no ofrece deshacer'));
    await context.clock.runFor(65 * 60_000);
    if (/Entreno iniciado/.test(await texto(page))) mal.push('a la hora todavía ofrece deshacer el inicio');
    await espera(page, /^1 h [45] min$/, 4000).catch(async () => mal.push(`no dice cuánto llevas: ${(await texto(page)).slice(0, 120)}`));
    for (const x of await page.evaluate(revisarCabe)) mal.push(`con el reloj: ${x}`);
    await foto('gym-reloj');
    await context.close();
    return mal;
  },
  async 'quien empieza puede decir con cuánto, y nada lo obliga'(b) {
    const mal = [];
    const pesos = (page) => page.evaluate(() => globalThis.__TABLAS.gym_sessions.flatMap((r) => r.gym_exercises).map((e) => ({ id: e.exercise_id, pesos: e.gym_sets.map((s) => s.weight ?? null) })));
    const hoja = async (mundo = {}, pantalla = {}) => {
      const a = await abrir(b, { mundo: { __DIAS: 0, ...mundo }, pantalla });
      await espera(a.page, 'Ver la hoja');
      await toca(a.page, 'Ver la hoja');
      await espera(a.page, 'Salió como en la hoja');
      await a.page.waitForTimeout(1200);
      return a;
    };
    const faltan = (page) => page.getByText('Poner peso', { exact: true }).filter({ visible: true }).count();
    const cabe = async (page, donde) => { for (const x of (await page.evaluate(revisarCabe)).filter((q) => !q.startsWith('se enciman'))) mal.push(`${donde}: ${x}`); };
    {
      const { context, page, errores, foto } = await hoja();
      const n = await faltan(page);
      if (!n) mal.push('la hoja de quien empieza no ofrece poner peso');
      await foto('peso-hoja');
      await page.getByText('Poner peso', { exact: true }).filter({ visible: true }).first().click();
      await espera(page, 'Uno que te deje 2 o 3 de sobra.');
      await page.waitForTimeout(600);
      await cabe(page, 'poner peso');
      await foto('peso-uno');
      await page.locator('input').filter({ visible: true }).last().fill('20');
      await toca(page, 'Guardar');
      await page.waitForTimeout(700);
      if ((await faltan(page)) !== n - 1) mal.push(`puso peso a uno y faltan ${await faltan(page)} de ${n}`);
      await foto('peso-hoja-uno');
      await toca(page, 'Salió como en la hoja');
      await espera(page, '¿Con cuánto?').catch(() => mal.push('guarda sin preguntar con cuánto'));
      await page.waitForTimeout(600);
      const campos = page.locator('input').filter({ visible: true });
      if ((await campos.count()) !== n - 1) mal.push(`pregunta por ${await campos.count()} y faltan ${n - 1}`);
      await campos.first().fill('12,5');
      await cabe(page, '¿Con cuánto?');
      await foto('con-cuanto');
      await toca(page, 'Guardar');
      await page.waitForTimeout(2500);
      const g = await pesos(page);
      const con = g.filter((e) => e.pesos.every((x) => x === 20 || x === 12.5));
      if (con.length !== 2) mal.push(`se guardó: ${JSON.stringify(g)}`);
      mal.push(...errores);
      await context.close();
    }
    {
      // Sin peso también se guarda, y cerrarla no guarda nada.
      const { context, page, errores } = await hoja();
      await toca(page, 'Salió como en la hoja');
      await espera(page, '¿Con cuánto?');
      await page.waitForTimeout(600);
      await page.getByLabel('Cerrar', { exact: true }).filter({ visible: true }).last().click({ position: { x: 20, y: 20 } });
      await page.waitForTimeout(900);
      if ((await pesos(page)).length) mal.push('cerrar la pregunta guardó el entreno');
      await salio(page);
      await page.waitForTimeout(2500);
      if (!(await pesos(page)).length) mal.push('«Guardar sin peso» no guardó');
      mal.push(...errores);
      await context.close();
    }
    {
      // En la lista: el de la primera llena las demás, con letra grande y en oscuro.
      const { context, page, errores, foto } = await hoja({ __LETRA: 1.3 }, { viewport: { width: 360, height: 640 }, colorScheme: 'dark' });
      await cabe(page, 'la hoja sin pesos');
      await foto('peso-hoja-letra');
      await toca(page, 'Salió como en la hoja');
      await espera(page, '¿Con cuánto?');
      await page.waitForTimeout(800);
      await cabe(page, '¿Con cuánto?');
      await foto('con-cuanto-letra');
      await page.getByLabel('Cerrar', { exact: true }).filter({ visible: true }).last().click({ position: { x: 20, y: 20 } });
      await page.waitForTimeout(700);
      await toca(page, 'Cambió algo');
      await page.waitForTimeout(700);
      // El primero de la lista que lleva peso.
      const filas = page.getByText(/^\d+\/\d+$/).filter({ visible: true });
      for (let k = 0; k < (await filas.count()); k++) {
        await filas.nth(k).click();
        await page.waitForTimeout(400);
        if (await page.getByLabel('peso, serie 2').filter({ visible: true }).count()) break;
      }
      // Al enfocar selecciona lo que haya, un momento después: se espera, como un dedo, y se teclea número por número.
      await page.getByLabel('peso, serie 1', { exact: true }).filter({ visible: true }).click();
      await page.waitForTimeout(400);
      await page.keyboard.type('40', { delay: 90 });
      await page.waitForTimeout(400);
      await foto('peso-lista');
      const dos = await page.getByLabel('peso, serie 2', { exact: true }).filter({ visible: true }).inputValue();
      if (dos !== '40') mal.push(`la segunda serie quedó con «${dos}», no con 40`);
      mal.push(...errores);
      await context.close();
    }
    return mal;
  },
  async '«Me duele» y «No me gusta» dice qué pasó con el ejercicio, y se deshace'(b) {
    const mal = [];
    const { context, page, errores, foto } = await abrir(b, { mundo: { __LETRA: 1.3 }, pantalla: { viewport: { width: 360, height: 640 } } });
    let cambiar = false;
    page.on('dialog', (d) => (cambiar ? d.accept() : d.dismiss()).catch(() => {}));
    await espera(page, 'Ver la hoja');
    await page.goto(`${url}/entreno?focus=legs&suave=0`);
    await espera(page, 'Salió como en la hoja');
    await page.waitForTimeout(900);
    const fila = (n) => page.getByText(n, { exact: true }).filter({ visible: true });
    const PASO = /^(Cambié .+ por .+\.|.+ salen? de hoy: no hay otro .+\.)$/;
    const duele = async () => {
      await fila('Sentadilla con barra').last().click();
      await toca(page, 'Me duele');
      await toca(page, 'Rodilla');
      await page.waitForTimeout(900);
    };
    await duele();
    await espera(page, PASO, 5000).catch(() => mal.push('«Me duele» no dice qué pasó'));
    await foto('me-duele-dice');
    for (const x of (await page.evaluate(revisarCabe)).filter((q) => !q.startsWith('se enciman'))) mal.push(x);
    if (await fila('Sentadilla con barra').count()) mal.push('la sentadilla sigue en la hoja');
    await toca(page, 'Deshacer');
    await page.waitForTimeout(900);
    if (!(await fila('Sentadilla con barra').count())) mal.push('«Deshacer» no regresa la sentadilla');
    // Con las demás de una vez: una sola línea, y deshacer regresa todas.
    const nombres = async () => page.evaluate(() => JSON.stringify([...document.querySelectorAll('[role=button]')].filter((e) => e.checkVisibility({ visibilityProperty: true }) && /\d de \d/.test(e.innerText)).map((e) => e.innerText.split('\n')[0])));
    const antes = await nombres();
    cambiar = true;
    await duele();
    await espera(page, PASO, 5000).catch(() => mal.push('al cambiar varios no dice qué pasó'));
    await foto('me-duele-varios');
    await toca(page, 'Deshacer');
    await page.waitForTimeout(900);
    if ((await nombres()) !== antes) mal.push(`deshacer no regresó todo: ${antes} y quedó ${await nombres()}`);
    await fila('Sentadilla con barra').last().click();
    await toca(page, 'No me gusta');
    await espera(page, PASO, 5000).catch(() => mal.push('«No me gusta» no dice qué pasó'));
    // El dolor anotado se queda aunque deshagas.
    await page.waitForTimeout(1500);
    if (!(await page.evaluate(() => globalThis.__TABLAS.pains.some((p) => p.joint === 'knee' && !p.ended_on)))) mal.push('deshacer borró el dolor anotado');
    await context.close();
    return [...mal, ...errores];
  },
  async 'lo que llega de la nube a medio pintar no se pierde'(b) {
    // Atleta abierta de golpe (un aviso, un enlace) con la nube contestando antes, durante y después de que se pinta.
    const mal = await Promise.all([0, 40, 60, 90, 200, 900].map(async (ms) => {
      const { context, page, errores, foto } = await abrir(b, { ruta: '/atleta', mundo: { __RED: ms } });
      const llego = await espera(page, /\b79(\.\d)? kg/, 12_000).then(() => true, () => false);
      if (!llego) await foto(`peso-${ms}`);
      // Qué se ve y qué tronó: esta falla solo ha salido en GitHub, y de ahí no se pueden traer las fotos.
      const queSeVe = llego ? '' : (await texto(page)).replace(/\s+/g, ' ').slice(0, 160);
      await context.close();
      return llego ? null : `con la nube a ${ms} ms, tu peso no aparece. Se ve: «${queSeVe}». Errores: ${errores.join(' | ') || 'ninguno'}`;
    }));
    return mal.filter(Boolean);
  },
  async 'tu año se pide una vez, y con menos de 18 no se entra'(b) {
    const mal = [];
    const { context, page, errores } = await abrir(b, { mundo: { __NACIO: null } });
    const seguir = page.getByRole('button', { name: 'Seguir', exact: true });
    const cerrado = () => seguir.evaluate((x) => x.getAttribute('aria-disabled') === 'true' || x.disabled);
    await espera(page, 'Antes de seguir');
    if (!(await cerrado())) mal.push('deja seguir sin decir el año');
    const año = page.getByLabel('Año en que naciste');
    await año.fill('2015');
    await espera(page, 'Por tu año, todavía no puedes usar Rolar.');
    if (!(await cerrado())) mal.push('deja seguir con 11 años');
    await año.fill('2010');
    if (!(await cerrado())) mal.push('deja seguir con 16 años');
    // Con 18 de mínimo no hay permiso de nadie que valga (decisión 0097).
    if (await page.getByRole('checkbox').count()) mal.push('a un menor todavía le ofrece el permiso de quien lo cuida');
    for (const boton of ['Llevarte tus datos', 'Borrar mi cuenta']) if (!(await page.getByRole('button', { name: boton }).count())) mal.push(`quien no tiene la edad no tiene «${boton}»`);
    await año.fill('1995');
    if (await cerrado()) mal.push('no deja seguir a un adulto');
    await seguir.click();
    await espera(page, 'Ver la hoja');
    await page.waitForTimeout(500);
    await page.reload();
    if (!(await espera(page, 'Ver la hoja').then(() => true, () => false))) mal.push('lo vuelve a pedir');
    mal.push(...errores);
    await context.close();
    return mal;
  },
  async 'el permiso nuevo se acepta sin señal, y quien no lo acepta se lleva lo suyo o lo borra'(b) {
    const mal = [];
    const seguir = (p) => p.getByRole('button', { name: 'Seguir', exact: true });
    const cerrado = (p) => seguir(p).evaluate((x) => x.getAttribute('aria-disabled') === 'true' || x.disabled);
    // Sin red y con el pase vencido: ni «Entrar» ni encierro. Al volver la señal, el permiso sube solo.
    const { context, page, foto } = await abrir(b, { mundo: { __PERMISO: 2, __SIN_RED: true, __VENCIDA: true } });
    await espera(page, 'Antes de seguir');
    for (const boton of ['Llevarte tus datos', 'Borrar mi cuenta']) if (!(await page.getByRole('button', { name: boton }).count())) mal.push(`quien no acepta no tiene «${boton}»`);
    await foto('permiso-nuevo');
    if (!(await cerrado(page))) mal.push('deja seguir sin aceptar');
    await page.getByRole('checkbox').click();
    await seguir(page).click();
    // Sin nada guardado y sin red, Hoy abre y lo dice.
    if (!(await espera(page, 'No pude traer tu día').then(() => true, () => false))) mal.push('sin señal no deja entrar aunque ya aceptó');
    const falta = () => page.evaluate(() => globalThis.__CUENTA().user_metadata.health_consent_version < 3);
    if (!(await falta())) mal.push('la prueba no quedó sin red');
    await page.evaluate(() => { globalThis.__SIN_RED = false; });
    for (let i = 0; i < 25 && (await falta()); i++) await page.waitForTimeout(1000);
    if (await falta()) mal.push('vuelve la señal y el permiso no sube');
    await context.close();
    // Una cuenta que ya existía con año de menor, aunque tuviera el permiso de quien lo cuida: no entra, y no pierde lo suyo.
    const menor = await abrir(b, { mundo: { __PERMISO: 2, __NACIO: 2011, __TUTOR: '2026-12-01T12:00:00Z' } });
    await espera(menor.page, 'Antes de seguir');
    await espera(menor.page, 'Por tu año, todavía no puedes usar Rolar.');
    if (await menor.page.getByRole('checkbox').count()) mal.push('a un menor todavía le pide aceptar algo');
    if (!(await cerrado(menor.page))) mal.push('un menor entra');
    for (const boton of ['Llevarte tus datos', 'Borrar mi cuenta']) if (!(await menor.page.getByRole('button', { name: boton }).count())) mal.push(`un menor no tiene «${boton}»`);
    await menor.foto('menor');
    await menor.context.close();
    return mal;
  },
  async 'si cuentas algo grave, sin señal también, dice a quién llamar y ese día no propone entreno'(b) {
    const mal = [];
    for (const [dices, sale] of [['Me duele mucho el pecho, se me duerme el brazo izquierdo y me falta el aire', 'Llamar al 911'], ['Ya no quiero vivir', 'Llamar a la Línea de la Vida']]) {
      const { context, page, foto } = await abrir(b);
      await espera(page, 'Ver la hoja');
      await page.evaluate(() => { globalThis.__SIN_RED = true; });
      await toca(page, 'Cambiar el día');
      await page.getByPlaceholder(/Vengo desvelado/).last().fill(dices);
      await page.keyboard.press('Tab');
      const mandar = page.getByRole('button', { name: 'Listo', exact: true }).filter({ visible: true }).last();
      await mandar.click({ timeout: 10_000 }).catch(() => mal.push('no hay con qué mandarlo'));
      if (!(await espera(page, sale, 8000).then(() => true, () => false))) mal.push(`«${dices}» no dice «${sale}»`);
      await foto(`grave-${sale.length}`);
      await toca(page, 'Volver a Hoy').catch(() => mal.push('no deja volver'));
      if (!(await espera(page, 'A quién llamar', 8000).then(() => true, () => false))) mal.push('Hoy propone entrenar después de una señal de alarma');
      await context.close();
    }
    return mal;
  },
  async 'Hoy es corto: abajo solo mañana y cómo estás, y lo demás está en su lugar'(b) {
    const mal = [];
    const fuera = ['Tus rutinas', 'Técnica de la semana', 'Comida de hoy'];
    const hoy = await abrir(b);
    await espera(hoy.page, 'Ver la hoja');
    await espera(hoy.page, 'Cómo estás');
    if (!(await hoy.page.getByText('Mañana', { exact: true }).count())) mal.push('en Hoy falta «Mañana»');
    for (const que of fuera) if (await hoy.page.getByText(que, { exact: true }).filter({ visible: true }).count()) mal.push(`en Hoy sigue «${que}»`);
    await hoy.foto('hoy-corto');
    await toca(hoy.page, 'Mapa');
    if (!(await espera(hoy.page, 'Técnica de la semana').then(() => true, () => false))) mal.push('la técnica de la semana no está en Mapa');
    else {
      const caja = await hoy.page.getByText('Técnica de la semana').filter({ visible: true }).first().boundingBox();
      if (caja.y > 500) mal.push(`en Mapa, la técnica de la semana queda muy abajo (${Math.round(caja.y)})`);
    }
    await toca(hoy.page, 'Tú');
    for (const que of ['Tus rutinas', 'Comida de hoy']) if (!(await hoy.page.getByText(que, { exact: true }).filter({ visible: true }).first().waitFor({ timeout: 8000 }).then(() => true, () => false))) mal.push(`en Tú no está «${que}»`);
    mal.push(...hoy.errores);
    await hoy.context.close();
    // En campamento de torneo, la comida sí sale en Hoy, con su línea del pesaje.
    const torneo = await abrir(b, { mundo: { __TORNEO: 21 } });
    await espera(torneo.page, 'Cómo estás');
    if (!(await espera(torneo.page, 'Comida de hoy', 8000).then(() => true, () => false))) mal.push('en campamento no sale la comida en Hoy');
    else if (!/Te faltan/.test(await texto(torneo.page))) mal.push('en campamento falta la línea del pesaje');
    await torneo.context.close();
    return mal;
  },
  async 'lo que te duele se ve: tu Atleta lleva venda en Hoy y en la hoja, y en lo demás no'(b) {
    const mal = [];
    const { context, page, errores, foto } = await abrir(b, { mundo: { __DOLOR: ['knee'] } });
    await espera(page, 'Cambiar el día');
    await page.waitForTimeout(1500);
    const dice = (await atletas(page))[0];
    if (!/con la rodilla vendada$/.test(dice ?? '')) mal.push(`en Hoy, con la rodilla anotada, dice: «${dice}»`);
    await foto('con-venda');
    await toca(page, 'Ver la hoja');
    await espera(page, 'Salió como en la hoja');
    await page.waitForTimeout(1000);
    const hoja = (await atletas(page)).at(-1);
    if (!/vendada$/.test(hoja ?? '') || /calma/.test(hoja ?? '')) mal.push(`en la hoja dice: «${hoja}»`);
    await foto('hoja-con-venda');
    await page.goto(`${url}/jiu-jitsu`);
    await espera(page, 'Qué fue');
    for (const a of await atletas(page)) if (/vendad|calma/.test(a)) mal.push(`en jiu jitsu, que va fresco, dice: «${a}»`);
    mal.push(...errores);
    await context.close();
    return mal;
  },
  async 'si vienes cansado, tu Atleta se mueve con calma, y entrenando ya no'(b) {
    const mal = [];
    const { context, page, errores, foto } = await abrir(b);
    await espera(page, 'Ver la hoja');
    if (/calma/.test((await atletas(page))[0] ?? 'calma')) mal.push('un día normal ya sale cargado');
    await toca(page, 'Cambiar el día');
    await toca(page, 'Cansado');
    await page.getByRole('button', { name: 'Listo', exact: true }).filter({ visible: true }).last().click({ timeout: 10_000 });
    await espera(page, 'Ver la hoja');
    await page.waitForTimeout(1500);
    const dice = (await atletas(page))[0];
    if (!/se mueve con calma$/.test(dice ?? '')) mal.push(`cansado, en Hoy dice: «${dice}»`);
    await foto('cargado');
    await toca(page, 'Ver la hoja');
    await espera(page, 'Salió como en la hoja');
    // Mirar la hoja no es empezar: se empieza al tocarla.
    await empieza(page);
    await toca(page, 'Volver a Hoy');
    await espera(page, 'Entreno en curso');
    await page.waitForTimeout(800);
    for (const a of await atletas(page)) if (/calma/.test(a)) mal.push(`con el entreno en curso sigue cargado: «${a}»`);
    mal.push(...errores);
    await context.close();
    return mal;
  },
  async 'los lugares se mueven un momento, y quietos cuando deben'(b) {
    const mal = [];
    /** Cuánto de estos segundos hay algo moviéndose en el lugar. */
    const mueve = async (page, ms) => {
      let si = 0, todas = 0;
      for (const fin = Date.now() + ms; Date.now() < fin; todas++) {
        if (await page.evaluate(() => [...document.querySelectorAll('[aria-hidden="true"] svg')].some((e) => e.getBoundingClientRect().width > 0))) si++;
        await page.waitForTimeout(80);
      }
      return si / todas;
    };
    const { context, page, errores } = await abrir(b);
    await espera(page, 'Ver la hoja');
    const parte = await mueve(page, 11_000);
    if (!parte) mal.push('en el Sótano no se mueve nada');
    if (parte > 0.6) mal.push(`el lugar no descansa: se mueve ${Math.round(parte * 100)}% del tiempo`);
    await toca(page, 'Diario');
    await page.waitForTimeout(500);
    if (await mueve(page, 7000)) mal.push('sigue moviéndose con otra pantalla al frente');
    mal.push(...errores);
    await context.close();
    const quieto = await abrir(b, { pantalla: { reducedMotion: 'reduce' } });
    await espera(quieto.page, 'Ver la hoja');
    if (await mueve(quieto.page, 7000)) mal.push('con movimiento reducido, el lugar se mueve igual');
    await quieto.context.close();
    return mal;
  },
  async 'la escena se encoge al abrir la hoja, y nunca estorba'(b) {
    const mal = [];
    const esGrande = () => [...document.querySelectorAll('[aria-hidden="true"] img[alt^="Lugar:"]')].some((e) => e.getBoundingClientRect().width > 110);
    // Dura medio segundo: se anota desde adentro, cuadro por cuadro, cuánto llegó a medir.
    const abre = async (page) => {
      await espera(page, 'Ver la hoja');
      await page.evaluate(() => {
        globalThis.__GRANDE = 0;
        const mide = () => {
          for (const e of document.querySelectorAll('[aria-hidden="true"] img[alt^="Lugar:"]')) globalThis.__GRANDE = Math.max(globalThis.__GRANDE, e.getBoundingClientRect().width);
          // Y quién recibiría un toque sobre «Volver a Hoy» mientras tanto.
          const boton = document.querySelector('[aria-label="Volver a Hoy"]'), c = boton?.getBoundingClientRect();
          if (c?.width && !boton.contains(document.elementFromPoint(c.x + c.width / 2, c.y + c.height / 2))) globalThis.__TAPADO = true;
          requestAnimationFrame(mide);
        };
        mide();
      });
      await toca(page, 'Ver la hoja');
      await page.getByLabel('Volver a Hoy').waitFor();
    };
    const { context, page, errores } = await abrir(b);
    await abre(page);
    if (!(await page.waitForFunction(() => globalThis.__GRANDE > innerWidth * 0.9, null, { timeout: 3000 }).then(() => true, () => false))) mal.push('desde Hoy, la escena no empieza grande');
    if (await page.evaluate(() => globalThis.__TAPADO)) mal.push('la escena tapa «Volver a Hoy» mientras se encoge');
    // Enseguida, sin esperar: «Volver a Hoy» contesta.
    await page.getByLabel('Volver a Hoy').click({ timeout: 2000 });
    if (!(await page.getByLabel('Volver a Hoy').waitFor({ state: 'hidden', timeout: 5000 }).then(() => true, () => false))) mal.push('«Volver a Hoy» no contesta mientras se encoge');
    // Seguir un entreno ya empezado no la repite. Dos toques pegados en el mismo botón cuentan como uno: se espera.
    await page.waitForTimeout(900);
    await toca(page, 'Ver la hoja');
    await espera(page, 'Salió como en la hoja');
    await empieza(page);
    await toca(page, 'Volver a Hoy');
    await espera(page, 'Entreno en curso');
    await page.evaluate(() => { globalThis.__GRANDE = 0; });
    await page.getByText(/^(Seguir|Volver a la hoja|Seguir entreno)$/).filter({ visible: true }).last().click({ timeout: 5000 });
    await espera(page, 'Salió como en la hoja');
    await page.waitForTimeout(600);
    if (await page.evaluate(() => globalThis.__GRANDE)) mal.push('al seguir un entreno, la escena se vuelve a encoger');
    mal.push(...errores);
    await context.close();
    // Un ejercicio, tocado enseguida, abre su menú; y la escena no se queda encima.
    const otro = await abrir(b);
    await abre(otro.page);
    await otro.page.getByText('Press banca').filter({ visible: true }).last().click({ timeout: 3000 });
    if (!(await espera(otro.page, 'Cómo se sintió', 5000).then(() => true, () => false))) mal.push('un ejercicio tocado enseguida no abre su menú');
    await otro.page.waitForTimeout(800);
    if (await otro.page.evaluate(esGrande)) mal.push('la escena grande se queda encima');
    await otro.context.close();
    // Con menos movimiento, nada.
    const quieto = await abrir(b, { pantalla: { reducedMotion: 'reduce' } });
    await abre(quieto.page);
    await quieto.page.waitForTimeout(600);
    if (await quieto.page.evaluate(() => globalThis.__GRANDE)) mal.push('con movimiento reducido, la escena se mueve igual');
    await quieto.context.close();
    return mal;
  },
  async 'con la hoja abierta y una señal de alarma, tu Atleta descansa'(b) {
    const mal = [];
    const { context, page, errores, foto } = await abrir(b);
    await espera(page, 'Ver la hoja');
    await toca(page, 'Ver la hoja');
    await espera(page, 'Salió como en la hoja');
    await empieza(page);
    await toca(page, 'Volver a Hoy');
    await espera(page, 'Entreno en curso');
    await page.goto(`${url}/entrenador`);
    await page.getByPlaceholder(/Vengo desvelado/).last().fill('Me duele mucho el pecho y se me duerme el brazo');
    await page.keyboard.press('Tab');
    await page.getByRole('button', { name: 'Listo', exact: true }).filter({ visible: true }).last().click({ timeout: 10_000 });
    await espera(page, 'Llamar al 911');
    await page.goto(url);
    await espera(page, 'A quién llamar');
    await page.waitForTimeout(1000);
    const dibujo = (await atletas(page))[0];
    if (!/descansa/.test(dibujo ?? '')) mal.push(`sobre «A quién llamar» sale: «${dibujo}»`);
    if (/calma|vendad/.test(dibujo ?? '')) mal.push(`con una señal de alarma no va cargado ni con venda: «${dibujo}»`);
    if (mal.length) await foto('alarma-con-hoja');
    await context.close();
    return [...mal, ...errores];
  },
  async 'lo que cuentas con una señal grave no sale del teléfono, y quitar el aviso se pregunta'(b) {
    const { context, page } = await abrir(b);
    const mal = [];
    let acepta = false;
    const dice = [];
    page.on('dialog', (d) => { dice.push(d.message()); return (acepta ? d.accept() : d.dismiss()).catch(() => {}); });
    await espera(page, 'Ver la hoja');
    await toca(page, 'Cambiar el día');
    await page.getByPlaceholder(/Vengo desvelado/).last().fill('Me duele el pecho y se me duerme el brazo');
    await page.keyboard.press('Tab');
    await page.getByRole('button', { name: 'Listo', exact: true }).filter({ visible: true }).last().click();
    await espera(page, 'Llamar al 911');
    await toca(page, 'Me entendiste mal');
    await page.waitForTimeout(500);
    if (!dice.some((t) => t.includes('Quitar el aviso'))) mal.push('un toque de más quita el aviso sin preguntar');
    if (!(await texto(page)).includes('Llamar al 911')) mal.push('dijo que no, y el aviso se quitó');
    acepta = true;
    await toca(page, 'Me entendiste mal');
    await page.waitForTimeout(1500);
    if ((await texto(page)).includes('Llamar al 911')) mal.push('dijo que sí, y el aviso sigue');
    const salio = await page.evaluate(() => globalThis.__LLAMADAS ?? []);
    if (salio.includes('coach')) mal.push('el texto se mandó a la nube después de la señal');
    await context.close();
    return mal;
  },
  async 'te llevas tus datos en un archivo que trae lo que anotaste'(b) {
    const mal = [];
    const { context, page, errores, foto } = await abrir(b, { ruta: '/tu' });
    await toca(page, 'Llevarte tus datos');
    await espera(page, 'Armar archivo');
    await page.waitForTimeout(500);
    await foto('llevarte-tus-datos');
    const [baja] = await Promise.all([page.waitForEvent('download', { timeout: 15_000 }), toca(page, 'Armar archivo')]);
    const csv = fs.readFileSync(await baja.path(), 'utf8');
    const series = await page.evaluate(() => globalThis.__TABLAS.gym_sessions.flatMap((g) => g.gym_exercises).flatMap((e) => e.gym_sets).length);
    const enArchivo = csv.split('\r\n').filter((l) => /^[\d-]+,[\d:]+,Gym,/.test(l)).length;
    if (!series || enArchivo !== series) mal.push(`hay ${series} series y el archivo trae ${enArchivo}`);
    if (!/Jiu jitsu/.test(csv)) mal.push('no trae el jiu jitsu');
    if (/[0-9a-f]{8}-[0-9a-f]{4}-|undefined|\[object|prueba@/.test(csv)) mal.push('trae ids, tu correo o texto roto');
    mal.push(...errores);
    await context.close();
    return mal;
  },
  async 'actualizar la app, o volver a la de antes, no pierde nada'(b) {
    if (!op('antes')) return ['falta --antes: la app de la versión que está en los teléfonos'];
    const [vieja, nueva] = [path.resolve(op('antes')), path.resolve(op('app'))];
    const mal = [];
    // De ida (llega una actualización) y de vuelta (flujo «Volver»).
    await Promise.all([['al actualizar', vieja, nueva], ['al volver a la de antes', nueva, vieja]].map(async ([que, de, a]) => {
      let carpeta = de;
      const sitio = await servir(() => carpeta);
      const { context, page, errores, foto } = await abrir(b, { sitio });
      page.on('dialog', (d) => d.accept().catch(() => {}));
      const boton = (n) => page.getByRole('button', { name: n }).filter({ visible: true }).last().click({ timeout: 15_000 });
      await espera(page, 'Ver la hoja');
      // Sin señal: un entreno que se queda a medias, un jiu jitsu y una rutina. Nada de esto llegó a la nube.
      await context.addInitScript(() => { globalThis.__SIN_RED ??= true; });
      await page.goto(sitio);
      await toca(page, 'Ver la hoja');
      await espera(page, 'Salió como en la hoja');
      // La versión de antes puede no tener «Iniciar entreno»: ahí empezar era moverle algo.
      if (/Iniciar entreno/.test(await texto(page))) await empieza(page);
      else await mueve(page);
      await page.waitForTimeout(1000);
      await page.goto(`${sitio}/jiu-jitsu`);
      await page.getByLabel('Nota').last().fill('Clase de antes');
      await boton('Guardar');
      await page.waitForTimeout(1500);
      await page.goto(`${sitio}/rutinas/nueva`);
      await page.getByLabel('Nombre de la rutina').last().fill('Rutina de antes');
      await toca(page, '+ Agregar ejercicio');
      await page.getByRole('button', { name: /^Sentadilla/ }).first().click();
      await page.waitForTimeout(500);
      await boton('Guardar');
      await page.waitForTimeout(1500);
      if (errores.length) mal.push(`${que}, antes del cambio: ${errores.splice(0).join(' | ').slice(0, 200)}`);

      carpeta = a;
      await page.goto(`${sitio}/rutinas`);
      // Quien viene de una versión que no preguntaba el año lo contesta una vez, aunque no tenga señal.
      if (await page.getByText('Antes de seguir').first().waitFor({ timeout: 4000 }).then(() => true, () => false)) {
        await page.getByLabel('Año en que naciste').fill('1995');
        await boton('Seguir');
        await page.waitForTimeout(1500);
        await page.goto(`${sitio}/rutinas`);
      }
      if (!(await espera(page, 'Rutina de antes').then(() => true, () => false))) mal.push(`${que}, la rutina no está`);
      await page.goto(sitio);
      if (!(await page.getByText('Seguir', { exact: true }).or(page.getByLabel(/^Seguir/)).filter({ visible: true }).first().waitFor({ timeout: 15_000 }).then(() => true, () => false))) mal.push(`${que}, el entreno a medias no está`);
      for (const ruta of ['/diario', '/tu', '/atleta', '/comida', '/dolores']) {
        await page.goto(sitio + ruta);
        await page.waitForFunction(() => document.body.innerText.trim().length >= 20, null, { timeout: 15_000 }).catch(() => mal.push(`${que}, ${ruta} sale vacía`));
        await page.waitForTimeout(500);
      }
      // Vuelve la señal: lo que esperaba sube una vez.
      await page.evaluate(() => { globalThis.__SIN_RED = false; });
      const nube = () => page.evaluate(() => {
        const t = globalThis.__TABLAS;
        return t && { clase: t.bjj_sessions.filter((x) => String(x.note).includes('Clase de antes')).length, rutina: t.user_routines.flatMap((x) => x.templates).filter((x) => x?.name === 'Rutina de antes').length };
      });
      for (let i = 0; i < 40; i++) {
        const n = await nube();
        if (!n || (n.clase && n.rutina)) break;
        await page.evaluate(() => { for (const v of ['hidden', 'visible']) { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); } });
        await page.waitForTimeout(1000);
      }
      const n = await nube();
      // La versión de antes puede no enseñar sus tablas: ahí solo se revisa lo que se ve.
      if (n && (n.clase !== 1 || n.rutina !== 1)) mal.push(`${que}, a la nube llegó la clase ${n.clase} veces y la rutina ${n.rutina}`);
      if (errores.length) mal.push(`${que}: ${errores.join(' | ').slice(0, 300)}`);
      if (mal.length) await foto(`actualizar-${que.replace(/\W+/g, '-')}`);
      await context.close();
    }));
    return mal;
  },
  async 'una hoja que abriste y no hiciste no tapa el día siguiente'(b) {
    const { context, page, foto } = await abrir(b, { reloj: true });
    // Primero lo que ve la persona y luego el reloj: adelantarlo a media carga gastaba las esperas de la app antes de tiempo.
    await espera(page, 'Ver la hoja');
    await context.clock.runFor(8000);
    await toca(page, 'Ver la hoja');
    await espera(page, 'Salió como en la hoja');
    await context.clock.runFor(3000);
    await page.goBack();
    await context.clock.setSystemTime(new Date('2026-12-15T09:00:00'));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await context.clock.runFor(4000);
    const mal = [];
    await espera(page, /¿Lo hiciste ayer\?/).catch(() => mal.push('no pregunta por la de ayer'));
    await foto('se-quedo-abierta');
    if (/Seguir/.test(await texto(page))) mal.push('la barra sigue diciendo «Seguir»');
    await toca(page, 'No lo hice').catch(() => mal.push('no deja decir que no'));
    await context.clock.runFor(2000);
    await espera(page, 'Anotar jiu jitsu').catch(() => mal.push('después de contestar no sale el día de hoy'));
    await context.close();
    return mal;
  },
  // Tres veces, y cuenta la de en medio: una sola toma sube y baja al doble con lo que haga la computadora en ese momento.
  async 'con tres años de historia, sigue siendo rápida en un teléfono modesto'(b) {
    const tomas = {};
    const apunta = (que, ms) => (tomas[que] ??= []).push(ms);
    for (let i = 0; i < 3; i++) {
      const { context, page } = await abrir(b, { mundo: { __DIAS: 1100 }, cpu: 6 });
      const medir = async (que, toque, llega) => {
        const t0 = Date.now();
        await toca(page, toque);
        await espera(page, llega, 20_000);
        apunta(que, Date.now() - t0);
        return t0;
      };
      await espera(page, 'Ver la hoja', 60_000);
      await page.waitForTimeout(2500);
      await medir('abrir la hoja', 'Ver la hoja', 'Salió como en la hoja');
      await page.goBack();
      await page.waitForTimeout(1500);
      await medir('Diario', 'Diario', 'Tu cuerpo');
      await page.waitForTimeout(2500);
      await medir('Tu cuerpo', 'Tu cuerpo', /Cómo estás|Pierna/);
      await medir('Ejercicios', 'Ejercicios', /marcas|Press banca/);
      // Tú pinta primero lo que cabe en la pantalla y luego lo de abajo: se mide lo que ve quien la abre, y que lo demás no tarde.
      const t0 = await medir('Tú', 'Tú', 'Tu cinta');
      await espera(page, /Cómo entrenas/, 20_000);
      apunta('Tú, completa', Date.now() - t0);
      await context.close();
    }
    const mal = [];
    for (const [que, ms] of Object.entries(tomas)) {
      const medio = [...ms].sort((x, y) => x - y)[1];
      const limite = que === 'Tú, completa' ? 2 * LIMITE.pantalla : LIMITE.pantalla;
      console.log(`    ${que}: ${medio} ms (${ms.join(', ')})`);
      if (medio > limite) mal.push(`${que}: ${medio} ms (límite ${limite})`);
    }
    return mal;
  },
  async 'salir sin guardar una rutina sale, y no la tumba'(b) {
    const mal = [];
    const { context, page, errores, foto } = await abrir(b, { ruta: '/tu' });
    page.on('dialog', (d) => d.accept().catch(() => {}));
    await page.getByText('Tus rutinas', { exact: true }).filter({ visible: true }).last().click({ timeout: 15_000 });
    // Por el botón de la app y por el «atrás» del teléfono.
    for (const como of ['botón', 'atrás']) {
      await page.getByText('Desde cero').filter({ visible: true }).last().click({ timeout: 15_000 });
      await page.getByLabel('Nombre de la rutina').last().fill('Prueba');
      await page.waitForTimeout(400);
      if (como === 'botón') await page.getByLabel(/back$/).filter({ visible: true }).last().click();
      else await page.goBack({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(1200);
      if (errores.length) mal.push(`${como}: ${errores[0].slice(0, 120)}`);
      if (/rutinas\/nueva/.test(page.url())) mal.push(`${como}: se quedó en la rutina`);
      if (mal.length) { await foto('salir'); break; }
    }
    await context.close();
    return mal;
  },
  async 'tres minutos de toques al azar no la tumban'(b) {
    const mal = [];
    await Promise.all([1, 2, 3].map(async (semilla) => {
      const { context, page, errores, foto } = await abrir(b);
      let a = semilla * 7919;
      const r = () => ((a = (a * 48271) % 2147483647) / 2147483647);
      // Unas veces dice que sí a lo que se le pregunta y otras que no.
      page.on('dialog', (d) => (r() < 0.6 ? d.accept() : d.dismiss()).catch(() => {}));
      await page.waitForTimeout(4000);
      const fin = Date.now() + 60_000;
      let n = 0;
      const pasos = [];
      let atras = -99;
      while (Date.now() < fin && n < 600) {
        n++;
        // «Atrás» desde la primera pantalla saca al navegador de la app, y un toque puede caer a medio cambio: se espera y se sigue.
        // Si se recarga sin haber vuelto atrás, es de la app y cuenta como falla.
        const enCambio = (e) => {
          if (!/context was destroyed|navigation/i.test(e.message)) throw e;
          if (n - atras > 5) errores.push('la app se recargó sola');
          return page.waitForLoadState('load').then(() => '(cambio de página)');
        };
        const toco = await page.evaluate(([x, y]) => {
          // De vez en cuando escribe lo que nadie espera en un campo.
          const campos = [...document.querySelectorAll('input, textarea')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && q.bottom > 0 && q.top < innerHeight && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); });
          if (campos.length && y < 0.15) {
            const e = campos[Math.floor(x * campos.length)];
            const raro = ['', '0', '-5', '999999', '22,5', 'abc', 'press banca 3x8 60', '1e9', ' ', '12.345.6'];
            const v = raro[Math.floor(x * 997) % raro.length];
            Object.getOwnPropertyDescriptor(e.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set.call(e, v);
            e.dispatchEvent(new Event('input', { bubbles: true }));
            return `escribe «${v}» en ${e.ariaLabel || e.placeholder}`;
          }
          const v = [...document.querySelectorAll('[role=button], button, a, [role=switch], [role=tab], [role=radio], [role=checkbox]')].filter((e) => {
            const q = e.getBoundingClientRect();
            return q.width && q.bottom > 0 && q.top < innerHeight && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !/Borrar (mi|tu) cuenta|Cerrar sesión|Salir de|Descargar|Compartir/i.test(e.innerText + (e.ariaLabel ?? ''));
          });
          const e = v[Math.floor(x * v.length)];
          if (!e) return null;
          e.click();
          return (e.ariaLabel || e.innerText || '').slice(0, 30);
        }, [r(), r()]).catch(enCambio);
        pasos.push(toco);
        await page.waitForTimeout(90);
        if (r() < 0.06 || toco === null) { atras = n; await page.goBack({ timeout: 3000 }).catch(() => {}); }
        // Se va y vuelve la señal, o se entra directo a otra pantalla (un aviso, un enlace).
        const azar = r();
        if (azar < 0.03) await page.evaluate((v) => { globalThis.__SIN_RED = v; }, r() < 0.5).catch(() => {});
        else if (azar < 0.06) {
          const ruta = PANTALLAS[Math.floor(r() * PANTALLAS.length)];
          pasos.push(`entra a ${ruta}`);
          atras = n;
          await page.goto(url + ruta).catch(() => {});
          await page.waitForTimeout(1200);
        }
        const t = await texto(page).catch(() => 'x'.repeat(30));
        if (errores.length || /Algo falló|undefined|NaN|\[object|Infinity/.test(t)) {
          await foto(`azar-${semilla}`);
          mal.push(`semilla ${semilla}, toque ${n}: ${errores[0] ?? t.match(/.{0,40}(Algo falló|undefined|NaN|\[object|Infinity).{0,40}/)?.[0]} | últimos: ${pasos.slice(-6).join(' › ')}`);
          break;
        }
        if (page.url() === 'about:blank') await page.goto(url);
      }
      console.log(`    semilla ${semilla}: ${n} toques`);
      await context.close();
    }));
    return mal;
  },
};

const browser = await chromium.launch({ args: ['--enable-features=SharedArrayBuffer'] });
let mal = 0;
// Lo que mide tiempos va solo, para que las demás no le quiten procesador.
// Actualizar necesita las dos versiones: sin --antes no corre, y lo dice.
if (!op('antes') && !op('solo')) console.log('· actualizar la app: sin revisar (falta --antes)');
const lista = Object.entries(pruebas).filter(([n]) => (op('antes') || op('solo')) || !n.startsWith('actualizar')).filter(([n]) => !op('solo') || n.includes(op('solo')))
  .filter(([n]) => !op('menos') || !n.includes(op('menos')));
if (!lista.length) throw new Error('ninguna prueba se llama así');
const correr = async ([nombre, f]) => {
  let r;
  try { r = await f(browser); } catch (e) {
    // Con la línea del robot donde se atoró: «no encontró el botón» sin decir cuál no sirve.
    r = [`${e.message.split('\n')[0]} ${e.message.match(/waiting for .*/)?.[0].slice(0, 140) ?? ''} (robot.mjs:${e.stack?.match(/robot\.mjs:(\d+)/)?.[1] ?? '?'})`];
  }
  console.log(`${r.length ? '✗' : '✓'} ${nombre}`);
  for (const x of r) console.log(`    ${x}`);
  if (r.length) { mal++; if (process.env.GITHUB_ACTIONS) console.log(`::error::${nombre}`); }
};
const mide = ([n]) => /rápida/.test(n);
// De una en una por procesador: todas de golpe abrían unas veinte apps a la vez, y en una máquina justa ninguna alcanzaba a
// pintar antes de que se acabara la espera (dos veces tumbó una entrega sana, cada vez con otra prueba).
const fila = lista.filter((x) => !mide(x));
await Promise.all(Array.from({ length: os.availableParallelism() }, async () => { while (fila.length) await correr(fila.shift()); }));
for (const x of lista.filter(mide)) await correr(x);
await browser.close();
process.exit(mal ? 1 : 0);
