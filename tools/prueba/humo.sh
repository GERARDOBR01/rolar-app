#!/usr/bin/env bash
# La prueba de humo de la compilación de verdad (la que habla con tu Supabase): abre la app, revisa que no se cierre y
# que salga «entrar», e intenta entrar con un correo inventado. Si la base real contesta «El correo o la contraseña no
# coinciden.», la app de verdad está hablando con la nube de verdad. No crea cuentas ni escribe nada.
# Lo corre .github/workflows/humo.yml. Uso: tools/prueba/humo.sh rolar.apk
set -euo pipefail

APK=${1:?Falta el APK}
PKG=com.gerardobr01.rolar
AQUI=$(cd "$(dirname "$0")" && pwd)
OUT=${OUT:-humo}
mkdir -p "$OUT"

foto() { adb exec-out screencap -p > "$OUT/$1.png"; }
leer() { adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1 || true; adb pull /sdcard/ui.xml ui.xml > /dev/null; }
viva() { adb shell pidof $PKG > /dev/null || { echo "::error::La app se cerró ($1)."; foto cerrada; exit 1; }; }
hay() {
  for _ in $(seq 1 15); do leer; python3 "$AQUI/ui.py" hay "$1" ui.xml && return 0; sleep 2; done
  echo "::error::No apareció «$1»."; foto falta; exit 1
}
toca() { hay "$1"; read -r x y < <(python3 "$AQUI/ui.py" donde "$1" ui.xml); adb shell input tap "$x" "$y"; sleep 2; viva "al tocar «$1»"; }
escribe() { leer; read -r x y < <(python3 "$AQUI/ui.py" campo "$1" ui.xml); adb shell input tap "$x" "$y"; sleep 1; adb shell input text "$2"; sleep 1; }

adb install -r "$APK" > /dev/null
adb logcat -c
adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1
sleep 25
viva "al abrir"
foto abrir

# Sin sesión, la puerta: crear cuenta o entrar. Si dijera «Falta configurar Supabase», la compilación no trae la nube.
toca "Ya tengo cuenta"
hay "Olvidé mi contraseña" # solo sale si la compilación trae la nube; si no, dice «Falta configurar Supabase»
escribe 1 "nadie@ejemplo.com"
escribe 2 "no-es-la-clave-123"
adb shell input keyevent 111; sleep 1 # cierra el teclado
foto entrar
toca "Entrar"
hay "El correo o la contraseña no coinciden."
foto respuesta-de-la-nube

adb logcat -d > "$OUT/logcat.txt"
node "$(dirname "$0")/logcat.mjs" "$OUT/logcat.txt"
echo "Humo: la app abre, pide entrar y la nube de verdad contesta."
