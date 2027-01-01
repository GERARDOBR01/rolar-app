// node --test tools/oficinas
// Una regla que nunca se ha visto en rojo no se sabe si mira. Aquí se rompe el repo de mentira, una cosa a la vez, y la regla
// tiene que decirlo. (Las llaves falsas van partidas para que la regla «secretos» no encuentre este archivo.)
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import test from 'node:test';

import { as, newBase } from '../../../packages/nube/src/base.ts';
import { OFICINAS } from '../lista.mjs';
import { calificar, contexto, correr, correrOficina, falla, junta, RAIZ, reporte, sinRevisar } from '../oficina.mjs';
import { CONTAR, DATOS, ESPACIO, evaluarAuth, evaluarBase, evaluarDatos, evaluarEspacio, LIMITES, PERMISOS } from './nube.mjs';
import { AUDIT, evaluarAudit, evaluarAutores, evaluarEas, reglas } from './reglas.mjs';

const HOY = new Date('2026-12-26T12:00:00Z');
const regla = (id) => reglas.find((r) => r.id === id);
const mirar = async (id, cambios = {}, hoy = HOY) => regla(id).revisar(contexto({ cambios, hoy }));
const real = contexto({ hoy: HOY });
const cambiar = (f, de, a) => {
  const s = real.leer(f);
  assert.ok(typeof de === 'string' ? s.includes(de) : de.test(s), `${f} ya no tiene ${de}: esta prueba no rompe nada`);
  return { [f]: s.replace(de, a) };
};
const nivel = (h) => h.map((x) => x.nivel);
const LLAVE = { 'tools/respaldo/llave-publica.pem': crypto.generateKeyPairSync('rsa', { modulusLength: 3072 }).publicKey.export({ type: 'spki', format: 'pem' }) };
const J = 'packages/core/src/x.ts';
const NUBE = '.github/workflows/nube.yml';

