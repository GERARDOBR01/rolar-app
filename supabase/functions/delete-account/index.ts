// Edge Function delete-account: borra tu cuenta y todo lo tuyo (Google Play lo pide, desde la app y desde la web).
// La lógica vive en packages/parser/src/account.ts (probada con Vitest); aquí solo se conecta con Supabase.
// `_shared/rolar.js` es un bundle generado: `npm run fn:build`.
//
// Llamada desde la app (Tú > Cuenta > Borrar tu cuenta): supabase.functions.invoke('delete-account', { body: { confirm: 'borrar' } }).
// verify_jwt está apagado en config.toml porque el token se verifica aquí, con auth.getUser: solo se borra la cuenta del token.
import { createClient } from '@supabase/supabase-js';

import { handleDeleteAccount } from '../_shared/rolar.js';

const env = (name: string) => Deno.env.get(name);

const admin = createClient(env('SUPABASE_URL')!, env('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve((req) =>
  handleDeleteAccount(req, {
    async userFromToken(token: string) {
      const { data, error } = await admin.auth.getUser(token);
      return error || !data.user ? null : { id: data.user.id };
    },
    async listRecordings(userId: string, offset: number, limit: number) {
      const { data, error } = await admin.storage.from('recordings').list(userId, { offset, limit });
      if (error) throw error;
      const paths: string[] = [];
      for (const f of data ?? []) {
        if (f.id) paths.push(`${userId}/${f.name}`);
        else {
          // Sin id es una carpeta. La base ya no deja crearlas (20261226210000); esto alcanza las que hubiera de antes.
          const inside = await admin.storage.from('recordings').list(`${userId}/${f.name}`, { limit });
          if (inside.error) throw inside.error;
          paths.push(...inside.data.map((g) => `${userId}/${f.name}/${g.name}`));
        }
      }
      return paths;
    },
    async removeRecordings(paths: string[]) {
      const { error } = await admin.storage.from('recordings').remove(paths);
      if (error) throw error;
    },
    // Con el usuario se van, en cascada, todas sus filas (cada tabla cuelga de auth.users con on delete cascade).
    async deleteUser(userId: string) {
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) throw error;
    },
  }),
);
