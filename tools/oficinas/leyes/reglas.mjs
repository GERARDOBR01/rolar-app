// Las reglas de la oficina de Leyes: que Rolar cumpla lo que promete y lo que le piden. docs/oficinas/leyes.md las explica.
// No reemplaza a un abogado: revisa lo que una máquina puede ver, y lo demás queda escrito como lo que falta.
import { createHash } from 'node:crypto';

import { aviso, diasPara, falla } from '../oficina.mjs';
import { ACEPTADO } from './aceptado.mjs';

const POLITICA = 'web/legal/index.html';
const PERMISO = 'apps/mobile/src/lib/consent.ts';
const TERMINOS = 'web/legal/terminos.html';
const FICHA = 'docs/lanzamiento.md';
/** El texto como se lee: sin etiquetas ni cortes de renglón. */
const leido = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
export const huella = (s) => createHash('sha256').update(s.replace(/\r\n/g, '\n').trim()).digest('hex').slice(0, 16);

/** Licencias que dejan usar la pieza dentro de una app cerrada, con su aviso. Las MPL solo obligan sobre sus propios archivos. */
const LIBRES = ['MIT', 'ISC', '0BSD', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', 'MPL-2.0', 'BlueOak-1.0.0', 'Unlicense', 'CC0-1.0', 'Python-2.0', 'OFL-1.1', 'CC-BY-4.0'];
/** «(A OR B)» pasa con una; «A AND B», con las dos. */
export const sirve = (l) =>
  !!l && l.replace(/[()]/g, '').split(/ OR /).some((o) => o.split(/ AND /).every((x) => LIBRES.includes(x.trim())));

/** Lo que la política no puede dejar de decir, con el artículo de la LFPDPPP que lo pide (docs/research/leyes.md). */
const DEBE_DECIR = [
  ['tus cuatro derechos (art. 15-V)', /Acceso:.*Rectificación:.*Cancelación:.*Oposición:/],
  ['los plazos: 20 días hábiles y 15 más (art. 31)', /20 días hábiles.*15 días hábiles/],
  ['que pedirlo es gratis (art. 34)', /pedir, gratis/],
  ['quién responde por los datos (art. 15-I)', /El responsable de tus datos es /],
  ['a dónde escribir', /escribe a palestra\.dev@gmail\.com/],
  ['cuáles datos son sensibles (art. 15-II)', /Tus entrenos y cómo estás \(sensible\).*Tu cuerpo y lo que comes, si lo anotas \(sensible\).*Tu voz, si la usas \(sensible\).*Lo que le cuentas al entrenador \(sensible\)/],
  ['cómo retirar el permiso (art. 7)', /Tu permiso y cómo retirarlo/],
  ['cuánto se guardan (art. 10 y 12)', /Cuánto se guardan .*mientras tengas cuenta/],
  ['que hay proveedores fuera de México', /por encargo de Rolar.*fuera de México/],
  ['que avisas de inmediato si se filtra algo (art. 19)', /te escribimos de inmediato/],
  ['cómo se avisan los cambios (art. 15-VI)', /Si esta política cambia, la app te lo avisa/],
];
/** Lo que Google Play pide en la descripción de una app de salud que no es un dispositivo médico (answer/16679511). */
const DESCARGO = [/no es un dispositivo médico/, /no diagnostica, trata, cura ni previene/, /consulta a un profesional de la salud/];

const FECHAS = [
  { que: 'leer otra vez qué piden la ley mexicana de datos y Google Play (docs/research/leyes.md)', fecha: '2027-06-27', antes: 0 },
];

export const reglas = [
  {
    id: 'politica-al-dia',
    que: 'si cambia la política, cambian su fecha y su versión, y la app lo avisa',
    donde: 'repo',
    revisar(c) {
      const version = +(/POLICY_VERSION = (\d+)/.exec(c.leer(PERMISO))?.[1] ?? NaN);
      const texto = c.leer(POLITICA);
      const fecha = /Vigente desde el ([^.<]+)\./.exec(texto)?.[1];
      const a = ACEPTADO.politica;
      const h = [];
      if (huella(texto) !== a.huella) h.push(falla('cambió la política: sube POLICY_VERSION, di qué cambió en POLICY_NEWS, pon la fecha de hoy y anótala en leyes/aceptado.mjs'));
      if (version !== a.version || fecha !== a.fecha) h.push(falla(`la app dice versión ${version} y la política «${fecha}», pero lo anotado es ${a.version} y «${a.fecha}»`));
      return h;
    },
  },
  {
    id: 'permiso-al-dia',
    que: 'si cambia lo que se acepta al crear la cuenta, se pide otra vez',
    donde: 'repo',
    revisar(c) {
      const s = c.leer(PERMISO);
      const version = +(/CONSENT_VERSION = (\d+)/.exec(s)?.[1] ?? NaN);
      const texto = /CONSENT_TEXT =\s*'([^']+)'/.exec(s)?.[1] ?? '';
      const a = ACEPTADO.permiso;
      return huella(texto) === a.huella && version === a.version ? [] : [falla('cambió el texto del permiso de salud: sube CONSENT_VERSION y anótalo en leyes/aceptado.mjs')];
    },
  },
  {
    id: 'politica-completa',
    que: 'la política dice todo lo que pide la ley, menos lo que falta que decida el dueño',
    donde: 'repo',
    revisar(c) {
      const t = leido(c.leer(POLITICA));
      return DEBE_DECIR.filter(([, re]) => !re.test(t)).map(([que]) => falla(`la política ya no dice ${que}`));
    },
  },
  {
    id: 'terminos',
    que: 'los términos de uso tienen fecha, dicen que no es un médico y se llega a ellos',
    donde: 'repo',
    revisar(c) {
      const h = [];
      const t = c.leer(TERMINOS);
      const a = ACEPTADO.terminos;
      if (huella(t) !== a.huella || !t.includes(`Vigentes desde el ${a.fecha}.`)) h.push(falla('cambiaron los términos: pon la fecha de hoy y anótala en leyes/aceptado.mjs'));
      if (!/no es un dispositivo médico y no diagnostica, trata, cura ni previene/.test(leido(t))) h.push(falla('los términos ya no dicen que Rolar no es un dispositivo médico'));
      if (!c.leer(POLITICA).includes('href="terminos.html"')) h.push(falla('la política no enlaza a los términos'));
      if (!/openURL\(TERMS_URL\)/.test(c.leer('apps/mobile/src/app/entrar.tsx'))) h.push(falla('al crear la cuenta no se enlazan los términos'));
      return h;
    },
  },
  {
    id: 'descargo',
    que: 'la ficha de Google Play dice que Rolar no es un dispositivo médico',
    donde: 'repo',
    revisar(c) {
      const ficha = /\*\*Descripción completa:\*\*([\s\S]*?)\n\*\*/.exec(c.leer(FICHA))?.[1] ?? '';
      const t = ficha.replace(/\n> ?/g, ' ').replace(/\s+/g, ' ');
      const h = DESCARGO.filter((re) => !re.test(t)).map((re) => falla(`la descripción no dice «${re.source}»`));
      if (t.trim().length > 4000) h.push(falla('la descripción pasa de 4000 caracteres, el máximo de Google Play'));
      return h;
    },
  },
  {
    id: 'misma-edad',
    que: 'la política, los términos y la app dicen la misma edad mínima',
    donde: 'repo',
    revisar(c) {
      const edad = /MIN_AGE = (\d+)/.exec(c.leer('packages/core/src/athlete.ts'))?.[1];
      if (!edad) return [falla('no encuentro MIN_AGE en packages/core')];
      const h = [];
      const ficha = /\*\*Descripción completa:\*\*([\s\S]*?)\n\*\*/.exec(c.leer(FICHA))?.[1] ?? '';
      for (const [f, texto] of [[POLITICA, c.leer(POLITICA)], [TERMINOS, c.leer(TERMINOS)], ['la descripción de la ficha', ficha.replace(/\n> ?/g, ' ')]]) {
        const dichas = [...leido(texto).matchAll(/menores de (\d+) años|(\d+) años o más|[Dd]e (?:los )?(\d+) a (?:los )?17/g)].map((m) => m[1] ?? m[2] ?? m[3]);
        if (!dichas.length) h.push(falla(`${f} no dice desde qué edad`));
        for (const x of new Set(dichas)) if (x !== edad) h.push(falla(`${f} dice ${x} años y la app pide ${edad}`));
      }
      // La app no escribe la edad: la toma de MIN_AGE, para que haya un solo lugar donde cambiarla.
      if (!c.leer('apps/mobile/src/app/permiso.tsx').includes('tiene {MIN_AGE} años o más')) h.push(falla('permiso.tsx no toma la edad de MIN_AGE'));
      return h;
    },
  },
  {
    id: 'color',
    que: 'las páginas legales solo usan colores de theme.ts',
    donde: 'repo',
    revisar(c) {
      const tema = c.leer('apps/mobile/src/theme.ts').toUpperCase();
      const usados = new Set(c.archivos(/^web\/legal\/.*\.(css|html)$/).flatMap((f) => (f.endsWith('.css') ? c.leer(f) : (c.leer(f).match(/style="[^"]*"/g) ?? []).join(' ')).match(/#[0-9a-f]{3,8}\b/gi) ?? []));
      return [...usados].filter((x) => !tema.includes(`'${x.toUpperCase()}'`)).map((x) => falla(`${x} no está en theme.ts`));
    },
  },
  {
    id: 'voz-se-borra',
    que: 'borrar una sesión contada con la voz se lleva su audio, como dice la política',
    donde: 'repo',
    revisar(c) {
      const h = [];
      const buzon = c.leer('apps/mobile/src/lib/outbox.tsx').replace(/(^|\s)\/\/.*$|\/\*[\s\S]*?\*\//gm, '');
      if (!/deleteVoiceSession\(d\.parse_id/.test(buzon)) h.push(falla('el buzón borra la sesión y deja el audio'));
      if (!/storage\.from\('recordings'\)\.remove\(/.test(buzon)) h.push(falla('nadie quita el archivo de audio'));
      if (!/también se van\s+el audio/.test(c.leer(POLITICA))) h.push(falla('la política no dice que el audio se va con la sesión'));
      return h;
    },
  },
  {
    id: 'sin-otros-usos',
    que: 'la app no dice que use tu voz o tus datos para algo que la política no dice',
    donde: 'repo',
    revisar(c) {
      return c
        .archivos(/^apps\/mobile\/src\/.*\.tsx?$/)
        .filter((f) => /(voz|audio|datos)[^'"<\n]*\b(aprenda|aprendamos|mejorar la voz|mejorar Rolar|entrenar (a )?la (voz|IA))/i.test(c.leer(f)))
        .map((f) => falla(`${f} habla de otro uso: cambia el texto, o primero la política y el permiso`));
    },
  },
  {
    id: 'terceros',
    que: 'todo lo de otros tiene una licencia que nos deja usarlo, y cada letra lleva la suya',
    donde: 'repo',
    revisar(c) {
      const h = [];
      for (const [k, v] of Object.entries(JSON.parse(c.leer('package-lock.json')).packages)) {
        if (!k.includes('node_modules/') || v.dev || v.link) continue;
        const nombre = k.replace(/.*node_modules\//, '');
        if (!sirve(v.license)) h.push(falla(`${nombre}: licencia «${v.license ?? 'sin decir'}»`));
      }
      const LETRAS = 'apps/mobile/assets/fonts/';
      const letras = c.archivos(/^apps\/mobile\/assets\/fonts\/.*\.(ttf|otf|woff2?)$/);
      if (letras.length && !c.existe(`${LETRAS}OFL.txt`)) h.push(falla('falta la licencia junto a las letras (OFL.txt)'));
      for (const f of letras) {
        const familia = f.slice(LETRAS.length).split(/[_-]/)[0];
        if (!c.leer('LICENCIA.md').includes(familia)) h.push(falla(`LICENCIA.md no dice de quién es la letra ${familia}`));
      }
      return h;
    },
  },
  {
    id: 'fechas',
    que: 'lo que la ley o las tiendas cambian se vuelve a leer a tiempo',
    donde: 'repo',
    revisar: (c) => FECHAS.filter((f) => diasPara(f.fecha, c.hoy) <= f.antes).map((f) => aviso(`${f.que}: tocaba el ${f.fecha}`)),
  },
];
