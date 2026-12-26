// El tema de Rolar (decisiones 0015 y 0029): claro u oscuro según el teléfono, la escala de letra de iOS y un solo color
// que camina del azul al morado según qué tan cerca está tu tapete (packages/core/src/mat.ts). En claro, la app es de
// papel, como las escenas impresas de Hoy.
// Todo color, fuente y espacio de la app sale de aquí: cambiar la paleta es cambiar este archivo. Ver docs/ESENCIA.md.
import type { Belt } from '@rolar/core';
import { StyleSheet, useColorScheme, type TextStyle } from 'react-native';

import { SPRITE_LETTERS } from './figures/sprites';

// Papel (decisión 0029): los grises de iOS, pasados a cálidos para que la app y las escenas sean del mismo material.
const claro = {
  /** Fondo de Hoy y de lo que va a pantalla completa. */
  bg: '#F8F3EA',
  /** Fondo de las listas agrupadas (Diario, Tú, la hoja). */
  grouped: '#F3EDE2',
  /** Bloque de una lista agrupada. */
  cell: '#FFFDF9',
  /** Bloque suelto sobre `bg`: avisos. */
  card: '#FFFDF9',
  /** Relleno de botones y campos que no son el principal. */
  fill: '#EBE4D8',
  /** Lo mismo, presionado. */
  fillPressed: '#DDD4C5',
  /** Un botón que no es el principal: papel con una orilla fina, para que no parezca apagado. */
  button: '#FFFDF9',
  buttonLine: 'rgba(60, 45, 90, 0.16)',
  /** El segmento elegido. */
  thumb: '#FFFDF9',
  /** La hoja que sube desde abajo. */
  sheet: '#F3EDE2',
  /** Barras y botones que flotan. Sólido: en Android desenfocar en vivo sale caro. */
  floating: '#FFFDF9',
  floatingLine: 'rgba(60, 40, 10, 0.09)',
  /** La pestaña elegida, dentro de la barra. */
  floatingOn: '#EFE8FB',
  shadow: '#2A1E10',
  /** Para lo que deja ver el fondo. */
  clear: 'transparent',
  /** Detrás de un menú o panel: oscurece lo demás sin taparlo. */
  scrim: 'rgba(30, 20, 5, 0.28)',
  line: 'rgba(60, 45, 90, 0.12)',
  text: '#16130E',
  muted: '#5F594F',
  // Solo para líneas y marcas, nunca para texto: no llega al contraste mínimo.
  faint: '#C6BDB0',
  /** Índigo: ligas, lo elegido y el botón principal donde no hay un día que le dé color. */
  accent: '#4A3DEB',
  accentSolid: '#4E46EA',
  accentText: '#FFFFFF',
  accentSoft: 'rgba(78, 70, 234, 0.11)',
  // Estos tres se leen también sobre botones (`fill`): 4.5 de contraste o más (theme.test.ts).
  ok: '#17682A',
  warn: '#8A4900',
  danger: '#B80012',
  // Tu cuerpo (components/BodyMap.tsx): los mismos colores que las barras (`loadColors`), morado recuperándose y rojo cargado.
  bodyBase: '#EBE3D6',
  bodyHair: '#CFC5B6',
  bodyMid: '#A06BE0',
  bodyFull: '#D3203A',
  bodyShade: 'rgba(40, 25, 0, 0.1)',
  // El mapa BJJ-gym (app/(tabs)/mapa.tsx): morado para lo de BJJ, naranja punteado para el gym que lo refuerza.
  mapMove: '#5B2BD1',
};

export type Palette = typeof claro;
export type Scheme = 'light' | 'dark';

