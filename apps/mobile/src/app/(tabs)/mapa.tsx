// El mapa del tapete: las posiciones de jiu jitsu y los caminos entre ellas. Tocar una dice de dónde llegas y a dónde
// sigues, sus técnicas y el gym que la refuerza (decisión 0051). Se abre por cinta para no abrumar (packages/core/src/bjjmap.ts).
import { BELT_NAME, levelInfo, litBy, lineLit, MAP_BOX, mapFor, mapStart, techniqueOfWeek, techniquesFrom } from '@rolar/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Line } from 'react-native-svg';

import { useTabRoom } from '@/components/TabBar';
import { Button, Group, LinkRow } from '@/components/ui';
import { useToday } from '@/lib/awake';
import { usePrefs } from '@/lib/prefs';
import { makeStyles, radius, space, type, useTheme } from '@/theme';

/** Lo ancho que puede ser un nombre en el mapa; el punto queda al centro. */
const LABEL = 164;
const LABEL_H = 46;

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
  // La técnica de la semana, de las que tu cinta ya abre. Cambia sola aunque la app se quede abierta.
  const week = techniqueOfWeek(prefs.belt, useToday()).technique;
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
  const selected = picked && view.positions.some((p) => p.id === picked) ? picked : mapStart(view);
  const lit = useMemo(() => litBy(view, selected), [view, selected]);

  const { width: screen } = useWindowDimensions();
  const w = Math.min(screen - space.lg * 2, 480);
  const s = w / MAP_BOX.width;
  // En un teléfono angosto cada nombre ocupa media caja: con el ancho completo, los de la misma fila se encimaban.
  const label = Math.min(LABEL, (w - space.sm) / 2);
  // Con pocas posiciones abiertas, lo de arriba está vacío: el mapa empieza en lo más alto que se ve.
  const top = Math.max(0, Math.min(...view.positions.map((p) => p.y)) - LABEL_H / 2 / s - 2);
  const h = (MAP_BOX.height - top) * s;
  // Con una sola columna (cinta blanca), va al centro. El nombre no se sale de la orilla, y su línea llega a donde quedó.
  const xs = view.positions.map((p) => p.x);
  const shift = MAP_BOX.width / 2 - (Math.min(...xs) + Math.max(...xs)) / 2;
  const at = (x: number, y: number) => ({ x: Math.max(label / 2, Math.min(w - label / 2, (x + shift) * s)), y: (y - top) * s });
  const where = (id: string) => {
    const p = view.positions.find((q) => q.id === id);
    return p ? at(p.x, p.y) : { x: 0, y: 0 };
  };
  const place = (x: number, y: number) => ({ width: label, left: x - label / 2, top: y - LABEL_H / 2 });

  const position = view.positions.find((p) => p.id === selected);
  const techniques = techniquesFrom(view, selected);
  const gym = view.gym.filter((g) => g.helps.some((h) => h === selected));
  // Lo elegido se pinta al final, para que quede encima.
  const moves = [...view.moves].sort((a, b) => Number(lineLit(selected, ...a)) - Number(lineLit(selected, ...b)));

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
        <Group style={styles.week}>
          <LinkRow label="Técnica de la semana" value={week.name} onPress={() => router.push({ pathname: '/tecnica/[id]', params: { id: week.id } })} />
        </Group>

        <View style={{ width: w, height: h, alignSelf: 'center', marginTop: space.lg }}>
          <Svg width={w} height={h} style={styles.lines} accessible={false}>
            {moves.map(([from, to]) => {
              const a = where(from);
              const b = where(to);
              const on = lineLit(selected, from, to);
              return <Line key={`${from}-${to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color.mapMove} strokeWidth={on ? 4 : 2.5} strokeLinecap="round" opacity={on ? 1 : 0.3} />;
            })}
          </Svg>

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
                  <View style={[styles.node, !on && styles.nodeFar, chosen && styles.nodeChosen]}>
                    <Text maxFontSizeMultiplier={1.15} style={[styles.nodeText, chosen && styles.chosenText]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                      {q.name}
                    </Text>
                  </View>
                </Pressable>
              </View>
            );
          })}
        </View>

        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.cardTitle}>
            {position?.name ?? ''}
          </Text>
          <Text style={styles.cardText}>{position?.info ?? ''}</Text>
        </View>

        {techniques.length > 0 && (
          <Group title="Técnicas desde aquí" style={styles.group}>
            {techniques.map((t) => (
              <LinkRow key={t.id} label={t.name} value={levelInfo(prefs.techLevels[t.id])?.label ?? ''} onPress={() => router.push({ pathname: '/tecnica/[id]', params: { id: t.id } })} />
            ))}
          </Group>
        )}
        {gym.length > 0 && (
          <Group title="El gym que la refuerza" style={styles.group}>
            {gym.map((g) => (
              <LinkRow key={g.exercise} label={g.name} value="" onPress={() => router.push({ pathname: '/ejercicio/[id]', params: { id: g.exercise } })} />
            ))}
          </Group>
        )}

        {view.next && !all && (
          <Text style={styles.next}>
            Con la cinta {BELT_NAME[view.next.belt].toLowerCase()} se abren {names(view.next.names.map((n) => n.toLowerCase()))}.
          </Text>
        )}
        {(view.next || all) && <Button label={all ? 'Ver solo mi cinta' : 'Ver el mapa completo'} variant="secondary" onPress={() => setAll(!all)} style={all && styles.group} />}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.color.bg },
  head: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  kicker: { ...type.kicker, color: t.color.muted },
  title: { ...type.poster, fontSize: 36, lineHeight: 39, letterSpacing: -1.2, color: t.color.text, marginTop: space.xs },
  lines: { position: 'absolute', left: 0, top: 0 },
  spot: { position: 'absolute', height: LABEL_H, alignItems: 'center', justifyContent: 'center' },
  // Fondo liso bajo el nombre: al atenuarlo, las líneas no se ven a través de las letras.
  solid: { borderRadius: radius.pill, backgroundColor: t.color.bg },
  node: { paddingHorizontal: space.md, height: LABEL_H, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: t.color.card, borderWidth: 2, borderColor: t.color.mapMove },
  nodeChosen: { backgroundColor: t.color.mapMove },
  // Lo que no conecta con lo elegido se aparta con la orilla, no con la letra: todo se lee.
  nodeFar: { borderColor: t.color.faint },
  nodeText: { ...type.sub, fontFamily: type.headline.fontFamily, color: t.color.text },
  chosenText: { color: t.color.bg },
  week: { marginTop: space.md },
  group: { marginTop: space.xl },
  card: { marginTop: space.lg, padding: space.lg, gap: space.xs, borderRadius: radius.lg, backgroundColor: t.color.card },
  cardTitle: { ...type.headline, color: t.color.text },
  cardText: { ...type.callout, color: t.color.muted },
  next: { ...type.sub, color: t.color.muted, marginTop: space.lg, marginBottom: space.md },
}));
