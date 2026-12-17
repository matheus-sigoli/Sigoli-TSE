#!/bin/bash
# Procura no ArcGIS Online as camadas públicas de locais de votação do Chile (IDE Chile / SERVEL). Só imprime.
for q in "locales votacion servel" "locales de votacion 2025" "recintos votacion chile" "areas influencia locales votacion" "local votacion IDE Chile"; do
  echo "## $q"
  curl -sS -G "https://www.arcgis.com/sharing/rest/search" --data-urlencode "q=$q" --data-urlencode "num=25" --data-urlencode "f=json" \
   | jq -r '.results[]?|"IT \(.id) | \(.type) | \(.title) | \(.owner) | \(.url // "")"'
done
