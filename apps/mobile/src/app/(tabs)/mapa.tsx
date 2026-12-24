// El mapa BJJ-gym, en el estilo «Cartel afinado»: las posiciones de BJJ son puntos, las transiciones líneas moradas y el
// gym que refuerza cada una va punteado en naranja. Se abre por cinta para no abrumar (packages/core/src/bjjmap.ts).
import { BELT_NAME, litBy, lineLit, MAP_BOX, mapFor, mapStart } from '@rolar/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Line } from 'react-native-svg';

import { useTabRoom } from '@/components/TabBar';
import { Button } from '@/components/ui';
import { usePrefs } from '@/lib/prefs';
import { makeStyles, radius, space, type, useTheme } from '@/theme';

/** Lo ancho que puede ser un nombre en el mapa; el punto queda al centro. */
const LABEL = 124;
const LABEL_H = 30;

function names(list: string[]): string {
  return list.length < 2 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} y ${list[list.length - 1]}`;
}

export default function MapaScreen() {
  const styles = useStyles();
  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  const room = useTabRoom();
  const [prefs] = usePrefs();
  const [all, setAll] = useState(false);
  const view = useMemo(() => mapFor(prefs.belt, all), [prefs.belt, all]);
  const [picked, setPicked] = useState<string | null>(null);
  // Desde una técnica («Ver en el mapa») llega la posición de salida ya elegida. `ver` trae la hora: tocarlo otra vez la
  // vuelve a elegir.
  const { pos, ver } = useLocalSearchParams<{ pos?: string; ver?: string }>();
  const [seen, setSeen] = useState<string | undefined>(undefined);
  if (ver !== seen) {
    setSeen(ver);
    if (pos) setPicked(pos);
  }
  const selected = picked && (view.positions.some((p) => p.id === picked) || view.gym.some((g) => g.exercise === picked)) ? picked : mapStart(view);
  const lit = useMemo(() => litBy(view, selected), [view, selected]);

  const { width: screen } = useWindowDimensions();
  const w = Math.min(screen - space.lg * 2, 480);
  const s = w / MAP_BOX.width;
  // Con pocas posiciones abiertas, lo de arriba está vacío: el mapa empieza en lo más alto que se ve.
  const top = Math.max(0, Math.min(...view.positions.map((p) => p.y), ...view.gym.map((g) => g.y)) - 30);
  const h = (MAP_BOX.height - top) * s;
  // El nombre no se sale de la orilla, y su línea llega a donde quedó el nombre.
  const at = (x: number, y: number) => ({ x: Math.max(LABEL / 2, Math.min(w - LABEL / 2, x * s)), y: (y - top) * s });
  const where = (id: string) => {
    const p = view.positions.find((q) => q.id === id);
    return p ? at(p.x, p.y) : { x: 0, y: 0 };
  };
  const place = (x: number, y: number) => ({ left: x - LABEL / 2, top: y - LABEL_H / 2 });

  const position = view.positions.find((p) => p.id === selected);
  const gym = view.gym.find((g) => g.exercise === selected);
  const info = position?.info ?? (gym ? `Refuerza ${names(gym.helps.map((id) => view.positions.find((p) => p.id === id)?.name.toLowerCase() ?? ''))}.` : '');

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + space.lg, paddingBottom: room, paddingHorizontal: space.lg }}>
        <View style={styles.head}>
          <Text style={styles.kicker}>Tu mapa</Text>
          <Text style={styles.kicker}>toca una posición</Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>
          Del suelo al final
        </Text>

        <View style={{ width: w, height: h, alignSelf: 'center', marginTop: space.lg }}>
          <Svg width={w} height={h} style={styles.lines} accessible={false}>
            {view.gym.flatMap((g) =>
              g.helps.map((id) => {
                const a = at(g.x, g.y);
                const b = where(id);
                const on = lineLit(selected, g.exercise, id);
                return <Line key={`${g.exercise}-${id}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color.mapGym} strokeWidth={on ? 2.2 : 1.4} strokeDasharray="4 5" strokeLinecap="round" opacity={on ? 1 : 0.35} />;
              }),
            )}
            {view.moves.map(([from, to]) => {
              const a = where(from);
              const b = where(to);
              const on = lineLit(selected, from, to);
              return <Line key={`${from}-${to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color.mapMove} strokeWidth={on ? 3.5 : 2.5} strokeLinecap="round" opacity={on ? 1 : 0.3} />;
            })}
          </Svg>

          {view.gym.map((g) => {
            const p = at(g.x, g.y);
            const on = lit.has(g.exercise);
            const chosen = g.exercise === selected;
            return (
              <View key={g.exercise} style={[styles.spot, place(p.x, p.y)]} pointerEvents="box-none">
                <Pressable
                  onPress={() => setPicked(g.exercise)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: chosen }}
                  accessibilityLabel={`${g.name}, ejercicio de gym`}
                  hitSlop={6}
                  style={styles.solid}
                >
                  <View style={[styles.gym, chosen && styles.gymChosen, !on && styles.dim]}>
                    <Text maxFontSizeMultiplier={1} style={[styles.gymText, chosen && styles.chosenText]} numberOfLines={1}>
                      {g.name}
                    </Text>
                  </View>
                </Pressable>
              </View>
            );
          })}

          {view.positions.map((q) => {
            const p = at(q.x, q.y);
            const on = lit.has(q.id);
            const chosen = q.id === selected;
            return (
              <View key={q.id} style={[styles.spot, place(p.x, p.y)]} pointerEvents="box-none">
                <Pressable
                  onPress={() => setPicked(q.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: chosen }}
                  accessibilityLabel={`${q.name}, posición de BJJ`}
                  hitSlop={6}
                  style={styles.solid}
                >
                  <View style={[styles.node, chosen && styles.nodeChosen, !on && styles.dim]}>
                    <Text maxFontSizeMultiplier={1} style={[styles.nodeText, chosen && styles.chosenText]} numberOfLines={1}>
                      {q.name}
                    </Text>
                  </View>
                </Pressable>
              </View>
            );
          })}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{position?.name ?? gym?.name ?? ''}</Text>
          <Text style={styles.cardText}>{info}</Text>
          {gym && <Button label="Ver el ejercicio" variant="secondary" onPress={() => router.push({ pathname: '/ejercicio/[id]', params: { id: gym.exercise } })} />}
        </View>

        <View style={styles.legend}>
          <View style={styles.legendRow}>
            <View style={[styles.swatch, { backgroundColor: color.mapMove }]} />
            <Text style={styles.legendText}>BJJ: de una posición a otra</Text>
          </View>
          <View style={styles.legendRow}>
            <View style={[styles.swatch, styles.dashed, { borderColor: color.mapGym }]} />
            <Text style={styles.legendText}>Gym que la refuerza</Text>
          </View>
        </View>

        {view.next && !all && (
          <Text style={styles.next}>
            Con la cinta {BELT_NAME[view.next.belt].toLowerCase()} se abren {names(view.next.names.map((n) => n.toLowerCase()))}.
          </Text>
        )}
        {(view.next || all) && <Button label={all ? 'Ver solo mi cinta' : 'Ver el mapa completo'} variant="secondary" onPress={() => setAll(!all)} />}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.color.bg },
  head: { flexDirection: 'row', justifyContent: 'space-between' },
  kicker: { ...type.kicker, color: t.color.muted },
  title: { ...type.poster, fontSize: 40, lineHeight: 42, color: t.color.text, marginTop: space.xs },
  lines: { position: 'absolute', left: 0, top: 0 },
  spot: { position: 'absolute', width: LABEL, height: LABEL_H, alignItems: 'center', justifyContent: 'center' },
  // Fondo liso bajo el nombre: al atenuarlo, las líneas no se ven a través de las letras.
  solid: { borderRadius: radius.pill, backgroundColor: t.color.bg },
  node: { paddingHorizontal: space.md, height: LABEL_H, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: t.color.card, borderWidth: 2, borderColor: t.color.mapMove },
  nodeChosen: { backgroundColor: t.color.mapMove },
  nodeText: { ...type.caption, color: t.color.text },
  gym: { paddingHorizontal: space.sm, height: 24, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: t.color.bg, borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.color.mapGym },
  gymChosen: { backgroundColor: t.color.mapGym, borderStyle: 'solid' },
  gymText: { ...type.caption, color: t.color.text },
  chosenText: { color: t.color.bg },
  dim: { opacity: 0.45 },
  card: { marginTop: space.lg, padding: space.lg, gap: space.sm, borderRadius: radius.lg, backgroundColor: t.color.card },
  cardTitle: { ...type.headline, color: t.color.text },
  cardText: { ...type.sub, color: t.color.muted },
  legend: { marginTop: space.lg, gap: space.sm },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swatch: { width: 28, height: 4, borderRadius: 2 },
  dashed: { height: 0, borderTopWidth: 2, borderStyle: 'dashed' },
  legendText: { ...type.small, color: t.color.muted },
  next: { ...type.sub, color: t.color.muted, marginTop: space.lg, marginBottom: space.md },
}));
