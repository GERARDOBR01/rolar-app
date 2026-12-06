// Buscar un alimento y sumarlo en porciones (decisión 0030): escribes «tortilla», eliges cuántas y Rolar suma
// lo que da en el SMAE (portionsOfFood en core). Es un atajo: las porciones se siguen corrigiendo con + y −.
import { FOODS, type Food } from '@rolar/catalog';
import { groupInfo, portionsOfFood, searchFoods, type FoodGroup, type Portions } from '@rolar/core';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { BottomSheet, Button, Choice, Field, Muted } from '@/components/ui';
import { makeStyles, space, type } from '@/theme';

const AMOUNTS = [
  { value: 0.5, label: '½' },
  { value: 1, label: '1' },
  { value: 2, label: '2' },
  { value: 3, label: '3' },
];

/** «2 proteína · 1 grasa». */
export function portionsText(p: Portions): string {
  const parts = (Object.entries(p) as [FoodGroup, number][]).filter(([, n]) => n > 0).map(([g, n]) => `${n} ${groupInfo(g).name.toLowerCase()}`);
  return parts.length ? parts.join(' · ') : 'Casi nada: no suma porciones';
}

export function FoodSearch({ visible, onClose, onAdd }: { visible: boolean; onClose: () => void; onAdd: (p: Portions, name: string) => void }) {
  const styles = useStyles();
  const [query, setQuery] = useState('');
  const [food, setFood] = useState<Food | null>(null);
  const [amount, setAmount] = useState(1);
  const hits = useMemo(() => searchFoods(FOODS, query), [query]);
  const portions = food ? portionsOfFood(food, food.serving_g * amount) : null;

  function close() {
    setQuery('');
    setFood(null);
    setAmount(1);
    onClose();
  }

  return (
    <BottomSheet visible={visible} title={food ? food.name : 'Buscar alimento'} onClose={close}>
      {food && portions ? (
        <View style={styles.box}>
          <Muted>Cuántas: {food.serving} ({Math.round(food.serving_g)} g)</Muted>
          <Choice label="Cuántas" fill options={AMOUNTS} value={amount} onChange={setAmount} />
          <Text style={styles.result}>{portionsText(portions)}</Text>
          <Button
            label="Sumar"
            onPress={() => {
              onAdd(portions, food.name);
              close();
            }}
          />
          <Button variant="secondary" label="Otro alimento" onPress={() => setFood(null)} />
        </View>
      ) : (
        <View style={styles.box}>
          <Field value={query} onChangeText={setQuery} placeholder="Tortilla, pollo, frijoles…" autoFocus autoCorrect={false} returnKeyType="search" accessibilityLabel="Buscar alimento" />
          {hits.map((f) => (
            <Pressable key={f.id} accessibilityRole="button" onPress={() => setFood(f)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <Text style={styles.name}>{f.name}</Text>
              <Text style={styles.serving}>{f.serving}</Text>
            </Pressable>
          ))}
          {query.trim().length > 1 && !hits.length && <Muted>No está en la lista. Súmalo por porciones con + y −.</Muted>}
          {!query.trim() && <Muted>Lo común en México. Los valores son aproximados.</Muted>}
        </View>
      )}
    </BottomSheet>
  );
}

const useStyles = makeStyles(({ color }) => ({
  box: { gap: space.md, paddingBottom: space.md },
  row: { paddingVertical: space.sm, gap: 1 },
  pressed: { opacity: 0.6 },
  name: { ...type.headline, color: color.text },
  serving: { ...type.small, color: color.muted },
  result: { ...type.headline, color: color.text },
}));
