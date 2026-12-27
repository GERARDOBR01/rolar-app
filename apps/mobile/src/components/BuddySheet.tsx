// Tu Atleta (decisión 0080): piel, pelo y peinado, con el monito enfrente para verlo antes de cerrar. Los tonos van con
// número, no con nombre: nadie tiene que ponerse una etiqueta. Solo se guarda en este teléfono (lib/buddy.ts).
import type { Belt } from '@rolar/core';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';

import type { HairStyle } from '@/figures/hair';
import { HAIR_STYLES } from '@/figures/hair';
import { saveBuddy, useBuddy, type Buddy } from '@/lib/buddy';
import { HAIR_TONES, hairSwatch, makeStyles, radius, SKIN_TONES, skinSwatch, space, type, useTheme } from '@/theme';

import { Sprite } from './Sprite';
import { BottomSheet, Button, Choice, Muted } from './ui';

const STYLE_NAME: Record<HairStyle, string> = { copete: 'Copete', corto: 'Corto', chino: 'Chino', chongo: 'Chongo' };
const HAIR_NAME = { ciruela: 'Ciruela', negro: 'Negro', rubio: 'Rubio' } as const;

export const buddyLabel = (b: Buddy): string => `Pelo ${HAIR_NAME[b.hair].toLowerCase()}, ${STYLE_NAME[b.cut].toLowerCase()}`;

function Swatches<T extends string>({ title, options, value, onChange }: { title: string; options: { value: T; color: string; name: string }[]; value: T; onChange: (v: T) => void }) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <View style={styles.block}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.swatches} accessibilityRole="radiogroup" accessibilityLabel={title}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              aria-checked={on}
              accessibilityLabel={o.name}
              onPress={() => onChange(o.value)}
              style={[styles.ring, { borderColor: on ? color.text : color.clear }]}
            >
              <View style={[styles.dot, { backgroundColor: o.color }]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function BuddySheet({ visible, onClose, userId, belt }: { visible: boolean; onClose: () => void; userId: string | undefined; belt: Belt }) {
  const styles = useStyles();
  const buddy = useBuddy();
  // En una pantalla corta, más chico: así se sigue viendo al escoger.
  const px = useWindowDimensions().height < 700 ? 1 : 1.5;
  const change = (patch: Partial<Buddy>) => userId && saveBuddy(userId, { ...buddy, ...patch });
  return (
    <BottomSheet visible={visible} title="Tu Atleta" onClose={onClose}>
      <View style={styles.sheet}>
        <View style={styles.stage}>
          <Sprite pose="rest" px={px} />
          <Sprite pose="bjj" belt={belt} px={px} />
        </View>
        <Swatches title="Piel" value={buddy.skin} onChange={(skin) => change({ skin })} options={SKIN_TONES.map((t, k) => ({ value: t, color: skinSwatch(t), name: `Tono ${k + 1} de ${SKIN_TONES.length}` }))} />
        <Swatches title="Color de pelo" value={buddy.hair} onChange={(hair) => change({ hair })} options={HAIR_TONES.map((t) => ({ value: t, color: hairSwatch(t), name: HAIR_NAME[t] }))} />
        <View style={styles.block}>
          <Text style={styles.title}>Peinado</Text>
          <Choice label="Peinado" fill options={HAIR_STYLES.map((h) => ({ value: h, label: STYLE_NAME[h] }))} value={buddy.cut} onChange={(cut) => change({ cut })} />
        </View>
        <Muted>Se queda en este teléfono: no sube a la nube. Si reinstalas la app, lo escoges otra vez.</Muted>
        <Button label="Listo" onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

const useStyles = makeStyles(({ color }) => ({
  sheet: { gap: space.lg, paddingBottom: space.lg },
  stage: { flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'flex-end', backgroundColor: color.fill, borderRadius: radius.lg, paddingVertical: space.sm },
  block: { gap: space.sm },
  title: { ...type.label, color: color.text },
  swatches: { flexDirection: 'row', gap: space.lg },
  ring: { width: 46, height: 46, borderRadius: 23, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: color.line },
}));
