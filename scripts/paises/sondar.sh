#!/bin/bash
# Diagnóstico de fontes (roda no Actions): árvores de repositórios públicos e status de URLs.
for r in MacondoLabs/elecciones-colombia-2026 dertilo/elecciones-colombia-2026 nelsonamayad/Elecciones-presidenciales-2018 sientifiko/elecciones2025; do
  echo "## $r"; curl -sS "https://api.github.com/repos/$r/git/trees/HEAD?recursive=1" | jq -r '.tree[]?|select(.type=="blob")|"FILE \(.size) \(.path)"' | sort -k2 -rn | head -30
  curl -sS "https://raw.githubusercontent.com/$r/HEAD/README.md" | head -c 1500 | tr '\n' ' '; echo
done
while read -r u; do
  [ -z "$u" ] && continue
  echo "## $u"
  curl -sS -L -m 60 -o /tmp/r -w 'HTTP %{http_code} %{content_type} %{size_download}\n' "$u" || echo ERRO
  head -c 800 /tmp/r | tr '\n' ' '; echo
done < scripts/paises/urls.txt
