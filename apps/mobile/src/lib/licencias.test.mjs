import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { huella, partir, viejas } from '../../../../tools/licencias/licencias.mjs';
import { porAviso, titulo } from './licencias';

const read = (f) => readFileSync(fileURLToPath(new URL(`../../../../${f}`, import.meta.url)), 'utf8');
const data = JSON.parse(read('apps/mobile/src/lib/licencias.json'));
const lock = JSON.parse(read('package-lock.json'));
const app = JSON.parse(read('apps/mobile/package.json'));

describe('las licencias de lo que va en la app', () => {
  it('son las de los paquetes de hoy; si falla, corre node tools/licencias/licencias.mjs', () => expect(viejas(data, lock, app)).toEqual([]));

  it('se dan cuenta de una versión nueva, de un paquete quitado y de uno agregado', () => {
    const { ruta } = data.paquetes.find((p) => p.nombre === 'react-native');
    expect(viejas(data, { packages: { ...lock.packages, [ruta]: { version: '9.9.9' } } }, app)).toHaveLength(1);
    const { [ruta]: _, ...sin } = lock.packages;
    expect(viejas(data, { packages: sin }, app)).toHaveLength(1);
    expect(viejas(data, lock, { dependencies: { ...app.dependencies, 'otro-paquete': '1' } })).toHaveLength(1);
  });

  it('traen las dos letras con la OFL, y cada paquete su aviso y su texto', () => {
    expect(data.letras.map((l) => l.nombre)).toEqual(['Archivo', 'Inter']);
    for (const l of data.letras) {
      expect(l.aviso).toMatch(/^Copyright .*Project Authors/);
      expect(data.textos[l.texto]).toContain('SIL OPEN FONT LICENSE');
    }
    for (const p of data.paquetes) {
      expect(data.textos[p.texto]?.length, p.nombre).toBeGreaterThan(300);
      expect(/copyright|©|autor/i.test(p.aviso + data.textos[p.texto]), p.nombre).toBe(true);
    }
  });

  it('está todo lo que la app pide directo, menos lo que solo sirve para armarla o para la web', () => {
    const van = new Set(data.paquetes.map((p) => p.nombre));
    expect(data.directas.filter((d) => !van.has(d))).toEqual(['expo-build-properties', 'react-dom', 'react-native-web']);
  });

  it('no lleva las herramientas, ni repite textos, ni pesa de más', () => {
    expect(data.paquetes.map((p) => p.nombre).filter((n) => /^(metro|babel-|@babel\/core|typescript|eslint|vitest)/.test(n))).toEqual([]);
    expect(new Set(data.textos.map(huella)).size).toBe(data.textos.length);
    expect(read('apps/mobile/src/lib/licencias.json').length).toBeLessThan(80 * 1024);
  });

  it('el aviso se separa del texto, y el ejemplo de la Apache no es un aviso', () => {
    expect(partir('MIT License\n\nCopyright (c) 2020 Ana\n\nPermission is hereby granted')).toEqual({ aviso: 'Copyright (c) 2020 Ana', texto: 'MIT License\n\nPermission is hereby granted' });
    expect(partir('Copyright [yyyy] [name of copyright owner]').aviso).toBe('');
  });

  it('en la pantalla, los del mismo aviso van juntos y no falta ninguno', () => {
    const grupos = porAviso(data.paquetes);
    expect(grupos.length).toBeLessThan(data.paquetes.length);
    expect(new Set(grupos.flatMap((g) => g.nombres))).toEqual(new Set(data.paquetes.map((p) => `${p.nombre} ${p.version}`)));
    expect(titulo({ nombres: ['a 1', 'b 1', 'c 1', 'd 1'], licencia: 'MIT', aviso: '', texto: 0 })).toBe('a, b y 2 más');
  });

  it('se cargan al abrir la pantalla, no con la app', () => {
    const lib = read('apps/mobile/src/lib/licencias.ts');
    expect(lib).toContain("import('./licencias.json')");
    expect(lib).not.toMatch(/^import .*licencias\.json/m);
  });
});
