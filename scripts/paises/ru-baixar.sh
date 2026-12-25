#!/usr/bin/env bash
# Rússia (ADR 0083): baixa as fontes para out/ (o ramo ru-fontes).
# - SAGE (Dasanaike, Scientific Data 2026): seções eleitorais 2000–2024 com coordenadas (gpkg por ano) e somas por distrito.
# - geoBoundaries RUS ADM1/ADM2 (malha dos súditos federais e dos distritos municipais).
set -u
mkdir -p out
B=https://storage.googleapis.com/sage-archive
baixar() { curl -sS -L -m 1200 --retry 3 -o "$2" "$1" && echo "OK $1 $(wc -c < "$2")" || echo "FALHOU $1"; }
for a in 2000 2003 2004 2007 2008 2011 2012 2013 2016 2018 2019 2020 2021 2022 2023 2024; do
  baixar "$B/gpkg/Russia/SAGE_Russia_${a}_gpkg.zip" "out/gpkg_$a.zip"
  baixar "$B/csv/Russia/SAGE_Russia_${a}_csv.zip" "out/csv_$a.zip"
done
baixar "$B/admin_csv/Russia/SAGE_Russia_gadm2_csv.zip" out/gadm2_csv.zip
for n in ADM1 ADM2; do
  u=$(curl -sS -m 120 "https://www.geoboundaries.org/api/current/gbOpen/RUS/$n/" | python3 -c 'import json,sys; d=json.load(sys.stdin); print(d["gjDownloadURL"]); print(d.get("boundarySource",""), d.get("boundaryLicense",""), file=sys.stderr)')
  baixar "$u" "out/geoBoundaries-RUS-$n.geojson"
done
# o que tem dentro (para conferir sem baixar tudo)
cd out
for f in gpkg_2024.zip csv_2024.zip gadm2_csv.zip gpkg_2003.zip; do echo "== $f"; unzip -l "$f" | head -20; done
unzip -o -q csv_2024.zip -d amostra_csv_2024 && for x in amostra_csv_2024/*; do echo "== $x"; head -c 1500 "$x"; echo; done
rm -rf amostra_csv_2024
# arquivos de mais de 95 MB vão em partes
for f in *; do [ -f "$f" ] && [ $(wc -c < "$f") -gt 95000000 ] && split -b 90m -d "$f" "$f.parte" && rm "$f"; done
ls -la
