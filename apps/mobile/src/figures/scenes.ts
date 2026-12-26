// Generado por tools/escenas/build.mjs: no se edita a mano (decisiones 0029 y 0068).
// Los lugares de Hoy: escenas con luz y profundidad, sin personaje. El monito va encima, parado en `ground` y centrado en
// `x`, medidos en la caja de la escena (SCENE_BOX). Cuál sale hoy lo decide lib/scenes.ts (nextScene, en packages/core).
import type { SceneKind } from '@rolar/core';

export interface Scene {
  id: string;
  kind: SceneKind;
  name: string;
  ground: number;
  x: number;
  /** El color de la orilla de arriba, medido en la imagen: la franja de la hora va de ese color. */
  top: string;
  /** Si el rincón donde Hoy escribe la fecha y el título es oscuro: el texto va claro. */
  dark: boolean;
  /** La imagen empaquetada en la app (lo que devuelve `require`). */
  image: number;
}

export const SCENE_BOX = { width: 390, height: 400 };

export const SCENES: readonly Scene[] = [
  { id: 'academia', kind: 'bjj', name: 'Academia', ground: 370, x: 196, top: '#422D71', dark: false, image: require('../../assets/escenas/academia.webp') },
  { id: 'tatami', kind: 'bjj', name: 'Tatami', ground: 370, x: 196, top: '#4F3160', dark: true, image: require('../../assets/escenas/tatami.webp') },
  { id: 'hierro', kind: 'gym', name: 'Hierro', ground: 370, x: 196, top: '#241753', dark: true, image: require('../../assets/escenas/hierro.webp') },
  { id: 'sotano', kind: 'gym', name: 'Sótano', ground: 370, x: 196, top: '#2D1B67', dark: true, image: require('../../assets/escenas/sotano.webp') },
  { id: 'lago', kind: 'rest', name: 'Lago', ground: 370, x: 196, top: '#BF9AC9', dark: false, image: require('../../assets/escenas/lago.webp') },
  { id: 'hamaca', kind: 'rest', name: 'Hamaca', ground: 370, x: 196, top: '#CB8EBD', dark: false, image: require('../../assets/escenas/hamaca.webp') },
];

/** El atardecer en un disco, para el estilo «Atardecer»: cuadrado de `size`. */
export const SUNSET = { size: 300, ground: 236, x: 150, image: require('../../assets/escenas/atardecer.webp') as number };
