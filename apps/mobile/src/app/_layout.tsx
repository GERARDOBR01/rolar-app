import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { Alert, AppState, Linking, Platform } from 'react-native';

import { ErrorScreen } from '@/components/ErrorScreen';
import { useToday } from '@/lib/awake';
import { hasAge, hasConsent, POLICY_NEWS, POLICY_VERSION } from '@/lib/consent';
import { usePendingConsent } from '@/lib/consent-pending';
import { useErrorReports } from '@/lib/errors';
import { clearExports } from '@/lib/export';
import { useGymReminders } from '@/lib/gym-reminder';
import { PRIVACY_URL } from '@/lib/links';
import { OutboxProvider } from '@/lib/outbox';
import { usePrefs } from '@/lib/prefs';
import { wakeReads } from '@/lib/retry';
import { useRoutinesSync } from '@/lib/templates';
import { useAthleteSync } from '@/lib/athlete';
import { restorePlace } from '@/lib/place';
import { UploadsProvider } from '@/lib/uploads';
import { SessionProvider, useSession } from '@/lib/session';
import { type, useTheme } from '@/theme';

// La pantalla de inicio se queda hasta que estén las fuentes y se sepa si hay sesión: así no parpadea nada.
SplashScreen.preventAutoHideAsync();
// Con los colores del último lugar desde el primer cuadro.
restorePlace();

// Si algo falla al pintarse, se ve qué pasó y un botón para seguir, no una pantalla en blanco.
export { ErrorScreen as ErrorBoundary };

export default function RootLayout() {
  // Con useFonts funcionan también en Expo Go. Si una fuente falla, la app sigue con la del sistema.
  const [fontsLoaded, fontError] = useFonts({
    Archivo_900Black_Expanded: require('../../assets/fonts/Archivo_900Black_Expanded.ttf'),
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  const { color } = useTheme();
  // Lo que se ve detrás de las pantallas mientras cambian: sin esto, en oscuro parpadea blanco.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(color.bg).catch(() => {});
  }, [color.bg]);
  if (!fontsLoaded && !fontError) return null;
  return (
    <SessionProvider>
      <StatusBar style="auto" />
      <Gate />
    </SessionProvider>
  );
}

