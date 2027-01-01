// El tema de Rolar (Barrio, decisión 0079): claro u oscuro según el teléfono, la escala de letra de iOS y los colores del lugar
// de hoy. En el sótano la app es ladrillo; en el tatami, verde.
// Todo color, fuente y espacio de la app sale de aquí: cambiar la paleta es cambiar este archivo. Ver docs/ESENCIA.md.
import type { Belt, DayPart } from '@rolar/core';
import { createContext, useContext, useSyncExternalStore } from 'react';
import { StyleSheet, useColorScheme, type TextStyle } from 'react-native';

import type { Place } from './figures/scenes';
import { SPRITE_LETTERS } from './figures/sprites';

/** Los colores de un lugar en un modo: el fondo, los bloques, lo suave (lo elegido) y la tinta con color. */
interface Wash {
  bg: string;
  block: string;
  soft: string;
  accent: string;
}

/** De cada lugar: el color del cartel y del botón, y sus dos paletas. */
const PLACES: Record<Place, { solid: string; light: Wash; dark: Wash }> = {
  sotano: { solid: '#9C3024', light: { bg: '#FBF0DF', block: '#FFF9EC', soft: '#F7DCC8', accent: '#94291B' }, dark: { bg: '#1F151B', block: '#2C1F25', soft: '#50302C', accent: '#FFB08A' } },
  hierro: { solid: '#8E3A22', light: { bg: '#FAF0E0', block: '#FFF9ED', soft: '#F3DFC6', accent: '#87331A' }, dark: { bg: '#1E1619', block: '#2B2123', soft: '#4C3429', accent: '#FFB980' } },
  tatami: { solid: '#0F5F5C', light: { bg: '#F3F0E0', block: '#FCFAEE', soft: '#CFE6D8', accent: '#0C5A55' }, dark: { bg: '#121D1F', block: '#1C2B2C', soft: '#1F4A48', accent: '#94DCC0' } },
  academia: { solid: '#0F5F5C', light: { bg: '#F7F0E0', block: '#FFFAEE', soft: '#D6E6D6', accent: '#0C5A55' }, dark: { bg: '#171C1E', block: '#22292A', soft: '#25484A', accent: '#94DCC0' } },
  lago: { solid: '#54415F', light: { bg: '#F8EFE2', block: '#FFF9EF', soft: '#E8DAE2', accent: '#54415F' }, dark: { bg: '#1C1822', block: '#292331', soft: '#453950', accent: '#E3C4D6' } },
  hamaca: { solid: '#93431E', light: { bg: '#FCF1DE', block: '#FFFAEE', soft: '#F8DFBE', accent: '#8A3D18' }, dark: { bg: '#201711', block: '#2E221A', soft: '#533A26', accent: '#FFC284' } },
};

