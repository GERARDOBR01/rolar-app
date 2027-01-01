// Que los datos de Rolar no se copien de un teléfono a otro (decisión 0096). `allowBackup: false` apaga la copia en la nube
// de Android, pero desde Android 12 algunos fabricantes igual pasan todo en la transferencia directa al estrenar teléfono:
// la sesión, los audios sin subir y lo de salud guardado. Esto lo excluye entero; lo de tu cuenta vuelve al entrar.
// Es un plugin de configuración porque android/ se genera en cada compilación (expo prebuild).
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

const NAME = 'rolar_sin_copia';
/** Todos los lugares que Android sabe copiar. */
const DOMAINS = ['root', 'file', 'database', 'sharedpref', 'external', 'device_root', 'device_file', 'device_database', 'device_sharedpref'];

const section = (tag) => `  <${tag}>\n${DOMAINS.map((d) => `    <exclude domain="${d}" path="." />`).join('\n')}\n  </${tag}>`;

const RULES = `<?xml version="1.0" encoding="utf-8"?>
<!-- Lo escribe apps/mobile/plugins/with-no-device-transfer.js. No se edita a mano. -->
<data-extraction-rules>
${section('cloud-backup')}
${section('device-transfer')}
</data-extraction-rules>
`;

function editManifest(manifest) {
  const app = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
  const mine = `@xml/${NAME}`;
  const other = app.$['android:dataExtractionRules'];
  if (other && other !== mine) throw new Error(`with-no-device-transfer: ya hay otras reglas de copia (${other}). Júntalas aquí.`);
  app.$['android:dataExtractionRules'] = mine;
  return manifest;
}

function withNoDeviceTransfer(config) {
  config = withAndroidManifest(config, (cfg) => {
    cfg.modResults = editManifest(cfg.modResults);
    return cfg;
  });
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `${NAME}.xml`), RULES);
      return cfg;
    },
  ]);
}

module.exports = withNoDeviceTransfer;
module.exports.RULES = RULES;
module.exports.DOMAINS = DOMAINS;
