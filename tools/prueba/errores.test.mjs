import assert from 'node:assert/strict';
import { test } from 'node:test';

import { as, newBase } from '../../packages/nube/src/base.ts';
import { avisos, LLENOS, NUEVOS, TOPE } from './errores.mjs';

test('si una cuenta llena el cupo del día, se dice: lo de los demás ya no entra', async () => {
  const db = await newBase();
  const [ANA, BETO] = ['a', 'b'].map((x) => `00000000-0000-4000-8000-00000000000${x}`);
  await db.query('insert into auth.users (id) values ($1), ($2)', [ANA, BETO]);
  const manda = (quien, mensaje) => as(db, quien, 'select public.report_error($1, $2, $3)', [mensaje, 'hoy', '1.0.0']);
  const ver = async () => avisos((await db.query(NUEVOS)).rows, (await db.query(LLENOS)).rows);

  assert.deepEqual(await ver(), []);
  for (let i = 1; i < TOPE; i++) await manda(BETO, `ruido ${i}`);
  assert.equal((await ver()).length, 1);
  await manda(BETO, 'el último que cabe');
  await manda(ANA, 'TypeError: uno de verdad');
  assert.equal((await db.query(`select 1 from public.app_errors where message like 'TypeError%'`)).rows.length, 0);
  const v = await ver();
  assert.equal(v.length, 2);
  assert.match(v[0], /se llenó el cupo/);
});
