// La nube de mentira debe responder como la de verdad en lo que usa el buzón: si no, el recorrido prueba otra cosa.
import { expect, it } from 'vitest';

import { supabase } from './supabase';

it('guardar un entreno se puede cortar y llega', async () => {
  const p = { p_id: 'nuevo', p_log: { exercises: [] }, p_performed_at: '2026-12-23T19:00:00Z', p_source: 'guided' };
  expect((await supabase.rpc('save_gym_session', p).abortSignal()).error).toBeNull();
  expect((await supabase.from('gym_sessions').select().eq('id', 'nuevo')).data).toHaveLength(1);
});

it('lo más viejo no pisa a lo más nuevo, y lo que ya está no se repite', async () => {
  const t = () => supabase.from('user_routines');
  await t().upsert({ user_id: 'u', templates: [1], updated_at: '2' }, { onConflict: 'user_id', ignoreDuplicates: true });
  expect((await t().update({ templates: [0] }).lte('updated_at', '1').eq('user_id', 'u').select()).data).toEqual([]);
  await t().upsert({ user_id: 'u', templates: [0], updated_at: '1' }, { onConflict: 'user_id', ignoreDuplicates: true });
  expect((await t().update({ updated_at: '3' }).lte('updated_at', '3').eq('user_id', 'u').select()).data).toHaveLength(1);
  expect((await t().select().eq('user_id', 'u')).data).toMatchObject([{ templates: [1], updated_at: '3' }]);
});
