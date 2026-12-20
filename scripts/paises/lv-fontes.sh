#!/bin/bash
# Fontes dos locais de votação. Grava em ./out.
set -u; mkdir -p out
B='https://escale.minedu.gob.pe/documents/inicio/Bases%20de%20datos/A.%20Censo%20Educativo'
curl -sS -m 60 -o /dev/null -w "dic2025 %{http_code} %{size_download}\n" "$B/2025/00_Diccionario%20marco%20censal%202025.pdf"
for y in 2025 2024; do for n in Padron_web.zip Padron.zip 01_Padron.zip Padron_web_${y}.zip Marco_censal_${y}.zip 01_Marco%20censal%20${y}.zip 01%20Marco%20censal%20${y}.zip Marco%20censal%20${y}.zip 01_Marco_censal_${y}.zip; do
  curl -sS -m 120 -o "out/escale-$y-$n" -w "$y $n %{http_code} %{size_download}\n" "$B/$y/$n"; done; done
find out -size -20k -name 'escale-*' -delete
curl -sS -m 60 'https://escale.minedu.gob.pe/web/inicio/padron-de-iiee' -o out/escale-padron.html -w "padron page %{http_code} %{size_download}\n"
grep -oE 'href="[^"]*(zip|rar|dbf|xlsx)[^"]*"' out/escale-padron.html | head -20
curl -sS -m 60 'https://catalogo.geoidep.gob.pe/metadatos/srv/api/records/9453bc13-0d76-48cc-af22-39d2c543a2a1' -H 'Accept: application/json' -o out/geoidep-onpe.json -w "geoidep %{http_code} %{size_download}\n"
grep -oE 'https?://[^"<> ]+' out/geoidep-onpe.json | grep -iE 'wfs|wms|zip|shp|kml|geojson|rest|arcgis' | sort -u | head -20
ls -la out
