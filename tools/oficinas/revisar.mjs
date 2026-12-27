// Corre una oficina y dice cómo está.
//   node tools/oficinas/revisar.mjs seguridad              lo que se ve en el repo
//   node tools/oficinas/revisar.mjs seguridad --nube       también la Supabase de verdad (solo lee; SUPABASE_ACCESS_TOKEN)
//   node tools/oficinas/revisar.mjs seguridad --codigo     solo lo que cambia con el código (en cada pull request)
//   ... --estricto                                         los avisos también salen en rojo (la revisión de cada semana)
import fs from 'node:fs';

import { contexto, correr, reporte } from './oficina.mjs';

const OFICINAS = { seguridad: () => import('./seguridad/reglas.mjs'), tecnica: () => import('./tecnica/reglas.mjs'), diseno: () => import('./diseno/reglas.mjs'), leyes: () => import('./leyes/reglas.mjs') };

const [nombre, ...op] = process.argv.slice(2);
if (!OFICINAS[nombre]) {
  console.error(`¿Qué oficina? Hay: ${Object.keys(OFICINAS).join(', ')}.`);
  process.exit(2);
}
const { reglas } = await OFICINAS[nombre]();
const resultados = await correr(reglas, contexto(), { nube: op.includes('--nube'), codigo: op.includes('--codigo') });
const actions = !!process.env.GITHUB_ACTIONS;
const r = reporte(nombre, resultados, { publico: actions });
console.log(r.texto);
if (actions) {
  for (const { regla, estado } of resultados) if (estado === 'falla' || estado === 'aviso') console.log(`::${estado === 'falla' ? 'error' : 'warning'}::${regla.id}: ${regla.que}`);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${r.texto}\n\`\`\`\n`);
}
// Con --nube, no haber podido mirar también es un problema: una vigilancia que no ve no vigila.
const ciega = op.includes('--nube') && !r.completa;
if (ciega) console.log('Algo no se pudo revisar.');
process.exit(r.fallas || ciega || (op.includes('--estricto') && r.avisos) ? 1 : 0);
