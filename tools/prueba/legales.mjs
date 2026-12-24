// Las páginas legales publicadas son las del repo: web/legal contra https://gerardobr01.github.io/rolar/legal/.
// La app y Google Play enlazan a las publicadas, y viven en otro repo (GERARDOBR01/rolar): si se cambia una y no la otra,
// la política deja de decir lo que la app guarda. Pasó del 6 al 23 de diciembre de 2026 con el peso y la comida.
//
//   node tools/prueba/legales.mjs
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('../../web/legal/', import.meta.url));
const SITE = 'https://gerardobr01.github.io/rolar/legal/';
const clean = (s) => s.replace(/\r\n/g, '\n').trim();

let bad = 0;
for (const file of fs.readdirSync(REPO)) {
  let problem = '';
  try {
    const r = await fetch(SITE + file, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok) problem = `responde ${r.status}`;
    else if (clean(await r.text()) !== clean(fs.readFileSync(REPO + file, 'utf8'))) problem = 'no es la del repo: copia web/legal a GERARDOBR01/rolar';
  } catch (e) {
    problem = e.message;
  }
  if (problem) bad++;
  console.log(`${problem ? '✗' : '✓'} ${file}${problem ? `  ${problem}` : ''}`);
}
if (bad) process.exit(1);
