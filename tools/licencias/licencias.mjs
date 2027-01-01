// Las licencias de lo que de verdad va en la app, para la pantalla «Licencias» (Tú > Licencias). La OFL, la MIT, la BSD y la
// Apache piden que su aviso viaje con la app, no solo en el repo (docs/research/leyes.md).
//   node tools/licencias/licencias.mjs            arma apps/mobile/src/lib/licencias.json (tarda como un minuto)
//   node tools/licencias/licencias.mjs --revisar  solo dice si quedó viejo respecto a package-lock.json
// «Lo que va en la app» sale de armar el paquete de Android y leer su mapa, más los módulos nativos que se enlazan. Las
// herramientas (Metro, Babel, el CLI de Expo) no viajan con ella y no salen. Las bibliotecas de Android que baja Gradle no
// están en npm: esas no se ven desde aquí.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
export const DATOS = 'apps/mobile/src/lib/licencias.json';
const APP = 'apps/mobile';

/** Las letras: no son paquetes, o su licencia no es la del paquete que las trae. */
export const LETRAS = [
  { nombre: 'Archivo', version: '', archivo: 'apps/mobile/assets/fonts/OFL.txt' },
  { nombre: 'Inter', version: '', archivo: 'node_modules/@expo-google-fonts/inter/LICENSE_FONT' },
];

/** Lo copiado dentro de otro paquete que no trae su aviso. El texto es la MIT de siempre; el aviso, el de su repo. */
const COPIADOS = [
  // https://raw.githubusercontent.com/react-navigation/react-navigation/main/packages/core/LICENSE, leído el 27-dic-2026.
  { ruta: 'node_modules/expo-router', dir: 'node_modules/expo-router/build/react-navigation/', nombre: 'react-navigation, dentro de expo-router', licencia: 'MIT', aviso: 'Copyright (c) 2017 React Navigation Contributors' },
];

/** Los renglones de «Copyright …» de arriba de una licencia, y el resto tal cual. */
export function partir(texto) {
  const lineas = texto.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '').trim().split('\n').map((l) => l.trimEnd());
  // La Apache no lleva aviso arriba: su «Copyright [yyyy]» del final es el ejemplo.
  const esAviso = (l) => /^\s*(?:portions )?copyright\s*(?:\(c\)|©|\d|:|[A-Z])/i.test(l) && !/copyright (?:license|notice|owner|holder)/i.test(l) && !/\[yyyy\]/.test(l);
  const aviso = [];
  const resto = [];
  lineas.forEach((l, i) => (esAviso(l) && (i < 30 || /^\s*copyright \d{4}/i.test(l)) ? aviso.push(l.trim()) : resto.push(l)));
  return { aviso: aviso.join('\n'), texto: resto.join('\n').replace(/\n{3,}/g, '\n\n').trim() };
}

