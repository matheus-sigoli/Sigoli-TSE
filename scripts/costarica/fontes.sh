#!/bin/bash
# Costa Rica (ADR 0062): cómputo de votos do TSE (Excel, por distrito) e malha COD-AB (HDX) → ./out
set -u; mkdir -p out; cd out
B=https://www.tse.go.cr/zip/elecciones
for f in computovotos_febrero2026 computovotos_febrero_abril_2022 computovotos_febrero_abril_2018 computovotos_febrero_abril_2014 \
         computovotos_febrero2010 computovotos_febrero2006 computovotos_febreroabril2002 eleccionescifras \
         computovotos_febrero2024 computovotos_febrero2020 computovotos_febrero2016 computovotos_diciembre2010 computovotos_diciembre2006 computovotos_diciembre2002; do
  curl -sS -L -m 600 -A "Mozilla/5.0" -o $f.zip "$B/$f.zip" -w "$f %{http_code} %{size_download}\n"; file $f.zip
done
curl -sS -L -m 300 -o cri_adm.json "https://data.humdata.org/api/3/action/package_show?id=cod-ab-cri" -w "hdx %{http_code}\n"
python3 - <<'PY'
import json
d=json.load(open('cri_adm.json'))
for r in d['result']['resources']: print(r['name'], r['url'])
PY
u=$(python3 -c "import json;print([r['url'] for r in json.load(open('cri_adm.json'))['result']['resources'] if r['url'].endswith('.zip') and 'shp' in r['url'].lower()][0])")
curl -sS -L -m 600 -o cri_admin_boundaries.shp.zip "$u" -w "shp %{http_code} %{size_download}\n"
ls -la
