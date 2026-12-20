#!/bin/bash
# Fontes dos locais de votação. Grava em ./out.
set -u; mkdir -p out
# Peru: padrão de serviços educativos do MINEDU (ESCALE), com as coordenadas de cada local educativo
curl -sS -L -m 900 -o out/pe-padron-web.zip 'https://escale.minedu.gob.pe/documents/10156/958881/Padron_web_20261203.zip' -w "padron %{http_code} %{size_download}\n"
file out/pe-padron-web.zip; (cd out && unzip -o -q pe-padron-web.zip && ls -la)
ls -la out
