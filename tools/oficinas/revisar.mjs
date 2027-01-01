// Corre una oficina, o todas, y dice cómo está.
//   node tools/oficinas/revisar.mjs seguridad              lo que se ve en el repo
//   node tools/oficinas/revisar.mjs todas                  la junta: las cuatro a la vez, y al final qué quedó sin revisar
//   node tools/oficinas/revisar.mjs seguridad --nube       también la Supabase de verdad (solo lee; SUPABASE_ACCESS_TOKEN)
//   node tools/oficinas/revisar.mjs seguridad --codigo     solo lo que cambia con el código (en cada pull request)
//   ... --estricto                                         los avisos también salen en rojo (la revisión de cada semana)
import fs from 'node:fs';

import { cargar, OFICINAS } from './lista.mjs';
import { contexto, correrOficina, junta, reporte } from './oficina.mjs';

const [nombre, ...op] = process.argv.slice(2);
if (nombre !== 'todas' && !OFICINAS.includes(nombre)) {
  console.error(`¿Qué oficina? Hay: ${OFICINAS.join(', ')}, o todas.`);
  process.exit(2);
}
const ctx = contexto();
const modo = { nube: op.includes('--nube'), codigo: op.includes('--codigo') };
const actions = !!process.env.GITHUB_ACTIONS;
const oficinas = await Promise.all((nombre === 'todas' ? OFICINAS : [nombre]).map(async (n) => ({ nombre: n, resultados: await correrOficina(() => cargar(n), ctx, modo) })));
const r = nombre === 'todas' ? junta(oficinas, { publico: actions }) : reporte(nombre, oficinas[0].resultados, { publico: actions });
console.log(r.texto);
if (actions) {
  for (const { resultados } of oficinas) for (const { regla, estado } of resultados) if (estado === 'falla' || estado === 'aviso') console.log(`::${estado === 'falla' ? 'error' : 'warning'}::${regla.id}: ${regla.que}`);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${r.texto}\n\`\`\`\n`);
}
// Con --nube, no haber podido mirar también es un problema: una vigilancia que no ve no vigila.
const ciega = modo.nube && !r.completa;
if (ciega) console.log('Algo no se pudo revisar.');
process.exit(r.fallas || ciega || (op.includes('--estricto') && r.avisos) ? 1 : 0);
