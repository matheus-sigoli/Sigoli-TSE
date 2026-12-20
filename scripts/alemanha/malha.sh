#!/bin/bash
# Alemanha (ADR 0059): malha dos municípios (Gemeinden), Kreise e Länder do VG250 de 2021 (BKG, dl-de/by-2-0; o mesmo
# que o GERDA usa para harmonizar os resultados) → public/geo/de/pais.json (n1, n2, n3) e public/geo/de/{Land}.json (n2, n3).
# Uso: bash scripts/alemanha/malha.sh PASTA_VG250 (vg250_ebenen_0101, com VG250_GEM.shp). Precisa do mapshaper.
set -eu
S=$1; T=$(mktemp -d); D=public/geo/de; mkdir -p $D
mapshaper -i $S/VG250_GEM.shp encoding=utf8 -filter 'GF==4' -proj wgs84 -each 'id=AGS, k=AGS.slice(0,5), l=AGS.slice(0,2)' \
  -filter-fields id,k,l -o $T/gem.json format=geojson precision=0.00001
mapshaper -i $T/gem.json name=n3 -simplify 6% keep-shapes weighted -clean -dissolve k name=n2 + -target n3 -dissolve l name=n1 + \
  -target n3 -each 'delete k, delete l, delete id' -target n2 -each 'delete k' -target n1 -each 'delete l' -target n1,n2,n3 \
  -o $D/pais.json format=topojson id-field=id,k,l target=n1,n2,n3 quantization=1e5
for l in 01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16; do
  mapshaper -i $T/gem.json name=n3 -filter "l=='$l'" -simplify 20% keep-shapes weighted -clean -dissolve k name=n2 + \
    -target n3 -each 'delete k, delete l' -target n2 -each 'delete k' -target n2,n3 -o $D/$l.json format=topojson id-field=id,k target=n2,n3 quantization=1e5
done
