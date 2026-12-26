// Antes de seguir: el año en que naciste (decisión 0076) y el permiso de datos de salud, a quien ya tenía cuenta y le falta algo.
// El año se guarda primero en el teléfono: sin señal también se puede seguir. A quien ya tenía cuenta cuando llegó el permiso de datos de salud se le pide una vez (lib/consent.ts).
// Quien crea la cuenta ya lo aceptó ahí. Al aceptar, la cuenta lo guarda y la sesión se actualiza sola (_layout.tsx).
import { localDate, readBornYear } from '@rolar/core';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Alert, ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AgeFields } from '@/components/Age';
import { ask, Body, Button, Check, Title } from '@/components/ui';
import { deleteAccount } from '@/lib/account';
import { removeAvatar } from '@/lib/avatar';
import { ageData, CONSENT_TEXT, consentData, hasAge, hasConsent, POLICY_NEWS } from '@/lib/consent';
import { PRIVACY_URL } from '@/lib/links';
import { usePrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { errorMessage, supabase } from '@/lib/supabase';
import { makeStyles, space, type } from '@/theme';

export default function Permiso() {
  const styles = useStyles();
  const { session } = useSession();
  const [prefs, change] = usePrefs();
  const today = localDate(new Date());
  // Lo que falta al abrir: se queda igual aunque una parte ya se haya guardado.
  const [needs] = useState(() => ({ age: !hasAge(prefs, today), consent: !hasConsent(session?.user) }));
  const [born, setBorn] = useState(prefs.athlete.born_year ? String(prefs.athlete.born_year) : '');
  const [guardian, setGuardian] = useState(false);
  const [checked, setChecked] = useState(false);
  const age = readBornYear(born, today);
  const ready = (!needs.age || age === 'adult' || (age === 'minor' && guardian)) && (!needs.consent || checked);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function accept() {
    setBusy(true);
    setProblem(null);
    if (needs.age) change(ageData(Number(born), age === 'minor', prefs.athlete));
    if (needs.consent) {
      const { error } = await supabase.auth.updateUser({ data: consentData() });
      if (error) setProblem(await errorMessage(error));
    }
    setBusy(false);
  }

  function removeAccount() {
    const id = session?.user.id;
    if (!id) return;
    ask('¿Borrar tu cuenta?', 'Se borra todo lo tuyo. No se puede deshacer.', 'Borrar todo', async () => {
      setBusy(true);
      const why = await deleteAccount(id);
      setBusy(false);
      if (why) Alert.alert('No se pudo borrar tu cuenta', `${why} Revisa tu señal e inténtalo otra vez.`);
      else removeAvatar(prefs.avatar);
    });
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.body}>
        <Title>Antes de seguir</Title>
        {needs.age && (
          <>
            <Body>¿En qué año naciste? Rolar es para quien tiene 13 años o más. Antes de los 18, con permiso de tu mamá, tu papá o tu tutor.</Body>
            <AgeFields born={born} onBorn={setBorn} guardian={guardian} onGuardian={setGuardian} />
            {/* Lo que cambió en la política se dice aquí: al seguir ya no sale el aviso (_layout.tsx). */}
            <Text style={styles.consent}>
              Cambió la política de privacidad. {POLICY_NEWS}{' '}
              <Text style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL)}>
                Leerla
              </Text>
            </Text>
          </>
        )}
        {needs.consent && <Body>
          Rolar guarda lo que te duele, cómo llegas y tus entrenos para decirte qué toca hoy y, si los anotas, tu peso y lo
          que comes para decirte cuánto comer. Son datos de salud, y para guardarlos necesitamos que lo aceptes.
        </Body>}
        {needs.consent && <Check checked={checked} onChange={setChecked}>
          <Text style={styles.consent}>
            {CONSENT_TEXT}{' '}
            <Text style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL)}>
              Qué se guarda
            </Text>
          </Text>
        </Check>}
        {problem && <Text style={styles.error}>{problem}</Text>}
        <Button label="Seguir" onPress={accept} disabled={!ready} busy={busy} />
        {needs.age && age === 'young' && <Button variant="ghost" label="Borrar mi cuenta" onPress={removeAccount} disabled={busy} />}
        <Button variant="ghost" label="Salir" onPress={() => supabase.auth.signOut()} disabled={busy} />
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.bg },
  body: { flexGrow: 1, paddingHorizontal: space.xl, paddingTop: space.xxl, paddingBottom: space.xl, gap: space.lg },
  consent: { ...type.sub, color: color.text },
  link: { ...type.sub, color: color.accent, textDecorationLine: 'underline' },
  error: { ...type.sub, color: color.danger },
}));
