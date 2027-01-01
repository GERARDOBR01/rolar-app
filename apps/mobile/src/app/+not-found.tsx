// Un enlace a una pantalla que no existe (de una versión anterior, o mal escrito).
import { router, Stack } from 'expo-router';
import { View } from 'react-native';

import { Body, Button, Title } from '@/components/ui';
import { makeStyles, space } from '@/theme';

export default function NotFound() {
  const styles = useStyles();
  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: '' }} />
      <Title>Esa pantalla no existe</Title>
      <Body>Puede que el enlace sea viejo.</Body>
      <Button label="Ir a Hoy" onPress={() => router.replace('/')} />
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({ screen: { flex: 1, backgroundColor: color.bg, padding: space.xl, gap: space.md, justifyContent: 'center' } }));
