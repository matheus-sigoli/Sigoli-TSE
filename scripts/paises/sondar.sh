#!/bin/bash
# Procura a camada pública de locais de votação do Chile (IDE Chile / SERVEL). Só imprime.
for q in 'votacion type:"Feature Service"' 'votación type:"Feature Service" chile' 'servel' 'Locales_Votacion' 'LocalesVotacion' 'recintos electorales chile' 'owner:IDEChile' 'IDE Chile Bienes Nacionales elecciones'; do
  echo "## $q"
  curl -sS -m 60 -G "https://www.arcgis.com/sharing/rest/search" --data-urlencode "q=$q" --data-urlencode "num=50" --data-urlencode "f=json" \
   | jq -r '.results[]?|"IT \(.id) | \(.type) | \(.title) | \(.owner) | \(.url // "")"' | grep -iE "vot|servel|elec|recint|local" | head -30
done
echo "## gob.cl"
curl -sS -m 60 -L https://www.gob.cl/locales-de-votacion/ | grep -oE 'https?://[^"'"'"' ]*(arcgis|ide\.cl|geoportal|experience)[^"'"'"' ]*' | sort -u | head
