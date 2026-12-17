#!/bin/bash
# Chile: baixa a cartografia de manzanas do Censo 2017 (INE, via geoportal.cl) para ./out; e lista os links da
# biblioteca de resultados históricos da SERVEL. Roda no Actions (cl-ine.yml).
mkdir -p out
curl -sS -L -m 900 -o out/microdatos_manzana.zip 'https://www.ine.gob.cl/docs/default-source/geodatos-abiertos/cartografia/censo-2017/siedu/shp/microdatos_manzana.zip?sfvrsn=972b0c54_3'
ls -la out; unzip -l out/microdatos_manzana.zip | head -30
for u in https://www.servel.cl/biblioteca-de-documentos/resultados-electorales-historicos/ https://www.servel.cl/biblioteca-de-documentos/archivo-historico/; do
  echo "## $u"
  curl -sS -L -m 90 -A 'SigoliTSE/1.0 (https://github.com/matheus-sigoli/Sigoli-TSE)' "$u" -o /tmp/p
  grep -oE 'https?://[^"'"'"' <>]*(wp-content|uploads|cdn|s3)[^"'"'"' <>]*' /tmp/p | grep -iE 'xls|zip|csv' | sort -u | head -200
  grep -oiE '[^"'"'"' <>]*(presidencial|presidente)[^"'"'"' <>]*' /tmp/p | sort -u | head -60
done