// La noche de las escenas (decisión 0067): tinta morada en vez del negro de iOS, y letra color papel.
const oscuro: Palette = {
  button: '#2F2641',
  buttonLine: 'transparent',
  bg: '#140F1E',
  grouped: '#140F1E',
  cell: '#211A2F',
  card: '#211A2F',
  fill: '#2F2641',
  fillPressed: '#3C3252',
  thumb: '#51456B',
  sheet: '#1B1527',
  floating: '#2A2139',
  floatingLine: 'rgba(214, 196, 255, 0.13)',
  floatingOn: '#41355A',
  shadow: '#000000',
  clear: 'transparent',
  scrim: 'rgba(0, 0, 0, 0.6)',
  line: 'rgba(200, 180, 255, 0.14)',
  text: '#F7F1E6',
  muted: '#B0A7BE',
  faint: '#62577A',
  accent: '#A3A6FF',
  accentSolid: '#5B50F0',
  accentText: '#FFFFFF',
  accentSoft: 'rgba(130, 144, 255, 0.22)',
  ok: '#5BD07B',
  warn: '#F0A94A',
  danger: '#FF6961',
  bodyBase: '#3B314E',
  bodyHair: '#554968',
  bodyMid: '#A868F0',
  bodyFull: '#FF4D5E',
  bodyShade: 'rgba(0, 0, 0, 0.16)',
  mapMove: '#A88BFF',
};

export interface Theme {
  scheme: Scheme;
  color: Palette;
}

const THEMES: Record<Scheme, Theme> = { light: { scheme: 'light', color: claro }, dark: { scheme: 'dark', color: oscuro } };

/** Las dos paletas, para revisar su contraste (theme.test.ts). */
export const palettes: Record<Scheme, Palette> = { light: claro, dark: oscuro };

/** El color de la ventana, fuera de React: lo que se ve mientras carga una pantalla (app/_layout.tsx). */
export const nativeBackground: Record<Scheme, string> = { light: claro.bg, dark: oscuro.bg };

