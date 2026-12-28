// Tus preferencias: se guardan en el teléfono, por cuenta, y lo de cómo entrenas también en tu cuenta (prefs-cloud.ts),
// para que al reinstalar o cambiar de teléfono no tengas que contestar la bienvenida otra vez.
import { type Sick, EMPTY_ATHLETE, localDate, trainingFit, type AthleteProfile, type Belt, type BjjSchedule, type DayAlarm, type Experience, type Fit, type Gear, type GymActivity, type Place, type TechLevels, type TrainingGoal, type TrainingStyle } from '@rolar/core';
import type { User } from '@supabase/supabase-js';
import { useCallback, useMemo } from 'react';

import { readCache, useSaved, writeCache } from './cache';
import { cloudPart, readCloudCopy, sameCloudPrefs, syncAction, withCloud } from './prefs-cloud';
import { useSession } from './session';
import { supabase } from './supabase';

export interface Prefs {
  /**
   * Cómo entrenas: con la hoja (el día entero de un vistazo, sin descansos ni avisos; al terminar, «Salió como en la hoja»)
   * o guiado (una serie a la vez, con el descanso).
   */
  mode: 'sheet' | 'guided';
  /** La unidad con que empieza un peso nuevo. Cada ejercicio la puede cambiar. */
  unit: 'kg' | 'lb';
  /** Segundos de descanso entre series, o 'auto': más en los básicos, menos en los aislados. */
  rest: 'auto' | number;
  /**
   * En el guiado: si el descanso arranca solo al marcar una serie ('auto') o solo cuando tocas «Descansar» ('manual').
   * Hay quien no quiere estar al pendiente del reloj (decisión 0014).
   */
  restStart: 'auto' | 'manual';
  /** El aviso del domingo de que hay carta nueva. Escondido desde la decisión 0014: ya no se programa. */
  letter: boolean;
  /** La notificación fija con la serie que sigue, para el teléfono bloqueado. */
  lockScreen: boolean;
  /** Tu barra y tus discos, por unidad. Vacío: barra olímpica y los discos de siempre. */
  gear: { kg?: Gear; lb?: Gear };
  /** Tu estilo en el gym, de antes de la bienvenida nueva. Si dijiste tu meta (`goal`), manda la meta. Null: bodybuilding. */
  style: TrainingStyle | null;
  /** Para qué entrenas (bienvenida, decisión 0017). Decide el estilo y las repeticiones de partida. */
  goal: TrainingGoal | null;
  /** Tus días de gym (0 = domingo). Con ellos, un día que no es de gym va a descanso. Null: cada día se decide solo. */
  gymDays: number[] | null;
  /** Cuánto llevas entrenando: tope de técnica de lo que la app propone. */
  experience: Experience | null;
  /** Dónde entrenas: solo salen ejercicios que puedes hacer ahí. */
  place: Place | null;
  /** Cuánto tiempo tienes por sesión, en minutos. Null si no lo has dicho: los ejercicios de siempre. */
  minutes: number | null;
  /** Tus días fijos de jiu jitsu y qué haces ahí. Null si no tienes. */
  bjj: BjjSchedule | null;
  /** El último día de jiu jitsu fijo que ya contestaste («¿Fuiste ayer?»), para no preguntarlo otra vez. */
  bjjAnswered: string | null;
  /** Tu cinta: la lleva puesta la persona de los días de jiu jitsu. */
  belt: Belt;
  /** Si ya pasaste por la bienvenida (app/bienvenida.tsx). */
  onboarded: boolean;
  /** La hora del aviso de tus días de gym (0-23), o null: sin aviso. Se ofrece al terminar la bienvenida. */
  reminder: number | null;
  /**
   * Cómo se ve Rolar (decisión 0029): lugares (una escena impresa que cambia cada día, el monito parado en ella),
   * atardecer (el monito en un disco con el sol) o emblema (en el disco con el color del tapete). Antes se llamó `art`
   * y tenía solo los dos últimos: con el nombre nuevo, todos empiezan en lugares.
   */
  look: Look;
  /** Qué bienvenida viste: quien vio una anterior a `WELCOME_VERSION` la ve una vez más (las preguntas cambiaron). */
  welcome: number;
  /** Tu foto de perfil: un archivo en la carpeta de la app (lib/avatar.ts). Solo en este teléfono. */
  avatar: string | null;
  /** Cómo te llamas en tu tarjeta de Tú. Solo en este teléfono. */
  name: string;
  /** Si «Cómo llegas» se llena con tu sueño y tu pulso de Health Connect (lib/health.ts). */
  health: boolean;
  /**
   * El último día en que dijiste que un dolor sigue, por id del dolor (lib/pains.ts). Así Rolar no cuenta días que no
   * sabe y pregunta «¿Sigue?» cuando hace rato que no dices. Solo los dolores abiertos.
   */
  painChecks: Record<string, string>;
  /** Si te enfermaste: desde cuándo y hasta cuándo (decisión 0061). Null: nada que decir. */
  sick: Sick | null;
  /**
   * Una señal de alarma que contaste hoy (decisión 0085): qué fue y qué día, nunca lo que escribiste. Solo en este teléfono: no sube a tu
   * cuenta. Ese día no se propone entreno.
   */
  alarm: DayAlarm | null;
  /** Qué tan tuya es cada técnica, por id (decisión 0055). */
  techLevels: TechLevels;
  /** Tus datos de atleta (Tú > Atleta, decisión 0030): altura, edad, categoría y qué quieres con tu peso. */
  athlete: AthleteProfile;
  /** Si eres menor de edad: cuándo dijiste que tu mamá, tu papá o tu tutor lo sabe y lo acepta (decisión 0076). */
  guardianAt: string | null;
  /** La versión de la política de privacidad que ya te avisamos (lib/consent.ts). */
  policy: number;
  /** Si avisa cuando algo falla, sin datos tuyos (lib/errors.ts). Solo en este teléfono. */
  errorReports: boolean;
}

