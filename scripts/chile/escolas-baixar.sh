#!/bin/bash
# Chile: baixa as escolas, jardins infantis e instituições de ensino superior com coordenadas (Mineduc, camada
# EQUIPAMIENTOS no ArcGIS da IDE), para posicionar os locais de votação da SERVEL, que quase sempre são escolas.
# Roda no Actions; grava out/escolas-{3,4,5}.json.
B=https://services3.arcgis.com/cTnMkBRk4HWkUCRo/ArcGIS/rest/services/EQUIPAMIENTOS/FeatureServer
mkdir -p out
for L in 3 4 5; do
  : > out/escolas-$L.ndjson
  off=0
  while :; do
    curl -sS -m 120 "$B/$L/query?where=1%3D1&outFields=*&returnGeometry=false&resultOffset=$off&resultRecordCount=1000&orderByFields=OBJECTID_1&f=json" -o /tmp/p.json
    n=$(jq '.features|length' /tmp/p.json)
    jq -c '.features[].attributes' /tmp/p.json >> out/escolas-$L.ndjson
    off=$((off+n)); [ "$n" -lt 1000 ] && break
  done
  echo "camada $L: $(wc -l < out/escolas-$L.ndjson)"
done
