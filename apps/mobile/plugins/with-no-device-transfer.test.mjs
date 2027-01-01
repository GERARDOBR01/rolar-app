// Que nada de Rolar salga en la copia de un teléfono a otro: con la app.json de verdad y la plantilla de Android de Expo.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');
const { compileModsAsync, withPlugins } = require('expo/config-plugins');
const ours = require('./with-no-device-transfer');
const { expo } = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));

describe('la copia de un teléfono a otro', () => {
  it('está en app.json, con la copia en la nube apagada', () => {
    expect(expo.plugins).toContain('./plugins/with-no-device-transfer');
    expect(expo.android.allowBackup).toBe(false);
  });

  it('el manifest apunta a las reglas', async () => {
    const config = { name: 'x', slug: 'x', android: { package: expo.android.package }, _internal: { projectRoot: root } };
    const out = await compileModsAsync(withPlugins(config, [ours]), { projectRoot: root, platforms: ['android'], introspect: true });
    expect(out._internal.modResults.android.manifest.manifest.application[0].$['android:dataExtractionRules']).toBe('@xml/rolar_sin_copia');
  });

  it('las reglas excluyen todos los lugares, en la nube y entre teléfonos', () => {
    for (const tag of ['cloud-backup', 'device-transfer']) {
      const body = ours.RULES.split(`<${tag}>`)[1].split(`</${tag}>`)[0];
      expect([...body.matchAll(/<exclude domain="(\w+)" path="\." \/>/g)].map((m) => m[1])).toEqual(ours.DOMAINS);
    }
    expect(ours.RULES).not.toContain('<include');
  });
});
