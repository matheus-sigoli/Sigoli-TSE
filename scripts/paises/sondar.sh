#!/bin/bash
# Busca algumas URLs e mostra status, tipo e o começo do conteúdo (diagnóstico de fontes; roda no Actions).
while read -r u; do
  [ -z "$u" ] && continue
  echo "## $u"
  curl -sS -L -m 60 -o /tmp/r -w 'HTTP %{http_code} %{content_type} %{size_download}\n' "$u" || echo ERRO
  head -c 1500 /tmp/r | tr '\n' ' '; echo
done < scripts/paises/urls.txt
