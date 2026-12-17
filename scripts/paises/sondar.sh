#!/bin/bash
# Diagnóstico de fontes (roda no Actions).
while read -r u; do
  [ -z "$u" ] && continue
  echo "## $u"
  curl -sS -L -m 90 -o /tmp/r -w 'HTTP %{http_code} %{content_type} %{size_download}\n' "$u" || echo ERRO
  file /tmp/r | cut -c1-120
  grep -aoE 'https?://[^"'"'"' <>]*(uploads|cmscedae)[^"'"'"' <>]*\.(csv|xlsx|xls|zip|dta)' /tmp/r | sort -u | head -300
done < scripts/paises/urls.txt
