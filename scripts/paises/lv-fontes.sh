#!/bin/bash
# Fontes dos locais de votação. Grava em ./out.
set -u; mkdir -p out
G='https://espacialg.geoperu.gob.pe/geoserver/subsistemas/20260731090242___lv_cpoblado2026'
curl -sS -m 120 "$G/wfs?service=WFS&request=GetCapabilities" -o out/pe-wfs-cap.xml -w "cap %{http_code} %{size_download}\n"
grep -oE '<(wfs:)?Name>[^<]+' out/pe-wfs-cap.xml | head -20
curl -sS -m 300 "$G/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=subsistemas:20260731090242___lv_cpoblado2026&outputFormat=application/json&count=3" -o out/pe-lv-amostra.json -w "amostra %{http_code} %{size_download}\n"
head -c 2500 out/pe-lv-amostra.json; echo
curl -sS -m 120 "https://espacialg.geoperu.gob.pe/geoserver/ows?service=WFS&request=GetCapabilities" -o out/pe-wfs-all.xml -w "all %{http_code} %{size_download}\n"
grep -oiE '<(wfs:)?Name>[^<]*(lv|local|vota|onpe)[^<]*' out/pe-wfs-all.xml | head -30
ls -la out
