#!/bin/bash
# Paraguai (ADR 0061): departamentos e distritos do COD-AB da OCHA (HDX; fonte INE, censo 2022), id = código do INE sem o "PY"
# (DDdd; Asunción = 0000) → public/geo/py/pais.json (n1, n3) e {dep}.json (n3).
# Uso: bash scripts/paraguai/malha.sh PASTA_SHP (pry_admin2.shp)
set -eu
S=$1; T=$(mktemp -d); D=public/geo/py; mkdir -p $D
mapshaper -i $S/pry_admin2.shp -proj wgs84 -each 'id=adm2_srcid.slice(2), l=adm2_srcid.slice(2,4)' -filter-fields id,l -o $T/m.json format=geojson precision=0.00001
mapshaper -i $T/m.json name=n3 -simplify 8% keep-shapes weighted -clean -dissolve l name=n1 + -target n1 -rename-fields id=l -target n3 -filter-fields id \
  -target n1,n3 -o $D/pais.json format=topojson id-field=id target=n1,n3 quantization=1e5 bbox
for l in $(seq -w 0 17); do
  mapshaper -i $T/m.json name=n3 -filter "l=='$l'" -simplify 25% keep-shapes weighted -clean -filter-fields id -o $D/$l.json format=topojson id-field=id quantization=1e5 bbox
done
