#!/bin/bash
# Baixa as malhas do geoBoundaries (gbOpen, ADM1 e ADM2) dos países novos para ./out (roda no Actions, geo-fontes.yml).
mkdir -p out
for c in BOL PRY CRI ECU; do
  for n in ADM1 ADM2 ADM3; do
    curl -sSL -m 300 -o out/$c-$n.geojson "https://github.com/wmgeolab/geoBoundaries/raw/main/releaseData/gbOpen/$c/$n/geoBoundaries-$c-$n.geojson"
    echo "$c $n $(wc -c < out/$c-$n.geojson)"
    [ "$(wc -c < out/$c-$n.geojson)" -lt 2000 ] && rm -f out/$c-$n.geojson
  done
done
gzip -9 out/*.geojson