export function useTheme(): Theme {
  return THEMES[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

// ── El color del día ─────────────────────────────────────────────────────────

/** De qué día se habla: el de descanso va apagado. */
export type ToneKind = 'train' | 'rest';

export interface Tone {
  /** Degradado del disco, de arriba a abajo. */
  from: string;
  to: string;
  /** Degradado del disco cuando lleva texto encima: más hondo, para que el blanco se lea. */
  deep: string;
  /** Botón principal y aros. */
  solid: string;
  /** Texto y marcas sobre el fondo. */
  text: string;
  /** Aro de lo que viene. */
  soft: string;
}

const mix = (a: string, b: string, t: number) => {
  const part = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * t).toString(16).padStart(2, '0')).join('')}`;
};

/**
 * Las barras de cómo estás (components/LoadBar.tsx): azul fresca, roja cargada. Siempre con su palabra al lado: el color no va
 * solo. Se ven sobre la fila en los dos modos (theme.test.ts).
 */
export const loadColors: Record<Scheme, { from: string; mid: string; to: string }> = {
  light: { from: '#1F6FF2', mid: '#8A3FD6', to: '#D3203A' },
  dark: { from: '#4B93FF', mid: '#A868F0', to: '#FF4D5E' },
};

/** Azul lejos del tapete, índigo a un par de días, morado en el tapete. */
const RAMP = {
  from: ['#46A5FF', '#8290FF', '#B583FF'],
  to: ['#0F5BF2', '#4A3DEB', '#7427DE'],
  solid: ['#0F62F5', '#4E46EA', '#7A32E0'],
  textLight: ['#0B57E3', '#4A3DEB', '#7427DE'],
  textDark: ['#6BB3FF', '#A3A6FF', '#C9A2FF'],
} as const;

/** El color para una cercanía de 0 a 1 (`near`, en packages/core/src/mat.ts). */
export function toneOf(near: number, scheme: Scheme, kind: ToneKind = 'train'): Tone {
  const u = Math.max(0, Math.min(1, near));
  const at = (r: readonly [string, string, string]) => (u <= 0.5 ? mix(r[0], r[1], u * 2) : mix(r[1], r[2], (u - 0.5) * 2));
  const dark = scheme === 'dark';
  const from = at(RAMP.from);
  const to = at(RAMP.to);
  const solid = at(RAMP.solid);
  const tone = { deep: mix(from, to, 0.55), solid, text: at(dark ? RAMP.textDark : RAMP.textLight), soft: mix(solid, dark ? '#000000' : '#FFFFFF', dark ? 0.25 : 0.5) };
  if (kind === 'train') return { from, to, ...tone };
  return dark ? { from: mix(from, '#2A2A33', 0.45), to: mix(to, '#101016', 0.55), ...tone } : { from: mix(from, '#FFFFFF', 0.62), to: mix(to, '#FFFFFF', 0.66), ...tone };
}

/**
 * Lo que va sobre el cartel (components/Cartel.tsx, decisión 0067): papel sobre el color del día, igual en claro y en oscuro.
 * `pill` oscurece en vez de aclarar: así la letra se lee también en el azul (theme.test.ts).
 */
export const cartelColors = { paper: '#FFF8EC', soft: '#F4EFFF', pill: 'rgba(20, 10, 50, 0.24)', dot: 'rgba(255, 248, 236, 0.45)', dots: '#1A1033', dotsOpacity: 0.42 };

// ── Los monitos (components/Sprite.tsx) y las escenas (components/Scene.tsx) ─────

// Seis tonos por material, de la línea al brillo, en el orden de SPRITE_LETTERS (figures/sprites.ts, decisión 0068). Las
// sombras se van al morado y las luces a lo cálido: por eso el monito y su lugar se ven del mismo mundo.
const SPRITE_RAMPS: Record<Exclude<keyof typeof SPRITE_LETTERS, 'belt'>, readonly string[]> = {
  skin: ['#7E3438', '#A84F45', '#CC7355', '#EB9A70', '#FFBC8F', '#FFDDB8'],
  hair: ['#120B2C', '#1C1240', '#2A1E5C', '#3B2D7A', '#5444A0', '#7A6AC8'],
  gi: ['#6F62A8', '#9A90C8', '#C3BCE2', '#E4E0F3', '#F8F6FD', '#FFFFFF'],
  tank: ['#1D1158', '#2C1A80', '#3D25AC', '#5236D6', '#735AEE', '#9D8AFA'],
  shorts: ['#0D0826', '#160F38', '#21184F', '#30246B', '#453687', '#6353AC'],
  shoe: ['#6F62A8', '#9A90C8', '#C3BCE2', '#E9E6F6', '#FBFAFE', '#FFFFFF'],
  band: ['#7C1C12', '#A82C1B', '#D03F27', '#F2583A', '#FF7F5E', '#FFB095'],
  iron: ['#120E22', '#1D1833', '#2C2648', '#413A61', '#625A85', '#9C95BE'],
  steel: ['#4A4568', '#6D688C', '#938EB0', '#BAB6D0', '#DEDBEC', '#FFFFFF'],
};
const SPRITE_OUTLINE = '#1A1030';

/** La cinta del de kimono, en los mismos seis tonos. La blanca lleva sombra lila para verse sobre el kimono. */
const SPRITE_BELT: Record<Belt, readonly string[]> = {
  white: ['#5D5294', '#8B80BC', '#ACA2D4', '#D3CDEA', '#F0EDF9', '#FFFFFF'],
  blue: ['#0B2358', '#123D8F', '#184DB0', '#1F5FD0', '#4F86E8', '#86AFF6'],
  purple: ['#2E1658', '#4A2A85', '#59349C', '#6A3FB5', '#8C66D1', '#B596EA'],
  brown: ['#2A170B', '#4A2C17', '#5C381E', '#6F4426', '#8F6040', '#B58560'],
  black: ['#07070A', '#121216', '#1B1B21', '#26262C', '#44444E', '#6E6E7C'],
};

const rampLetters = (material: keyof typeof SPRITE_LETTERS, tones: readonly string[]) => [...SPRITE_LETTERS[material]].map((letter, k) => [letter, tones[k]!] as const);
const SPRITE_BASE: Readonly<Record<string, string>> = {
  o: SPRITE_OUTLINE,
  ...Object.fromEntries((Object.keys(SPRITE_RAMPS) as (keyof typeof SPRITE_RAMPS)[]).flatMap((m) => rampLetters(m, SPRITE_RAMPS[m]))),
};
const beltPalettes: Partial<Record<Belt, Readonly<Record<string, string>>>> = {};

/** Los colores de un monito: lo de siempre y tu cinta en las letras de `belt`. */
export function spritePalette(belt: Belt): Readonly<Record<string, string>> {
  return (beltPalettes[belt] ??= { ...SPRITE_BASE, ...Object.fromEntries(rampLetters('belt', SPRITE_BELT[belt])) });
}

/** La sombra de contacto bajo el apoyo del monito (MONITOS.md, regla del suelo): el morado del contorno, translúcido. */
export const spriteShadow = { color: SPRITE_OUTLINE, opacity: 0.34 };

/**
 * Lo que la app pinta junto a las escenas: el grano del emblema, el halo del disco del atardecer, y el papel y la tinta
 * de las escenas, para lo que va encima de ellas (la fecha y el «Hoy»), que no cambia en oscuro.
 */
export const sceneColors = { grain: '#FFFFFF', sunHalo: '#FF7A4A', paper: '#F2EADB', ink: '#16130E' };

/** El tamaño del póster de Hoy según el largo del título: los cortos, enormes; los largos, que quepan sin cortarse. */
export function posterSize(title: string): { fontSize: number; lineHeight: number; letterSpacing: number } {
  const n = title.length;
  const fontSize = n <= 10 ? 50 : n <= 14 ? 44 : n <= 20 ? 38 : 32;
  // El espacio entre letras va con el tamaño: fijo, en los títulos largos se encimaban.
  return { fontSize, lineHeight: Math.round(fontSize * 1.04), letterSpacing: Math.round(fontSize * -0.32) / 10 };
}

/** Luz y sombra de la cinta de Tú (components/BeltBand.tsx). */
export const light = '#FFFFFF';
export const shade = '#000000';

/**
 * Los pictogramas de los sellos y las medallas (decisión 0023): la figura en blanco sobre el disco del tapete, la segunda
 * persona en tinta; las medallas, con su cielo de atardecer y aro dorado.
 */
export const pictoColors = {
  figure: '#FFFFFF',
  ink: '#1B1830',
  grain: '#FFFFFF',
  sky: ['#3B2BD9', '#C43AA8', '#FF8F45'] as const,
  rim: '#FFD2A1',
  /** La cinta blanca sobre una figura blanca: un gris lila para que se vea. */
  beltOnLight: '#D9D6EE',
};

// ── La cinta ─────────────────────────────────────────────────────────────────

/** El color de cada cinta: la tela, sus costuras y la punta (la de la negra es roja). */
export const beltColors: Record<Belt, { cloth: string; stitch: string; tip: string }> = {
  white: { cloth: '#FBFBFD', stitch: 'rgba(0, 0, 0, 0.12)', tip: '#17171A' },
  blue: { cloth: '#1F5FD0', stitch: 'rgba(255, 255, 255, 0.2)', tip: '#111114' },
  purple: { cloth: '#6A3FB5', stitch: 'rgba(255, 255, 255, 0.2)', tip: '#111114' },
  brown: { cloth: '#6F4426', stitch: 'rgba(255, 255, 255, 0.18)', tip: '#111114' },
  black: { cloth: '#17171A', stitch: 'rgba(255, 255, 255, 0.16)', tip: '#B31525' },
};

// ── Letra, espacios y formas ─────────────────────────────────────────────────

// Inter para todo. Se carga en _layout.tsx. En Android cada peso es su propia familia: nunca se combina fontFamily con fontWeight.
export const font = {
  text: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  bold: 'Inter_600SemiBold',
  heavy: 'Inter_700Bold',
  /** Solo para la letra de póster de Hoy (decisión 0029). */
  black: 'Inter_900Black',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 40 };
/** Esquinas: campos y filas, bloques agrupados, hojas y menús, y cápsula. */
export const radius = { sm: 10, md: 14, lg: 20, xl: 26, pill: 999 };
export const hairline = StyleSheet.hairlineWidth;
/** Lo que ocupa la barra flotante, para que el final de cada pestaña no quede tapado. */
/** `room`: lo que tapa la barra. `live`: lo que suma «Seguir» cuando hay un entreno empezado. */
export const TAB_BAR = { height: 62, gap: 14, room: 108, live: 68 };

/** Escala de texto de iOS, sin color: cada estilo agrega el suyo. */
export const type = {
  large: { fontFamily: font.heavy, fontSize: 34, lineHeight: 41, letterSpacing: -0.9 },
  title: { fontFamily: font.heavy, fontSize: 28, lineHeight: 34, letterSpacing: -0.8 },
  heading: { fontFamily: font.heavy, fontSize: 22, lineHeight: 28, letterSpacing: -0.55 },
  headline: { fontFamily: font.bold, fontSize: 17, lineHeight: 22, letterSpacing: -0.35 },
  body: { fontFamily: font.text, fontSize: 17, lineHeight: 23, letterSpacing: -0.3 },
  callout: { fontFamily: font.text, fontSize: 16, lineHeight: 21, letterSpacing: -0.25 },
  sub: { fontFamily: font.text, fontSize: 15, lineHeight: 20, letterSpacing: -0.2 },
  /** Encabezado de una sección o de una lista. */
  label: { fontFamily: font.bold, fontSize: 15, lineHeight: 20, letterSpacing: -0.2 },
  small: { fontFamily: font.text, fontSize: 13, lineHeight: 18, letterSpacing: -0.1 },
  caption: { fontFamily: font.bold, fontSize: 12, lineHeight: 15 },
  data: { fontFamily: font.medium, fontSize: 17, letterSpacing: -0.3, fontVariant: ['tabular-nums'] },
  /** El título de Hoy en los lugares: grande, pesado y en mayúsculas, como un cartel de pelea. */
  poster: { fontFamily: font.black, fontSize: 50, lineHeight: 52, letterSpacing: -2, textTransform: 'uppercase' },
  /** Lo que va arriba del póster («HOY TOCA»): chico, espaciado. */
  kicker: { fontFamily: font.heavy, fontSize: 13, lineHeight: 17, letterSpacing: 2.6, textTransform: 'uppercase' },
} satisfies Record<string, TextStyle>;

/** Resorte suave, sin rebote: el único movimiento de la app. Para withSpring de reanimated. */
export const SPRING = { duration: 520, dampingRatio: 1 };

/** Lo que acepta StyleSheet.create. RN 0.88 ya no exporta NamedStyles. */
type Styles = Parameters<typeof StyleSheet.create>[0];

/**
 * Estilos con los colores del tema: se arman una vez por modo (claro y oscuro) y el hook devuelve el que toca.
 *   const useStyles = makeStyles((t) => ({ screen: { backgroundColor: t.color.bg } }));
 *   const styles = useStyles();
 * El `& Styles` es el mismo truco de StyleSheet.create: da el tipo esperado a cada estilo para que 'row' siga
 * siendo 'row' y no se ensanche a string.
 */
export function makeStyles<T extends Styles>(build: (t: Theme) => T & Styles): () => Readonly<T> {
  const sheets: Partial<Record<Scheme, Readonly<T>>> = {};
  return function useStyles() {
    const theme = useTheme();
    return (sheets[theme.scheme] ??= StyleSheet.create(build(theme)));
  };
}
