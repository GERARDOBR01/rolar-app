#!/usr/bin/env bash
# ¿Este mismo código ya pasó el recorrido en el emulador? Compara el contenido exacto (el árbol de git) de este commit con el
# de los pull request cuyo recorrido salió bien. Escribe `ok=true` o `ok=false` en $GITHUB_OUTPUT. Lo usa ota.yml.
set -euo pipefail
REPO=${GITHUB_REPOSITORY:?}
tree=$(git rev-parse 'HEAD^{tree}')
ok=false
# Solo los de pull request: ahí el recorrido siempre corre entero.
for sha in $(gh run list -R "$REPO" --workflow recorrido.yml --event pull_request --status success --limit 30 --json headSha -q '.[].headSha' | sort -u); do
  if [ "$(gh api "repos/$REPO/commits/$sha" -q .commit.tree.sha)" = "$tree" ]; then ok=true; echo "Ya se recorrió: $sha"; break; fi
done
[ $ok = true ] || echo "Este código no ha pasado por el emulador: se recorre antes de publicar."
echo "ok=$ok" >> "${GITHUB_OUTPUT:-/dev/stdout}"