const claro = ({ bg, block, soft, accent }: Wash, solid: string) => ({
  /** Fondo de Hoy y de lo que va a pantalla completa. */
  bg,
  /** Fondo de las listas agrupadas (Diario, Tú, la hoja). */
  grouped: bg,
  /** Bloque de una lista agrupada. */
  cell: block,
  /** Bloque suelto sobre `bg`: avisos. */
  card: block,
  /** Relleno de botones y campos que no son el principal. */
  fill: '#F1E4CE',
  /** Lo mismo, presionado. */
  fillPressed: '#E4D3B8',
  /** Un botón que no es el principal: papel con una orilla fina, para que no parezca apagado. */
  button: block,
  buttonLine: 'rgba(42, 27, 32, 0.16)',
  /** El segmento elegido. */
  thumb: block,
  /** La hoja que sube desde abajo. */
  sheet: bg,
  /** Barras y botones que flotan. Sólido: en Android desenfocar en vivo sale caro. */
  floating: block,
  floatingLine: 'rgba(42, 27, 32, 0.09)',
  /** La pestaña elegida, dentro de la barra. */
  floatingOn: soft,
  shadow: '#2A1B20',
  /** Para lo que deja ver el fondo. */
  clear: 'transparent',
  /** Detrás de un menú o panel: oscurece lo demás sin taparlo. */
  scrim: 'rgba(30, 16, 20, 0.34)',
  line: 'rgba(42, 27, 32, 0.11)',
  text: '#2A1B20',
  muted: '#6B564E',
  // Solo para líneas y marcas, nunca para texto: no llega al contraste mínimo.
  faint: '#C9B49C',
  /** El color del lugar: ligas, lo elegido y el botón principal. */
  accent,
  accentSolid: solid,
  accentText: '#FFF8EC',
  accentSoft: soft,
  // Estos tres se leen también sobre botones (`fill`): 4.5 de contraste o más (theme.test.ts).
  ok: '#1F5F33',
  warn: '#804300',
  danger: '#B3121B',
  // Tu cuerpo (components/BodyMap.tsx): los mismos colores que las barras (`loadColors`), mostaza recuperándose y rojo cargado.
  bodyBase: '#EDDCC2',
  bodyHair: '#D2BC9C',
  bodyMid: '#C27A12',
  bodyFull: '#C22A26',
  bodyShade: 'rgba(60, 25, 0, 0.1)',
  // El mapa BJJ-gym (app/(tabs)/mapa.tsx): el verde del tapete para lo de BJJ, sea cual sea el lugar del día.
  mapMove: '#0F6B66',
});

export type Palette = ReturnType<typeof claro>;
export type Scheme = 'light' | 'dark';

// La noche de Barrio: ciruela cálida en vez del negro de iOS, y letra color crema.
const oscuro = ({ bg, block, soft, accent }: Wash, solid: string): Palette => ({
  button: '#40302F',
  buttonLine: 'transparent',
  bg,
  grouped: bg,
  cell: block,
  card: block,
  fill: '#3D2D30',
  fillPressed: '#503D3E',
  thumb: '#66504F',
  sheet: bg,
  floating: block,
  floatingLine: 'rgba(255, 229, 178, 0.13)',
  floatingOn: soft,
  shadow: '#000000',
  clear: 'transparent',
  scrim: 'rgba(0, 0, 0, 0.6)',
  line: 'rgba(243, 228, 204, 0.12)',
  text: '#F3E4CC',
  muted: '#BCA89B',
  faint: '#6E5A55',
  accent,
  accentSolid: solid,
  accentText: '#FFF8EC',
  accentSoft: soft,
  ok: '#7ED09A',
  warn: '#F2B45A',
  danger: '#FF9385',
  bodyBase: '#4A3836',
  bodyHair: '#66504C',
  bodyMid: '#E59A32',
  bodyFull: '#F2604F',
  bodyShade: 'rgba(0, 0, 0, 0.16)',
  mapMove: '#68C8AE',
});

