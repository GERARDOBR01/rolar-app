// La guía del gym (core/guide.ts): se abre desde Diario > Ejercicios. Cada tema en su pantalla, corto.
import { PRINCIPLES } from '@rolar/catalog';
import { COMEBACK_OFFERED } from '@rolar/core';
import { router } from 'expo-router';
import { ScrollView } from 'react-native';

import { Group, LinkRow, Muted } from '@/components/ui';
import { makeStyles, space } from '@/theme';

// Calentar y el dolor ya tienen su tema completo arriba.
const SHOWN = PRINCIPLES.filter((p) => p.id !== 'warm_up' && p.id !== 'pain');

const open = (tema: string) => () => router.push({ pathname: '/guia/[tema]', params: { tema } });

export default function Guia() {
  const styles = useStyles();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Group title="Antes y después">
        <LinkRow label="Calentar" value="Según el día" onPress={open('calentar')} />
        <LinkRow label="Estirar" value="Para moverte mejor" onPress={open('estirar')} />
        <LinkRow label="Recuperarte" value="Qué sí ayuda" onPress={open('recuperar')} />
        {COMEBACK_OFFERED && <LinkRow label="Volver de un dolor" value="Por zona" onPress={open('volver')} />}
      </Group>
      <Group title="Músculo y fuerza">
        {SHOWN.map((p) => (
          <LinkRow key={p.id} label={p.title} value="" onPress={open(p.id)} />
        ))}
      </Group>
      <Muted style={styles.foot}>Es información general, no consejo médico.</Muted>
    </ScrollView>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  content: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xxl, gap: 26 },
  foot: { paddingHorizontal: space.lg },
}));