// Sin sesión solo existe «entrar»; con sesión, el resto. Las colas (audios y buzón) solo corren con sesión.
// Con sesión pero sin el permiso de datos de salud o sin tu año (lib/consent.ts), primero «permiso».
function Gate() {
  const { session, loading } = useSession();
  useErrorReports();
  const { color } = useTheme();
  useEffect(() => {
    if (!loading) SplashScreen.hideAsync();
  }, [loading]);
  // Tocar una notificación (el entreno en curso, o la carta de una versión anterior) abre su pantalla.
  useEffect(() => {
    if (Platform.OS === 'web' || !session) return;
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const url = r.notification.request.content.data?.url;
      if (url === '/entreno') router.push('/entreno');
      else if (url === '/progreso') router.push('/diario');
    });
    return () => sub.remove();
  }, [session]);
  const [prefs, change] = usePrefs();
  const today = useToday();
  const synced = hasConsent(session?.user);
  // Aceptado sin señal también cuenta: se sube al volver (lib/consent-pending.ts).
  const waiting = usePendingConsent(session?.user.id ?? null, synced);
  const consented = (synced || waiting) && hasAge(prefs, today);
  // El archivo de tus datos no se queda en el teléfono de una vez a otra.
  useEffect(() => {
    clearExports('old');
    const sub = AppState.addEventListener('change', (s) => s === 'active' && clearExports('old'));
    return () => sub.remove();
  }, []);
  // Al volver a la app, lo que no se pudo leer se lee otra vez, sin esperar su turno (lib/retry.ts).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && wakeReads());
    return () => sub.remove();
  }, []);
  // La política cambió desde la última vez: se dice una vez, y qué cambió.
  const news = !!session && consented && prefs.onboarded && prefs.policy < POLICY_VERSION;
  useEffect(() => {
    if (!news) return;
    change({ policy: POLICY_VERSION });
    Alert.alert('Cambió la política de privacidad', POLICY_NEWS, [{ text: 'Leerla', onPress: () => Linking.openURL(PRIVACY_URL) }, { text: 'Entendido' }]);
  }, [news, change]);
  if (loading) return null;
  // Las pantallas que no son lista van sobre el fondo, con su encabezado del mismo color.
  const white = { headerStyle: { backgroundColor: color.bg }, contentStyle: { backgroundColor: color.bg } };
  return (
    <UploadsProvider key={session?.user.id ?? 'sin-sesion'} userId={session?.user.id ?? null}>
      <OutboxProvider key={session?.user.id ?? 'sin-sesion'} userId={session?.user.id ?? null}>
        <CloudSync />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: color.grouped },
            headerTintColor: color.text,
            headerTitleStyle: { fontFamily: type.headline.fontFamily, fontSize: type.headline.fontSize, color: color.text },
            headerTitleAlign: 'center',
            headerShadowVisible: false,
            headerBackButtonDisplayMode: 'minimal',
            contentStyle: { backgroundColor: color.grouped },
          }}
        >
          <Stack.Protected guard={!!session && consented}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }} />
            <Stack.Screen name="grabar" options={{ title: '', presentation: 'modal', ...white }} />
            <Stack.Screen name="confirmar/[id]" options={{ title: 'Revisar' }} />
            <Stack.Screen name="entreno" options={{ headerShown: false, presentation: 'card', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="hecho" options={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: color.bg } }} />
            <Stack.Screen name="tu-ano" options={{ title: 'Tu año' }} />
            <Stack.Screen name="atleta" options={{ title: 'Atleta' }} />
            <Stack.Screen name="tecnica/[id]" options={{ title: 'Técnica' }} />
            <Stack.Screen name="comida" options={{ title: 'Comida' }} />
            <Stack.Screen name="jiu-jitsu" options={{ title: 'Jiu jitsu', presentation: 'modal' }} />
            <Stack.Screen name="rolas" options={{ title: 'Tus rolas' }} />
            <Stack.Screen name="entrenador" options={{ title: 'Cambiar el día', presentation: 'modal', ...white }} />
            <Stack.Screen name="dolores" options={{ title: 'Qué te duele', presentation: 'modal' }} />
            <Stack.Screen name="guia/index" options={{ title: 'Guía' }} />
            <Stack.Screen name="guia/[tema]" options={{ title: '' }} />
            <Stack.Screen name="guia/paso" options={{ title: '', presentation: 'modal', ...white }} />
            <Stack.Screen name="no-me-tocaba" options={{ title: 'Lo que no te tocaba' }} />
            <Stack.Screen name="licencias" options={{ title: 'Licencias' }} />
            <Stack.Screen name="ejercicio/[id]" options={{ title: '' }} />
            <Stack.Screen name="bienvenida" options={{ title: '', headerShown: false }} />
            <Stack.Screen name="rutinas/index" options={{ title: 'Tus rutinas' }} />
            <Stack.Screen name="rutinas/[id]" options={{ title: '' }} />
            <Stack.Screen name="rutinas/pegar" options={{ title: 'Pegar una rutina' }} />
            <Stack.Screen name="rutinas/libro" options={{ title: 'Programas del libro' }} />
          </Stack.Protected>
          <Stack.Protected guard={!!session && !consented}>
            <Stack.Screen name="permiso" options={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }} />
          </Stack.Protected>
          {/* Con o sin sesión: el enlace del correo abre la app aquí antes de que haya sesión. */}
          <Stack.Screen name="nueva-clave" options={{ title: 'Contraseña' }} />
          <Stack.Protected guard={!session}>
            <Stack.Screen name="entrar" options={{ headerShown: false }} />
          </Stack.Protected>
        </Stack>
      </OutboxProvider>
    </UploadsProvider>
  );
}

// Tus rutinas y tus días de atleta con la nube (lib/templates.ts y lib/athlete.ts): va dentro del buzón, que es por
// donde suben. Y el aviso de gym (lib/gym-reminder.ts), que sale de lo que hay en el buzón.
function CloudSync() {
  useRoutinesSync();
  useAthleteSync();
  useGymReminders();
  return null;
}
