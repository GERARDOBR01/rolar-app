// Regresa la app de todos a como estaba (flujo «Volver atrás»). Lee por la entrada lo que da `eas update:list --json` y dice
// qué comando correr: la actualización anterior a la de ahora, o lo que traía el APK. Solo entre las de la misma versión nativa.
//   eas update:list … --json | node tools/nube/volver.mjs anterior|apk
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

export function plan(list, to) {
  const [now, ...before] = list.currentPage ?? [];
  if (!now) throw new Error('No hay actualizaciones publicadas.');
  if (!/^[\w.-]+$/.test(now.runtimeVersion)) throw new Error('Versión nativa rara.');
  if (to === 'apk') return ['update:roll-back-to-embedded', '--runtime-version', now.runtimeVersion];
  const prev = before.find((u) => u.runtimeVersion === now.runtimeVersion && u.group !== now.group && !u.isRollBackToEmbedded);
  if (!prev) throw new Error('No hay una anterior para la misma versión nativa: usa «apk».');
  if (!/^[0-9a-f-]{36}$/.test(prev.group)) throw new Error('Grupo raro.');
  return ['update:republish', '--group', prev.group];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.log(plan(JSON.parse(fs.readFileSync(0, 'utf8')), process.argv[2]).join(' '));
