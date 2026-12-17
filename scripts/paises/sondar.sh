#!/bin/bash
# Camadas de equipamentos (escolas georreferenciadas pelo Mineduc) no ArcGIS da IDE. Só imprime.
B=https://services3.arcgis.com/cTnMkBRk4HWkUCRo/ArcGIS/rest/services/EQUIPAMIENTOS/FeatureServer
curl -sS -m 60 "$B?f=json" | jq -r '.layers[]|"L \(.id) \(.name)"'
for i in $(curl -sS -m 60 "$B?f=json" | jq -r '.layers[]|select(.name|test("olegio|ardin|niversid";"i"))|.id'); do
  curl -sS -m 60 "$B/$i?f=json" | jq -r '"CAMPOS \(.name) " + ([.fields[]?.name]|join(","))'
  curl -sS -m 60 "$B/$i/query?where=1%3D1&returnCountOnly=true&f=json"; echo
  curl -sS -m 60 "$B/$i/query?where=1%3D1&outFields=*&resultRecordCount=1&outSR=4326&f=json" | jq -c '.features[]?' | cut -c1-900
done
