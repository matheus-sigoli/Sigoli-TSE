#!/bin/bash
# Líderes dos partidos (ADR 0068): o wikitexto das páginas das eleições na Wikipédia em inglês → ./out
set -u; mkdir -p out; UA="SigoliTSE/1.0 (+https://github.com/matheus-sigoli/Sigoli-TSE)"
while IFS= read -r t; do
  [ -z "$t" ] && continue
  f="out/$(echo "$t" | tr ' ' '_').json"
  curl -sS -G -m 60 -A "$UA" "https://en.wikipedia.org/w/api.php" --data-urlencode "action=query" --data-urlencode "prop=revisions" \
    --data-urlencode "rvprop=content" --data-urlencode "rvslots=main" --data-urlencode "format=json" --data-urlencode "redirects=1" --data-urlencode "titles=$t" -o "$f" -w "$t %{http_code} %{size_download}\n"
  sleep 0.5
done < scripts/lideres/paginas.txt
