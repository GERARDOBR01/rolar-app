#!/usr/bin/env bash
# La app nueva no sale antes que la base que necesita (decisión 0075). Si en este mismo commit corre «Nube» (migraciones), espera a
# que acabe bien; y luego comprueba contra la nube de verdad que exista todo lo que la app usa. Necesita GH_TOKEN.
# Uso: tools/prueba/nube-lista.sh
set -euo pipefail

SHA=${GITHUB_SHA:-$(git rev-parse HEAD)}
REPO=${GITHUB_REPOSITORY:-gerardobr01/rolar-app}
PAUSA=${PAUSA:-20}

for i in $(seq 1 45); do
  estado=$(gh api "repos/$REPO/actions/workflows/nube.yml/runs?head_sha=$SHA&per_page=1" -q '.workflow_runs[0] | if . == null then "ninguna" else .status + " " + (.conclusion // "") end')
  case "$estado" in
    ninguna | "completed success") break ;;
    completed*) echo "::error::«Nube» no acabó bien en este commit ($estado): la app nueva puede necesitar algo que la base no tiene."; exit 1 ;;
  esac
  [ "$i" = 45 ] && { echo "::error::«Nube» sigue sin acabar."; exit 1; }
  sleep "$PAUSA"
done

# La base tarda unos segundos en enseñar lo recién creado: se intenta varias veces antes de decir que falta.
for i in $(seq 1 10); do
  node "$(dirname "$0")/nube.mjs" && exit 0
  [ "$i" = 10 ] || sleep "$PAUSA"
done
echo "::error::A la nube le falta algo que la app usa, o no contesta. No se publica."
exit 1
