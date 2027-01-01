// Poner una contraseña nueva: desde Tú, con la sesión abierta, o desde el correo de «Olvidé mi contraseña».
// El correo abre rolar://nueva-clave?code=…: el código se cambia por la sesión solo en el teléfono que lo pidió
// (lib/recovery-link.ts dice por qué).
// Para que el correo traiga a la app, Supabase debe permitir rolar://** (Authentication > URL Configuration).
import { MIN_PASSWORD } from '@rolar/core';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { AboveKeyboard } from '@/components/AboveKeyboard';
import { Body, Button, Field, Muted, Title } from '@/components/ui';
import { readRecoveryLink } from '@/lib/recovery-link';
import { useSession } from '@/lib/session';
import { errorMessage, supabase } from '@/lib/supabase';
import { makeStyles, space, type, useTheme } from '@/theme';

// Cada código sirve una vez, y el teléfono recuerda el último enlace aunque vuelvas a esta pantalla desde Tú.
const used = new Set<string>();

const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function NuevaClave() {
  const styles = useStyles();
  const { color } = useTheme();
  const { session } = useSession();
  const url = Linking.useLinkingURL();
  const link = useMemo(() => readRecoveryLink(url), [url]);
  // Los que ya se habían usado antes de abrir esta pantalla, y el que se terminó de cambiar en ella.
  const [usedBefore] = useState(() => new Set(used));
  const [tried, setTried] = useState<string | null>(null);
  const stale = !!link.code && usedBefore.has(link.code);
  const fromLink = link.fromMail && !stale;
  const opening = !!link.code && !stale && tried !== link.code;
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const { code, flowId } = link;
    if (!code || used.has(code)) return;
    used.add(code);
    supabase.auth
      .exchangeCodeForSession(code, flowId ? { flowId } : undefined)
      .then(({ error }) => {
        if (error) setMessage('Ese enlace no sirve aquí. Ábrelo en el teléfono donde lo pediste, o pide otro.');
      })
      .catch(async (e) => setMessage(await errorMessage(e)))
      .finally(() => setTried(code));
  }, [link]);

  async function save() {
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setMessage(await errorMessage(error));
    leave();
  }

  if (link.expired || (fromLink && message && !session)) {
    return (
      <View style={styles.screen}>
        <Title>El enlace ya no sirve.</Title>
        <Muted>{message ?? 'Pide otro desde «Olvidé mi contraseña».'}</Muted>
        <Button label="Volver" onPress={() => router.replace(session ? '/' : '/entrar')} />
      </View>
    );
  }

  // Mientras se cambia el código no se enseña el formulario: con otra sesión abierta, cambiaría la contraseña de esa cuenta.
  if (opening || (fromLink && !session)) {
    return (
      <View style={styles.screen}>
        <ActivityIndicator color={color.accent} />
      </View>
    );
  }

  if (!session) {
    return (
      <View style={styles.screen}>
        <Muted>Abre en este teléfono el enlace que te mandamos por correo.</Muted>
        <Button variant="ghost" label="Volver" onPress={() => router.replace('/entrar')} />
      </View>
    );
  }

  return (
    <AboveKeyboard>
      <View style={styles.screen}>
        <Title>Contraseña nueva</Title>
        <Body style={styles.lead}>Para {session.user.email}. Con {MIN_PASSWORD} caracteres o más.</Body>
        <Field
          placeholder="Contraseña nueva"
          secureTextEntry
          autoComplete="new-password"
          autoFocus
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={() => password.length >= MIN_PASSWORD && save()}
        />
        {message && <Text style={styles.error}>{message}</Text>}
        <Button label="Guardar" onPress={save} disabled={password.length < MIN_PASSWORD} busy={busy} />
        {!fromLink && <Button variant="ghost" label="Cancelar" onPress={leave} />}
      </View>
    </AboveKeyboard>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, padding: space.xl, gap: space.md, backgroundColor: color.grouped },
  lead: { color: color.muted },
  error: { ...type.sub, color: color.danger },
}));
