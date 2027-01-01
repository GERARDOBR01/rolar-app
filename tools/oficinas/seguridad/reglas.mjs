// Las reglas de la oficina de seguridad. Cada una existe por un ataque o un descuido concreto; docs/oficinas/seguridad.md
// las explica, y reglas.test.mjs rompe cada una a propósito para comprobar que se da cuenta.
// Los ataques contra la base (leer lo ajeno, llenar lo de todos) no están aquí: son pruebas de verdad contra un Postgres, en
// packages/nube/src/ataques.test.ts, y la regla «ataques» cuida que nadie las quite.
import { execFile } from 'node:child_process';
import { createHash, createPublicKey } from 'node:crypto';
import path from 'node:path';

import { aviso, diasPara, falla, git, RAIZ, sinRevisar } from '../oficina.mjs';
import { BLOQUEADOS, CON_SCRIPT, CORREOS, CORREOS_AJENOS, DESTINOS, FECHAS, PAQUETES, PAQUETES_EAS, PERMISOS, TELEFONOS } from './aceptado.mjs';
import { pasos, trabajos } from './flujos.mjs';
import { reglasDeLaNube } from './nube.mjs';
import { reglasDeOficinas } from './oficinas.mjs';

const TEXTO = /\.(tsx?|[cm]?jsx?|json|ya?ml|sql|md|html|css|sh|toml|txt|svg|example|py|pem)$|^[^.]+$/;
const CODIGO_APP = /^apps\/mobile\/src\/.*\.tsx?$/;
const esPrueba = (f) => /\.test\.\w+$/.test(f);
const FLUJOS = /^\.github\/workflows\/.*\.ya?ml$/;
/** Los dos candados de paquetes: el de la app con sus herramientas, y el de la que publica a los teléfonos. */
const LOCKS = ['package-lock.json', 'tools/eas/package-lock.json'];
/** Instalar paquetes, y también correr uno que no está: npx, npm exec y los de otros gestores. */
const INSTALA = /\bnpm\s+(?:-\S+\s+(?:[^-\s]\S*\s+)??)*?(?:ci|i|in|ins|install|add|clean-install|install-clean|ic|isntall|rebuild|rb)\b|\b(?:pnpm|yarn|bun)\b/;
/** Un secreto de verdad: el token del flujo lo pone GitHub y el id del proyecto es público. */
const SECRETO = /\$\{\{(?:(?!\}\})[\s\S])*\bsecrets\b(?!\.(?:GITHUB_TOKEN|SUPABASE_PROJECT_REF)\b)|^\s*secrets:/im;
const BAJA = new RegExp(`\\bnpx\\b|\\bbunx\\b|\\bnpm\\s+(?:-\\S+\\s+(?:[^-\\s]\\S*\\s+)??)*?(?:exec|x|init|create)\\b|${INSTALA.source}`);
const linea = (s, i) => s.slice(0, i).split('\n').length;

