// El enlace de privacidad de Health Connect, armado como lo hace Expo: con la app.json de verdad y su plantilla de Android.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');
const RATIONALE = 'androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE';
const actions = (a) => (a['intent-filter'] ?? []).flatMap((f) => (f.action ?? []).map((x) => x.$['android:name']));

const { compileModsAsync, withPlugins } = require('expo/config-plugins');
const { POLICY_URL } = require('./with-privacy-policy');

/** El manifest que sale con estos plugins, en ese orden. */
async function manifestWith(plugins) {
  const config = { name: 'x', slug: 'x', android: { package: 'com.gerardobr01.rolar' }, _internal: { projectRoot: root } };
  const out = await compileModsAsync(withPlugins(config, plugins), { projectRoot: root, platforms: ['android'], introspect: true });
  return out._internal.modResults.android.manifest.manifest.application[0];
}
const health = require('react-native-health-connect/app.plugin.js');
const ours = require('./with-privacy-policy');

describe('el enlace de privacidad de Health Connect', () => {
  const names = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')).expo.plugins.map((p) => (Array.isArray(p) ? p[0] : p));
  let app;
  beforeAll(async () => {
    // Los dos, en el orden en que están en app.json.
    app = await manifestWith(names.flatMap((n) => (n === 'react-native-health-connect' ? [health] : n === './plugins/with-privacy-policy' ? [ours] : [])));
  });
  const main = () => app.activity.find((a) => a.$['android:name'] === '.MainActivity');

  it('hasta Android 13 lo atiende la política, y solo ella', () => {
    expect(app.activity.filter((a) => actions(a).includes(RATIONALE)).map((a) => a.$['android:name'])).toEqual(['.PrivacyPolicyActivity']);
  });

  it('desde Android 14, el alias apunta a ella y conserva su permiso', () => {
    const [alias, ...more] = app['activity-alias'].filter((a) => a.$['android:name'] === 'ViewPermissionUsageActivity');
    expect(more).toEqual([]);
    expect(alias.$['android:targetActivity']).toBe('.PrivacyPolicyActivity');
    expect(alias.$['android:permission']).toBe('android.permission.START_VIEW_PERMISSION_USAGE');
    // Android pide que la actividad esté escrita antes que su alias.
    expect(Object.keys(app).indexOf('activity')).toBeLessThan(Object.keys(app).indexOf('activity-alias'));
  });

  it('la app abre como siempre', () => expect(actions(main())).toContain('android.intent.action.MAIN'));

  it('en el orden equivocado no arma nada, en vez de quedarse sin efecto', async () => {
    await expect(manifestWith([health, ours])).rejects.toThrow(/Va antes que él/);
  });

  it('es la misma política que abre la app', () => {
    expect(fs.readFileSync(path.join(root, 'src/lib/links.ts'), 'utf8')).toContain(`'${POLICY_URL}'`);
  });
});
