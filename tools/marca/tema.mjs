// Los colores de la app para lo que se dibuja fuera de ella (página, correos, campaña, íconos): se leen de theme.ts, no se copian.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
export const THEME = 'apps/mobile/src/theme.ts';

/** Lo que exporta theme.ts. `texto`: otra versión del archivo, para las pruebas de la oficina de diseño. */
export async function cargarTema(texto = fs.readFileSync(path.join(RAIZ, THEME), 'utf8')) {
  const { build } = createRequire(import.meta.url)('esbuild');
  // Fuera del teléfono no hay React: solo se piden los colores.
  const hueco = { name: 'hueco', setup: (b) => {
    b.onResolve({ filter: /^react(-native)?$/ }, () => ({ path: 'hueco', namespace: 'hueco' }));
    b.onLoad({ filter: /.*/, namespace: 'hueco' }, () => ({ contents: 'export const StyleSheet = { create: (s) => s, hairlineWidth: 1 }; export const useColorScheme = () => "light"; export const createContext = (v) => v; export const useContext = (v) => v; export const useSyncExternalStore = (_, f) => f();' }));
  } };
  const r = await build({ stdin: { contents: texto, loader: 'ts', resolveDir: path.join(RAIZ, path.dirname(THEME)) }, bundle: true, write: false, format: 'esm', logLevel: 'silent', plugins: [hueco] });
  return import(`data:text/javascript;base64,${Buffer.from(r.outputFiles[0].text).toString('base64')}`);
}
