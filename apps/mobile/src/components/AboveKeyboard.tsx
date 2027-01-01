// Lo que lleva campos de texto sube encima del teclado. En Android la app va de orilla a orilla y la ventana ya no se encoge
// sola: sin esto, el teclado tapaba el botón y no había cómo bajar hasta él (docs.expo.dev/guides/keyboard-handling).
import { useHeaderHeight } from 'expo-router/react-navigation';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView } from 'react-native';

export function AboveKeyboard({ children }: { children: ReactNode }) {
  // Lo que mide el encabezado de la pantalla, para no contar de más ni de menos. Sin encabezado, cero.
  const header = useHeaderHeight();
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={header} style={{ flex: 1 }}>
      {children}
    </KeyboardAvoidingView>
  );
}
