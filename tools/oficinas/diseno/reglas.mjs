// Las reglas de la oficina de diseño: que Rolar se vea y hable como Rolar. docs/oficinas/diseno.md las explica y
// reglas.test.mjs rompe cada una para ver que se da cuenta. Con qué miden: medir.mjs.
import fs from 'node:fs';
import path from 'node:path';

import { ARCHIVOS, HUELLA, huellaDe, huellaDelDibujo, logo, SEGURO } from '../../marca/logo.mjs';
import { cargarTema, THEME } from '../../marca/tema.mjs';
import { falla, RAIZ } from '../oficina.mjs';
import { abrirPng, coloresDe, contraste, esMorado, fueraDelCirculo, sinNombre } from './medir.mjs';

const APP = 'apps/mobile/app.json';
const CORREOS = /^supabase\/templates\/.*\.html$/;
/** Todo lo que pinta algo que ve la gente: la app, los correos, las páginas y las piezas de la marca. */
const A_LA_VISTA = /^(apps\/mobile\/app\.json|apps\/mobile\/src\/(?!.*\.test\.).*\.tsx?|supabase\/templates\/.*\.html|web\/.*\.(html|css|js|svg)|tools\/marca\/[^/]+\.mjs)$/;
const IMG = 'apps/mobile/assets/images';
/** Un ícono tal cual. Las pruebas ponen otro en `imagenes`. */
const imagen = (c, f) => c.imagenes?.[f] ?? fs.readFileSync(path.join(RAIZ, f));
/** Un color de cada par (letra, fondo) que no llega a 4.5. */
const bajos = (donde, pares) => pares.filter(([a, b]) => contraste(a, b) < 4.5).map(([a, b, que = `${a} en ${b}`]) => falla(`${donde}: ${que}, ${contraste(a, b).toFixed(2)} de contraste`));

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
          // Un patrón para leer lo que escribe la gente («[.!¡?¿]|\\b…») no lo dice Rolar.
          .map((t) => (t.includes('\\\\b') ? t.replace(/\[[^\]\s]*\]/g, '') : t))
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
  {
    id: 'sin-morado',
    que: 'el azul y el morado de antes de Barrio no salen en nada que vea la gente',
    donde: 'repo',
    // Mira colores escritos, no fotos. La cinta morada sí existe: es el único renglón que puede.
    revisar: (c) =>
      c.archivos(A_LA_VISTA).flatMap((f) =>
        c.leer(f).split('\n').flatMap((l, i) => (/^\s*purple:/.test(l) ? [] : coloresDe(l).filter(([, hex]) => esMorado(hex)).map(([x]) => falla(`${f}:${i + 1}: ${x} es de la paleta de antes`)))),
      ),
  },
  {
    id: 'logo',
    que: 'los íconos salen del guion del logo, y ningún teléfono les corta la mancuerna',
    donde: 'repo',
    revisar: (c) => {
      const h = JSON.parse(c.leer(HUELLA));
      const corre = 'corre node tools/marca/logo.mjs';
      if (h.dibujo !== huellaDelDibujo()) return [falla(`cambió el dibujo del logo y no los íconos: ${corre}`)];
      const mal = ARCHIVOS.filter((f) => h.archivos[f] !== huellaDe(imagen(c, f))).map((f) => falla(`${f} no salió del guion: ${corre}`));
      for (const n of ['foreground', 'monochrome']) {
        const f = `${IMG}/android-icon-${n}.png`;
        const png = abrirPng(imagen(c, f));
        const fuera = fueraDelCirculo(png, SEGURO, logo.sangra);
        if (fuera) mal.push(falla(`${f}: ${fuera} puntos del dibujo quedan fuera del círculo seguro de Android`));
        if (png.conFondo) mal.push(falla(`${f}: no deja ver el fondo`));
      }
      if (!abrirPng(imagen(c, `${IMG}/icon.png`)).conFondo) mal.push(falla(`${IMG}/icon.png lleva transparencia: las tiendas no la aceptan`));
      return mal;
    },
  },
  {
    id: 'arranque',
    que: 'el fondo del ícono es el del logo, y la app arranca en el color con el que abre',
    donde: 'repo',
    revisar: async (c) => {
      const { expo } = JSON.parse(c.leer(APP));
      const { themeOf, DEFAULT_PLACE } = await cargarTema(c.leer(THEME));
      const splash = expo.plugins.find((p) => p[0] === 'expo-splash-screen')?.[1] ?? {};
      return [
        ['el ícono', expo.android.adaptiveIcon.backgroundColor, logo.color],
        ['el arranque en claro', splash.backgroundColor, themeOf(DEFAULT_PLACE, 'light').color.bg],
        ['el arranque en oscuro', splash.dark?.backgroundColor, themeOf(DEFAULT_PLACE, 'dark').color.bg],
      ].filter(([, es, debe]) => es?.toLowerCase() !== debe.toLowerCase()).map(([que, es, debe]) => falla(`${APP}: ${que} dice ${es} y es ${debe}`));
    },
  },
  {
    id: 'contraste',
    que: 'cada letra se lee sobre su fondo (4.5 o más), en los seis lugares, en claro y en oscuro',
    donde: 'repo',
    revisar: async (c) => {
      const { themeOf, PLACE_IDS, kindTone, cartelColors } = await cargarTema(c.leer(THEME));
      return PLACE_IDS.flatMap((lugar) => ['light', 'dark'].flatMap((modo) => {
        const { color: p, tone } = themeOf(lugar, modo);
        const letras = ['text', 'muted', 'accent', 'ok', 'warn', 'danger'].flatMap((l) => ['bg', 'grouped', 'cell', 'card', 'fill', 'sheet', 'floating', 'button'].map((f) => [p[l], p[f], `${l} en ${f}`]));
        const elegido = ['thumb', 'fillPressed', 'floatingOn', 'accentSoft'].map((f) => [p.text, p[f], `text en ${f}`]);
        const encima = [tone, kindTone('gym', modo), kindTone('bjj', modo)].flatMap((t) => [[p.accentText, t.solid], [cartelColors.paper, t.solid], [p.accentText, t.deep], [t.text, p.bg], [t.text, p.cell]]);
        return bajos(`${lugar}, ${modo === 'dark' ? 'oscuro' : 'claro'}`, [...letras, ...elegido, [p.accent, p.floatingOn, 'accent en floatingOn'], ...encima]);
      }));
    },
  },
  {
    id: 'correos',
    que: 'los correos llevan los colores de theme.ts, se leen y se ven en Gmail',
    donde: 'repo',
    revisar: (c) => {
      const tema = new Set(coloresDe(c.leer(THEME)).map(([, hex]) => hex.toUpperCase()));
      return c.archivos(CORREOS).flatMap((f) => {
        const s = c.leer(f);
        const ajenos = [...new Set(coloresDe(s).map(([, hex]) => hex.toUpperCase()))].filter((hex) => !tema.has(hex)).map((hex) => falla(`${f}: ${hex} no está en theme.ts`));
        // Cada letra contra el fondo de la caja en la que va.
        const cajas = ['#FFFFFF'];
        const pares = [...s.matchAll(/<(\/?)(\w+)([^>]*)>/g)].flatMap(([, cierra, , e]) => {
          if (cierra) return cajas.pop() && [];
          cajas.push(e.match(/background-color: (#[0-9a-fA-F]{6})/)?.[1] ?? cajas.at(-1));
          const letra = e.match(/[ ";]color: (#[0-9a-fA-F]{6})/)?.[1];
          return letra ? [[letra, cajas.at(-1)]] : [];
        });
        // Lo que Gmail quita o no enseña de entrada. Una imagen, además, tendría que vivir en un servidor nuestro.
        const gmail = s.match(/<(style|script|link|svg|img)\b|position:|var\(/i);
        return [...ajenos, ...bajos(f, pares), ...(gmail ? [falla(`${f}: Gmail no enseña «${gmail[0]}»`)] : [])];
      });
    },
  },
  {
    id: 'con-nombre',
    que: 'cada botón que solo trae un dibujo dice qué hace al lector de pantalla',
    donde: 'repo',
    revisar: (c) => c.archivos(PANTALLAS).filter((f) => !esPrueba(f)).flatMap((f) => sinNombre(c.leer(f)).map((n) => falla(`${f}:${n}: un botón sin letra ni accessibilityLabel`))),
  },
];
