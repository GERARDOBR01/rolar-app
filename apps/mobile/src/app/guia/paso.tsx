// Calentar y estirar, uno por pantalla: el dibujo en movimiento, cuánto y, si va por tiempo, un reloj. Primero unos segundos para
// acomodarte; al terminar vibra y pasa solo al siguiente. Lo que va contado lo avanzas tú.
// /guia/paso?tema=calentar&dia=push · tema: calentar o estirar; dia: push, pull, legs, bjj o all.
import { FOCI, guidePhases, stretchesFor, warmupFor, type Focus, type GuidePhase } from '@rolar/core';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { MoveFigure } from '@/components/MoveFigure';
import { Button, Muted } from '@/components/ui';
import { makeStyles, space, type } from '@/theme';

/** Para acomodarte antes de que corra el tiempo. */
const READY = 5;
const KEEP = 'paso';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function Paso() {
  const styles = useStyles();
  const { tema, dia } = useLocalSearchParams<{ tema?: string; dia?: string }>();
  const { height, width } = useWindowDimensions();
  const phases = useMemo(() => {
    const day = dia === 'bjj' || (FOCI as readonly string[]).includes(dia ?? '') ? (dia as Focus | 'bjj') : null;
    return guidePhases(tema === 'calentar' ? warmupFor(day ?? 'push') : stretchesFor(day));
  }, [tema, dia]);
  const [at, setAt] = useState(0);
  const phase = phases[at];
  const title = tema === 'calentar' ? 'Calentar' : 'Estirar';

  // La pantalla no se apaga mientras lo haces.
  useEffect(() => {
    activateKeepAwakeAsync(KEEP).catch(() => {});
    return () => void deactivateKeepAwake(KEEP).catch(() => {});
  }, []);

  if (!phase)
    return (
      <View style={[styles.screen, styles.done]}>
        <Stack.Screen options={{ title }} />
        <Text accessibilityRole="header" style={styles.name}>
          Listo.
        </Text>
        <Muted style={styles.center}>{tema === 'calentar' ? 'Ya puedes empezar.' : 'Eso es todo por hoy.'}</Muted>
        <Button label="Cerrar" onPress={() => router.back()} style={styles.wide} />
      </View>
    );
  // Que el dibujo no empuje los botones fuera de un teléfono chico.
  const size = Math.round(Math.min(width - space.xl * 2, height * 0.36, 320));
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title }} />
      <View style={styles.bar} accessible accessibilityLabel={`Paso ${at + 1} de ${phases.length}`}>
        {phases.map((_, k) => (
          <View key={k} style={[styles.tick, k <= at && styles.tickOn]} />
        ))}
      </View>
      <MoveFigure key={phase.step.name} art={phase.step.art ?? ''} size={size} moving />
      <View style={styles.text}>
        <Text accessibilityRole="header" style={styles.name}>
          {phase.step.name}
        </Text>
        <Text style={styles.dose}>{phase.label || phase.step.dose}</Text>
        <Text style={styles.how}>{phase.step.how}</Text>
      </View>
      {phase.seconds ? <Timer key={at} phase={phase} onEnd={() => setAt(at + 1)} /> : null}
      <View style={styles.actions}>
        {at > 0 && <Button variant="secondary" label="Anterior" onPress={() => setAt(at - 1)} style={styles.half} />}
        <Button label={at === phases.length - 1 ? 'Terminar' : 'Siguiente'} onPress={() => setAt(at + 1)} style={styles.half} />
      </View>
    </ScrollView>
  );
}

/** El reloj de una vez: `left` es lo que falta contando los segundos para acomodarte. */
function Timer({ phase, onEnd }: { phase: GuidePhase; onEnd: () => void }) {
  const styles = useStyles();
  const seconds = phase.seconds ?? 0;
  const [left, setLeft] = useState(seconds + READY);
  const [paused, setPaused] = useState(false);
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });
  useEffect(() => {
    if (paused) return;
    // Contra la hora, no contando vueltas: si el teléfono se traba o sales un momento, no se atrasa.
    const endsAt = Date.now() + left * 1000;
    let last = left;
    const t = setInterval(() => {
      const now = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      if (now === last) return;
      if (last > seconds && now <= seconds) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      last = now;
      setLeft(now);
      if (now === 0) {
        clearInterval(t);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        end.current();
      }
    }, 200);
    return () => clearInterval(t);
    // `left` solo se lee al arrancar o al seguir después de una pausa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, seconds]);
  const ready = left > seconds;
  return (
    <View style={styles.timer}>
      <Muted>{paused ? 'En pausa' : ready ? 'Acomódate' : 'Aguanta'}</Muted>
      <Text maxFontSizeMultiplier={1.2} style={styles.clock}>
        {ready ? left - seconds : clock(left)}
      </Text>
      <Button variant="ghost" label={paused ? 'Seguir' : 'Pausa'} onPress={() => setPaused(!paused)} />
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.bg },
  content: { flexGrow: 1, alignItems: 'center', paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xxl, gap: space.lg },
  done: { alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md },
  wide: { alignSelf: 'stretch', marginTop: space.lg },
  center: { textAlign: 'center' },
  bar: { flexDirection: 'row', gap: 4, alignSelf: 'stretch' },
  tick: { flex: 1, height: 4, borderRadius: 2, backgroundColor: color.fill },
  tickOn: { backgroundColor: color.accentSolid },
  text: { alignItems: 'center', gap: space.xs },
  name: { ...type.title, color: color.text, textAlign: 'center' },
  dose: { ...type.headline, color: color.accent, textAlign: 'center' },
  how: { ...type.callout, color: color.muted, textAlign: 'center' },
  timer: { alignItems: 'center' },
  clock: { ...type.large, fontSize: 56, lineHeight: 64, color: color.text, fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', gap: space.sm, alignSelf: 'stretch', marginTop: 'auto' },
  half: { flex: 1 },
}));
