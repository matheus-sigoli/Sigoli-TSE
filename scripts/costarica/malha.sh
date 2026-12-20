#!/bin/bash
# Costa Rica (ADR 0062): províncias, cantões e distritos do COD-AB da OCHA (HDX; fonte: INEC/IGN, divisão de 2024), com os
# códigos do TSE (PCCDD, escritos aqui PP, PPCC e PPCCDD) → public/geo/cr/pais.json (n1, n2, n3) e {prov}.json (n2, n3).
# A Ilha do Coco (Puntarenas), a 500 km da costa, fica fora do desenho para o mapa não encolher.
# Uso: bash scripts/costarica/malha.sh PASTA_SHP (cri_admin3.shp)
set -eu
S=$1; T=$(mktemp -d); D=public/geo/cr; mkdir -p $D
mapshaper -i $S/cri_admin3.shp -proj wgs84 -clip bbox=-86.5,7.9,-82.4,11.3 \
  -each 'var c=adm3_srcid.slice(2); id=("0"+c.slice(0,1))+c.slice(1,3)+c.slice(3,5); k=id.slice(0,4); l=id.slice(0,2)' \
  -filter-fields id,k,l -o $T/m.json format=geojson precision=0.00001
mapshaper -i $T/m.json name=n3 -simplify 12% keep-shapes weighted -clean -dissolve k name=n2 + -target n3 -dissolve l name=n1 + \
  -target n2 -rename-fields id=k -target n1 -rename-fields id=l -target n3 -filter-fields id -target n1,n2,n3 \
  -o $D/pais.json format=topojson id-field=id target=n1,n2,n3 quantization=1e5 bbox
for l in 01 02 03 04 05 06 07; do
  mapshaper -i $T/m.json name=n3 -filter "l=='$l'" -simplify 30% keep-shapes weighted -clean -dissolve k name=n2 + \
    -target n2 -rename-fields id=k -target n3 -filter-fields id -target n2,n3 -o $D/$l.json format=topojson id-field=id target=n2,n3 quantization=1e5 bbox
done
