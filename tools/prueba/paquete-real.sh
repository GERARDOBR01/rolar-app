#!/usr/bin/env bash
# Revisa el paquete de una actualización antes de mandarla a los teléfonos (decisión 0075): que hable con la Supabase real, que no
# traiga la de mentira y que no lleve ninguna llave privada. Se publica ese mismo paquete, no otro. Nunca imprime lo que encontró.
# Uso: tools/prueba/paquete-real.sh dist https://….supabase.co
set -euo pipefail

DIR=${1:?Falta la carpeta del paquete}
URL=${2:?Falta la URL de Supabase}

[ -f "$DIR/metadata.json" ] || { echo "::error::$DIR no es un paquete de expo export."; exit 1; }
mapfile -t CODIGO < <(find "$DIR" -type f \( -name '*.hbc' -o -name '*.js' \))
[ ${#CODIGO[@]} -gt 0 ] || { echo "::error::El paquete no trae código."; exit 1; }

grep -aqF "$URL" "${CODIGO[@]}" || { echo "::error::El paquete no trae la dirección de Supabase: no hablaría con la nube."; exit 1; }
for marca in '00000000-0000-4000-8000-000000000001' 'prueba@ejemplo.com' 'prueba.supabase.co'; do
  if grep -aqF "$marca" "${CODIGO[@]}"; then echo "::error::El paquete trae la Supabase de mentira ($marca)."; exit 1; fi
done
# Con la forma entera de cada llave: en el paquete las palabras van pegadas, y la librería de Supabase trae el puro prefijo «sb_secret_».
LLAVES='sb_secret_[A-Za-z0-9_-]{22}_[A-Za-z0-9_-]{8}|sbp_[a-f0-9]{40}|eyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}|AIza[0-9A-Za-z_-]{35}|gsk_[A-Za-z0-9]{40}|sk-(proj|ant)-[A-Za-z0-9_-]{30}|-----BEGIN [A-Z ]*PRIVATE KEY-----'
# Primero se junta todo y luego se mira: con «| grep -q» y pipefail, muchas coincidencias cortarían el primer grep y saldría «limpio».
HALLADO=$(grep -ahoE -e "$LLAVES" "${CODIGO[@]}" || true)
if grep -qE '[0-9]|PRIVATE KEY' <<<"$HALLADO"; then
  echo "::error::El paquete trae algo que parece una llave privada. No se publica."
  exit 1
fi
echo "Paquete de verdad: habla con la nube real, sin dobles y sin llaves privadas."
