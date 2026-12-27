// Licencias: de quién son las letras y los paquetes que van en la app, con su aviso y su texto completo, como piden la OFL, la
// MIT, la BSD y la Apache. La lista se arma con tools/licencias/licencias.mjs.
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet, Button, Group, LinkRow, Muted } from '@/components/ui';
import { reportError } from '@/lib/errors';
import { cargarLicencias, porAviso, titulo, type GrupoDeLicencia, type Licencias } from '@/lib/licencias';
import { makeStyles, space } from '@/theme';

export default function LicenciasScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<Licencias | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<GrupoDeLicencia | null>(null);

  const load = () =>
    cargarLicencias().then(setData, (e: unknown) => {
      reportError(e);
      setFailed(true);
    });
  useEffect(() => void load(), []);

  if (!data) {
    return (
      <View style={styles.wait}>
        <Muted>{failed ? 'No se pudo abrir la lista.' : 'Abriendo la lista…'}</Muted>
        {failed && (
          <Button
            variant="secondary"
            label="Reintentar"
            onPress={() => {
              setFailed(false);
              void load();
            }}
          />
        )}
      </View>
    );
  }
  return (
    <>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}>
        <Muted style={styles.intro}>Rolar usa trabajo de otras personas. Aquí está de quién es y con qué permiso.</Muted>
        <Group title="Letras">
          {data.letras.map((l) => (
            <LinkRow key={l.nombre} label={l.nombre} value={l.licencia} onPress={() => setOpen({ ...l, nombres: [l.nombre] })} />
          ))}
        </Group>
        <Group title="Paquetes">
          {porAviso(data.paquetes).map((g) => (
            <LinkRow key={g.nombres[0]} label={titulo(g)} value={g.licencia} onPress={() => setOpen(g)} />
          ))}
        </Group>
      </ScrollView>
      <BottomSheet visible={open !== null} title={open ? titulo(open) : ''} onClose={() => setOpen(null)}>
        {open && (
          <View style={styles.sheet}>
            {open.nombres.length > 1 && <Muted>{open.nombres.join(', ')}</Muted>}
            {open.aviso ? <Muted style={styles.notice}>{open.aviso}</Muted> : null}
            <Muted>{data.textos[open.texto]}</Muted>
          </View>
        )}
      </BottomSheet>
    </>
  );
}

const useStyles = makeStyles(({ color }) => ({
  wait: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl },
  content: { paddingHorizontal: space.lg, paddingTop: space.md, gap: 26 },
  intro: { paddingHorizontal: space.lg },
  sheet: { gap: space.md, paddingHorizontal: space.sm, paddingBottom: space.lg },
  notice: { color: color.text },
}));
