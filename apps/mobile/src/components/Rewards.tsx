// Tu racha de semanas y tus insignias (decisión 0022), para Diario > Ejercicios. Las ganadas son medallas de atardecer
// (decisión 0023): cielo, aro dorado, aro interior y grano. Las que faltan, en gris y con cómo se ganan. Tocar una dice
// cómo se gana y cuándo la ganaste.
// Sin castigo: si la racha se cortó, se ve tu mejor racha, no lo que perdiste.
import { WEEK_DAYS, type Badge, type WeekStreak } from '@rolar/core';
import { useId, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Pattern, Stop } from 'react-native-svg';

import { makeStyles, pictoColors as C, space, type, useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { BottomSheet, Group, GroupBox, Muted, useLargeText } from './ui';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const shortDate = (d: string) => `${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

/** Lo que va dentro del disco: el número del hito, o un ícono para las que no son de contar. */
function markOf(b: Badge): { text?: string; icon?: IconName } {
  const n = b.id.split('-').at(-1);
  if (n && /^\d+$/.test(n)) return { text: n };
  if (b.id === 'de-vuelta') return { icon: 'check' };
  return { icon: 'mat' };
}

/** La medalla de una insignia ganada: el cielo del atardecer, aro dorado, aro interior y grano. */
function Medal({ size }: { size: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
      <Defs>
        <LinearGradient id={`${id}s`} x1="0.3" y1="0" x2="0.7" y2="1">
          <Stop offset="0" stopColor={C.sky[0]} />
          <Stop offset="0.6" stopColor={C.sky[1]} />
          <Stop offset="1" stopColor={C.sky[2]} />
        </LinearGradient>
        <Pattern id={`${id}g`} width={3} height={3} patternUnits="userSpaceOnUse">
          <Circle cx={1} cy={1} r={0.45} fill={C.grain} fillOpacity={0.12} />
        </Pattern>
      </Defs>
      <Circle cx={32} cy={32} r={31} fill={`url(#${id}s)`} />
      <Circle cx={32} cy={32} r={31} fill={`url(#${id}g)`} />
      <Circle cx={32} cy={32} r={29.5} fill="none" stroke={C.rim} strokeWidth={3} />
      <Circle cx={32} cy={32} r={24} fill="none" stroke={C.figure} strokeOpacity={0.22} strokeWidth={1.5} />
    </Svg>
  );
}

export function StreakCard({ streak }: { streak: WeekStreak }) {
  const styles = useStyles();
  const title = streak.weeks === 0 ? 'Empieza tu racha' : streak.weeks === 1 ? '1 semana' : `${streak.weeks} semanas seguidas`;
  const week = streak.thisWeek ? 'Esta semana ya cuenta.' : `Esta semana: ${streak.daysThisWeek} de ${WEEK_DAYS} días para que cuente.`;
  const best = streak.best > streak.weeks ? ` Tu mejor: ${streak.best}.` : '';
  return (
    <Group title="Tu racha" note={`Cuenta cada semana con ${WEEK_DAYS} días de entreno, gym o jiu jitsu. Descansar no la rompe.`}>
      <GroupBox>
        <Text style={styles.streak}>{title}</Text>
        <Muted>
          {week}
          {best}
        </Muted>
      </GroupBox>
    </Group>
  );
}

/**
 * Lo que ya ganaste y, de cada tipo, la que sigue: dos filas al empezar, no las 19 de golpe (empujaban «Tus semanas»
 * fuera de la pantalla). Todas a un toque, en una hoja.
 */
export function shownBadges(badges: Badge[]): Badge[] {
  const kinds = new Set<string>();
  return badges.filter((b) => {
    if (b.earnedOn) return true;
    const kind = b.id.replace(/-\d+$/, '');
    if (kinds.has(kind)) return false;
    kinds.add(kind);
    return true;
  });
}

