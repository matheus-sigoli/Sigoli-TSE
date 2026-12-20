#!/bin/bash
# Paraguai: sondagem das escolas do MEC (coordenadas) → ./out
set -u; mkdir -p out
for u in 'https://datos.mec.gov.py/' 'https://datos.mec.gov.py/data/establecimientos' 'https://datos.mec.gov.py/data/establecimientos.csv' 'https://datos.mec.gov.py/data/locales_escolares' 'https://datos.mec.gov.py/data/locales_escolares.csv' 'https://datos.mec.gov.py/data/establecimientos_geo.csv'; do
  curl -sS -L -m 120 -o out/t.bin "$u" -w "$u %{http_code} %{size_download}\n"; file out/t.bin; head -c 400 out/t.bin | tr -d '\0'; echo; grep -oE 'href="[^"]*(data|csv|establec|local)[^"]*"' out/t.bin | sort -u | head -40
done
rm -f out/t.bin
git fetch -q --depth 1 "https://github.com/${GITHUB_REPOSITORY}.git" bopy-fontes && git --work-tree=out checkout FETCH_HEAD -- . 2>&1 | tail -1
ls -la out
