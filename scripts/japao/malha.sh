#!/bin/bash
# Japão (ADR 0064): municípios do 国土数値情報 N03 (MLIT, 01/01/2021), na versão simplificada do smartnews-smri/japan-topography
# (data/municipality/geojson/s0010/N03-21_210101.json), id = código JIS de 5 dígitos (os 2 primeiros são a prefeitura).
# Hamamatsu (22130) vai inteira: os distritos dela mudaram em 2024 e a malha é de 2021.
# Uso: bash scripts/japao/malha.sh N03-21_210101.json → public/geo/jp/pais.json (n1, n3) e {pref}.json (n3)
set -eu
S=$1; T=$(mktemp -d); D=public/geo/jp; mkdir -p $D
mapshaper -i $S -filter 'N03_007 != null' -each 'id = N03_003 == "浜松市" ? "22130" : N03_007, l = id.slice(0,2)' \
  -dissolve id copy-fields=l -o $T/m.json format=geojson precision=0.00001
mapshaper -i $T/m.json name=n3 -simplify 12% keep-shapes weighted -clean -dissolve l name=n1 + -target n1 -rename-fields id=l -target n3 -filter-fields id \
  -target n1,n3 -o $D/pais.json format=topojson id-field=id target=n1,n3 quantization=1e5 bbox
for l in $(seq -w 1 47); do
  mapshaper -i $T/m.json name=n3 -filter "l=='$l'" -simplify 40% keep-shapes weighted -clean -filter-fields id -o $D/$l.json format=topojson id-field=id quantization=1e5 bbox
done
ls -la $D | head -5; du -sh $D