export interface Tone {
  /** Degradado del disco, de arriba a abajo. */
  from: string;
  to: string;
  /** Degradado del disco cuando lleva texto encima: más hondo, para que la letra se lea. */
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
 * Las barras de cómo estás (components/LoadBar.tsx): verde fresca, roja cargada. Siempre con su palabra al lado: el color no va
 * solo. Se ven sobre la fila en los dos modos (theme.test.ts).
 */
export const loadColors: Record<Scheme, { from: string; mid: string; to: string }> = {
  light: { from: '#14837A', mid: '#B3690A', to: '#C22A26' },
  dark: { from: '#3CB49C', mid: '#E59A32', to: '#F2604F' },
};

const toneFrom = (solid: string, text: string, dark: boolean): Tone => ({
  from: mix(solid, '#FFB35E', 0.4),
  to: solid,
  deep: mix(solid, '#FFB35E', 0.08),
  solid,
  text,
  soft: mix(solid, dark ? '#000000' : '#FFFFFF', dark ? 0.1 : 0.4),
});

export interface Theme {
  scheme: Scheme;
  place: Place;
  color: Palette;
  /** El color del lugar de hoy: el cartel, el disco y el botón principal (decisión 0079). */
  tone: Tone;
}

/** Los lugares con color propio. */
export const PLACE_IDS = Object.keys(PLACES) as Place[];

const build = (place: Place, scheme: Scheme): Theme => {
  const { solid, light, dark } = PLACES[place];
  const color = scheme === 'dark' ? oscuro(dark, solid) : claro(light, solid);
  return { scheme, place, color, tone: toneFrom(solid, color.accent, scheme === 'dark') };
};
const THEMES = Object.fromEntries(PLACE_IDS.map((p) => [p, { light: build(p, 'light'), dark: build(p, 'dark') }])) as Record<Place, Record<Scheme, Theme>>;

export const themeOf = (place: Place, scheme: Scheme): Theme => THEMES[place][scheme];

// El lugar de hoy, para toda la app. Lo pone Hoy al saber qué toca (lib/place.ts); antes de eso, el sótano.
export const DEFAULT_PLACE: Place = 'sotano';
let place: Place = DEFAULT_PLACE;
const watching = new Set<() => void>();
export function setPlace(next: Place) {
  if (next === place) return;
  place = next;
  for (const f of watching) f();
}
const watchPlace = (f: () => void) => {
  watching.add(f);
  return () => {
    watching.delete(f);
  };
};
export const currentPlace = () => place;

/** Modo gym (decisión 0093): mientras entrenas, esa pantalla va con la luz baja aunque el teléfono esté en claro. Solo la pone el entreno. */
export const GymLight = createContext(false);

export function useTheme(): Theme {
  const at = useSyncExternalStore(watchPlace, currentPlace, currentPlace);
  const phone = useColorScheme();
  return THEMES[at][useContext(GymLight) || phone === 'dark' ? 'dark' : 'light'];
}

/** El color de cada cosa que se anota: el gym, ladrillo; el jiu jitsu, el verde del tapete. En sellos, aros y semanas, sin importar el lugar de hoy. */
const KINDS: Record<'gym' | 'bjj', Record<Scheme, Tone>> = {
  gym: { light: { ...toneFrom('#A83427', '#94291B', false), from: '#F08A4A', to: '#C8432F' }, dark: { ...toneFrom('#A83427', '#FFB08A', true), from: '#F08A4A', to: '#C8432F' } },
  bjj: { light: { ...toneFrom('#0F6B66', '#0C5A55', false), from: '#3CB49C', to: '#0F6B66' }, dark: { ...toneFrom('#0F6B66', '#94DCC0', true), from: '#3CB49C', to: '#0F6B66', soft: '#279C8A' } },
};
export const kindTone = (kind: 'gym' | 'bjj', scheme: Scheme): Tone => KINDS[kind][scheme];

/**
 * Lo que va sobre el cartel (components/Cartel.tsx): crema sobre el color del lugar, igual en claro y en oscuro.
 * `pill` oscurece en vez de aclarar: así la letra se lee en cualquier lugar (theme.test.ts).
 */
export const cartelColors = { paper: '#FFF1D8', soft: '#FFF1D8', pill: 'rgba(27, 16, 38, 0.24)', dot: 'rgba(255, 241, 216, 0.45)' };

// ── Los monitos (components/Sprite.tsx) y las escenas (components/Scene.tsx) ─────

// Seis tonos por material, de la línea al brillo, en el orden de SPRITE_LETTERS (figures/sprites.ts, decisión 0068). Las
// sombras se van al morado y las luces a lo cálido: por eso el monito y su lugar se ven del mismo mundo.
const SPRITE_RAMPS: Record<Exclude<keyof typeof SPRITE_LETTERS, 'belt'>, readonly string[]> = {
  skin: ['#7E3438', '#A84F45', '#CC7355', '#EB9A70', '#FFBC8F', '#FFDDB8'],
  hair: ['#1B1026', '#2A1830', '#40203A', '#5C2C44', '#7C3C50', '#A85C60'],
  gi: ['#6A6C8C', '#A3A5BC', '#CFCFDA', '#EDEBE8', '#FFF9EE', '#FFFFFF'],
  tank: ['#0C4A48', '#0F6A64', '#128479', '#16A090', '#3CC2AC', '#86E4CC'],
  shorts: ['#1B1026', '#2C1A36', '#40264A', '#563460', '#744C7C', '#9C74A0'],
  shoe: ['#8C5A50', '#C89A7E', '#EBD0AE', '#FFF1D8', '#FFFAF0', '#FFFFFF'],
  band: ['#8A2410', '#B83418', '#E04A22', '#FF6A3C', '#FF9468', '#FFC4A0'],
  iron: ['#1B1026', '#2C2036', '#423449', '#5E4E62', '#857484', '#BBAAB2'],
  steel: ['#5A4658', '#7E6A78', '#A8949C', '#CDBCBC', '#EEE2D8', '#FFFFFF'],
  // La venda: celeste, como la cinta elástica de los torneos. Se distingue de las cuatro pieles, del kimono, de la ropa y del naranja del cinturón.
  wrap: ['#173A5E', '#2A6E9E', '#4BA3D3', '#7CC8EC', '#A9E0F7', '#DDF5FD'],
};
const SPRITE_OUTLINE = '#1B1026';

/** Tu Atleta (decisión 0080): los tonos de piel y de pelo que se escogen en Tú. El primero de cada uno es el de siempre. */
export const SKIN_TONES = ['uno', 'dos', 'tres', 'cuatro'] as const;
export type SkinTone = (typeof SKIN_TONES)[number];
export const HAIR_TONES = ['ciruela', 'negro', 'rubio'] as const;
export type HairTone = (typeof HAIR_TONES)[number];
const SKIN: Record<SkinTone, readonly string[]> = {
  uno: SPRITE_RAMPS.skin,
  dos: ['#6E2D30', '#964A3A', '#BA6B4A', '#DA8F62', '#F0B081', '#F9D1A8'],
  tres: ['#5E2C28', '#83442F', '#A8613E', '#C98253', '#E0A271', '#F3C497'],
  cuatro: ['#2E1618', '#452320', '#62352A', '#804A36', '#A06547', '#C48A64'],
};
const HAIR_RAMP: Record<HairTone, readonly string[]> = {
  ciruela: SPRITE_RAMPS.hair,
  negro: ['#0C0912', '#15111E', '#201A2C', '#2E263D', '#443A57', '#655A7C'],
  rubio: ['#6B3A1E', '#8F5426', '#B87634', '#DB9C48', '#F2C46C', '#FFE3A0'],
};
/** El color con que se enseña cada tono al escogerlo. */
export const skinSwatch = (t: SkinTone): string => SKIN[t][3]!;
export const hairSwatch = (t: HairTone): string => HAIR_RAMP[t][3]!;

/** La cinta del de kimono, en los mismos seis tonos. La blanca lleva sombra lila para verse sobre el kimono. */
const SPRITE_BELT: Record<Belt, readonly string[]> = {
  white: ['#6E6A78', '#A39C9C', '#CFC7BC', '#F1EADB', '#FFF9EE', '#FFFFFF'],
  blue: ['#0B2358', '#123D8F', '#184DB0', '#1F5FD0', '#4F86E8', '#86AFF6'],
  purple: ['#2E1658', '#4A2A85', '#59349C', '#6A3FB5', '#8C66D1', '#B596EA'],
  brown: ['#35200F', '#4E2E18', '#643C20', '#7A4A2A', '#9A6740', '#C08C60'],
  black: ['#07070A', '#121216', '#1B1B21', '#26262C', '#44444E', '#6E6E7C'],
};

const rampLetters = (material: keyof typeof SPRITE_LETTERS, tones: readonly string[]) => [...SPRITE_LETTERS[material]].map((letter, k) => [letter, tones[k]!] as const);
const SPRITE_BASE: Readonly<Record<string, string>> = {
  o: SPRITE_OUTLINE,
  ...Object.fromEntries((Object.keys(SPRITE_RAMPS) as (keyof typeof SPRITE_RAMPS)[]).flatMap((m) => rampLetters(m, SPRITE_RAMPS[m]))),
};
const palettes = new Map<string, Readonly<Record<string, string>>>();

/** Los colores de un monito: lo de siempre, tu cinta, y tu piel y tu pelo si los escogiste. */
export function spritePalette(belt: Belt, skin: SkinTone = 'uno', hair: HairTone = 'ciruela'): Readonly<Record<string, string>> {
  const key = `${belt}/${skin}/${hair}`;
  const known = palettes.get(key);
  if (known) return known;
  const made = {
    ...SPRITE_BASE,
    ...Object.fromEntries([...rampLetters('belt', SPRITE_BELT[belt]), ...rampLetters('skin', SKIN[skin]), ...rampLetters('hair', HAIR_RAMP[hair])]),
  };
  palettes.set(key, made);
  return made;
}

/** Los discos de la barra (components/PlateBar.tsx), del más pesado al más ligero: el número dice cuál es, no el color. */
export const plateColors = ['#A8372A', '#1F5FD0', '#E0A53A', '#0F6A64', '#B9A68E'] as const;

// Los recuerdos y el gato (figures/keepsakes.ts), y la luz que les toca a cada hora para que no parezcan pegados encima.
const THING_COLORS: Readonly<Record<string, string>> = {
  l: '#2E6A4A', G: '#3CB49C', p: '#C24A40', P: '#97384A', w: '#FFF1D8', c: '#FFC674', h: '#40203A', s: '#CB996A', k: '#FFFAEE',
  b: '#1F5FD0', r: '#1B1026', g: '#3CB49C', y: '#FFD98A', o: '#B98258', d: '#5C4038', n: '#2E1836', q: '#CC7355',
};
const THING_LIGHT: Record<DayPart, readonly [string, number]> = { amanecer: ['#D98A5A', 0.14], dia: ['#FFE9BE', 0.04], tarde: ['#C8602E', 0.2], noche: ['#33204A', 0.38] };
export const keepsakePalette = (part: DayPart): Readonly<Record<string, string>> =>
  Object.fromEntries(Object.entries(THING_COLORS).map(([k, c]) => [k, k === 'y' ? c : mix(c, ...THING_LIGHT[part])]));

/** La sombra de contacto bajo el apoyo del monito (MONITOS.md, regla del suelo): el morado del contorno, translúcido. */
export const spriteShadow = { color: SPRITE_OUTLINE, opacity: 0.34 };

/**
 * Lo que la app pinta junto a las escenas: el grano del emblema, el halo del disco del atardecer, y el papel y la tinta
 * de las escenas, para lo que va encima de ellas (la fecha y el «Hoy»), que no cambia en oscuro.
 */
export const sceneColors = { grain: '#FFFFFF', sunHalo: '#FF9F55', paper: '#FFF1D8', ink: '#2A1B20' };

/** Lo que mide cada letra del póster (Archivo expandida, en mayúsculas), en centésimas de su tamaño. Sale del archivo de la fuente. */
const POSTER_WIDE: Record<string, number> = { I: 39, J: 74, L: 75, F: 77, E: 82, P: 83, T: 83, Z: 83, S: 84, B: 89, C: 89, D: 89, V: 89, R: 90, A: 91, X: 91, Y: 91, K: 95, U: 95, M: 112, W: 117 };
const wide = (word: string) => [...word.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')].reduce((n, c) => n + (POSTER_WIDE[c] ?? (/[A-Z]/.test(c) ? 96 : 78)) / 100, 0);
/** Más chico ya no se lee como título: ahí una palabra larguísima de una rutina tuya sí se parte. */
const POSTER_LEAST = 16;
/** Entre letra y letra, junto un poco. */
const POSTER_TIGHT = -0.02;
/** Un poco de aire: cada teléfono redondea a su modo. */
const POSTER_AIR = 0.98;

/**
 * El tamaño del póster de Hoy según el título: los cortos, enormes; los largos, más chicos. Y nunca más de lo que deja la palabra más larga en el
 * ancho que hay (`room`): con 320 puntos «DESCANSO» se partía en dos.
 */
export function posterSize(title: string, room: number): { fontSize: number; lineHeight: number; letterSpacing: number } {
  // Lo que manda es la palabra más larga: no se puede partir, y esta letra es ancha.
  const word = Math.max(...title.split(' ').map((w) => w.length));
  const usual = title.length <= 10 && word <= 8 ? 46 : word <= 9 ? 38 : word <= 11 ? 32 : 27;
  const longest = Math.max(...title.split(/\s+/).map((w) => wide(w) + w.length * POSTER_TIGHT));
  const fontSize = Math.max(POSTER_LEAST, Math.min(usual, Math.floor((room * POSTER_AIR) / longest)));
  return { fontSize, lineHeight: Math.round(fontSize * 1.04), letterSpacing: Math.round(fontSize * POSTER_TIGHT * 100) / 100 };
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
  ink: '#1B1026',
  grain: '#FFFFFF',
  sky: ['#5C2744', '#C24A40', '#FFB35E'] as const,
  rim: '#FFD2A1',
  /** La cinta blanca sobre una figura blanca: un gris lila para que se vea. */
  beltOnLight: '#CFC7BC',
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
  /** Los títulos: Archivo expandida, la letra de los carteles de pelea (decisión 0079). */
  black: 'Archivo_900Black_Expanded',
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
  large: { fontFamily: font.black, fontSize: 32, lineHeight: 38, letterSpacing: -0.64 },
  title: { fontFamily: font.black, fontSize: 25, lineHeight: 31, letterSpacing: -0.5 },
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
  poster: { fontFamily: font.black, fontSize: 46, lineHeight: 48, letterSpacing: -0.9, textTransform: 'uppercase' },
  /** Lo que va arriba del póster («HOY TOCA»): chico, espaciado. */
  kicker: { fontFamily: font.heavy, fontSize: 13, lineHeight: 17, letterSpacing: 2.6, textTransform: 'uppercase' },
} satisfies Record<string, TextStyle>;

/** Resorte suave, sin rebote: el único movimiento de la app. Para withSpring de reanimated. */
export const SPRING = { duration: 520, dampingRatio: 1 };

/** Lo que acepta StyleSheet.create. RN 0.88 ya no exporta NamedStyles. */
type Styles = Parameters<typeof StyleSheet.create>[0];

/**
 * Estilos con los colores del tema: se arman una vez por lugar y modo (claro y oscuro) y el hook devuelve el que toca.
 *   const useStyles = makeStyles((t) => ({ screen: { backgroundColor: t.color.bg } }));
 *   const styles = useStyles();
 * El `& Styles` es el mismo truco de StyleSheet.create: da el tipo esperado a cada estilo para que 'row' siga
 * siendo 'row' y no se ensanche a string.
 */
export function makeStyles<T extends Styles>(build: (t: Theme) => T & Styles): () => Readonly<T> {
  const sheets: Partial<Record<`${Place}-${Scheme}`, Readonly<T>>> = {};
  return function useStyles() {
    const theme = useTheme();
    return (sheets[`${theme.place}-${theme.scheme}`] ??= StyleSheet.create(build(theme)));
  };
}
