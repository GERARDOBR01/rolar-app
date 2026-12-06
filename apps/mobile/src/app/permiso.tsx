// Antes de seguir: a quien ya tenía cuenta cuando llegó el permiso de datos de salud se le pide una vez (lib/consent.ts).
// Quien crea la cuenta ya lo aceptó ahí. Al aceptar, la cuenta lo guarda y la sesión se actualiza sola (_layout.tsx).
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Body, Button, Check, Title } from '@/components/ui';
import { CONSENT_TEXT, consentData } from '@/lib/consent';
import { PRIVACY_URL } from '@/lib/links';
import { errorMessage, supabase } from '@/lib/supabase';
import { makeStyles, space, type } from '@/theme';

export default function Permiso() {
  const styles = useStyles();
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function accept() {
    setBusy(true);
    setProblem(null);
    const { error } = await supabase.auth.updateUser({ data: consentData() });
    if (error) setProblem(await errorMessage(error));
    setBusy(false);
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.body}>
        <Title>Antes de seguir</Title>
        <Body>
          Rolar guarda lo que te duele, cómo llegas y tus entrenos para decirte qué toca hoy y, si los anotas, tu peso y lo
          que comes para decirte cuánto comer. Son datos de salud, y para guardarlos necesitamos que lo aceptes.
        </Body>
        <Check checked={checked} onChange={setChecked}>
          <Text style={styles.consent}>
            {CONSENT_TEXT}{' '}
            <Text style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL)}>
              Qué se guarda
            </Text>
          </Text>
        </Check>
        {problem && <Text style={styles.error}>{problem}</Text>}
        <Button label="Seguir" onPress={accept} disabled={!checked} busy={busy} />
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
