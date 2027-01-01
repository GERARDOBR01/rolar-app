// Como useFocusEffect de expo-router, sin su hueco: al entrar a tu cuenta, Hoy se monta antes de que la navegación lo dé por
// enfocado y el aviso de foco no llega nunca. Hoy se quedaba en «Preparando tu día» y sin bienvenida hasta cerrar la app.
// useIsFocused lee el foco en cada pintada, así que no depende del aviso.
import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';

/** `effect` debe ser estable (useCallback). Corre con la pantalla enfocada; lo que regrese se corre al perder el foco. */
export function useScreenFocus(effect: () => void | (() => void)): void {
  const focused = useIsFocused();
  useEffect(() => (focused ? effect() : undefined), [focused, effect]);
}
