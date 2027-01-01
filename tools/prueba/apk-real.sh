#!/usr/bin/env bash
# Revisa que un APK (o el AAB de Google Play) sea el de verdad antes de darlo por bueno: que traiga la dirección de la Supabase real y que no traiga
# la Supabase de mentira de las pruebas (apps/mobile/dobles: su usuario y su correo inventados). Lee el bundle de la app
# sin ejecutarlo. Lo usan .github/workflows/apk.yml, humo.yml y play.yml. Uso: tools/prueba/apk-real.sh rolar.apk https://….supabase.co
set -euo pipefail

APK=${1:?Falta el APK}
URL=${2:?Falta la URL de Supabase}
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

# En el AAB, lo de la app va dentro del módulo «base».
DENTRO=assets/index.android.bundle
case "$APK" in *.aab) DENTRO="base/$DENTRO" ;; esac
unzip -q -o "$APK" "$DENTRO" -d "$TMP"
BUNDLE="$TMP/$DENTRO"

if ! grep -aqF "$URL" "$BUNDLE"; then
  echo "::error::El paquete no trae la dirección de Supabase ($URL): no hablaría con la nube."
  exit 1
fi
for marca in '00000000-0000-4000-8000-000000000001' 'prueba@ejemplo.com'; do
  if grep -aqF "$marca" "$BUNDLE"; then
    echo "::error::El paquete trae la Supabase de mentira ($marca): se compiló con ROLAR_DOBLES=1."
    exit 1
  fi
done
# El número de la Línea de la Vida, tal cual lo marca el botón (decisión 0085). Una vez se cambió solo, con un reemplazo de texto.
if ! grep -aqF "$(printf '%s%s%s' 800 911 2000)" "$BUNDLE"; then
  echo "::error::El paquete no trae el número de la Línea de la Vida."
  exit 1
fi
echo "Paquete de verdad: habla con $URL y no trae los dobles."