// La hoja es lo normal (decisión 0014): el guiado se elige en la bienvenida o en Tú.
export const DEFAULT_PREFS: Prefs = {
  mode: 'sheet',
  unit: 'kg',
  rest: 'auto',
  restStart: 'auto',
  letter: true,
  lockScreen: true,
  gear: {},
  style: null,
  goal: null,
  gymDays: null,
  experience: null,
  place: null,
  minutes: null,
  bjj: null,
  bjjAnswered: null,
  belt: 'white',
  onboarded: false,
  reminder: null,
  look: 'lugares',
  welcome: 0,
  avatar: null,
  name: '',
  health: false,
  painChecks: {},
  sick: null,
  alarm: null,
  techLevels: {},
  athlete: EMPTY_ATHLETE,
  guardianAt: null,
  policy: 0,
  errorReports: true,
};

/** La bienvenida de ahora (decisión 0017). Súbelo si cambian las preguntas y todos deben contestarlas otra vez. */
export const WELCOME_VERSION = 2;

const key = (userId: string) => `prefs:${userId}`;

/** Lo que usa la rutina de tus respuestas: el estilo, la meta y lo que cabe, según tu edad y lo que ya has hecho (`trainingFit`, core). */
export const routineProfile = (p: Prefs, gym: GymActivity[]): { style?: TrainingStyle; goal?: TrainingGoal; fit: Fit } =>
  trainingFit({ goal: p.goal, style: p.style, experience: p.experience, place: p.place, gymDays: p.gymDays, bornYear: p.athlete.born_year }, gym, localDate(new Date()));

export type Look = 'lugares' | 'atardecer' | 'emblema';

let pushTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * Sube cómo entrenas a tu cuenta, con la hora del cambio. Espera un momento para juntar varios cambios seguidos, y nunca
 * corre dentro del aviso de la sesión (Supabase se traba si se le llama desde ahí). Sin señal no pasa nada: al abrir la
 * app otra vez, `syncPrefs` ve que la cuenta se quedó atrás y lo vuelve a subir.
 */
function pushPrefs(p: Partial<Prefs>, at: number, wait = 1500) {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    supabase.auth.updateUser({ data: { prefs: { prefs: cloudPart(p), at } } }).catch(() => {});
  }, wait);
}

/** Al abrir la sesión: trae de tu cuenta lo de cómo entrenas (si reinstalaste) o sube lo que no alcanzó a subir. */
export function syncPrefs(user: User | null | undefined) {
  if (!user) return;
  const local = readCache<Partial<Prefs>>(key(user.id));
  const cloud = readCloudCopy(user.user_metadata);
  const action = syncAction(local, cloud);
  if (action === 'pull' && cloud) writeCache(key(user.id), withCloud(local?.value, cloud.prefs));
  if (action === 'push' && local) pushPrefs(local.value, local.savedAt, 0);
}

export const readPrefs = (userId: string | undefined): Prefs =>
  userId ? { ...DEFAULT_PREFS, ...(readCache<Partial<Prefs>>(key(userId))?.value ?? {}) } : DEFAULT_PREFS;

/** Las preferencias, siempre al día, y cómo cambiarlas. */
export function usePrefs(): [Prefs, (patch: Partial<Prefs>) => void] {
  const userId = useSession().session?.user.id;
  const saved = useSaved<Partial<Prefs>>(userId ? key(userId) : null);
  const prefs = useMemo(() => ({ ...DEFAULT_PREFS, ...saved }), [saved]);
  const change = useCallback(
    (patch: Partial<Prefs>) => {
      if (!userId) return;
      // Sobre lo guardado, no sobre lo que leyó esta pantalla: otra pudo cambiar algo mientras tanto.
      // Se escribe aquí mismo, así una pantalla que se cierra justo después no pierde el cambio.
      const before = readPrefs(userId);
      const next = { ...before, ...patch };
      writeCache(key(userId), next);
      // La foto, el nombre y los avisos se quedan en el teléfono: solo sube si cambió algo de cómo entrenas.
      if (!sameCloudPrefs(cloudPart(before), cloudPart(next))) pushPrefs(next, Date.now());
    },
    [userId],
  );
  return [prefs, change];
}

/**
 * Cómo se ve Rolar, al momento: si lo cambias en Tú, cada monito en pantalla se vuelve a pintar (escucha la llave de tus
 * preferencias en la memoria del teléfono). Sin sesión, lugares.
 */
export function useLook(): Look {
  const userId = useSession().session?.user.id;
  return useSaved<Partial<Prefs>>(userId ? key(userId) : null)?.look ?? DEFAULT_PREFS.look;
}
