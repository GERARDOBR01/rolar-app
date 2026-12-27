// La oficina de diseño, por ahora con lo que ya estaba escrito en CLAUDE.md y docs/ESENCIA.md: son los filtros de estilo del
// guardián. La oficina completa sigue por abrir (docs/oficinas/README.md).
import { falla } from '../oficina.mjs';

const PANTALLAS = /^apps\/mobile\/src\/(app|components)\/.*\.tsx$/;
const esPrueba = (f) => /\.test\.tsx?$/.test(f);
/** Sin comentarios: ahí sí se puede escribir cualquier cosa. */
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
/** Lo que lee la persona: cadenas y texto suelto entre etiquetas. */
const textos = (s) => [...s.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`|>([^<>{}=;()]+)</g)].map((m) => m[1] ?? m[2] ?? m[3] ?? m[4]);

export const reglas = [
  {
    id: 'colores',
    que: 'los colores salen solo de theme.ts',
    donde: 'repo',
    revisar: (c) =>
      c.archivos(PANTALLAS).flatMap((f) => {
        const x = sinComentarios(c.leer(f)).match(/['"](#[0-9a-fA-F]{3,8}|rgba?\([^'"]*\)|hsla?\([^'"]*\))['"]/);
        return x ? [falla(`${f}: color suelto ${x[1]}`)] : [];
      }),
  },
  {
    id: 'voz',
    que: 'Rolar habla sin signos de admiración ni emojis, y de tú',
    donde: 'repo',
    revisar: (c) =>
      c.archivos(/^(apps\/mobile\/src\/(app|components)\/.*\.tsx|packages\/core\/src\/.*\.ts)$/).filter((f) => !esPrueba(f)).flatMap((f) =>
        textos(sinComentarios(c.leer(f)))
          .filter((t) => /¡|[a-záéíóúñ]!(\s|$)|\p{Extended_Pictographic}|\b(usted|ustedes)\b/iu.test(t.replace(/\$\{[^}]*\}/g, '')))
          .map((t) => falla(`${f}: «${t.trim().slice(0, 60)}»`)),
      ),
  },
  {
    id: 'estilos',
    que: 'los estilos con color se arman con makeStyles, para que cambien entre claro y oscuro',
    donde: 'repo',
    revisar: (c) => c.archivos(PANTALLAS).filter((f) => /[cC]olor:/.test(sinComentarios(c.leer(f)).split('StyleSheet.create(')[1] ?? '')).map((f) => falla(`${f}: un color en StyleSheet.create no cambia con el tema`)),
  },
  {
    id: 'tacto',
    que: 'lo que se toca mide 44 puntos o completa con hitSlop',
    donde: 'repo',
    // Solo ve los estilos del mismo archivo con la medida escrita. Lo que mide lo que su texto (sin alto escrito) no lo ve: hay que revisarlo a mano.
    revisar: (c) =>
      c.archivos(PANTALLAS).filter((f) => !esPrueba(f)).flatMap((f) => {
        const s = sinComentarios(c.leer(f));
        const chicos = new Set([...s.matchAll(/^\s*(\w+): \{([^\n]*)/gm)].filter(([, , e]) => [...e.matchAll(/\b(?:minHeight|height|width): (\d+)\b/g)].some((m) => +m[1] < 44)).map((m) => m[1]));
        // De «<Pressable» al «>» que cierra la etiqueta: los «=>» de adentro no cuentan.
        return [...s.matchAll(/<(Pressable|Button)\b((?:=>|[^>])*)>/g)].flatMap(([, , t]) => {
          const x = [...t.matchAll(/styles\.(\w+)/g)].map((m) => m[1]).find((n) => chicos.has(n));
          const margen = t.match(/\bhitSlop=(?:\{([\d.]+)\})?/);
          return x && (!margen || (margen[1] !== undefined && +margen[1] < 2)) ? [falla(`${f}: «${x}» mide menos de 44 y no tiene hitSlop`)] : [];
        });
      }),
  },
];
