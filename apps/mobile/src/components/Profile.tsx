// Tu tarjeta en Tú: tu foto, tu nombre, tu cinta y tus números de siempre (core/stats.ts). Es tuya: no hay seguidores
// ni comparación con nadie (ESENCIA). Tocar la foto la cambia; tocar los números abre «Tu año».
import { BELT_NAME, kgLabel, monthYear, type Belt, type ProfileStats } from '@rolar/core';
import { Image } from 'expo-image';
import { Pressable, Text, View } from 'react-native';

import { makeStyles, radius, space, toneOf, type, useTheme } from '@/theme';

import { Icon } from './Icon';

export function ProfileCard({
  stats,
  avatar,
  name,
  belt,
  onPhoto,
  onName,
  onOpen,
}: {
  stats: ProfileStats | null;
  avatar: string | null;
  name: string;
  belt: Belt;
  onPhoto: () => void;
  onName: () => void;
  onOpen: () => void;
}) {
  const styles = useStyles();
  const { scheme, color } = useTheme();
  const tone = toneOf(1, scheme);
  const since = stats?.since ? `desde ${monthYear(stats.since)}` : null;
  const numbers = stats
    ? [
        { value: String(stats.workouts), label: stats.workouts === 1 ? 'entreno' : 'entrenos' },
        { value: String(stats.mats), label: stats.mats === 1 ? 'clase' : 'clases' },
        { value: String(stats.bestStreak), label: stats.bestStreak === 1 ? 'semana seguida' : 'semanas seguidas' },
        { value: kgLabel(stats.totalKg), label: 'movidos' },
      ]
    : [];
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={avatar ? 'Cambiar tu foto' : 'Poner tu foto'}
          onPress={onPhoto}
          style={({ pressed }) => [styles.photo, { backgroundColor: tone.solid }, pressed && styles.pressed]}
        >
          {avatar ? (
            <Image source={{ uri: avatar }} style={styles.photoImg} contentFit="cover" transition={150} accessible={false} />
          ) : name ? (
            <Text style={[styles.initial, { color: color.accentText }]}>{name.trim().charAt(0).toUpperCase()}</Text>
          ) : (
            <Icon name="plus" color={color.accentText} size={26} />
          )}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={name ? `Tu nombre: ${name}. Cambiarlo` : 'Poner tu nombre'} onPress={onName} style={styles.who}>
          <Text style={[styles.name, !name && { color: color.muted }]} numberOfLines={2}>
            {name || 'Tu nombre'}
          </Text>
          <Text style={styles.meta} numberOfLines={2}>
            {[`Cinta ${BELT_NAME[belt].toLowerCase()}`, since].filter(Boolean).join(' · ')}
          </Text>
        </Pressable>
      </View>
      {numbers.length > 0 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${numbers.map((n) => `${n.value} ${n.label}`).join(', ')}. Ver tu año`}
          onPress={onOpen}
          style={({ pressed }) => [styles.numbers, pressed && styles.pressed]}
        >
          {numbers.map((n) => (
            <View key={n.label} style={styles.number}>
              <Text maxFontSizeMultiplier={1.15} style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
                {n.value}
              </Text>
              <Text style={styles.label} numberOfLines={2}>
                {n.label}
              </Text>
            </View>
          ))}
        </Pressable>
      )}
    </View>
  );
}

const PHOTO = 72;

const useStyles = makeStyles(({ color }) => ({
  card: { backgroundColor: color.cell, borderRadius: radius.xl, padding: space.lg, gap: space.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  photo: { width: PHOTO, height: PHOTO, borderRadius: PHOTO / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  photoImg: { width: PHOTO, height: PHOTO },
  initial: { ...type.title },
  who: { flex: 1, gap: 2 },
  name: { ...type.title, color: color.text },
  meta: { ...type.sub, color: color.muted },
  numbers: { flexDirection: 'row', borderRadius: 12 },
  number: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 2 },
  value: { ...type.heading, color: color.text, fontVariant: ['tabular-nums'] },
  label: { ...type.caption, color: color.muted, textAlign: 'center' },
  pressed: { opacity: 0.6 },
}));
