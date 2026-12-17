#!/bin/bash
# Campos e amostra das camadas de locais da SERVEL no ArcGIS. Só imprime.
B=https://services5.arcgis.com/mp0UD2GIPJpWAmKu/arcgis/rest/services
for s in DEFINITIVAS_2022_vista DEFINITIVAS_2021_CAPA_VISOR Colegios CAPAS_BASE; do
  echo "## $s"
  curl -sS -m 60 "$B/$s/FeatureServer?f=json" | jq -r '[.layers[]?|"\(.id):\(.name)"]|join(" ")'
  curl -sS -m 60 "$B/$s/FeatureServer/0?f=json" | jq -r '"CAMPOS \(.name) \(.geometryType) " + ([.fields[]?.name]|join(","))'
  curl -sS -m 60 "$B/$s/FeatureServer/0/query?where=1%3D1&returnCountOnly=true&f=json"; echo
  curl -sS -m 60 "$B/$s/FeatureServer/0/query?where=1%3D1&outFields=*&resultRecordCount=2&outSR=4326&f=json" | jq -c '.features[]?' | cut -c1-700
done
