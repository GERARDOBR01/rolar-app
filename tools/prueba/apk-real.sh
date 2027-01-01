#!/usr/bin/env bash
# Revisa que un APK sea el de verdad antes de darlo por bueno: que traiga la dirección de la Supabase real y que no traiga
# la Supabase de mentira de las pruebas (apps/mobile/dobles: su usuario y su correo inventados). Lee el bundle de la app
# sin ejecutarlo. Lo usan .github/workflows/apk.yml y humo.yml. Uso: tools/prueba/apk-real.sh rolar.apk https://….supabase.co
set -euo pipefail

APK=${1:?Falta el APK}
URL=${2:?Falta la URL de Supabase}
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

unzip -q -o "$APK" assets/index.android.bundle -d "$TMP"
BUNDLE="$TMP/assets/index.android.bundle"

if ! grep -aqF "$URL" "$BUNDLE"; then
  echo "::error::El APK no trae la dirección de Supabase ($URL): no hablaría con la nube."
  exit 1
fi
for marca in '00000000-0000-4000-8000-000000000001' 'prueba@ejemplo.com'; do
  if grep -aqF "$marca" "$BUNDLE"; then
    echo "::error::El APK trae la Supabase de mentira ($marca): se compiló con ROLAR_DOBLES=1."
    exit 1
  fi
done
# El número de la Línea de la Vida, tal cual lo marca el botón (decisión 0085). Una vez se cambió solo, con un reemplazo de texto.
if ! grep -aqF "$(printf '%s%s%s' 800 911 2000)" "$BUNDLE"; then
  echo "::error::El APK no trae el número de la Línea de la Vida."
  exit 1
fi
echo "APK de verdad: habla con $URL y no trae los dobles."
