#!/bin/bash
# Chile: procura os arquivos da cartografia censal de 2017 (INE/geoportal.cl) e da biblioteca de resultados históricos
# da SERVEL (links de .xlsx/.zip). Só imprime (diagnóstico).
for u in "https://geoportal.cl/geoportal/catalog/35396/microdatos-censo-2017-manzana" \
         "https://www.geoportal.cl/geoportal/catalog/35396/microdatos-censo-2017-manzana" \
         "https://www.servel.cl/biblioteca-de-documentos/resultados-electorales-historicos/" \
         "https://www.ine.gob.cl/herramientas/portal-de-mapas/geodatos-abiertos" \
         "https://www.ine.gob.cl/estadisticas/sociales/censos-de-poblacion-y-vivienda/censo-de-poblacion-y-vivienda"; do
  echo "## $u"
  curl -sS -L -m 90 -A 'SigoliTSE/1.0 (https://github.com/matheus-sigoli/Sigoli-TSE)' -o /tmp/p -w 'HTTP %{http_code} %{size_download}\n' "$u"
  grep -oiE 'https?://[^"'"'"' <>]+\.(zip|xlsx|xls|csv|rar|7z|gpkg|geojson|shp)[^"'"'"' <>]*' /tmp/p | sort -u | head -150
  grep -oiE 'href="[^"]*(download|descarga|archivo|resource)[^"]*"' /tmp/p | sort -u | head -40
done
