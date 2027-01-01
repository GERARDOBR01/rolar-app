// Entrar con correo y contraseña, una sola vez: la sesión se queda en el teléfono.
// Con la confirmación de correo de Supabase activa, crear la cuenta manda un enlace: al abrirlo la cuenta queda
// confirmada (la página dice «Tu cuenta quedó confirmada») y ya se puede entrar aquí. Si no llegó, se manda otra vez.
// Para que el correo llegue a cualquiera hace falta un SMTP propio en Supabase (decisión 0019).
import { localDate, MIN_PASSWORD, needsConfirmation, OLD_MIN_PASSWORD, readBornYear } from '@rolar/core';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AboveKeyboard } from '@/components/AboveKeyboard';
import { AgeFields } from '@/components/Age';
import { Persona } from '@/components/Persona';
import { Body, Button, Check, Field, Muted, RoundButton, Title } from '@/components/ui';
import { ageData, CONSENT_NOTE, CONSENT_TEXT, consentData, TERMS_URL } from '@/lib/consent';
import { CONFIRMED_URL, PRIVACY_URL } from '@/lib/links';
import { errorMessage, supabase, supabaseConfigured } from '@/lib/supabase';
import { makeStyles, space, type, useTheme } from '@/theme';

type Mode = 'entrar' | 'crear';

