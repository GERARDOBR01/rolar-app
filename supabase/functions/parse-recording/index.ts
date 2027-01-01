// Edge Function parse-recording: procesa una grabación del usuario y guarda una fila en `parses`.
// La lógica vive en packages/parser/src/edge.ts (probada con Vitest); aquí solo se conecta con Supabase.
// `_shared/rolar.js` es un bundle generado: `npm run fn:build` (lo hace `npm run fn:deploy`).
//
// Llamada desde la app: supabase.functions.invoke('parse-recording', { body: { recording_id } }).
// Repetirla no gasta cuota: si ya se procesó con este parser, devuelve esa fila (con `force: true`, reprocesa).
// verify_jwt está apagado en config.toml porque el token se verifica aquí, con auth.getUser.
import { createClient } from '@supabase/supabase-js';

import { handleParseRecording } from '../_shared/rolar.js';
import { brains, ears } from './providers.ts';

const env = (name: string) => Deno.env.get(name);

// La service role salta RLS: por eso cada consulta filtra por el usuario del token.
const admin = createClient(env('SUPABASE_URL')!, env('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Las dependencias se arman en cada llamada: si falta un secreto, la respuesta lo dice.
Deno.serve((req) =>
  handleParseRecording(req, () => ({
    async userFromToken(token: string) {
      const { data, error } = await admin.auth.getUser(token);
      return error || !data.user ? null : { id: data.user.id };
    },
    async getRecording(id: string, userId: string) {
      const { data, error } = await admin
        .from('recordings')
        .select('id, storage_path, mime')
        .eq('id', id)
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    async existingParse(recordingId: string, userId: string, parserVersion: string) {
      const { data, error } = await admin
        .from('parses')
        .select()
        .eq('recording_id', recordingId)
        .eq('user_id', userId)
        .eq('parser_version', parserVersion)
        .not('log_json', 'is', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    async download(storagePath: string) {
      const { data, error } = await admin.storage.from('recordings').download(storagePath);
      if (error || !data) throw error ?? new Error('sin datos');
      return new Uint8Array(await data.arrayBuffer());
    },
    async aliases(userId: string) {
      const { data, error } = await admin
        .from('user_aliases')
        .select('term, exercise_id')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as { term: string; exercise_id: string }[];
    },
    async insertParse(row: Record<string, unknown>) {
      const { data, error } = await admin.from('parses').insert(row).select().single();
      if (error) throw error;
      return data;
    },
    ears: ears(env),
    brains: brains(env),
    // El tope por persona, en un contador que nadie puede borrar (decisión 0069). La cuota gratis de la IA es de todos.
    async takeTurn(userId: string, max: number, cost: number) {
      const { data, error } = await admin.rpc('take_ai_turn', { p_user: userId, p_kind: 'voice', p_max: max, p_cost: cost });
      if (error) throw error;
      return data === true;
    },
    async settleTurn(userId: string, extra: number) {
      const { error } = await admin.rpc('settle_ai_turn', { p_user: userId, p_kind: 'voice', p_extra: extra });
      if (error) throw error;
    },
  })),
);
