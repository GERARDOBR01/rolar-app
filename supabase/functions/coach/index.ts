// Edge Function coach: lee lo que le cuentas al entrenador y lo devuelve como un CoachRead.
// La lógica vive en packages/parser/src/coach.ts (probada con Vitest); aquí solo se conecta con Supabase y con la IA.
// `_shared/rolar.js` es un bundle generado: `npm run fn:build`.
//
// Llamada desde la app: supabase.functions.invoke('coach', { body: { text, today } }).
// Solo lee: qué entrenar lo deciden las reglas en el teléfono, que vuelven a revisar lo que sale de aquí.
// verify_jwt está apagado en config.toml porque el token se verifica aquí, con auth.getUser.
//
// Secretos: los mismos de parse-recording (CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN y, opcional, GEMINI_API_KEY).
// Gemini solo con plan de pago (GEMINI_PAID=true): el gratis puede usar lo que se le manda, y aquí va cómo llegas y qué
// te duele (decisión 0019). Con plan de pago va primero: tiene cuota propia y así la de Workers AI queda para la voz.
import { createClient } from '@supabase/supabase-js';

import { cloudflareBrain, geminiBrain, handleCoach } from '../_shared/rolar.js';

const env = (name: string) => Deno.env.get(name);

const admin = createClient(env('SUPABASE_URL')!, env('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function brains() {
  const out = [];
  const gemini = env('GEMINI_PAID') === 'true' ? env('GEMINI_API_KEY') : undefined;
  if (gemini) out.push(geminiBrain({ apiKey: gemini, model: env('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite' }));
  const accountId = env('CLOUDFLARE_ACCOUNT_ID');
  const apiToken = env('CLOUDFLARE_API_TOKEN');
  if (accountId && apiToken) out.push(cloudflareBrain({ accountId, apiToken, model: '@cf/openai/gpt-oss-120b', reasoning: 'low' }));
  if (!out.length) throw new Error('Faltan los secretos de la IA (CLOUDFLARE_ACCOUNT_ID y CLOUDFLARE_API_TOKEN).');
  return out;
}

Deno.serve((req) =>
  handleCoach(req, () => ({
    async userFromToken(token: string) {
      const { data, error } = await admin.auth.getUser(token);
      return error || !data.user ? null : { id: data.user.id };
    },
    brains: brains(),
    // El tope por persona, en un contador que nadie puede borrar (decisión 0069). La cuota gratis de la IA es de todos.
    async takeTurn(userId: string, max: number) {
      const { data, error } = await admin.rpc('take_ai_turn', { p_user: userId, p_kind: 'coach', p_max: max });
      if (error) throw error;
      return data === true;
    },
    // La service role salta RLS: la fila lleva el usuario del token, nunca uno que venga en la petición.
    async saveTurn(turn: Record<string, unknown>) {
      const { error } = await admin.from('coach_turns').insert(turn);
      if (error) throw error;
    },
  })),
);
