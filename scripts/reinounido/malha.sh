#!/bin/bash
# Reino Unido (ADR 0065): circunscrições do ONS (Open Geography Portal, BGC) — as de 2024 e as de 2010–2019 (edição Dec 2022) —,
# id = região/nação (2 dígitos, como em montar.py) + código ONS → public/geo/uk/pais.json e public/geo/uk/c2010/pais.json (n1, n3) e {n1}.json.
# Uso: bash scripts/reinounido/malha.sh PCON24.geojson PCON22.geojson (depois de montar.py, que dá o id de cada código)
set -eu
T=$(mktemp -d)
python3 - "$T" <<'PY'
import json, glob, sys
ids = {}
for f in glob.glob('public/data/uk/comuns/*.json'):
    for k in json.load(open(f))['n3']: ids[k[2:]] = k
open(sys.argv[1] + '/ids.csv', 'w').write('cod,id\n' + ''.join(f'{c},{i}\n' for c, i in ids.items()))
PY
faz() { # $1 geojson, $2 campo do código, $3 pasta de saída
  D=$3; mkdir -p $D
  mapshaper -i $1 -join $T/ids.csv keys=$2,cod string-fields=cod,id -each 'l=id.slice(0,2)' -filter-fields id,l -o $T/m.json format=geojson precision=0.00001
  mapshaper -i $T/m.json name=n3 -simplify 6% keep-shapes weighted -clean -dissolve l name=n1 + -target n1 -rename-fields id=l -target n3 -filter-fields id \
    -target n1,n3 -o $D/pais.json format=topojson id-field=id target=n1,n3 quantization=1e5 bbox
  for l in $(seq -w 1 12); do
    mapshaper -i $T/m.json name=n3 -filter "l=='$l'" -simplify 20% keep-shapes weighted -clean -filter-fields id -o $D/$l.json format=topojson id-field=id quantization=1e5 bbox
  done
}
faz $1 PCON24CD public/geo/uk
faz $2 PCON22CD public/geo/uk/c2010
du -sh public/geo/uk public/geo/uk/c2010