/** [regla, qué se rompe, el cambio] */
const ROTOS = [
  ['secretos', 'llave privada', { [J]: `-----BEGIN ${'PRIVATE'} KEY-----` }],
  ['secretos', 'llave de Supabase', { [J]: `'sb_${'secret'}_abcdefghij12345'` }],
  ['secretos', 'token firmado', { [J]: `eyJ${'a'.repeat(30)}.eyJ${'b'.repeat(30)}.${'c'.repeat(40)}` }],
  ['secretos', 'un .env', { 'apps/mobile/.env.local': 'X=1' }],
  ['personal', 'un correo', { [J]: `// de alguien${'@'}hotmail.com` }],
  ['personal', 'un teléfono', { [J]: `// ${'55 1234'} 5678` }],
  ['personal', 'un audio', { 'evals/voz.m4a': 'x' }],
  ['flujos', 'secreto a la vista de todos', cambiar(NUBE, '    env:\n', '    env:\n      T: ${{ secrets.SUPABASE_ACCESS_TOKEN }}\n')],
  ['flujos', 'secreto junto a npm ci', { '.github/workflows/x.yml': 'permissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - run: npm ci\n        env:\n          T: ${{ secrets.X }}\n' }],
  ['flujos', 'texto de fuera en un comando', { '.github/workflows/x.yml': 'permissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - run: |\n          echo "${{ github.event.pull_request.title }}"\n' }],
  ['flujos', 'pull_request_target', { '.github/workflows/x.yml': 'on:\n  pull_request_target:\npermissions:\n  contents: read\n' }],
  ['flujos', 'checkout que deja el token', cambiar(NUBE, 'persist-credentials: false', 'fetch-depth: 1')],
  ['flujos', 'checkout que solo lo dice en un comentario', cambiar(NUBE, 'persist-credentials: false', 'fetch-depth: 1 # persist-credentials: false')],
  ['flujos', 'secretos fuera del environment', cambiar(NUBE, '    environment: publicar\n', '')],
  ['flujos', 'el environment de otro trabajo no cuenta', { '.github/workflows/x.yml': 'permissions:\n  contents: read\njobs:\n  a:\n    environment: publicar\n    steps:\n      - run: ls\n  b:\n    steps:\n      - run: ls\n        env:\n          T: ${{ secrets.X }}\n' }],
  ['flujos', 'todos los secretos de un jalón', { '.github/workflows/x.yml': "permissions:\n  contents: read\njobs:\n  b:\n    steps:\n      - run: ls\n        env:\n          T: ${{ secrets['X'] }}\n" }],
  ...[['mayúscula', '  b:', '${{ Secrets.X }}'], ['dentro de una función', '  b:', "${{ format('{0}', secrets.X) }}"], ['nombre entre comillas', '  "b":', '${{ secrets.X }}'], ['escape', '  b:', '"${{ \\x73ecrets.X }}"']]
    .map(([que, b, v]) => ['flujos', `un secreto sin environment: ${que}`, { '.github/workflows/x.yml': `permissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - run: ls\n${b}\n    steps:\n      - run: ls\n        env:\n          T: ${v}\n` }]),
  ['flujos', 'trabajos con otra sangría', { '.github/workflows/x.yml': 'permissions:\n  contents: read\njobs:\n    b:\n        steps:\n            - run: ls\n' }],
  ['flujos', 'heredar los secretos', { '.github/workflows/x.yml': 'permissions:\n  contents: read\njobs:\n  b:\n    uses: ./.github/workflows/y.yml\n    secrets: inherit\n' }],
  ['flujos', 'sin permisos', { '.github/workflows/x.yml': 'on: push\n' }],
  ['flujos', 'APK como artefacto', { '.github/workflows/x.yml': 'permissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - uses: actions/upload-artifact@x\n        with:\n          path: rolar.apk\n' }],
  ['acciones-fijas', 'una etiqueta', cambiar(NUBE, /actions\/checkout@\w+/, 'actions/checkout@v4')],
  ['acciones-fijas', 'latest', cambiar(NUBE, 'version: 3.8.0', 'version: latest')],
  ['acciones-fijas', 'eas-cli sin versión', { '.github/workflows/x.yml': 'jobs:\n  a:\n    steps:\n      - run: npx -y eas-cli@28 update\n' }],
  ...['npx -y eas-cli@28.5.0 update', 'npx eas-cli@28.5.0 update', 'npx --package=eas-cli -y eas update', 'npm exec -y eas-cli -- update', 'npm i -g eas-cli && eas update', 'npm --silent install eas-cli', 'npm --prefix tools/eas ci', 'npm rebuild', 'bunx eas-cli update',
    '|\n          npm \\\n            exec eas-cli']
    .map((orden) => ['acciones-fijas', `con un secreto: ${orden}`, { '.github/workflows/x.yml': `jobs:\n  a:\n    steps:\n      - run: ${orden}\n        env:\n          T: \${{ secrets.X }}\n` }]),
  ...['run: npm ci --prefix tools/eas', 'run: npm i --ignore-scripts --prefix tools/eas', 'run: cd tools/eas && npm ci', 'run: npm ci --ignore-scripts --prefix tools/eas && npm ci --prefix tools/eas', 'run: npm ci\n        working-directory: tools/eas', 'run: npm --prefix tools/eas ci', 'run: npm ci --ignore-scripts --ignore-scripts=false --prefix tools/eas']
    .map((paso) => ['acciones-fijas', `tools/eas sin cuidado: ${paso}`, { '.github/workflows/x.yml': `jobs:\n  a:\n    steps:\n      - ${paso}\n` }]),
  ['acciones-fijas', 'sin dependabot', { '.github/dependabot.yml': null }],
  ['paquetes', 'otro origen', cambiar('package-lock.json', /"resolved": "https:\/\/registry\.npmjs\.org\//, '"resolved": "https://otro.sitio/')],
  ['paquetes', 'sin sello', cambiar('package-lock.json', /"integrity": "sha512-[^"]+",/, '')],
  ['paquetes', 'sin sello en la que publica', cambiar('tools/eas/package-lock.json', /"integrity": "sha512-[^"]+",/, '')],
  ['paquetes', 'script nuevo', cambiar('package-lock.json', /"node_modules\/zod": \{/, '"node_modules/zod": {\n      "hasInstallScript": true,')],
  ['sesion', 'sin PKCE', cambiar('apps/mobile/src/lib/supabase.ts', "flowType: 'pkce'", "flowType: 'implicit'")],
  ['sesion', 'sin webcrypto', cambiar('apps/mobile/src/lib/supabase.ts', "import './webcrypto';", '')],
  ['sesion', 'setSession', { 'apps/mobile/src/app/x.tsx': 'supabase.auth.setSession({})' }],
  ['sesion', 'http', { 'apps/mobile/src/app/x.tsx': "fetch('http://ejemplo.com')" }],
  ['telefono', 'copia de Android', cambiar('apps/mobile/app.json', '"allowBackup": false', '"allowBackup": true')],
  ['telefono', 'copia entre teléfonos', cambiar('apps/mobile/app.json', '"./plugins/with-no-device-transfer",', '')],
  ['telefono', 'permiso nuevo', cambiar('apps/mobile/app.json', '"android.permission.health.READ_SLEEP"', '"android.permission.READ_CONTACTS"')],
  ['llaves-de-la-app', 'service role', { 'apps/mobile/src/lib/x.ts': "'service_role'" }],
  ['llaves-de-la-app', 'variable privada', { 'apps/mobile/src/lib/x.ts': 'process.env.GEMINI_API_KEY' }],
  ['funciones', 'sin token', cambiar('supabase/functions/coach/index.ts', 'admin.auth.getUser(token)', 'decodificar(token)')],
  ['funciones', 'cuenta el error', cambiar('packages/parser/src/coach.ts', "logInternal('coach', e)", 'errText(e)')],
  ['funciones', 'función nueva', { 'supabase/functions/otra/index.ts': 'admin.auth.getUser(token)' }],
  ['paginas', 'biblioteca de otro sitio', cambiar('web/legal/borrar-cuenta.html', '<script src="borrar-cuenta.js" defer>', '<script src="https://esm.sh/x">')],
  ['paginas', 'código dentro', cambiar('web/legal/confirmada.html', '</main>', '</main><script>1</script>')],
  ['paginas', 'sin CSP', cambiar('web/legal/index.html', "default-src 'none'", 'default-src *')],
  ['privacidad', 'destino nuevo', { 'apps/mobile/src/lib/x.ts': "fetch('https://metricas.ejemplo.com/x')" }],
  ['privacidad', 'política sin Cloudflare', { 'web/legal/index.html': real.leer('web/legal/index.html').replaceAll('Cloudflare', '') }],
  ['migraciones', 'cambiar una aplicada', cambiar('supabase/migrations/20261108000000_profiles.sql', 'create table', 'create  table')],
  ['migraciones', 'borrar una aplicada', { 'supabase/migrations/20261108000000_profiles.sql': null }],
  ['ataques', 'quitar uno', cambiar('packages/nube/src/ataques.test.ts', "\n  it('", "\n  nada('")],
  ['ataques', 'apagar uno', { 'packages/core/src/x.test.ts': "  it.skip('x')" }],
  ['respaldo-llave', 'no está', { 'tools/respaldo/llave-publica.pem': null }],
  ['respaldo-llave', 'es la privada', { 'tools/respaldo/llave-publica.pem': `-----BEGIN ${'PRIVATE'} KEY-----` }],
];

for (const [id, que, cambios] of ROTOS)
  test(`${id}: se da cuenta de «${que}»`, async () => {
    const h = await mirar(id, cambios);
    assert.ok(nivel(h).includes('falla'), JSON.stringify(h));
    // Lo que encontró nunca sale en el reporte.
    if (id === 'secretos' || id === 'personal') for (const v of Object.values(cambios)) if (v.length > 12) assert.ok(!JSON.stringify(h).includes(v));
  });

test('autores: un correo personal en la historia se ve; los que esconde GitHub, no', () => {
  assert.deepEqual(evaluarAutores([`1+ana${'@'}users.noreply.github.com`, `noreply${'@'}github.com`, '']), []);
  assert.deepEqual(nivel(evaluarAutores([`ana${'@'}correo.com`])), ['aviso']);
});

// La nube de mentira: contesta lo que diga cada fila, y la regla tiene que darse cuenta. Cada fila lleva también lo que sí está bien.
const json = (x, status = 200) => new Response(JSON.stringify(x), { status });
const VERSIONES = real.archivos(/^supabase\/migrations\//).map((f) => ({ version: f.split('/').at(-1).split('_')[0] }));
const corrida = (created_at) => json({ workflow_runs: created_at ? [{ created_at }] : [] });
const CUENTAS = { password_min_length: 8, jwt_exp: 3600, uri_allow_list: 'rolar://**', security_captcha_enabled: true };
const NUBE_ROTA = [
  ['nube-extrano', 'una tabla se lee sin sesión', (u) => json(u.includes('/rest/v1/pains') ? [{ id: 1 }] : []), () => json([])],
  ['nube-extrano', 'la lista de audios se ve', (u) => json(u.includes('/storage/') ? [{ name: 'x' }] : []), () => json({}, 401)],
  ['nube-funciones', 'una función contesta sin sesión', (u) => json({}, u.endsWith('/coach') ? 200 : 401), () => json({}, 401)],
  ['nube-permisos', 'una tabla sin RLS', () => json([{ sin_rls: 1, politicas_abiertas: 0, dueno_anon: 0, anon_escribe: 0, truncate: 0, bucket_mal: 0 }]), () => json([{ sin_rls: 0, politicas_abiertas: 0, dueno_anon: 0, anon_escribe: 0, truncate: 0, bucket_mal: 0 }])],
  ['nube-topes', 'no se pueden contar los audios', () => json([{ salta_rls: true, ve_audios: false, ve_cuentas: true }]), () => json([{ salta_rls: true, ve_audios: true, ve_cuentas: true }])],
  ['nube-datos', 'audios de quien ya se fue', () => json([{ ruta_ajena: 0, huerfanos: 2, colgado: 0, admins: 1 }]), () => json([{ ruta_ajena: 0, huerfanos: 0, colgado: 0, admins: 1 }])],
  ['nube-espacio', 'se llena', () => json([{ base: LIMITES.base, audios: 0 }]), () => json([{ base: 1, audios: 0 }])],
  ['nube-migraciones', 'falta una', () => json(VERSIONES.slice(1)), () => json(VERSIONES)],
  ['nube-cuentas', 'contraseñas cortas', () => json({ ...CUENTAS, password_min_length: 6 }), () => json(CUENTAS)],
  ['nube-respaldo', 'el último es viejo', () => corrida('2026-12-01T00:00:00Z'), () => corrida('2026-12-25T00:00:00Z')],
  ['nube-respaldo', 'nunca ha corrido', () => corrida(null), () => corrida('2026-12-25T00:00:00Z')],
];
const conRed = async (red, f) => {
  const antes = [globalThis.fetch, process.env.SUPABASE_ACCESS_TOKEN];
  globalThis.fetch = async (u) => red(String(u));
  process.env.SUPABASE_ACCESS_TOKEN = 'x';
  try {
    return await f();
  } finally {
    globalThis.fetch = antes[0];
    if (antes[1] === undefined) delete process.env.SUPABASE_ACCESS_TOKEN;
    else process.env.SUPABASE_ACCESS_TOKEN = antes[1];
  }
};
for (const [id, que, mal, bien] of NUBE_ROTA)
  test(`${id}: se da cuenta de «${que}», y sin red no dice que está bien`, async () => {
    assert.deepEqual([...new Set(nivel(await conRed(mal, () => mirar(id))))], ['falla']);
    assert.deepEqual(await conRed(bien, () => mirar(id)), []);
    await assert.rejects(conRed(() => { throw new TypeError('fetch failed'); }, () => mirar(id)));
  });

test('personal: pasan los correos de autores ya vistos en las licencias; otro correo ahí, o esos en otro archivo, no', async () => {
  const aviso = `{"aviso":"Copyright Ana <ana${'@'}hotmail.com>"}`;
  assert.deepEqual(await mirar('personal'), []);
  assert.equal((await mirar('personal', { 'apps/mobile/src/lib/licencias.json': aviso })).length, 1);
  const vistos = contexto().leer('apps/mobile/src/lib/licencias.json');
  assert.ok((await mirar('personal', { 'apps/mobile/src/lib/otras.json': vistos })).length > 0);
  assert.equal((await mirar('personal', { 'apps/mobile/src/lib/otras.json': aviso })).length, (await mirar('personal')).length + 1);
});

test('una llave pública de respaldo buena pasa', async () => assert.deepEqual(await mirar('respaldo-llave', LLAVE), []));

test('el repo de hoy no tiene fallas', async () => {
  const r = await correr(reglas, contexto({ hoy: HOY }), { codigo: true });
  assert.ok(r.filter((x) => x.estado !== 'sin revisar').length >= 14);
  assert.deepEqual(r.filter((x) => x.estado === 'falla').map((x) => [x.regla.id, x.hallazgos]), []);
});

test('fechas: calladas hoy, avisan antes de vencer', async () => {
  assert.deepEqual(await mirar('fechas'), []);
  assert.deepEqual(nivel(await mirar('fechas', {}, new Date('2027-02-15T00:00:00Z'))), ['aviso']);
  assert.ok((await mirar('fechas', {}, new Date('2027-05-15T00:00:00Z'))).some((h) => h.texto.includes('venció')));
});

test('vulnerabilidades: lo aceptado vale mientras la app no lo alcance y no venza', () => {
  const via = (name, severity) => ({ name, severity, title: 'x', url: `https://github.com/advisories/${name}` });
  const audit = (...v) => ({ vulnerabilities: { a: { via: v } } });
  const ACEPTADO = { domutils: { hasta: '2027-03-26', noImporta: 'react-native-svg/css', porque: 'prueba' } };
  const ver = (a, cambios = {}, hoy = HOY) => nivel(evaluarAudit(a, contexto({ cambios, hoy }), ACEPTADO));
  assert.deepEqual(ver(audit(via('domutils', 'high'))), []);
  assert.deepEqual(ver(audit(via('domutils', 'high')), { 'apps/mobile/src/app/x.tsx': "import { SvgCss } from 'react-native-svg/css'" }), ['falla']);
  assert.deepEqual(ver(audit(via('domutils', 'high')), {}, new Date('2027-04-01T00:00:00Z')), ['aviso']);
  assert.deepEqual(ver(audit(via('otro', 'critical'), via('otro2', 'moderate'))), ['falla', 'aviso']);
});

test('vulnerabilidades: lo grave de una herramienta avisa; si también va en la app, falla', () => {
  const via = { name: 'x', severity: 'high', title: 'x', url: 'https://github.com/advisories/GHSA-x' };
  const lock = JSON.stringify({ packages: { 'node_modules/a': { dev: true }, 'node_modules/b': {} } });
  const ver = (...grupos) => nivel(evaluarAudit({ vulnerabilities: Object.fromEntries(grupos.map((nodes, i) => [i, { via: [via], nodes }])) }, contexto({ cambios: { 'package-lock.json': lock }, hoy: HOY })));
  assert.deepEqual(ver(['node_modules/a']), ['aviso']);
  assert.deepEqual(ver(['node_modules/a', 'node_modules/b']), ['falla']);
  assert.deepEqual(ver(['node_modules/a'], ['node_modules/b']), ['falla']);
  assert.deepEqual(ver(['node_modules/b'], ['node_modules/a']), ['falla']);
  assert.deepEqual(ver(['node_modules/no-esta']), ['falla']);
  const suelta = (cambio) => nivel(evaluarAudit({ vulnerabilities: { a: { via: [{ ...via, ...cambio }], nodes: ['node_modules/a'] } } }, contexto({ cambios: { 'package-lock.json': lock }, hoy: HOY })));
  assert.deepEqual(suelta({ name: 'esbuild' }), ['falla']);
  for (const severity of ['moderate', 'critical']) assert.deepEqual(suelta({ cwe: ['CWE-506'], severity }), ['falla']);
  const robado = { vulnerabilities: { a: { via: [{ ...via, cwe: ['CWE-506'] }], nodes: ['node_modules/a'] } } };
  assert.deepEqual(nivel(evaluarAudit(robado, contexto({ hoy: HOY }), { x: { hasta: '2027-03-26', noImporta: 'nada-de-nada', porque: 'prueba' } })), ['falla']);
  assert.ok(!AUDIT.some((a) => /omit|production/.test(a)));
});

test('vulnerabilidades: aceptar un paquete no esconde a otro con el mismo aviso', () => {
  const via = (name) => ({ name, severity: 'critical', title: 'x', url: 'https://github.com/advisories/GHSA-x' });
  const ACEPTADO = { b: { hasta: '2027-03-26', noImporta: 'nada-de-nada', porque: 'prueba' } };
  for (const orden of [['a', 'b'], ['b', 'a']]) assert.deepEqual(nivel(evaluarAudit({ vulnerabilities: Object.fromEntries(orden.map((n) => [n, { via: [via(n)] }])) }, contexto({ hoy: HOY }), ACEPTADO)), ['falla']);
});

test('vulnerabilidades: en la herramienta que publica, lo grave avisa, lo aceptado vence y un paquete robado falla', () => {
  const ver = (via, hoy = HOY) => nivel(evaluarEas({ vulnerabilities: { a: { via: [{ name: 'x', severity: 'high', title: 'x', ...via }, 'otro'] } } }, hoy, { tar: { hasta: '2027-04-01', porque: 'prueba' } }));
  assert.deepEqual(ver({}), ['aviso']);
  assert.deepEqual(ver({ severity: 'moderate' }), []);
  assert.deepEqual(ver({ name: 'tar' }), []);
  assert.deepEqual(ver({ name: 'tar', severity: 'critical' }), ['aviso']);
  assert.deepEqual(ver({ name: 'tar' }, new Date('2027-04-02T00:00:00Z')), ['aviso']);
  assert.deepEqual(ver({ name: 'tar', severity: 'low', cwe: ['CWE-506'] }), ['falla']);
});

test('nube: las consultas corren en la base de verdad y ven lo que está mal', async () => {
  const db = await newBase();
  const uno = async (q) => (await db.query(q)).rows[0];
  const [ANA, BETO] = ['a', 'b'].map((x) => `00000000-0000-4000-8000-00000000000${x}`);
  assert.deepEqual(evaluarBase(await uno(PERMISOS)), []);
  assert.deepEqual(evaluarDatos(await uno(DATOS)), []);
  assert.deepEqual(await uno(CONTAR), { salta_rls: true, ve_audios: true, ve_cuentas: true });
  assert.deepEqual(evaluarEspacio(await uno(ESPACIO)), []);
  await db.exec(`insert into auth.users (id) values ('${ANA}');
    alter table public.recordings drop constraint recordings_path_propia;
    insert into public.recordings (user_id, storage_path, mime) values ('${ANA}', '${BETO}/x.m4a', 'audio/mp4');
    insert into storage.objects (bucket_id, name, metadata) values ('recordings', '${BETO}/x.m4a', '{"size": 700000000}');
    create table public.descuidada (id int); grant all on public.descuidada to anon, authenticated;
    update storage.buckets set public = true;`);
  assert.equal(evaluarDatos(await uno(DATOS)).length, 2);
  assert.equal(evaluarBase(await uno(PERMISOS)).length, 4);
  assert.deepEqual(nivel(evaluarEspacio(await uno(ESPACIO))), ['aviso']);
  assert.deepEqual(nivel(evaluarEspacio({ base: LIMITES.base * 0.9, audios: 0 })), ['falla']);
  assert.ok(as);
});

test('nube: la configuración de las cuentas', () => {
  const bien = { password_min_length: 8, mailer_autoconfirm: false, external_anonymous_users_enabled: false, refresh_token_rotation_enabled: true, jwt_exp: 3600, uri_allow_list: 'rolar://**,https://gerardobr01.github.io/rolar/**', security_captcha_enabled: true };
  assert.deepEqual(evaluarAuth(bien), []);
  for (const mal of [{ password_min_length: 6 }, { mailer_autoconfirm: true }, { external_anonymous_users_enabled: true }, { refresh_token_rotation_enabled: false }, { jwt_exp: 86400 }, { mailer_secure_email_change_enabled: false }, { uri_allow_list: 'https://**' }]) assert.deepEqual(nivel(evaluarAuth({ ...bien, ...mal })), ['falla'], JSON.stringify(mal));
  assert.deepEqual(nivel(evaluarAuth({ ...bien, security_captcha_enabled: false })), ['aviso']);
});

test('la junta: un renglón por oficina, y al final qué no se vio y por qué', async () => {
  const r = (id, f, mas = {}) => ({ id, que: id, donde: 'repo', revisar: f, ...mas });
  const una = await correr([r('a', () => []), r('b', () => { throw sinRevisar('sin red'); })], real);
  const otra = await correr([r('c', () => [falla('secreto interno')], { reservado: true }), r('sin-donde', () => [], { donde: undefined })], real);
  const rota = await correrOficina(() => import('./no-existe.mjs'), real);
  const j = junta([{ nombre: 'una', resultados: una }, { nombre: 'otra', resultados: otra }, { nombre: 'rota', resultados: rota }], { publico: true });
  assert.match(j.texto, /^· una: 10\/10 en 1 de 2 reglas: 0 fallas, 0 avisos, 1 sin revisar\.$/m);
  assert.match(j.texto, /^✗ otra: 0\/10 en 2 de 2/m);
  assert.match(j.texto, /^✗ rota: .*\n[\s\S]*no se pudo abrir/m);
  assert.match(j.texto, /Sin revisar\n· sin red: una\/b$/);
  assert.ok(!j.texto.includes('secreto interno'));
  assert.deepEqual([j.fallas, j.completa], [3, false]);
  assert.match(junta([{ nombre: 'x', resultados: [una[0]] }]).texto, /No quedó nada sin revisar\.$/);
});

test('revisar.mjs: sale con 0, 1 o 2, con una y con todas', () => {
  const sale = (...a) => spawnSync(process.execPath, ['tools/oficinas/revisar.mjs', ...a], { cwd: RAIZ, encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: undefined, GITHUB_ACTIONS: '', GITHUB_STEP_SUMMARY: '' } });
  assert.equal(sale('ninguna').status, 2);
  assert.equal(sale().status, 2);
  const t = sale('todas', '--codigo');
  assert.equal(t.status, /: [1-9]\d* fallas/.test(t.stdout) ? 1 : 0);
  for (const o of OFICINAS) assert.match(t.stdout, new RegExp(`^. ${o}: .*/10 en `, 'm'));
  assert.match(t.stdout, /seguridad\/nube-extrano/);
});

test('la nota: una falla la baja, lo que no se miró no la sube, y una regla que truena es falla', async () => {
  const r = (id, f, mas = {}) => ({ id, que: id, donde: 'repo', revisar: f, ...mas });
  const res = await correr([r('a', () => []), r('b', () => [falla('secreto interno')], { reservado: true }), r('c', () => { throw new Error('x'); }), r('d', () => { throw sinRevisar('sin red'); }), r('e', () => [], { donde: 'nube' })], real);
  assert.deepEqual(res.map((x) => x.estado), ['bien', 'falla', 'falla', 'sin revisar', 'sin revisar']);
  assert.deepEqual(calificar(res), { nota: 3.3, revisadas: 3, total: 5, fallas: 2, avisos: 0, completa: false });
  assert.ok(!reporte('x', res, { publico: true }).texto.includes('secreto interno'));
  assert.ok(reporte('x', res).texto.includes('secreto interno'));
});
