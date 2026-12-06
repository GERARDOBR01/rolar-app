// Poner una contraseña nueva: desde Tú, con la sesión abierta, o desde el correo de «Olvidé mi contraseña».
// El correo abre rolar://nueva-clave#access_token=…&refresh_token=…&type=recovery: con eso se abre la sesión aquí.
// Para que el correo traiga a la app, Supabase debe permitir rolar://** (Authentication > URL Configuration).
import { MIN_PASSWORD } from '@rolar/core';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { Body, Button, Field, Muted, Title } from '@/components/ui';
import { useSession } from '@/lib/session';
import { errorMessage, supabase } from '@/lib/supabase';
import { makeStyles, space, type, useTheme } from '@/theme';

const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function NuevaClave() {
  const styles = useStyles();
  const { color } = useTheme();
  const { session } = useSession();
  const url = Linking.useLinkingURL();
  const link = useMemo(() => new URLSearchParams(url?.split('#')[1] ?? ''), [url]);
  const linkError = link.get('error_description');
  const fromLink = link.has('access_token');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const access_token = link.get('access_token');
    const refresh_token = link.get('refresh_token');
    if (!access_token || !refresh_token) return;
    supabase.auth.setSession({ access_token, refresh_token }).then(async ({ error }) => {
      if (error) setMessage(await errorMessage(error));
    });
  }, [link]);

  async function save() {
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setMessage(await errorMessage(error));
    leave();
  }

  if (linkError) {
    return (
      <View style={styles.screen}>
        <Title>El enlace ya no sirve.</Title>
        <Muted>{linkError}. Pide otro desde «Olvidé mi contraseña».</Muted>
        <Button label="Volver" onPress={() => router.replace(session ? '/' : '/entrar')} />
      </View>
    );
  }

  if (!session) {
    return (
      <View style={styles.screen}>
        {fromLink && !message ? <ActivityIndicator color={color.accent} /> : <Muted>{message ?? 'Abre en este teléfono el enlace que te mandamos por correo.'}</Muted>}
        {(!fromLink || message) && <Button variant="ghost" label="Volver" onPress={() => router.replace('/entrar')} />}
      </View>
    );
  }

  return (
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
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, padding: space.xl, gap: space.md, backgroundColor: color.grouped },
  lead: { color: color.muted },
  error: { ...type.sub, color: color.danger },
}));
