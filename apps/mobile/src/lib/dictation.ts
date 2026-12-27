// Dictar con el reconocimiento de voz del sistema (expo-speech-recognition): gratis, sin la nube de Rolar y sin
// gastar cuota. Sirve para frases cortas con el teléfono a un lado: una serie («ocho con ochenta») o lo que le cuentas
// al entrenador. La nota larga del final sigue yendo por Grabar, que sí guarda el audio.
//
// Android corta la escucha con cada silencio: mientras esté encendido, se vuelve a abrir solo. Si el teléfono no tiene
// el servicio (o es Expo Go, que no trae el módulo), `available` es false y el botón no aparece.
//
// La primera vez, antes del permiso del micrófono, dice quién oye tu voz (lib/notices.ts): quien use esto pinta `notice`.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { useNotice } from './notice';

type Module = typeof import('expo-speech-recognition').ExpoSpeechRecognitionModule;

let cached: Module | null | undefined;
function speech(): Module | null {
  if (cached !== undefined) return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const m = (require('expo-speech-recognition') as typeof import('expo-speech-recognition')).ExpoSpeechRecognitionModule;
    cached = m.isRecognitionAvailable() ? m : null;
  } catch {
    cached = null;
  }
  return cached;
}

/** Errores que no se arreglan volviendo a intentar. */
const FATAL = new Set(['not-allowed', 'service-not-allowed', 'language-not-supported', 'audio-capture']);
const MAX_ERRORS = 4;

export interface Dictation {
  /** ¿Este teléfono puede dictar? */
  available: boolean;
  listening: boolean;
  /** Lo que va oyendo, antes de darlo por bueno. */
  partial: string;
  /** Por qué se apagó, si fue por un problema. */
  error: string | null;
  start(): void;
  stop(): void;
  /** La hoja de «Antes de dictar»: va en algún lugar de la pantalla. */
  notice: ReactNode;
}

export interface DictationOptions {
  /** Palabras que ayudan a acertar (nombres de ejercicios, «kilos», «libras»). */
  hints?: string[];
  /** true: se queda oyendo frase tras frase hasta `stop`. false: una frase y se apaga. */
  keepOpen?: boolean;
}

export function useDictation(onHeard: (text: string) => void, { hints, keepOpen = true }: DictationOptions = {}): Dictation {
  const [available] = useState(() => speech() !== null);
  const [listening, setListening] = useState(false);
  const [partial, setPartial] = useState('');
  const [error, setError] = useState<string | null>(null);
  const wanted = useRef(false);
  const errors = useRef(0);
  const heard = useRef(onHeard);
  useEffect(() => {
    heard.current = onHeard;
  });

  const open = useCallback(() => {
    speech()?.start({
      lang: 'es-MX',
      interimResults: true,
      continuous: keepOpen,
      maxAlternatives: 1,
      ...(hints?.length ? { contextualStrings: hints.slice(0, 100) } : {}),
    });
  }, [hints, keepOpen]);

  const stop = useCallback(() => {
    wanted.current = false;
    setListening(false);
    setPartial('');
    speech()?.stop();
  }, []);

  useEffect(() => {
    const m = speech();
    if (!m) return;
    const subs = [
      m.addListener('result', (e) => {
        const text = e.results[0]?.transcript ?? '';
        if (!e.isFinal) return setPartial(text);
        setPartial('');
        errors.current = 0;
        if (text.trim()) heard.current(text.trim());
        if (!keepOpen) wanted.current = false;
      }),
      m.addListener('error', (e) => {
        // El silencio no es un error: se vuelve a abrir en `end`.
        if (e.error === 'no-speech' || e.error === 'aborted' || e.error === 'speech-timeout') return;
        errors.current++;
        if (FATAL.has(e.error) || errors.current >= MAX_ERRORS) {
          wanted.current = false;
          setError(
            e.error === 'not-allowed'
              ? 'Falta el permiso del micrófono.'
              : e.error === 'network'
                ? 'El dictado de este teléfono necesita señal.'
                : 'El dictado no está disponible ahora.',
          );
        }
      }),
      m.addListener('end', () => {
        if (!wanted.current) return setListening(false);
        setTimeout(() => wanted.current && open(), 250);
      }),
    ];
    return () => {
      wanted.current = false;
      subs.forEach((s) => s.remove());
      m.abort();
    };
  }, [keepOpen, open]);

  const { guard, sheet } = useNotice('dictado');
  const listen = useCallback(() => {
    const m = speech();
    if (!m) return;
    setError(null);
    errors.current = 0;
    m.requestPermissionsAsync()
      .then((p) => {
        if (!p.granted) return setError('Falta el permiso del micrófono.');
        wanted.current = true;
        setListening(true);
        open();
      })
      .catch(() => setError('El dictado no está disponible ahora.'));
  }, [open]);

  const start = useCallback(() => guard(listen), [guard, listen]);

  return { available, listening, partial, error, start, stop, notice: sheet };
}
