// Lo que se dice antes de usar tu voz o de leer tu sueño, y antes del permiso del teléfono: a dónde va y qué se guarda, con
// «Aceptar» y «Ahora no» (docs/research/leyes.md). Google lo pide aparte de la política de privacidad.
// Cada línea dice lo que de verdad pasa: el audio, supabase/functions/parse-recording y lib/voice-delete.ts; el dictado, lib/dictation.ts; el sueño,
// lib/health.ts. Si eso cambia, cambia el texto y sube su versión: se pregunta otra vez.

export type NoticeId = 'grabar' | 'dictado' | 'salud';

export interface Notice {
  version: number;
  title: string;
  lines: string[];
}

export const NOTICES: Record<NoticeId, Notice> = {
  grabar: {
    version: 1,
    title: 'Antes de grabar',
    lines: [
      'Tu audio sube a tu cuenta y se manda a Cloudflare, que lo pasa a texto y lo entiende.',
      'Se guardan el audio y lo que se entendió. Si borras la sesión, se van con ella.',
      'Lo que descartas sin guardar se queda hasta que lo pidas o borres tu cuenta.',
    ],
  },
  dictado: {
    version: 1,
    title: 'Antes de dictar',
    lines: [
      'Tu voz la pasa a texto el dictado de tu teléfono, casi siempre el de Google. Puede mandarla a sus servidores.',
      'A Rolar solo le llega el texto: tu voz no se guarda.',
      'Lo que le dictas al entrenador se manda a Cloudflare para entenderlo, y se guarda en tu cuenta.',
    ],
  },
  salud: {
    version: 1,
    title: 'Antes de conectar',
    lines: [
      'Rolar va a leer de Health Connect tu sueño de anoche y tu pulso en reposo de hoy y los 15 días de antes, para saber cómo llegas.',
      'Solo los lee y los usa en este teléfono: no suben a la nube ni se comparten.',
      'Lo apagas aquí mismo cuando quieras.',
    ],
  },
};

/** Qué aceptaste, de qué versión y cuándo. */
export type Accepted = Partial<Record<NoticeId, { version: number; at: string }>>;

/** Se guarda en este teléfono y por cuenta; se borra con ella (lib/account.ts olvida lo que termina en «:<id>»). */
export const noticesKey = (userId: string) => `avisos:${userId}`;

export const isAccepted = (seen: Accepted | null | undefined, id: NoticeId): boolean => (seen?.[id]?.version ?? 0) >= NOTICES[id].version;

export const withAccepted = (seen: Accepted | null | undefined, id: NoticeId, at: string): Accepted => ({ ...seen, [id]: { version: NOTICES[id].version, at } });
