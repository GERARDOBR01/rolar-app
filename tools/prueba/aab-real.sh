#!/usr/bin/env bash
# Revisa el paquete de Google Play antes de darlo por bueno: lo mismo que al APK (apk-real.sh) y, además, que no vaya firmado con la
# llave de pruebas, que tiene cualquiera, y que no lleve un permiso que nadie pidió: un paquete puede sumar el suyo al compilar, y
# app.json no se entera. La lista salió del APK 143. Uno nuevo cambia lo que se le promete a la gente: política y ficha de Play.
# El registro es público: de la firma solo se imprime la huella. Uso: tools/prueba/aab-real.sh rolar.aab https://….supabase.co
set -euo pipefail

AAB=${1:?Falta el AAB}
URL=${2:?Falta la URL de Supabase}
"$(dirname "$0")/apk-real.sh" "$AAB" "$URL"

FIRMA=$(keytool -printcert -jarfile "$AAB")
if grep -qi 'android debug' <<<"$FIRMA"; then
  echo "::error::El paquete va firmado con la llave de pruebas, no con la tuya."
  exit 1
fi
grep -iE '^[[:space:]]*sha256:' <<<"$FIRMA" || { echo "::error::El paquete no va firmado."; exit 1; }

# Todos los `uses-permission`, también los de las insignias en otros lanzadores y los de Firebase que trae expo-notifications.
CONOCIDOS='android.permission.ACCESS_NETWORK_STATE
android.permission.INTERNET
android.permission.MODIFY_AUDIO_SETTINGS
android.permission.POST_NOTIFICATIONS
android.permission.READ_APP_BADGE
android.permission.RECEIVE_BOOT_COMPLETED
android.permission.RECORD_AUDIO
android.permission.VIBRATE
android.permission.WAKE_LOCK
android.permission.health.READ_RESTING_HEART_RATE
android.permission.health.READ_SLEEP
com.anddoes.launcher.permission.UPDATE_COUNT
com.gerardobr01.rolar.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION
com.google.android.c2dm.permission.RECEIVE
com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE
com.htc.launcher.permission.READ_SETTINGS
com.htc.launcher.permission.UPDATE_SHORTCUT
com.huawei.android.launcher.permission.CHANGE_BADGE
com.huawei.android.launcher.permission.READ_SETTINGS
com.huawei.android.launcher.permission.WRITE_SETTINGS
com.majeur.launcher.permission.UPDATE_BADGE
com.oppo.launcher.permission.READ_SETTINGS
com.oppo.launcher.permission.WRITE_SETTINGS
com.sec.android.provider.badge.permission.READ
com.sec.android.provider.badge.permission.WRITE
com.sonyericsson.home.permission.BROADCAST_BADGE
com.sonymobile.home.permission.PROVIDER_INSERT_BADGE
me.everything.badger.permission.BADGE_COUNT_READ
me.everything.badger.permission.BADGE_COUNT_WRITE'
TRAE=$(unzip -p "$AAB" base/manifest/AndroidManifest.xml | node "$(dirname "$0")/permisos.mjs" || true)
[ -n "$TRAE" ] || { echo "::error::No pude leer los permisos del paquete."; exit 1; }
NUEVOS=$(grep -vxF "$CONOCIDOS" <<<"$TRAE" || true)
if [ -n "$NUEVOS" ]; then
  echo "::error::Permisos que nadie pidió: $(tr '\n' ' ' <<<"$NUEVOS")"
  exit 1
fi
echo "Paquete de Play de verdad: tu firma y solo los permisos conocidos."
