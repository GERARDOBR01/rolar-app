#!/usr/bin/env bash
# Exporta para el navegador la app de otra versión (la que está en los teléfonos), con la nube de mentira de ahora.
# La usa el robot con --antes: abre esa, guarda cosas, y encima pone la nueva.
#   tools/oficinas/tecnica/version-de-antes.sh origin/main /tmp/rolar-antes
set -euo pipefail
ref=$1
salida=$(realpath -m "$2")
aqui=$(git rev-parse --show-toplevel)
copia=$(mktemp -d)/rolar
git -C "$aqui" worktree add --quiet --detach "$copia" "$ref"
trap 'git -C "$aqui" worktree remove --force "$copia"' EXIT

if [ -d "$aqui/node_modules" ] && git -C "$aqui" diff --quiet "$ref" HEAD -- package-lock.json; then
  # Los mismos paquetes: se enlazan. Los de Rolar (@rolar) no, que son justo los que cambian.
  mkdir -p "$copia/node_modules/@rolar"
  find "$aqui/node_modules" -mindepth 1 -maxdepth 1 ! -name '@rolar' -exec ln -s {} "$copia/node_modules/" \;
  for p in "$copia"/packages/*/ "$copia/apps/mobile/"; do ln -s "${p%/}" "$copia/node_modules/@rolar/$(basename "$p")"; done
else
  (cd "$copia" && npm ci --no-audit --no-fund)
fi

# La nube de mentira no es de la app: va la de ahora, que sabe quedarse sin señal, con lo que ella pida y allá no exista.
cp "$aqui"/apps/mobile/dobles/* "$copia/apps/mobile/dobles/"
{ grep -oh "'\.\./src/lib/[a-z-]*'" "$aqui"/apps/mobile/dobles/*.ts || true; } | tr -d "'" | sort -u | while read -r f; do
  f="apps/mobile/${f#../}.ts"
  [ -f "$copia/$f" ] || cp "$aqui/$f" "$copia/$f"
done

cd "$copia/apps/mobile"
ROLAR_DOBLES=1 EXPO_PUBLIC_SUPABASE_URL=https://prueba.supabase.co EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_prueba \
  npx expo export --clear --platform web --output-dir "$salida"