const listed = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} y ${x.at(-1)}`);

export default function Entrar() {
  const styles = useStyles();
  const { tone } = useTheme();
  const win = useWindowDimensions();
  // Primero qué es Rolar; el correo, cuando ya sabes si vas a crear cuenta o a entrar.
  const [mode, setMode] = useState<Mode | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  // La cuenta existe pero falta confirmar el correo: se ofrece mandarlo otra vez.
  const [unconfirmed, setUnconfirmed] = useState(false);
  // Crear cuenta pide aceptar que se guarden datos de salud (lib/consent.ts).
  const [consent, setConsent] = useState(false);
  // Y el año en que naciste: con menos de 13 no se crea; de 13 a 17, con permiso (components/Age.tsx).
  const [born, setBorn] = useState('');
  const [guardian, setGuardian] = useState(false);
  const age = readBornYear(born, localDate(new Date()));
  const ageOk = age === 'adult' || (age === 'minor' && guardian);

  const minimum = mode === 'crear' ? MIN_PASSWORD : OLD_MIN_PASSWORD;
  const canSend = email.includes('@') && password.length >= minimum && supabaseConfigured && (mode !== 'crear' || (consent && ageOk));

  // Con el botón apagado, se dice qué falta: antes solo se veía gris.
  const missing = [
    !email.includes('@') && 'tu correo',
    password.length < minimum && `una contraseña de ${minimum} o más`,
    !ageOk && (age === 'minor' ? 'el permiso de quien te cuida' : 'tu año'),
    !consent && 'aceptar lo de arriba',
  ].filter((x): x is string => !!x);
  const started = !!(email || password || born || consent);

  async function send() {
    setBusy(true);
    setMessage(null);
    setUnconfirmed(false);
    try {
      if (mode !== 'crear') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: CONFIRMED_URL, data: { ...consentData(), prefs: { prefs: ageData(Number(born), age === 'minor'), at: Date.now() } } },
        });
        if (error) throw error;
        if (!data.session) {
          setMode('entrar');
          setUnconfirmed(true);
          // Si el correo ya tenía cuenta, Supabase contesta lo mismo y no manda nada (para no delatar quién tiene cuenta).
          setMessage({ text: 'Te mandamos un correo. Ábrelo para confirmar la cuenta y luego entra aquí. Si ya tenías cuenta, no llega: entra con ella.', error: false });
        }
      }
    } catch (e) {
      setUnconfirmed(needsConfirmation({ code: (e as { code?: string })?.code, message: (e as Error)?.message }));
      setMessage({ text: await errorMessage(e), error: true });
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: CONFIRMED_URL } });
    setBusy(false);
    setMessage(
      error
        ? { text: await errorMessage(error), error: true }
        : { text: 'Te lo mandamos otra vez. Si no lo ves, busca en spam o en promociones.', error: false },
    );
  }

  // El correo trae a la app (nueva-clave.tsx). Supabase debe permitir rolar://** como dirección de vuelta.
  async function forgot() {
    if (!email.includes('@')) return setMessage({ text: 'Escribe tu correo arriba y vuelve a tocar aquí.', error: true });
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: Linking.createURL('nueva-clave') });
    setBusy(false);
    setMessage(
      error
        ? { text: await errorMessage(error), error: true }
        : { text: 'Te mandamos un correo. Ábrelo en este teléfono para poner una contraseña nueva.', error: false },
    );
  }

  if (!mode) {
    const wide = Math.min(win.width, Math.max(230, (win.height - 400) * 1.17));
    return (
      <SafeAreaView style={styles.screen}>
        {/* Con la letra grande no cabe todo: se desliza, en vez de encimarse en el dibujo. */}
        <ScrollView contentContainerStyle={styles.welcome}>
          <View style={styles.hero}>
            <Persona pose="bjj" tone={tone} moving width={wide} />
          </View>
          <View style={styles.intro}>
            <Title fixed style={styles.slogan}>Tu gym, acomodado a tu tapete.</Title>
            <Body style={styles.lead}>Rolar sabe cuándo ruedas, cómo llegas y qué te duele, y te dice qué toca hoy en el gym.</Body>
            <Button label="Crear una cuenta" tone={tone} onPress={() => setMode('crear')} />
            <Button variant="ghost" label="Ya tengo cuenta" onPress={() => setMode('entrar')} />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <AboveKeyboard>
        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <RoundButton
            icon="left"
            label="Volver"
            onPress={() => {
              setMode(null);
              setMessage(null);
              setUnconfirmed(false);
            }}
            style={styles.back}
          />
          <Title>{mode === 'entrar' ? 'Entrar' : 'Crear cuenta'}</Title>
          {!supabaseConfigured && (
            <Text style={styles.error}>Falta configurar Supabase: copia .env.example como apps/mobile/.env.local y llena la URL y la publishable key.</Text>
          )}
          <Field placeholder="Correo" accessibilityLabel="Correo" autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail} />
          <Field
            placeholder={mode === 'crear' ? `Contraseña (${MIN_PASSWORD} o más)` : 'Contraseña'}
            accessibilityLabel="Contraseña"
            secureTextEntry
            autoComplete={mode === 'crear' ? 'new-password' : 'current-password'}
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={() => canSend && send()}
          />
          {mode === 'crear' && <AgeFields born={born} onBorn={setBorn} guardian={guardian} onGuardian={setGuardian} />}
          {mode === 'crear' && (
            <Check checked={consent} onChange={setConsent}>
              <Text style={styles.consent}>
                {CONSENT_TEXT}{' '}
                <Text style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL)}>
                  Qué se guarda
                </Text>
              </Text>
            </Check>
          )}
          {mode === 'crear' && (
            <Muted>
              {CONSENT_NOTE} Al crear tu cuenta aceptas los{' '}
              <Text style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(TERMS_URL)}>
                términos de uso
              </Text>
              .
            </Muted>
          )}
          {mode === 'crear' && started && missing.length > 0 && age !== 'young' && <Muted>Falta {listed(missing)}.</Muted>}
          {message && <Text style={message.error ? styles.error : styles.info}>{message.text}</Text>}
          <Button label={mode === 'entrar' ? 'Entrar' : 'Crear cuenta'} tone={tone} onPress={send} disabled={!canSend} busy={busy} />
          {unconfirmed && mode === 'entrar' && email.includes('@') && (
            <Button variant="ghost" label="Mandar el correo otra vez" onPress={resend} disabled={busy} />
          )}
          <Button
            variant="ghost"
            label={mode === 'entrar' ? 'Crear una cuenta' : 'Ya tengo cuenta'}
            onPress={() => {
              setMode(mode === 'entrar' ? 'crear' : 'entrar');
              setMessage(null);
              setUnconfirmed(false);
            }}
          />
          {mode === 'entrar' && supabaseConfigured && <Button variant="ghost" label="Olvidé mi contraseña" onPress={forgot} disabled={busy} />}
          <Muted style={styles.footnote}>Rolar es como se le dice en el tapete al sparring: probar lo que entrenas contra alguien que no se deja.</Muted>
        </ScrollView>
      </AboveKeyboard>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.bg },
  welcome: { flexGrow: 1 },
  hero: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  intro: { paddingTop: space.sm, paddingHorizontal: space.xl, paddingBottom: space.lg, gap: space.sm },
  slogan: { fontSize: 36, lineHeight: 41 },
  lead: { color: color.muted, marginBottom: space.md },
  form: { flexGrow: 1, paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xl, gap: space.md },
  back: { marginBottom: space.lg },
  error: { ...type.sub, color: color.danger },
  info: { ...type.sub, color: color.ok },
  footnote: { textAlign: 'center', marginTop: 'auto', paddingTop: space.xl },
  consent: { ...type.sub, color: color.text },
  link: { ...type.sub, color: color.accent, textDecorationLine: 'underline' },
}));
