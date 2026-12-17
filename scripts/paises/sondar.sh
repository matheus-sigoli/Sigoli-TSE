#!/bin/bash
# Lista os serviços públicos do ArcGIS da SERVEL (Servel_Admin) e os campos das camadas de locais. Só imprime.
B=https://services5.arcgis.com/mp0UD2GIPJpWAmKu/arcgis/rest/services
curl -sS -m 60 "$B?f=json" | jq -r '.services[]|"SV \(.name) \(.type)"' > /tmp/sv.txt; wc -l < /tmp/sv.txt; cat /tmp/sv.txt
for s in $(grep -iE "local|recint|2025|presiden" /tmp/sv.txt | awk '{print $2}' | head -15); do
  echo "## $s"
  curl -sS -m 60 "$B/$s/FeatureServer/0?f=json" | jq -r '"CAMPOS \(.name) \(.geometryType) " + ([.fields[]?.name]|join(","))'
  curl -sS -m 60 "$B/$s/FeatureServer/0/query?where=1%3D1&returnCountOnly=true&f=json"; echo
done
