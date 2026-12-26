// Grabar: tocar y hablar. Al terminar, el audio va a la cola del teléfono y se sube solo, aunque no haya señal.
// Si casi no se oyó nada, se avisa antes de gastar cuota. Salir a media grabación pregunta: nunca se pierde sin querer.
import { reportError } from '@/lib/errors';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { router, useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { Disc } from '@/components/Disc';
import { Body, Button, Muted } from '@/components/ui';
import { useUploads } from '@/lib/uploads';
import { makeStyles, space, toneOf, type, useTheme } from '@/theme';

// Voz: mono y 64 kbps alcanzan y suben rápido.
const OPTIONS = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64_000, isMeteringEnabled: true };
const MIME = 'audio/mp4';
const MAX_MS = 5 * 60_000;
/** Si el pico no pasa de esto (dB), casi seguro no se dijo nada. */
const SILENCE_DB = -40;
const MIN_MS = 2_000;

type Phase =
  | { kind: 'idle' }
  | { kind: 'recording' }
  | { kind: 'quiet'; uri: string; durationS: number; reason: string }
  /** Ya está en la cola: se cierra la pantalla. */
  | { kind: 'sent' };

export default function Grabar() {
  const styles = useStyles();
  const { scheme } = useTheme();
  const recorder = useAudioRecorder(OPTIONS);
  const state = useAudioRecorderState(recorder, 100);
  const { enqueue } = useUploads();
  const [permission, setPermission] = useState<'asking' | 'granted' | 'denied'>('asking');
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [error, setError] = useState<string | null>(null);
  const peak = useRef(-160);
  /** Mientras termina o cancela: un segundo toque no hace nada. */
  const stopping = useRef(false);
  const navigation = useNavigation();

  // Salir a media grabación (atrás, gesto) pregunta qué hacer con lo grabado.
  usePreventRemove(phase.kind === 'recording', ({ data }) => {
    Alert.alert('Estás grabando', '¿Qué hago con lo que llevas?', [
      { text: 'Seguir grabando', style: 'cancel' },
      { text: 'Descartar', style: 'destructive', onPress: () => cancel().then(() => navigation.dispatch(data.action)) },
      { text: 'Guardar', onPress: finish },
    ]);
  });

  // Cerrar después de que la pantalla ya no está grabando, para que salir no vuelva a preguntar.
  useEffect(() => {
    if (phase.kind === 'sent') router.back();
  }, [phase.kind]);

  function askPermission() {
    return requestRecordingPermissionsAsync().then(async (res) => {
      if (res.granted) await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      setPermission(res.granted ? 'granted' : 'denied');
    });
  }

  useEffect(() => {
    requestRecordingPermissionsAsync().then(async (res) => {
      if (res.granted) await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      setPermission(res.granted ? 'granted' : 'denied');
    });
  }, []);

  // El nivel más alto mientras se graba, para saber si se oyó algo.
  useEffect(() => {
    if (state.isRecording && state.metering !== undefined) peak.current = Math.max(peak.current, state.metering);
  }, [state.isRecording, state.metering]);

  // Tope de duración: se termina sola.
  const onTick = useEffectEvent(() => {
    if (phase.kind === 'recording' && state.durationMillis >= MAX_MS) finish();
  });
  useEffect(() => onTick(), [state.durationMillis]);

  async function start() {
    setError(null);
    try {
      peak.current = -160;
      await recorder.prepareToRecordAsync();
      recorder.record();
      setPhase({ kind: 'recording' });
    } catch (e) {
      reportError(e);
      setError('No se pudo empezar a grabar. Si otra app usa el micrófono, ciérrala e intenta otra vez.');
    }
  }

  async function finish() {
    if (stopping.current) return;
    stopping.current = true;
    try {
      const ms = state.durationMillis;
      try {
        await recorder.stop();
      } catch (e) {
        // Aunque falle al detener, el archivo puede haber quedado: se busca abajo.
        reportError(e);
        setError('La grabación se cortó antes de tiempo. Revisa que haya quedado lo que dijiste.');
      }
      const uri = recorder.uri;
      if (!uri) {
        setPhase({ kind: 'idle' });
        setError('La grabación no dejó archivo. Intenta otra vez.');
        return;
      }
      const durationS = Math.max(1, Math.round(ms / 1000));
      const metered = peak.current > -160;
      if (ms < MIN_MS) return setPhase({ kind: 'quiet', uri, durationS, reason: 'La grabación fue muy corta.' });
      if (metered && peak.current < SILENCE_DB) return setPhase({ kind: 'quiet', uri, durationS, reason: 'Casi no te oí.' });
      send(uri, durationS);
    } finally {
      stopping.current = false;
    }
  }

  async function cancel() {
    if (stopping.current) return;
    stopping.current = true;
    try {
      await recorder.stop();
    } catch {
      // Se iba a descartar de todos modos.
    } finally {
      stopping.current = false;
      setPhase({ kind: 'idle' });
    }
  }

  function send(uri: string, durationS: number) {
    try {
      enqueue({ uri, mime: MIME, durationS });
      setPhase({ kind: 'sent' });
    } catch (e) {
      setPhase({ kind: 'idle' });
      reportError(e);
      setError('No se pudo guardar el audio en el teléfono. Revisa que tengas espacio e intenta otra vez.');
    }
  }

  if (permission === 'denied') {
    return (
      <View style={styles.screen}>
        <Text style={styles.title}>Falta el permiso del micrófono</Text>
        <Body style={styles.lead}>Rolar lo necesita para escucharte. Si lo negaste antes, actívalo en los ajustes del teléfono.</Body>
        <Button label="Pedir permiso otra vez" onPress={askPermission} />
      </View>
    );
  }

  if (phase.kind === 'quiet') {
    return (
      <View style={styles.screen}>
        <Text style={styles.title}>{phase.reason}</Text>
        <Body style={styles.lead}>Si va vacío, no sale ninguna sesión.</Body>
        <Button label="Grabar otra vez" onPress={() => setPhase({ kind: 'idle' })} />
        <Button variant="secondary" label="Enviar igual" onPress={() => send(phase.uri, phase.durationS)} />
      </View>
    );
  }

  const recording = phase.kind === 'recording';
  const level = recording && state.metering !== undefined ? Math.min(1, Math.max(0, (state.metering + 60) / 60)) : 0;

  return (
    <View style={styles.screen}>
      <View style={styles.center}>
        <Text style={styles.timer}>{clock(recording ? state.durationMillis : 0)}</Text>
        <View style={styles.meter}>
          <View style={[styles.meterFill, { width: `${level * 100}%` }]} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={recording ? 'Terminar de grabar' : 'Empezar a grabar'}
          disabled={permission !== 'granted'}
          onPress={recording ? finish : start}
          style={({ pressed }) => [styles.record, recording && styles.recordOn, pressed && { opacity: 0.8 }]}
        >
          {!recording && <Disc size={176} tone={toneOf(0.5, scheme)} deep style={styles.recordDisc} />}
          <Text style={[styles.recordText, recording && styles.recordTextOn]}>{recording ? 'Terminar' : 'Grabar'}</Text>
        </Pressable>
        {recording ? (
          <Button variant="ghost" label="Cancelar" onPress={cancel} />
        ) : (
          <View style={styles.hint}>
            <Body style={styles.hintText}>
              Cuéntalo como a un amigo: ejercicios, series, reps y peso. Al final, cuánto duró y qué tan pesado fue, del 1 al 10.
            </Body>
            <Text style={styles.example}>«Press banca, 4 de 8 con 80 kilos. Jalón al pecho, 3 de 12 con 50. Una hora, un 7.»</Text>
            <Muted style={styles.beta}>La voz está en beta: revisa lo que entendió antes de guardar.</Muted>
          </View>
        )}
        {error && <Text style={styles.error}>{error}</Text>}
      </View>
    </View>
  );
}

function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, padding: space.xl, gap: space.lg, justifyContent: 'center', backgroundColor: color.bg },
  center: { alignItems: 'center', gap: space.xl },
  title: { ...type.title, color: color.text },
  lead: { color: color.muted },
  timer: { fontFamily: type.large.fontFamily, fontSize: 72, lineHeight: 84, letterSpacing: -3, color: color.text, fontVariant: ['tabular-nums'] },
  meter: { width: '70%', height: 5, borderRadius: 3, backgroundColor: color.fill, overflow: 'hidden' },
  meterFill: { height: '100%', backgroundColor: color.danger },
  record: { width: 176, height: 176, borderRadius: 88, alignItems: 'center', justifyContent: 'center' },
  recordDisc: { position: 'absolute' },
  recordOn: { borderWidth: 6, borderColor: color.danger },
  recordText: { ...type.heading, color: color.accentText },
  recordTextOn: { color: color.danger },
  hint: { gap: space.md, alignItems: 'center' },
  hintText: { textAlign: 'center', color: color.muted },
  example: { ...type.headline, textAlign: 'center', color: color.text },
  beta: { textAlign: 'center' },
  error: { ...type.sub, color: color.danger, textAlign: 'center' },
}));
