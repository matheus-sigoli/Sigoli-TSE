#!/bin/bash
# Reino Unido (ADR 0065): contornos das circunscrições de 2010–2024 (ONS) e resultados 1918–2019 (Commons Library CBP-8647) → ./out
set -u; mkdir -p out/uk; cd out
UA="Mozilla/5.0 (X11; Linux x86_64) SigoliTSE/1.0 (+https://github.com/matheus-sigoli/Sigoli-TSE)"
baixa() { curl -sS -L -m 300 -A "$UA" -o "$2" "$1" -w "$1 %{http_code} %{size_download}\n"; }
A=https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services
baixa "$A?f=json" uk/servicos.json
python3 -c "
import json;d=json.load(open('uk/servicos.json'))
for s in d.get('services',[]):
  n=s['name']
  if ('Westminster' in n or 'PCON' in n or 'WPC' in n) and ('BGC' in n or 'BUC' in n or 'BSC' in n): print(n)
" | tee uk/servicos.txt
for s in $(grep -iE "2019|2010|2018|2017|2015|2020|2021|2022" uk/servicos.txt | grep -i bgc | head -6); do
  baixa "$A/$s/FeatureServer/0/query?where=1%3D1&outFields=*&outSR=4326&f=geojson&resultOffset=0&resultRecordCount=1000" "uk/$s.geojson"
done
for f in 1918-2019election_results.csv 1918-2019election_results.xlsx 1918_2019election_results.csv 1918-2019election_results_by_pcon.xlsx CBP-8647.pdf; do
  baixa "https://researchbriefings.files.parliament.uk/documents/CBP-8647/$f" "uk/$f"
done
ls -la uk
