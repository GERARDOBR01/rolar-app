// Elegir un ejercicio escribiendo parte del nombre o como lo dices (alias): primero los tuyos, luego el catálogo.
// Si no existe, se crea con su nombre y lo que trabaja (lib/own-exercises.ts): así suma a la fatiga de esa zona.
import type { BodyRegion } from '@rolar/catalog';
import { capitalize, exactExercise, exerciseName, ownId, searchExercises, searchOwn, similarExercises } from '@rolar/core';
import { useState } from 'react';
import { FlatList, Modal, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { addOwn, readOwn } from '@/lib/own-exercises';
import { useOutbox } from '@/lib/outbox';
import { gymOnPhone } from '@/lib/day-plan';
import { readPrefs, routineProfile } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { font, hairline, makeStyles, space, type } from '@/theme';

import { Button, Choice, Field, Muted } from './ui';

const ZONES: { value: BodyRegion; label: string }[] = [
  { value: 'legs', label: 'Pierna' },
  { value: 'push', label: 'Pecho, hombro o tríceps' },
  { value: 'pull', label: 'Espalda o bíceps' },
  { value: 'grip', label: 'Agarre' },
  { value: 'core', label: 'Abdomen' },
  { value: 'neck', label: 'Cuello' },
];

export function ExercisePicker({
  visible,
  title,
  initialQuery = '',
  similarTo,
  exclude,
  recent = [],
  onPick,
  onClose,
}: {
  visible: boolean;
  title: string;
  initialQuery?: string;
  /** Al cambiar un ejercicio: sin escribir nada, salen primero los parecidos a este. */
  similarTo?: string | undefined;
  /** Lo que no te gusta: no sale entre los parecidos (buscándolo por nombre, sí). */
  exclude?: ReadonlySet<string>;
  /** Lo que has hecho hace poco (`recentExercises`): sin escribir nada, sale primero. */
  recent?: { id: string; name: string }[];
  onPick: (exerciseId: string) => void;
  onClose: () => void;
}) {
  const styles = useStyles();
  const userId = useSession().session?.user.id;
  const outbox = useOutbox();
  const [query, setQuery] = useState(initialQuery);
  const [creating, setCreating] = useState(false);
  const [zone, setZone] = useState<BodyRegion | null>(null);
  const [own, setOwn] = useState(() => (userId ? readOwn(userId) : []));

  const mine = searchOwn(
    query,
    own.map((r) => ({ id: r.id, name: r.names.es, regions: r.regions })),
  );
  // Los parecidos que puedes hacer donde entrenas y con tu experiencia; buscando, sale todo.
  const fit = routineProfile(readPrefs(userId), userId ? gymOnPhone(userId, outbox.entries) : []).fit;
  const similar = !query.trim() && similarTo ? similarExercises(similarTo, new Set(), 6, exclude, fit).map((e) => ({ id: e.id, name: exerciseName(e.id) })) : [];
  const lately = !query.trim() && !similar.length ? recent : [];
  const shown = new Set(lately.map((e) => e.id));
  const results = similar.length ? similar : [...lately, ...[...mine.map((e) => ({ id: e.id, name: e.name })), ...searchExercises(query, 30)].filter((e) => !shown.has(e.id))];
  const name = capitalize(query.trim().replace(/\s+/g, ' '));
  // Ya existe si se llama así uno de los resultados, o si es el nombre o un alias de uno del catálogo
  // («sentadilla» ya es la sentadilla con barra: crearla la duplicaría).
  const exact = results.some((r) => r.name.toLowerCase() === name.toLowerCase()) || exactExercise(name) !== null;
  const canCreate = !!userId && name.length >= 3 && !exact;

  function create() {
    if (!userId || !zone || !canCreate) return;
    const row = { id: ownId(name, new Set(own.map((r) => r.id))), names: { es: name }, regions: [zone] };
    addOwn(userId, row);
    outbox.put('user_exercise', `ux:${row.id}`, row);
    setCreating(false);
    onPick(row.id);
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
      onShow={() => {
        setQuery(initialQuery);
        setCreating(false);
        setZone(null);
        if (userId) setOwn(readOwn(userId));
      }}
    >
      <SafeAreaView style={styles.screen}>
        <View style={styles.head}>
          <Text style={styles.title}>{creating ? `Crear «${name}»` : title}</Text>
          <Button variant="ghost" label={creating ? 'Volver' : 'Cerrar'} onPress={creating ? () => setCreating(false) : onClose} />
        </View>
        {creating ? (
          <View style={styles.create}>
            <Text style={styles.ask}>¿Qué trabaja más?</Text>
            <Choice label="Qué trabaja más" options={ZONES} value={zone} onChange={setZone} />
            <Muted>Con esto Rolar sabe qué zona cansa y lo cuenta para recomendarte qué entrenar.</Muted>
            <Button label="Crear y usar" onPress={create} disabled={!zone} />
          </View>
        ) : (
          <>
            <Field placeholder="Busca: sentadilla, jalón, curl…" autoFocus={!similarTo} value={query} onChangeText={setQuery} autoCorrect={false} />
            {similar.length > 0 && <Muted>Parecidos, por si el tuyo está ocupado. O busca otro.</Muted>}
            {lately.length > 0 && <Muted>Primero, los que hiciste hace poco.</Muted>}
            <FlatList
              data={results}
              keyExtractor={(e) => e.id}
              keyboardShouldPersistTaps="handled"
              ListHeaderComponent={
                canCreate ? (
                  <Pressable accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.rowPressed]} onPress={() => setCreating(true)}>
                    <Text style={styles.createText}>Crear «{name}»</Text>
                  </Pressable>
                ) : undefined
              }
              ListEmptyComponent={canCreate ? undefined : <Muted style={styles.empty}>Escribe cómo se llama para buscarlo o crearlo.</Muted>}
              renderItem={({ item }) => (
                <Pressable accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.rowPressed]} onPress={() => onPick(item.id)}>
                  <Text style={styles.rowText}>{item.name}</Text>
                </Pressable>
              )}
            />
          </>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.bg, padding: space.lg, gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  title: { ...type.heading, color: color.text, flexShrink: 1 },
  row: { minHeight: 52, justifyContent: 'center', paddingHorizontal: space.sm, borderBottomWidth: hairline, borderBottomColor: color.line },
  rowPressed: { backgroundColor: color.fillPressed },
  rowText: { ...type.body, color: color.text },
  createText: { ...type.body, fontFamily: font.bold, color: color.accent },
  create: { gap: space.md },
  ask: { ...type.body, fontFamily: font.medium, color: color.text },
  empty: { paddingVertical: space.md },
}));
