#!/bin/bash
# Bolívia e Paraguai: baixa as fontes para ./out (workflow bopy-fontes.yml).
set -u; mkdir -p out
c() { curl -sS -L -m 900 --retry 2 -o "out/$1" "$2" -w "$1 %{http_code} %{size_download}\n"; }
# malhas (COD-AB, OCHA/HDX)
c bol-codab.zip 'http://data.humdata.org/dataset/67333305-5479-4936-a7a3-1713ec3b7398/resource/4c37f36a-9916-4ea0-acff-baab539e3a23/download/bol_adm_geobolivia_2019_shp.zip'
curl -sS -m 60 'https://data.humdata.org/api/3/action/package_show?id=cod-ab-pry' -o out/pry-pkg.json -w "pry pkg %{http_code}\n"
python3 -c "import json;d=json.load(open('out/pry-pkg.json'));[print(r['name'],r['url']) for r in d['result']['resources']]" 2>&1 | head
curl -sS -m 60 'https://data.humdata.org/api/3/action/package_show?id=cod-ab-bol' -o out/bol-pkg.json -w "bol pkg %{http_code}\n"
python3 -c "import json;d=json.load(open('out/bol-pkg.json'));[print(r['name'],r['url']) for r in d['result']['resources']]" 2>&1 | head
# Paraguai: TSJE
c py-sedes-2026.xlsx 'https://elecciones.gov.py/pdf/sedes-2026.xlsx'
c py-muni-2026-intendentes.xlsx 'https://elecciones.gov.py/resultados/resultado-muni-2026-intendentes.xlsx'
curl -sS -m 60 'https://tsje.gov.py/datos-abiertos-1996-2023.html' -o out/tsje-datos.html -w "tsje datos %{http_code} %{size_download}\n"
grep -oE 'href="[^"]+"' out/tsje-datos.html | grep -iE 'csv|xls|zip|datos.gov' | head -60
curl -sS -m 120 'http://web.archive.org/cdx/search/cdx?url=datos.gov.py/sites/default/files/*&output=txt&fl=original,timestamp,length&collapse=urlkey&limit=5000' -o out/cdx-datos.txt -w "cdx %{http_code} %{size_download}\n"
grep -iE 'result|local|mesa|padron|elecc' out/cdx-datos.txt | head -80
curl -sS -m 60 -o /dev/null -w "datos.gov.py file %{http_code}\n" 'https://www.datos.gov.py/sites/default/files/'
ls -la out
