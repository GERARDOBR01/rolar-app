// Generado por tools/escenas/barrio.mjs: no se edita a mano (decisiones 0029, 0068 y 0079).
// Los lugares de Hoy, en pixeles y a cuatro horas del día, sin personaje. El monito va encima, parado en `ground` y centrado en
// `x`, medidos en la caja de la escena (SCENE_BOX). Cuál sale hoy lo decide lib/scenes.ts (nextScene, en packages/core).
import type { DayPart, SceneKind } from '@rolar/core';

export type Place = 'academia' | 'tatami' | 'hierro' | 'sotano' | 'lago' | 'hamaca';

export interface Scene {
  id: Place;
  kind: SceneKind;
  name: string;
  ground: number;
  x: number;
  at: Record<DayPart, SceneLight>;
}

/** Un lugar a una hora. */
export interface SceneLight {
  /** El color de la orilla de arriba, medido en la imagen: la franja de la hora va de ese color. */
  top: string;
  /** Si la orilla de arriba es oscura: la hora del teléfono va clara. */
  dark: boolean;
  /** La imagen empaquetada en la app (lo que devuelve `require`). */
  image: number;
}

export const SCENE_BOX = { width: 390, height: 400 };

export const SCENES: readonly Scene[] = [
  {
    id: 'academia', kind: 'bjj', name: 'Academia', ground: 370, x: 196,
    at: {
      noche: { top: '#25102E', dark: true, image: require('../../assets/escenas/academia-noche.webp') },
      amanecer: { top: '#431A30', dark: true, image: require('../../assets/escenas/academia-amanecer.webp') },
      dia: { top: '#431E3E', dark: false, image: require('../../assets/escenas/academia-dia.webp') },
      tarde: { top: '#431826', dark: true, image: require('../../assets/escenas/academia-tarde.webp') },
    },
  },
  {
    id: 'tatami', kind: 'bjj', name: 'Tatami', ground: 370, x: 196,
    at: {
      noche: { top: '#331533', dark: true, image: require('../../assets/escenas/tatami-noche.webp') },
      amanecer: { top: '#5C2236', dark: true, image: require('../../assets/escenas/tatami-amanecer.webp') },
      dia: { top: '#5C2744', dark: true, image: require('../../assets/escenas/tatami-dia.webp') },
      tarde: { top: '#5C1E2A', dark: true, image: require('../../assets/escenas/tatami-tarde.webp') },
    },
  },
  {
    id: 'hierro', kind: 'gym', name: 'Hierro', ground: 370, x: 196,
    at: {
      noche: { top: '#180D26', dark: true, image: require('../../assets/escenas/hierro-noche.webp') },
      amanecer: { top: '#291328', dark: true, image: require('../../assets/escenas/hierro-amanecer.webp') },
      dia: { top: '#291633', dark: true, image: require('../../assets/escenas/hierro-dia.webp') },
      tarde: { top: '#2A1320', dark: true, image: require('../../assets/escenas/hierro-tarde.webp') },
    },
  },
  {
    id: 'sotano', kind: 'gym', name: 'Sótano', ground: 370, x: 196,
    at: {
      noche: { top: '#220F2D', dark: true, image: require('../../assets/escenas/sotano-noche.webp') },
      amanecer: { top: '#3D192F', dark: true, image: require('../../assets/escenas/sotano-amanecer.webp') },
      dia: { top: '#3D1D3C', dark: true, image: require('../../assets/escenas/sotano-dia.webp') },
      tarde: { top: '#3D1625', dark: true, image: require('../../assets/escenas/sotano-tarde.webp') },
    },
  },
  {
    id: 'lago', kind: 'rest', name: 'Lago', ground: 370, x: 196,
    at: {
      noche: { top: '#715C6B', dark: true, image: require('../../assets/escenas/lago-noche.webp') },
      amanecer: { top: '#CD9772', dark: false, image: require('../../assets/escenas/lago-amanecer.webp') },
      dia: { top: '#CDAC90', dark: false, image: require('../../assets/escenas/lago-dia.webp') },
      tarde: { top: '#CD8759', dark: false, image: require('../../assets/escenas/lago-tarde.webp') },
    },
  },
  {
    id: 'hamaca', kind: 'rest', name: 'Hamaca', ground: 370, x: 196,
    at: {
      noche: { top: '#765854', dark: true, image: require('../../assets/escenas/hamaca-noche.webp') },
      amanecer: { top: '#D59158', dark: false, image: require('../../assets/escenas/hamaca-amanecer.webp') },
      dia: { top: '#D5A570', dark: false, image: require('../../assets/escenas/hamaca-dia.webp') },
      tarde: { top: '#D58146', dark: false, image: require('../../assets/escenas/hamaca-tarde.webp') },
    },
  },
];

/** El atardecer en un disco, para el estilo «Atardecer»: cuadrado de `size`. */
export const SUNSET = { size: 300, ground: 236, x: 150, image: require('../../assets/escenas/atardecer.webp') as number };