export function BadgeGrid({ badges }: { badges: Badge[] }) {
  const styles = useStyles();
  const [open, setOpen] = useState<Badge | null>(null);
  const [all, setAll] = useState(false);
  const earned = badges.filter((b) => b.earnedOn).length;
  const shown = shownBadges(badges);
  return (
    <>
      {/* Las hojas van fuera de la lista: adentro, cada una contaba como fila y dejaba una raya suelta. */}
      <Group title="Tus insignias" note={`${earned} de ${badges.length}. Toca una para ver cómo se gana.`}>
        <GroupBox>
          <Medals badges={shown} onOpen={setOpen} />
          {shown.length < badges.length && (
            <Pressable accessibilityRole="button" hitSlop={6} onPress={() => setAll(true)} style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
              <Text style={styles.moreText}>Ver las {badges.length}</Text>
            </Pressable>
          )}
        </GroupBox>
      </Group>
      <BottomSheet visible={all} title="Tus insignias" onClose={() => setAll(false)}>
        <ScrollView style={styles.allSheet}>
          <Medals
            badges={badges}
            onOpen={(b) => {
              setAll(false);
              setOpen(b);
            }}
          />
        </ScrollView>
      </BottomSheet>
      <BottomSheet visible={!!open} title={open?.title} onClose={() => setOpen(null)}>
        {open ? (
          <View style={styles.sheet}>
            <Text style={styles.sheetText}>{open.how}</Text>
            <Muted>{open.earnedOn ? `Ganada el ${shortDate(open.earnedOn)}.` : 'Todavía no.'}</Muted>
          </View>
        ) : null}
      </BottomSheet>
    </>
  );
}

/** Las medallas en cuadrícula de cuatro; de dos con la letra grande, para que quepan sus nombres. */
function Medals({ badges, onOpen }: { badges: Badge[]; onOpen: (b: Badge) => void }) {
  const styles = useStyles();
  const large = useLargeText();
  const { color } = useTheme();
  return (
    <View style={styles.grid}>
      {badges.map((b) => {
        const mark = markOf(b);
        const won = !!b.earnedOn;
        return (
          <Pressable
            key={b.id}
            accessibilityRole="button"
            accessibilityLabel={`${b.title}. ${b.earnedOn ? `Ganada el ${shortDate(b.earnedOn)}` : 'Todavía no'}`}
            onPress={() => onOpen(b)}
            style={({ pressed }) => [styles.cell, large && styles.cellLarge, pressed && styles.pressed]}
          >
            <View style={styles.disc}>
              {won ? <Medal size={56} /> : <View style={styles.empty} />}
              <View style={styles.mark}>
                {mark.text ? (
                  <Text style={[styles.markText, !won && styles.markOff]}>{mark.text}</Text>
                ) : (
                  <Icon name={mark.icon ?? 'mat'} color={won ? color.accentText : color.faint} size={22} />
                )}
              </View>
            </View>
            <Text style={[styles.label, !won && styles.labelOff]} numberOfLines={large ? 3 : 2}>
              {b.title}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  streak: { ...type.title, color: color.text, marginBottom: space.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.lg },
  cell: { width: '25%', alignItems: 'center', gap: space.xs, borderRadius: 12, paddingVertical: space.xs },
  cellLarge: { width: '50%' },
  pressed: { opacity: 0.6 },
  disc: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  empty: { width: 56, height: 56, borderRadius: 28, backgroundColor: color.fill },
  mark: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  markText: { ...type.headline, color: color.accentText },
  markOff: { color: color.faint },
  label: { ...type.caption, color: color.text, textAlign: 'center', paddingHorizontal: 2 },
  labelOff: { color: color.muted },
  sheet: { gap: space.sm, paddingHorizontal: space.sm, paddingBottom: space.lg },
  sheetText: { ...type.body, color: color.text },
  more: { alignSelf: 'center', marginTop: space.md, paddingVertical: space.sm, paddingHorizontal: space.lg, borderRadius: 12 },
  moreText: { ...type.callout, color: color.accent },
  allSheet: { maxHeight: 520 },
}));
