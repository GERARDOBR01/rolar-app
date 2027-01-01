// De qué color va la hora del teléfono, según la pantalla que tiene el foco. Al pasar de una a otra, la que llega pone la suya antes de que la
// que se va suelte la de ella: por eso se cuentan, en vez de que cada una la regrese a «auto» y borre la de la otra.
import { useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback } from 'react';

type Style = 'light' | 'dark';
const asked = new Map<symbol, Style>();
const apply = () => setStatusBarStyle([...asked.values()].at(-1) ?? 'auto');

/** Pide la hora clara u oscura. Regresa cómo soltarla. */
export function askStatusBar(style: Style): () => void {
  const id = Symbol();
  asked.set(id, style);
  apply();
  return () => {
    asked.delete(id);
    apply();
  };
}

/** Mientras esta pantalla tenga el foco. Null: la del teléfono. */
export function useStatusBar(style: Style | null): void {
  useFocusEffect(useCallback(() => (style ? askStatusBar(style) : undefined), [style]));
}
