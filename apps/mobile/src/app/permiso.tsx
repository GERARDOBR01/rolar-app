// Antes de seguir: el año en que naciste (decisión 0076) y el permiso de datos de salud, a quien ya tenía cuenta y le falta algo.
// El año se guarda primero en el teléfono: sin señal también se puede seguir. A quien ya tenía cuenta cuando llegó el permiso de datos de salud se le pide una vez (lib/consent.ts).
// Quien crea la cuenta ya lo aceptó ahí. Al aceptar, la cuenta lo guarda y la sesión se actualiza sola (_layout.tsx).
import { ADULT_AGE, localDate, MIN_AGE, readBornYear } from '@rolar/core';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Alert, ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AboveKeyboard } from '@/components/AboveKeyboard';
import { AgeFields, GuardianCheck } from '@/components/Age';
import { ask, Body, Button, Check, Muted, Title } from '@/components/ui';
import { deleteAccount } from '@/lib/account';
import { removeAvatar } from '@/lib/avatar';
import { ageData, CONSENT_NOTE, CONSENT_TEXT, hasAge, hasConsent, POLICY_NEWS, POLICY_VERSION } from '@/lib/consent';
import { giveConsent } from '@/lib/consent-pending';
import { shareMine } from '@/lib/export';
import { PRIVACY_URL } from '@/lib/links';
import { usePrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { signOut } from '@/lib/sign-out';
import { errorMessage } from '@/lib/supabase';
import { makeStyles, space, type } from '@/theme';

export default function Permiso() {
  const styles = useStyles();
  const { session } = useSession();
  const [prefs, change] = usePrefs();
  const today = localDate(new Date());
  // Lo que falta al abrir: se queda igual aunque una parte ya se haya guardado.
  const [needs] = useState(() => ({ age: !hasAge(prefs, today), consent: !hasConsent(session?.user), news: prefs.policy < POLICY_VERSION }));
  const [born, setBorn] = useState(prefs.athlete.born_year ? String(prefs.athlete.born_year) : '');
  const [guardian, setGuardian] = useState(false);
  const [checked, setChecked] = useState(false);
  const age = readBornYear(born, today);
  // Quien lo cuida aceptó la lista de antes: si cambia lo que se guarda, también se le pide otra vez.
  const minor = age === 'minor';
  const ready = (!needs.age || age === 'adult' || minor) && (!minor || guardian) && (!needs.consent || checked);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function accept() {
    setBusy(true);
    setProblem(null);
    if (needs.age) change(ageData(Number(born), minor, prefs.athlete));
    else change({ policy: POLICY_VERSION, ...(minor ? { guardianAt: new Date().toISOString() } : {}) });
    if (needs.consent) {
      const error = await giveConsent(session!.user.id);
      if (error) setProblem(await errorMessage(error));
    }
    setBusy(false);
  }

  function takeData() {
    Alert.alert('Llevarte tus datos', 'Un archivo con todo lo que has anotado. Trae datos de salud: compártelo solo con quien confíes.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Armar archivo', onPress: () => void share() },
    ]);
  }

  async function share() {
    setBusy(true);
    const why = await shareMine(prefs);
    setBusy(false);
    if (why) Alert.alert('No se pudo armar el archivo', why);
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
      <AboveKeyboard>
        <ScrollView contentContainerStyle={styles.body}>
          <Title>Antes de seguir</Title>
          {needs.age && (
            <>
              <Body>
                ¿En qué año naciste? Rolar es para quien tiene {MIN_AGE} años o más.
                {MIN_AGE < ADULT_AGE ? ` Antes de los ${ADULT_AGE}, con permiso de tu mamá, tu papá o tu tutor.` : ''}
              </Body>
              <AgeFields born={born} onBorn={setBorn} guardian={guardian} onGuardian={setGuardian} />
              {age === 'young' && <Muted>Nada de lo tuyo se borra solo. Puedes llevártelo o borrar tu cuenta.</Muted>}
            </>
          )}
          {/* A quien no tiene la edad no se le pide aceptar nada: no puede seguir. */}
          {needs.consent && age !== 'young' && (
            <>
              <Body>Rolar guarda datos de tu salud para decirte qué toca hoy y cuánto comer. Para seguir, necesita que lo aceptes.</Body>
              <Check checked={checked} onChange={setChecked}>
                <Text style={styles.consent}>
                  {CONSENT_TEXT}{' '}
                  <Text style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL)}>
                    Qué se guarda
                  </Text>
                </Text>
              </Check>
              {!needs.age && minor && <GuardianCheck checked={guardian} onChange={setGuardian} />}
              <Muted>{CONSENT_NOTE}</Muted>
            </>
          )}
          {/* Lo que cambió en la política se dice aquí: al seguir ya no sale el aviso (_layout.tsx). */}
          {(needs.age || needs.news) && (
            <Text style={styles.consent}>
              Cambió la política de privacidad. {POLICY_NEWS}{' '}
              <Text style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL)}>
                Leerla
              </Text>
            </Text>
          )}
          {problem && <Text style={styles.error}>{problem}</Text>}
          <Button label="Seguir" onPress={accept} disabled={!ready} busy={busy} />
          {/* Quien no acepta también se puede llevar lo suyo y borrarlo, sin entrar. */}
          {(needs.consent || age === 'young') && <Button variant="ghost" label="Llevarte tus datos" onPress={takeData} disabled={busy} />}
          {(needs.consent || age === 'young') && <Button variant="ghost" label="Borrar mi cuenta" onPress={removeAccount} disabled={busy} />}
          <Button variant="ghost" label="Salir" onPress={() => void signOut()} disabled={busy} />
        </ScrollView>
      </AboveKeyboard>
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
