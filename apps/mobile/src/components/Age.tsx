// En qué año naciste (decisión 0076): se pide al crear la cuenta y, a quien ya la tenía, una vez (app/permiso.tsx). Solo el año.
// Con menos de MIN_AGE (core) no se puede usar Rolar. Si la edad mínima queda abajo de 18, a un menor se le pide además el
// permiso de su mamá, papá o tutor; con 18 ese permiso nunca sale.
import { readBornYear } from '@rolar/core';
import { Text } from 'react-native';

import { Check, Field, Muted } from '@/components/ui';
import { useToday } from '@/lib/awake';
import { makeStyles, type } from '@/theme';

/** El permiso de quien cuida a un menor. También se pide otra vez cuando cambia el de datos de salud (app/permiso.tsx). */
export function GuardianCheck({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  const styles = useStyles();
  return (
    <Check checked={checked} onChange={onChange}>
      <Text style={styles.text}>Mi mamá, mi papá o mi tutor sabe que uso Rolar y acepta que guarde estos datos.</Text>
    </Check>
  );
}

export function AgeFields({ born, onBorn, guardian, onGuardian }: { born: string; onBorn: (v: string) => void; guardian: boolean; onGuardian: (v: boolean) => void }) {
  const styles = useStyles();
  const age = readBornYear(born, useToday());
  return (
    <>
      <Field value={born} onChangeText={onBorn} keyboardType="number-pad" maxLength={4} placeholder="Año en que naciste" accessibilityLabel="Año en que naciste" />
      {born.length === 4 && age === 'empty' ? <Text style={styles.error}>Revisa el año: van los cuatro números.</Text> : null}
      {age === 'young' ? <Text style={styles.error}>Por tu año, todavía no puedes usar Rolar.</Text> : null}
      {born.length < 4 ? <Muted>Solo el año. Con él sé si puedes usar Rolar y qué decirte de tu peso.</Muted> : null}
      {age === 'minor' ? (
        <GuardianCheck checked={guardian} onChange={onGuardian} />
      ) : null}
    </>
  );
}

const useStyles = makeStyles(({ color }) => ({ text: { ...type.sub, color: color.text }, error: { ...type.sub, color: color.danger } }));
