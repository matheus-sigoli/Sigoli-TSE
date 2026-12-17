#!/bin/bash
# Lista conjuntos do catálogo datos.gov.co (nome, id, linhas, colunas). Roda no Actions.
while read -r u; do
  [ -z "$u" ] && continue
  echo "## $u"
  curl -sS -L -m 60 "$u" | jq -r '.results[] | "DS \(.resource.id) | \(.resource.name) | \(.resource.attribution) | \(.resource.columns_name|join(",")) | rows=\(.resource.download_count)"' | head -200
done < scripts/paises/urls.txt
