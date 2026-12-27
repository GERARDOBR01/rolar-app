// Las reglas de la oficina de Leyes: que Rolar cumpla lo que promete y lo que le piden. docs/oficinas/leyes.md las explica.
// No reemplaza a un abogado: revisa lo que una máquina puede ver, y lo demás queda escrito como lo que falta.
import { createHash } from 'node:crypto';

import { aviso, diasPara, falla } from '../oficina.mjs';
import { ACEPTADO } from './aceptado.mjs';

const POLITICA = 'web/legal/index.html';
const PERMISO = 'apps/mobile/src/lib/consent.ts';
export const huella = (s) => createHash('sha256').update(s.replace(/\r\n/g, '\n').trim()).digest('hex').slice(0, 16);

/** Licencias que dejan usar la pieza dentro de una app cerrada, con su aviso. Las MPL solo obligan sobre sus propios archivos. */
const LIBRES = ['MIT', 'ISC', '0BSD', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', 'MPL-2.0', 'BlueOak-1.0.0', 'Unlicense', 'CC0-1.0', 'Python-2.0', 'OFL-1.1', 'CC-BY-4.0'];
/** «(A OR B)» pasa con una; «A AND B», con las dos. */
export const sirve = (l) =>
  !!l && l.replace(/[()]/g, '').split(/ OR /).some((o) => o.split(/ AND /).every((x) => LIBRES.includes(x.trim())));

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