/** Dos textos son el mismo si solo cambian los renglones, las comillas o el título de arriba. */
export const huella = (texto) =>
  texto.replace(/^\s*(?:the )?(?:mit|isc|bsd[\w -]*) licen[sc]e(?: \(.*?\))?\s*$/gim, '').replace(/[“”"'`*#]/g, '').replace(/http:/g, 'https:').replace(/\s+/g, ' ').trim().toLowerCase();

const nombreDe = (ruta) => ruta.replace(/.*node_modules\//, '');

/** Qué quedó viejo. `lock` y `app` son package-lock.json y apps/mobile/package.json, ya leídos. */
export function viejas(datos, lock, app) {
  const mal = [];
  const directas = Object.keys(app.dependencies).filter((n) => !n.startsWith('@rolar/')).sort();
  if (JSON.stringify(directas) !== JSON.stringify(datos.directas)) mal.push('cambiaron los paquetes de apps/mobile/package.json');
  for (const p of datos.paquetes) {
    const hoy = lock.packages[p.ruta]?.version;
    if (hoy !== p.version) mal.push(`${p.nombre}: la lista dice ${p.version} y package-lock.json ${hoy ?? 'ya no lo trae'}`);
  }
  return mal;
}

const leerJson = (f) => JSON.parse(fs.readFileSync(path.join(RAIZ, f), 'utf8'));
const buscar = (ruta) => {
  const dir = path.join(RAIZ, ruta);
  const archivos = fs.readdirSync(dir).filter((f) => /^(licen[sc]e|copying)(?!_font)/i.test(f) && fs.statSync(path.join(dir, f)).isFile()).sort();
  return archivos.length ? fs.readFileSync(path.join(dir, archivos[0]), 'utf8') : null;
};
const notice = (ruta) => {
  const f = fs.readdirSync(path.join(RAIZ, ruta)).find((x) => /^notice/i.test(x));
  return f ? fs.readFileSync(path.join(RAIZ, ruta, f), 'utf8').trim() : '';
};
/** Lo de otros que un paquete trae copiado adentro, con su propia licencia (bzip2 en expo-updates). */
const adentro = (ruta, codigo) =>
  fs.readdirSync(path.join(RAIZ, ruta), { recursive: true })
    .filter((f) => /[\\/](licen[sc]e|copying)(\.\w+)?$/i.test(f) && !/(^|[\\/])node_modules[\\/]/.test(f))
    .map((f) => ({ archivo: `${ruta}/${f}`, nombre: path.basename(path.dirname(f)) }))
    // Lo que es de JavaScript y no entró al paquete no va en la app.
    .filter(({ archivo }) => {
      const dir = path.dirname(archivo);
      const deJs = fs.readdirSync(path.join(RAIZ, dir), { recursive: true }).some((f) => /\.[cm]?js$/.test(f));
      return !deJs || codigo.some((c) => c.startsWith(`${dir}/`));
    })
    .sort((a, b) => a.archivo.localeCompare(b.archivo, 'en'));
const cualEs = (t) => (/apache license/i.test(t) ? 'Apache-2.0' : /redistribution and use in source/i.test(t) ? 'BSD' : /permission is hereby granted, free of charge/i.test(t) ? 'MIT' : 'Propia');
const repoDe = (pkg) => {
  const url = typeof pkg.repository === 'string' ? pkg.repository : (pkg.repository?.url ?? '');
  return url.replace(/^(git\+|github:)/, '').replace(/^(https?|git|ssh):\/\/(git@)?(github\.com\/)?/, '').replace(/^git@github\.com:/, '').replace(/\.git$/, '').toLowerCase();
};

function enLaApp() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'licencias-'));
  try {
    // Con una nube inventada: aquí solo importa qué archivos entran.
    const env = { ...process.env, ROLAR_DOBLES: '', EXPO_PUBLIC_SUPABASE_URL: 'https://prueba.supabase.co', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_prueba' };
    const correr = (cmd, args) => execFileSync(cmd, args, { cwd: path.join(RAIZ, APP), env, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
    correr('npx', ['expo', 'export', '--platform', 'android', '--source-maps', '--output-dir', tmp]);
    const mapa = fs.readdirSync(tmp, { recursive: true }).find((f) => f.endsWith('.map'));
    const rutas = new Set();
    const codigo = JSON.parse(fs.readFileSync(path.join(tmp, mapa), 'utf8')).sources.map((s) => s.replace(/^\//, ''));
    for (const s of codigo) {
      const m = /^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(s);
      if (m) rutas.add(m[1]);
    }
    const cli = path.join(RAIZ, 'node_modules/expo-modules-autolinking/bin/expo-modules-autolinking.js');
    const expo = JSON.parse(correr('node', [cli, 'resolve', '--platform', 'android', '--json'])).modules;
    for (const m of expo) rutas.add(path.relative(RAIZ, m.projects[0].sourceDir).replace(/(node_modules\/(?:@[^/]+\/)?[^/]+)\/.*/, '$1'));
    const rn = JSON.parse(correr('node', [cli, 'react-native-config', '--platform', 'android', '--json'])).dependencies;
    for (const d of Object.values(rn)) rutas.add(path.relative(RAIZ, d.root));
    return { rutas: [...rutas].filter((r) => !/node_modules\/@rolar\//.test(r)).sort(), codigo };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/** La lista entera. `rutas`: carpetas de node_modules que van en la app; `codigo`: cada archivo de JavaScript que entró. */
export function armar({ rutas, codigo }) {
  const lock = leerJson('package-lock.json');
  const textos = [];
  const cual = new Map();
  const poner = (texto) => {
    const k = huella(texto);
    if (!cual.has(k)) cual.set(k, textos.push(texto) - 1);
    return cual.get(k);
  };
  // Hay paquetes que no traen el archivo porque está en la raíz de su repo: vale el de un hermano del mismo repo.
  const hermanos = new Map();
  const todas = Object.keys(lock.packages).filter((k) => k.includes('node_modules/') && fs.existsSync(path.join(RAIZ, k, 'package.json')));
  for (const k of todas) {
    const repo = repoDe(leerJson(`${k}/package.json`));
    if (repo && !hermanos.has(repo) && buscar(k)) hermanos.set(repo, k);
  }
  const letras = LETRAS.map((l) => {
    const { aviso, texto } = partir(fs.readFileSync(path.join(RAIZ, l.archivo), 'utf8'));
    return { nombre: l.nombre, licencia: 'OFL-1.1', aviso, texto: poner(texto) };
  });
  const paquetes = rutas.map((ruta) => {
    const pkg = leerJson(`${ruta}/package.json`);
    const entrada = lock.packages[ruta];
    if (!entrada) throw new Error(`${ruta}: no está en package-lock.json`);
    const licencia = entrada.license ?? pkg.license;
    const crudo = buscar(ruta) ?? (hermanos.has(repoDe(pkg)) ? buscar(hermanos.get(repoDe(pkg))) : null);
    if (!crudo) {
      // Ni él ni su repo la traen: el texto normal de su licencia y quién dice ser su autor.
      const autor = typeof pkg.author === 'string' ? pkg.author.replace(/\s*[<(].*/, '') : pkg.author?.name;
      return { ruta, nombre: nombreDe(ruta), version: entrada.version, licencia, aviso: `No trae aviso propio.${autor ? ` Su autor, según el paquete: ${autor}.` : ''}`, texto: null };
    }
    const { aviso, texto } = partir(crudo);
    return { ruta, nombre: nombreDe(ruta), version: entrada.version, licencia, aviso: [aviso, notice(ruta)].filter(Boolean).join('\n\n'), texto: poner(texto) };
  });
  for (const ruta of rutas) {
    for (const { archivo, nombre } of adentro(ruta, codigo)) {
      const crudo = fs.readFileSync(path.join(RAIZ, archivo), 'utf8');
      const { aviso, texto } = partir(crudo);
      const padre = nombreDe(ruta);
      paquetes.push({ ruta, nombre: nombre === 'android' ? `${padre}, su parte de Android` : `${nombre}, dentro de ${padre}`, version: lock.packages[ruta].version, licencia: cualEs(crudo), aviso, texto: poner(texto) });
    }
  }
  for (const { dir, ...c } of COPIADOS) if (codigo.some((f) => f.startsWith(dir))) paquetes.push({ ...c, version: lock.packages[c.ruta].version, texto: null });
  for (const p of paquetes) {
    if (p.texto !== null) continue;
    const otro = paquetes.find((x) => x.texto !== null && x.licencia === p.licencia);
    if (!otro) throw new Error(`${p.nombre}: no trae su licencia y nadie más usa ${p.licencia}`);
    p.texto = otro.texto;
  }
  const directas = Object.keys(leerJson(`${APP}/package.json`).dependencies).filter((n) => !n.startsWith('@rolar/')).sort();
  paquetes.sort((a, b) => a.nombre.localeCompare(b.nombre, 'en') || a.ruta.localeCompare(b.ruta, 'en'));
  return { directas, letras, paquetes, textos };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--revisar')) {
    const mal = viejas(leerJson(DATOS), leerJson('package-lock.json'), leerJson(`${APP}/package.json`));
    for (const m of mal) console.log(m);
    if (mal.length) console.log('Corre `node tools/licencias/licencias.mjs`.');
    process.exit(mal.length ? 1 : 0);
  }
  const datos = armar(enLaApp());
  const junto = (lista) => lista.map((x) => `    ${JSON.stringify(x)}`).join(',\n');
  fs.writeFileSync(
    path.join(RAIZ, DATOS),
    `{\n  "directas": ${JSON.stringify(datos.directas)},\n  "letras": [\n${junto(datos.letras)}\n  ],\n  "paquetes": [\n${junto(datos.paquetes)}\n  ],\n  "textos": [\n${junto(datos.textos)}\n  ]\n}\n`,
  );
  console.log(`${datos.paquetes.length} paquetes, ${datos.textos.length} textos, ${Math.round(fs.statSync(path.join(RAIZ, DATOS)).size / 1024)} KB.`);
}
