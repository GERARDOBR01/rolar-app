// El enlace de privacidad del permiso de Health Connect abre la política (docs/research/leyes.md). El plugin de
// react-native-health-connect manda ese toque a MainActivity, que no lo atiende: abría la app como si nada.
//   - Hasta Android 13 llega con androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE.
//   - Desde Android 14, por el alias ViewPermissionUsageActivity.
// Aquí los dos van a una actividad sin pantalla que abre la política en el navegador y se cierra. MainActivity queda como estaba:
// abrir la app no cambia.
//
// En app.json va ANTES de react-native-health-connect: Expo aplica los cambios del manifest del último plugin al primero, y este
// corrige lo que aquel puso. with-privacy-policy.test.mjs lo cuida.
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

/** La misma de src/lib/links.ts. */
const POLICY_URL = 'https://gerardobr01.github.io/rolar/legal/';
const NAME = 'PrivacyPolicyActivity';
const RATIONALE = 'androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE';
const ALIAS = 'ViewPermissionUsageActivity';

const kotlin = (pkg) => `package ${pkg}

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Bundle

// Lo escribe apps/mobile/plugins/with-privacy-policy.js. No se edita a mano.
class ${NAME} : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    try {
      startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("${POLICY_URL}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (e: ActivityNotFoundException) {
      // Sin navegador no hay dónde abrirla.
    }
    finish()
  }
}
`;

const handles = (filter, action) => (filter.action ?? []).some((a) => a.$['android:name'] === action);

/** Quita a MainActivity el aviso de Health Connect y se lo da a la actividad de la política. */
function editManifest(manifest) {
  const app = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
  const main = AndroidConfig.Manifest.getMainActivityOrThrow(manifest);
  const alias = (app['activity-alias'] ?? []).find((a) => a.$['android:name'] === ALIAS);
  const rationale = (main['intent-filter'] ?? []).some((f) => handles(f, RATIONALE));
  if (!alias || !rationale) throw new Error('with-privacy-policy: no encontré lo que pone react-native-health-connect. Va antes que él en app.json; si cambió su plugin, revisa este.');

  main['intent-filter'] = main['intent-filter'].filter((f) => !handles(f, RATIONALE));
  app.activity = app.activity.filter((a) => a.$['android:name'] !== `.${NAME}`);
  app.activity.push({
    $: {
      'android:name': `.${NAME}`,
      'android:exported': 'true',
      'android:theme': '@android:style/Theme.NoDisplay',
      'android:excludeFromRecents': 'true',
      'android:noHistory': 'true',
      // Su propia tarea: no trae al frente la app ni toca donde te quedaste.
      'android:taskAffinity': '',
    },
    'intent-filter': [{ action: [{ $: { 'android:name': RATIONALE } }], category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }] }],
  });
  alias.$['android:targetActivity'] = `.${NAME}`;
  return manifest;
}

function withPrivacyPolicy(config) {
  config = withAndroidManifest(config, (cfg) => {
    cfg.modResults = editManifest(cfg.modResults);
    return cfg;
  });
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      const pkg = AndroidConfig.Package.getPackage(cfg);
      if (!pkg) throw new Error('with-privacy-policy: falta android.package en app.json');
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/java', ...pkg.split('.'));
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `${NAME}.kt`), kotlin(pkg));
      return cfg;
    },
  ]);
}

module.exports = withPrivacyPolicy;
module.exports.POLICY_URL = POLICY_URL;
