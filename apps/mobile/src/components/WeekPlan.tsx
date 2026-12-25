// Tu semana: cada día es gym, jiu jitsu o descanso. Lo usan la bienvenida y Tú (decisión 0017).
// Con esto la app sabe qué días toca gym (un día que no es de gym va a descanso) y cuáles ruedas (el día antes, nada
// pesado de pierna ni de agarre). Un día no puede ser de las dos: si entrenas gym y jiu jitsu el mismo día, márcalo
// jiu jitsu y anota el gym cuando lo hagas.
import { capitalize, dayName } from '@rolar/core';
import { Text, View } from 'react-native';

import { makeStyles, space, type } from '@/theme';

import { Choice } from './ui';

type Kind = 'gym' | 'bjj' | 'rest';
const KINDS: { value: Kind; label: string }[] = [
  { value: 'gym', label: 'Gym' },
  { value: 'bjj', label: 'Jiu jitsu' },
  { value: 'rest', label: 'Descanso' },
];
/** De lunes a domingo, con el número de Date.getDay (0 = domingo). */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

export function WeekPlan({ gymDays, bjjDays, onChange }: { gymDays: number[]; bjjDays: number[]; onChange: (gym: number[], bjj: number[]) => void }) {
  const styles = useStyles();
  const kindOf = (d: number): Kind => (bjjDays.includes(d) ? 'bjj' : gymDays.includes(d) ? 'gym' : 'rest');

  function set(day: number, kind: Kind) {
    const gym = gymDays.filter((d) => d !== day);
    const bjj = bjjDays.filter((d) => d !== day);
    if (kind === 'gym') gym.push(day);
    if (kind === 'bjj') bjj.push(day);
    onChange(gym, bjj);
  }

  return (
    <View style={styles.week}>
      {WEEK.map((d) => (
        <View key={d} style={styles.day}>
          <Text maxFontSizeMultiplier={1.15} style={styles.name} accessible={false}>
            {capitalize(dayName(d)).slice(0, 3)}
          </Text>
          <View style={styles.choice}>
            <Choice label={capitalize(dayName(d))} fill options={KINDS} value={kindOf(d)} onChange={(k) => set(d, k)} />
          </View>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  week: { gap: space.sm },
  day: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { ...type.label, color: color.text, width: 40 },
  choice: { flex: 1 },
}));