const SECRETOS = {
  'llave privada': /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/,
  'llave secreta de Supabase': /\bsb_secret_\w{10,}|\bsbp_[0-9a-f]{30,}/,
  // Una sesión o una llave con rol, no los «eyJ» cortos de las pruebas.
  'token firmado (JWT)': /\beyJ[\w-]{15,}\.eyJ[\w-]{15,}\.[\w-]{15,}/,
  'token de GitHub': /\bgh[pousr]_\w{30,}|\bgithub_pat_\w{30,}/,
  'llave de Google': /\bAIza[\w-]{35}\b/,
  'llave de AWS': /\bAKIA[0-9A-Z]{16}\b/,
  'llave de IA': /\bsk-[\w-]{30,}/,
  'contraseña en una dirección': /\bpostgres(?:ql)?:\/\/[^\s:/]+:[^\s@$<{]{6,}@/,
};

export const reglasDelRepo = [
  {
    id: 'secretos',
    que: 'ninguna llave privada en el repo, que es público',
    donde: 'repo',
    revisar(ctx) {
      const h = [];
      for (const f of ctx.archivos(TEXTO)) {
        const s = ctx.leer(f);
        for (const [que, re] of Object.entries(SECRETOS)) {
          const m = re.exec(s);
          // Nunca se imprime lo que se encontró.
          if (m) h.push(falla(`${que} en ${f}:${linea(s, m.index)}. Cámbiala ya: borrarla del archivo no la quita de la historia.`));
        }
      }
      for (const f of ctx.archivos(/(^|\/)\.env(\.|$)/)) if (!f.endsWith('.env.example')) h.push(falla(`${f} no debe subirse`));
      return h;
    },
  },
  {
    id: 'personal',
    que: 'nada de una persona en el repo: correos, teléfonos, audios ni bases',
    donde: 'repo',
    revisar(ctx) {
      const h = [];
      for (const f of ctx.archivos(/\.(m4a|ogg|mp3|wav|webm|aac|flac|jks|p12|p8|key|sqlite3?|db|csv|rolar|apk|aab)$/i)) h.push(falla(`${f}: ese tipo de archivo no va en un repo público`));
      for (const f of ctx.archivos(TEXTO)) {
        if (LOCKS.includes(f)) continue;
        const s = ctx.leer(f);
        const ajenos = Object.hasOwn(CORREOS_AJENOS, f) ? CORREOS_AJENOS[f].correos : [];
        for (const m of s.matchAll(/[\w.%+-]+@[a-z\d-]+(?:\.[a-z\d-]+)*\.[a-z]{2,}\b/gi)) if (!CORREOS.test(m[0]) && !ajenos.includes(createHash('sha256').update(m[0].toLowerCase()).digest('hex').slice(0, 16))) h.push(falla(`un correo en ${f}:${linea(s, m.index)}`));
        for (const m of s.matchAll(/(?<![\d.,-])(?:\+?52[ -]?)?\(?\d{2,3}\)?[ -]\d{3,4}[ -]\d{4}(?![\d.,-])/g)) if (!/\.(svg|json)$/.test(f) && !TELEFONOS.test(m[0])) h.push(falla(`algo que parece un teléfono en ${f}:${linea(s, m.index)}`));
      }
      return h;
    },
  },
  {
    id: 'autores',
    que: 'los commits no enseñan el correo personal de quien los hizo',
    donde: 'repo',
    revisar: () => evaluarAutores(git('log', '--format=%ae%n%ce').split('\n')),
  },
  {
    id: 'flujos',
    que: 'los flujos de GitHub no sueltan secretos ni corren lo que escriba un extraño',
    donde: 'repo',
    revisar(ctx) {
      const h = [];
      for (const f of ctx.archivos(FLUJOS)) {
        const s = ctx.leer(f);
        if (!/^permissions:/m.test(s) && !/^ {4}permissions:/m.test(s)) h.push(falla(`${f}: no dice sus permisos`));
        if (/permissions:\s*write-all/.test(s)) h.push(falla(`${f}: permiso para todo`));
        if (/^\s*(pull_request_target|workflow_run|issue_comment):/m.test(s)) h.push(falla(`${f}: lo puede disparar un extraño con nuestros secretos a la mano`));
        const lista = pasos(s);
        // Sin esto, checkout deja el token del repo en .git/config y cualquier paquete que corra después puede subir código con él.
        for (const p of pasos(s.replace(/(^|\s)#.*$/gm, ''))) if (/actions\/checkout@/.test(p) && !/^\s*persist-credentials:\s*false\s*$/m.test(p)) h.push(falla(`${f}: checkout sin «persist-credentials: false»`));
        // Lo que publica solo se abre desde main: si no, cualquier rama podría cambiar un flujo y llevárselo.
        const lineas = trabajos(s);
        if (!lineas) h.push(falla(`${f}: no se entienden sus trabajos; van con dos espacios y sin comillas`));
        for (const t of lineas ?? []) if (SECRETO.test(t.texto) && !/^ {4}environment:(?: publicar|\n {6}name: publicar)$/m.test(t.texto)) h.push(falla(`${f}: «${t.nombre}» usa secretos sin «environment: publicar»`));
        const fuera = lista.reduce((t, p) => t.replace(p, ''), s);
        if (/\$\{\{\s*secrets\.(?!SUPABASE_PROJECT_REF)/.test(fuera.replace(/^\s*#.*$/gm, ''))) h.push(falla(`${f}: un secreto a la vista de todo el flujo; va solo en el paso que lo usa`));
        for (const p of lista) {
          const run = /\brun:\s*(\|?[\s\S]*)/.exec(p)?.[1] ?? '';
          if (/\$\{\{[^}]*(github\.(event\.|head_ref)|inputs\.)/.test(run)) h.push(falla(`${f}: un texto de fuera se pega dentro de un comando; pásalo por env`));
          if (/secrets\./.test(p) && /npm (ci|install)\b|npx expo prebuild/.test(run)) h.push(falla(`${f}: npm instala código de otros con un secreto a la vista`));
          if (/actions\/upload-artifact/.test(p) && /\.(apk|aab|rolar)\b/.test(p)) h.push(falla(`${f}: sube un APK, AAB o respaldo como artefacto, y esos los baja cualquiera`));
        }
      }
      return h;
    },
  },
  {
    id: 'acciones-fijas',
    que: 'lo que corre en GitHub y en la nube está fijo: nadie lo cambia por fuera',
    donde: 'repo',
    revisar(ctx) {
      const h = [];
      for (const f of ctx.archivos(FLUJOS)) {
        const s = ctx.leer(f);
        for (const m of s.matchAll(/uses:\s*(\S+)/g)) if (!m[1].startsWith('./') && !/@[0-9a-f]{40}$/.test(m[1])) h.push(falla(`${f}:${linea(s, m.index)}: ${m[1]} va con su SHA de 40`));
        for (const m of s.matchAll(/npx -y (\S+)/g)) if (!/@\d+\.\d+\.\d+$/.test(m[1])) h.push(falla(`${f}: ${m[1]} va con su versión exacta`));
        // La versión exacta fija ese paquete y no los cientos que trae: nada se baja junto a un secreto (sin terminal, npx ni pregunta). Lo que
        // publica va instalado antes y sellado (tools/eas), sin correr lo que sus paquetes traigan para instalarse.
        for (const p of pasos(s.replace(/(^|\s)#.*$/gm, '').replace(/\\\n\s*/g, ' '))) {
          if (/\bsecrets\b/.test(p) && BAJA.test(p)) h.push(falla(`${f}: se bajan paquetes con un secreto a la vista`));
          if (/tools\/eas/.test(p) && INSTALA.test(p) && !/^\s*(?:- )?run: npm ci --ignore-scripts(?![^\n]*ignore-scripts=)(?= |$)[^\n;&|]*$/m.test(p)) h.push(falla(`${f}: tools/eas se instala solo con «npm ci --ignore-scripts»`));
        }
        if (/version:\s*latest\b/.test(s)) h.push(falla(`${f}: «latest» cambia sin avisar`));
      }
      if (!ctx.existe('.github/dependabot.yml')) h.push(falla('sin dependabot.yml nadie avisa cuando una acción fija tiene un arreglo'));
      return h;
    },
  },
  {
    id: 'paquetes',
    que: 'los paquetes vienen de npm, con su sello, y solo corren al instalarse los que conocemos',
    donde: 'repo',
    revisar(ctx) {
      const h = [];
      for (const f of LOCKS) for (const [k, v] of Object.entries(JSON.parse(ctx.leer(f)).packages)) {
        const nombre = k.split('node_modules/').at(-1);
        if (v.link || !k.includes('node_modules/')) continue;
        if (!v.resolved?.startsWith('https://registry.npmjs.org/')) h.push(falla(`${nombre} no viene de npm`));
        if (!v.integrity?.startsWith('sha512-')) h.push(falla(`${nombre} no trae sello sha512`));
        // Los de tools/eas se instalan sin correr nada: lo cuida «acciones-fijas».
        if (f === 'package-lock.json' && v.hasInstallScript && !(nombre in CON_SCRIPT)) h.push(falla(`${nombre} corre código al instalarse: míralo y, si está bien, va en aceptado.mjs`));
      }
      return h;
    },
  },
  {
    id: 'vulnerabilidades',
    que: 'ninguna vulnerabilidad conocida sin revisar en lo que lleva la app ni en las herramientas',
    donde: 'internet',
    async revisar(ctx) {
      const [app, eas] = await Promise.all(LOCKS.map(async (f) => {
        const cwd = path.join(RAIZ, path.dirname(f));
        const crudo = await new Promise((ok) => execFile('npm', AUDIT, { cwd, maxBuffer: 1 << 26, timeout: 90_000 }, (_e, out) => ok(out)));
        let r;
        try {
          r = JSON.parse(crudo);
        } catch {
          r = {};
        }
        if (!r.vulnerabilities) throw sinRevisar('npm audit no respondió');
        return r;
      }));
      return [...evaluarAudit(app, ctx), ...evaluarEas(eas, ctx.hoy)];
    },
  },
  {
    id: 'sesion',
    que: 'la app no abre sesiones que lleguen en un enlace, ni páginas o código de fuera',
    donde: 'repo',
    revisar(ctx) {
      const h = [];
      const cliente = ctx.leer('apps/mobile/src/lib/supabase.ts');
      if (!/flowType:\s*'pkce'/.test(cliente)) h.push(falla('supabase.ts: sin PKCE, el enlace del correo sirve en cualquier teléfono'));
      if (!/detectSessionInUrl:\s*false/.test(cliente)) h.push(falla('supabase.ts: detectSessionInUrl debe estar apagado'));
      if (cliente.indexOf("'./webcrypto'") < 0) h.push(falla('supabase.ts: sin webcrypto, el secreto de PKCE sale de Math.random'));
      const NO = { setSession: /\.auth\.setSession\(/, WebView: /react-native-webview|<WebView/, 'código armado con texto': /\beval\(|new Function\(|dangerouslySetInnerHTML/, 'http sin cifrar': /['"`]http:\/\/(?!localhost|127\.)/ };
      for (const f of ctx.archivos(CODIGO_APP)) if (!esPrueba(f)) for (const [que, re] of Object.entries(NO)) if (re.test(ctx.leer(f))) h.push(falla(`${f}: ${que}`));
      return h;
    },
  },
  {
    id: 'telefono',
    que: 'la app pide solo los permisos que explica, y sus datos no salen en la copia de Android',
    donde: 'repo',
    revisar(ctx) {
      const { android = {}, plugins = [] } = JSON.parse(ctx.leer('apps/mobile/app.json')).expo;
      const h = [];
      if (android.allowBackup !== false) h.push(falla('allowBackup debe ser false: la sesión y tus datos irían a la copia de Google'));
      for (const p of android.permissions ?? []) if (!PERMISOS.includes(p)) h.push(falla(`permiso nuevo ${p}: política, ficha de Play y aceptado.mjs`));
      for (const p of BLOQUEADOS) if (!android.blockedPermissions?.includes(p)) h.push(falla(`${p} debe seguir bloqueado`));
      if (!plugins.includes('./plugins/with-no-device-transfer')) h.push(falla('sin with-no-device-transfer, algunos teléfonos copian la sesión y tus datos al estrenar otro'));
      if (/usesCleartextTraffic"?\s*:\s*true/.test(JSON.stringify(plugins))) h.push(falla('usesCleartextTraffic: la app hablaría sin cifrar'));
      return h;
    },
  },
  {
    id: 'llaves-de-la-app',
    que: 'la app solo lleva llaves públicas; las privadas viven en las funciones',
    donde: 'repo',
    revisar(ctx) {
      const h = [];
      for (const f of ctx.archivos(/^(apps\/mobile|packages\/(core|catalog)|web)\/.*\.(tsx?|jsx?|json|html)$/)) {
        if (esPrueba(f)) continue;
        const s = ctx.leer(f);
        if (/service_role|SERVICE_ROLE|sb_secret_/.test(s)) h.push(falla(`${f} nombra la llave que se salta los permisos`));
        for (const m of s.matchAll(/process\.env\.(\w+)/g)) if (!/^(EXPO_PUBLIC_|NODE_ENV$|EXPO_OS$|ROLAR_)/.test(m[1])) h.push(falla(`${f} lee ${m[1]}, que quedaría dentro de la app`));
      }
      return h;
    },
  },
  {
    id: 'funciones',
    que: 'cada función de la nube comprueba quién llama antes de nada y no cuenta sus errores',
    donde: 'repo',
    revisar(ctx) {
      const h = [];
      const LOGICA = { coach: 'coach.ts', 'delete-account': 'account.ts', 'parse-recording': 'edge.ts' };
      for (const f of ctx.archivos(/^supabase\/functions\/[^_/]+\/index\.ts$/)) {
        const nombre = f.split('/')[2];
        const s = ctx.leer(f);
        if (!/admin\.auth\.getUser\(token\)/.test(s)) h.push(falla(`${nombre}: no comprueba el token con auth.getUser`));
        if (!LOGICA[nombre]) {
          h.push(falla(`${nombre}: función nueva sin revisar; agrégala a esta regla`));
          continue;
        }
        const l = ctx.leer(`packages/parser/src/${LOGICA[nombre]}`);
        const token = l.indexOf('userFromToken(token)');
        const cuerpo = l.indexOf('await readJson');
        if (token < 0 || cuerpo < token) h.push(falla(`${nombre}: lee lo que le mandan antes de saber quién es`));
        if (/fail\(5\d\d,[^;]*(errText|\.message|String\(e|errors)/.test(l)) h.push(falla(`${nombre}: cuenta hacia afuera por qué falló`));
      }
      return h;
    },
  },
  {
    id: 'paginas',
    que: 'las páginas públicas no cargan código de nadie más: en una se escribe una contraseña',
    donde: 'repo',
    revisar(ctx) {
      const h = [];
      for (const f of ctx.archivos(/^web\/legal\/.*\.html$/)) {
        const s = ctx.leer(f);
        const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(s)?.[1] ?? '';
        if (!/default-src 'none'/.test(csp) || !/script-src 'self';/.test(csp) || /unsafe/.test(csp)) h.push(falla(`${f}: su CSP debe cerrar todo y dejar solo sus scripts`));
        if (/<script(?![^>]*\bsrc=)/.test(s) || /\son\w+="/.test(s)) h.push(falla(`${f}: código escrito dentro de la página`));
        if (/<(script|link|img|iframe)[^>]*(src|href)="(https?:)?\/\//.test(s)) h.push(falla(`${f}: carga algo de otro sitio`));
      }
      for (const f of ctx.archivos(/^web\/legal\/.*\.js$/)) if (/\bimport\b[^\n]*https?:|innerHTML|document\.write|insertAdjacentHTML/.test(ctx.leer(f))) h.push(falla(`${f}: trae o arma código de fuera`));
      return h;
    },
  },
  {
    id: 'privacidad',
    que: 'cada lugar a donde sale un dato está dicho en la política de privacidad',
    donde: 'repo',
    revisar(ctx) {
      const h = [];
      const politica = ctx.leer('web/legal/index.html');
      for (const f of ctx.archivos(/^(apps\/mobile\/src|packages\/(core|catalog|parser)\/src|supabase\/functions)\/.*\.tsx?$/)) {
        if (esPrueba(f)) continue;
        for (const m of ctx.leer(f).matchAll(/['"`]https:\/\/([\w.-]+\.\w+)/g)) {
          const d = m[1];
          if (d === 'falta-configurar.supabase.co') continue;
          if (!(d in DESTINOS)) h.push(falla(`${f} habla con ${d}: dilo en la política y en aceptado.mjs`));
          else if (DESTINOS[d] && !politica.includes(DESTINOS[d])) h.push(falla(`la política no nombra a ${DESTINOS[d]}`));
        }
      }
      for (const q of ['Supabase', 'Expo']) if (!politica.includes(q)) h.push(falla(`la política no nombra a ${q}`));
      return h;
    },
  },
  {
    id: 'migraciones',
    que: 'nadie cambia una migración que ya se aplicó',
    donde: 'repo',
    revisar(ctx) {
      let antes;
      try {
        antes = git('ls-tree', '-r', '--name-only', 'origin/main', 'supabase/migrations/').split('\n').filter(Boolean);
      } catch {
        throw sinRevisar('falta origin/main para comparar (git fetch origin main)');
      }
      const h = [];
      for (const f of antes) {
        if (!ctx.existe(f)) h.push(falla(`${f} se borró`));
        else if (ctx.leer(f).replace(/\r/g, '') !== git('show', `origin/main:${f}`).replace(/\r/g, '')) h.push(falla(`${f} cambió: haz una nueva`));
      }
      return h;
    },
  },
  {
    id: 'ataques',
    que: 'las pruebas de ataque siguen completas y ninguna está apagada',
    donde: 'repo',
    revisar(ctx) {
      const h = [];
      const f = 'packages/nube/src/ataques.test.ts';
      const n = ctx.existe(f) ? (ctx.leer(f).match(/^ {2}it\('/gm) ?? []).length : 0;
      if (n < 20) h.push(falla(`${f} tiene ${n} ataques; había 20`));
      for (const t of ctx.archivos(/\.test\.(ts|mjs)$/)) if (/^\s*(it|test|describe)\.(skip|only|todo)\(/m.test(ctx.leer(t))) h.push(falla(`${t} tiene pruebas apagadas`));
      return h;
    },
  },
  {
    id: 'respaldo-llave',
    que: 'el respaldo semanal tiene con qué cifrarse',
    donde: 'dueño',
    revisar(ctx) {
      const f = 'tools/respaldo/llave-publica.pem';
      if (!ctx.existe(f)) return [falla(`falta ${f}: el respaldo del domingo no puede correr. El dueño la saca de la suya con node tools/respaldo/llave.mjs`)];
      const s = ctx.leer(f);
      if (/PRIVATE/.test(s)) return [falla(`${f} es la privada: quítala y haz otro par`)];
      const k = createPublicKey(s);
      return k.asymmetricKeyType === 'rsa' && k.asymmetricKeyDetails.modulusLength >= 3072 ? [] : [falla('la llave del respaldo debe ser RSA de 3072 o más')];
    },
  },
  {
    id: 'fechas',
    que: 'nada que cuide la seguridad está por vencer',
    donde: 'repo',
    revisar: (ctx) => FECHAS.map((f) => ({ ...f, dias: diasPara(f.fecha, ctx.hoy) })).filter((f) => f.dias <= f.antes).map((f) => aviso(`${f.que} (${f.dias < 0 ? `venció el ${f.fecha}` : `${f.fecha}, en ${f.dias} días`})`)),
  },
];

export function evaluarAutores(correos) {
  const malos = correos.filter((c) => c && !/@users\.noreply\.github\.com$|^noreply@/.test(c));
  return malos.length ? [aviso(`${malos.length} veces aparece un correo personal en la historia. En GitHub > Settings > Emails: «Keep my email addresses private» y «Block command line pushes that expose my email».`)] : [];
}

/** Sin `--omit=dev`: las herramientas corren junto a los secretos. */
export const AUDIT = ['audit', '--json', '--package-lock-only'];
/** Herramientas que arman lo que corre en la nube (`fn:build`): cuentan como parte de la app. */
const ARMAN = ['esbuild'];

/**
 * Lo grave en lo que lleva la app es falla; en una herramienta de la PC o de GitHub, aviso: sale en rojo los lunes. Un paquete
 * robado (CWE-506) es falla esté donde esté.
 */
export function evaluarAudit({ vulnerabilities }, ctx, aceptados = PAQUETES) {
  const lock = JSON.parse(ctx.leer('package-lock.json')).packages;
  const vistos = new Map();
  for (const v of Object.values(vulnerabilities)) {
    const herramienta = !!v.nodes?.length && v.nodes.every((n) => lock[n]?.dev);
    for (const via of v.via) {
      if (typeof via !== 'object') continue;
      const id = via.url.split('/').at(-1);
      // Un mismo aviso puede cubrir dos paquetes: aceptar uno no esconde al otro.
      const clave = `${id} ${via.name}`;
      const soloHerramienta = herramienta && !ARMAN.includes(via.name);
      vistos.set(clave, { ...via, id, herramienta: soloHerramienta && (vistos.get(clave)?.herramienta ?? true) });
    }
  }
  const h = [];
  const app = ctx.archivos(CODIGO_APP).map((f) => ctx.leer(f)).join('\n');
  for (const nombre of new Set([...vistos.values()].map((v) => v.name))) {
    const ok = aceptados[nombre];
    if (!ok) continue;
    if (app.includes(`'${ok.noImporta}'`)) h.push(falla(`la app ya importa ${ok.noImporta}: las vulnerabilidades de ${nombre} ahora sí le tocan`));
    if (diasPara(ok.hasta, ctx.hoy) <= 0) h.push(aviso(`${nombre}: se aceptó hasta el ${ok.hasta}; vuelve a mirarlo. ${ok.porque}`));
  }
  for (const via of vistos.values()) {
    const robado = via.cwe?.includes('CWE-506');
    if (aceptados[via.name] && !robado) continue;
    const grave = robado || (['high', 'critical'].includes(via.severity) && !via.herramienta);
    h.push((grave ? falla : aviso)(`${via.name}: ${via.title} (${via.id}, ${via.severity}${via.herramienta ? ', solo herramienta' : ''})`));
  }
  return h;
}

/**
 * La herramienta que publica (tools/eas) no va en la app y solo lee lo nuestro: una falla moderada ahí no es noticia. Lo grave avisa, y un
 * paquete robado es falla: corre junto al token que llega a todos los teléfonos.
 */
export function evaluarEas({ vulnerabilities }, hoy, aceptados = PAQUETES_EAS) {
  const h = new Map();
  for (const v of Object.values(vulnerabilities)) for (const via of v.via) {
    if (typeof via !== 'object') continue;
    const ok = aceptados[via.name];
    if (via.cwe?.includes('CWE-506')) h.set(`${via.name} robado`, falla(`tools/eas: ${via.name}: ${via.title}`));
    else if (via.severity === 'critical' || (via.severity === 'high' && !(ok && diasPara(ok.hasta, hoy) > 0))) h.set(via.name, aviso(`tools/eas: ${via.name} tiene una falla grave conocida; sube eas-cli`));
  }
  return [...h.values()];
}

export const reglas = [...reglasDelRepo, ...reglasDeOficinas, ...reglasDeLaNube];
