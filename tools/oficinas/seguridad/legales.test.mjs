// tools/prueba/legales.mjs: que mire todas las páginas y no confunda «aún no se publica» con «dice otra cosa» ni con «no hay red».
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { comparar, paginas } from '../../prueba/legales.mjs';
import { contexto } from '../oficina.mjs';

const B = Buffer.from;
const con = (cuerpo, status = 200) => async () => new Response(cuerpo, { status });

test('mira todo web/legal, sin lista a mano', () => {
  assert.deepEqual(paginas(), contexto().archivos(/^web\/legal\//).map((f) => f.slice('web/legal/'.length)).sort());
  const d = `${fs.mkdtempSync(path.join(os.tmpdir(), 'legales-'))}/`;
  fs.mkdirSync(`${d}img`);
  for (const f of ['index.html', 'nueva.html', 'img/a.png']) fs.writeFileSync(d + f, 'x');
  assert.deepEqual(paginas(d), ['img/a.png', 'index.html', 'nueva.html']);
  fs.rmSync(d, { recursive: true });
});

test('dice cuál de las cuatro cosas pasa', async () => {
  const estado = async (f, repo, pedir) => (await comparar(f, B(repo), pedir)).estado;
  assert.equal(await estado('a.html', '<p>a</p>\r\n', con('<p>a</p>\n')), 'igual');
  assert.equal(await estado('a.html', '<p>a</p>', con('<p>b</p>')), 'distinta');
  assert.equal(await estado('terminos.html', 'x', con('<h1>404</h1>', 404)), 'aún no publicada');
  assert.equal(await estado('a.html', 'x', con('x', 503)), 'sin revisar');
  assert.equal(await estado('a.html', 'x', async () => { throw new TypeError('fetch failed'); }), 'sin revisar');
  assert.equal(await estado('a.png', 'a\r\n', con('a\n')), 'distinta');
});

test('pide la dirección de la página y nada más', async () => {
  let pedida;
  await comparar('img/a b.png', B('x'), async (u) => { pedida = u; return new Response('x'); });
  assert.equal(pedida, 'https://gerardobr01.github.io/rolar/legal/img/a%20b.png');
});
