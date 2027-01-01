// Las páginas legales publicadas son las del repo: todo web/legal contra https://gerardobr01.github.io/rolar/legal/.
// La app y Google Play enlazan a las publicadas, y viven en otro repo (GERARDOBR01/rolar): si se cambia una y no la otra,
// la política deja de decir lo que la app guarda. Pasó del 6 al 23 de diciembre de 2026 con el peso y la comida.
//
//   node tools/prueba/legales.mjs
//
// Sale con 1 si algo no es igual. Dice cuál de tres cosas pasa: todavía no se publica, se publicó otra, o no se pudo mirar.
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = fileURLToPath(new URL('../../web/legal/', import.meta.url));
const SITIO = 'https://gerardobr01.github.io/rolar/legal/';
const COPIA = 'copia web/legal a GERARDOBR01/rolar, carpeta legal';

/** Todo lo que hay en la carpeta, también dentro de otras. No hay lista a mano: una página nueva entra sola. */
export const paginas = (raiz = REPO) =>
  fs.readdirSync(raiz, { recursive: true, withFileTypes: true }).filter((d) => d.isFile()).map((d) => `${d.parentPath}/${d.name}`.slice(raiz.length).replace(/^\/+/, '').replaceAll('\\', '/')).sort();

const ES_TEXTO = /\.(html|css|js|txt|svg|xml|json)$/;
/** Los finales de línea de Windows no son un cambio; en una imagen, cualquier byte lo es. */
const igual = (f, a, b) => (ES_TEXTO.test(f) ? a.toString('utf8').replace(/\r\n/g, '\n').trim() === b.toString('utf8').replace(/\r\n/g, '\n').trim() : a.equals(b));

/** Cómo está una página: { estado: 'igual' | 'aún no publicada' | 'distinta' | 'sin revisar', que }. */
export async function comparar(f, enRepo, pedir = fetch) {
  let r;
  let publicada;
  try {
    r = await pedir(SITIO + f.split('/').map(encodeURIComponent).join('/'), { signal: AbortSignal.timeout(20_000) });
    publicada = Buffer.from(await r.arrayBuffer());
  } catch (e) {
    return { estado: 'sin revisar', que: `no se pudo preguntar: ${e.message}` };
  }
  if (r.status === 404) return { estado: 'aún no publicada', que: COPIA };
  if (!r.ok) return { estado: 'sin revisar', que: `el sitio responde ${r.status}` };
  return igual(f, enRepo, publicada) ? { estado: 'igual', que: '' } : { estado: 'distinta', que: `la publicada no es la del repo: ${COPIA}` };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const todas = paginas();
  const r = await Promise.all(todas.map((f) => comparar(f, fs.readFileSync(REPO + f))));
  todas.forEach((f, i) => console.log(`${r[i].estado === 'igual' ? '✓' : '✗'} ${f}${r[i].que ? `  ${r[i].estado}: ${r[i].que}` : ''}`));
  // Una carpeta vacía no es que todo esté igual.
  process.exitCode = todas.length && r.every((x) => x.estado === 'igual') ? 0 : 1;
}
