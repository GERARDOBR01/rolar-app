// Lo que se ve si una pantalla falla al pintarse: en vez de una pantalla en blanco, qué pasó y cómo seguir.
// Lo guardado en el teléfono (audios, buzón) no se toca: volver a intentar solo vuelve a pintar.
import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { reportError } from '@/lib/errors';
import { makeStyles, space, type } from '@/theme';

import { Button, Muted } from './ui';

export function ErrorScreen({ error, retry }: ErrorBoundaryProps) {
  const styles = useStyles();
  // Si falló antes de que se quitara la pantalla de inicio, se quedaría tapando esta.
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  useEffect(() => reportError(error), [error]);
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Algo falló.</Text>
      <Muted>Tus notas y sesiones siguen guardadas en el teléfono.</Muted>
      <Text style={styles.detail} numberOfLines={4}>
        {error.message}
      </Text>
      <Button label="Volver a intentar" onPress={retry} />
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.bg, padding: space.xl, gap: space.md, justifyContent: 'center' },
  title: { ...type.heading, color: color.text },
  detail: { ...type.small, color: color.muted, marginBottom: space.md },
}));
