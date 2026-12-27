#!/usr/bin/env bash
# Área urbana de cada município (ADR 0107): os setores urbanos do Censo 2022 (IBGE), já juntados por município no
# DataCross (g/sit.fgb e v/_sit.json em huggingface.co/datasets/octoz/eledata), simplificados por UF em
# public/geo/urbano/{uf}.json (TopoJSON, objeto «urbano», id = código do município).
# Uso: bash scripts/urbano-datacross.sh   (precisa de geopandas e do mapshaper)
set -euo pipefail
cd "$(dirname "$0")/.."
T=$(mktemp -d); H=https://huggingface.co/datasets/octoz/eledata/resolve/main
curl -sL -o "$T/sit.fgb" "$H/g/sit.fgb"; curl -sL -o "$T/_sit.json" "$H/v/_sit.json"
python3 - "$T" <<'PY'
import json, sys, geopandas as gpd
T = sys.argv[1]; s = json.load(open(f'{T}/_sit.json')); g = gpd.read_file(f'{T}/sit.fgb')
g['sit'] = [s['a'][i] for i in g['i']]; g['id'] = [str(s['mun'][i]) for i in g['i']]
u = g[g.sit == 'u']
for uf, c in json.load(open('scripts/ufs-codigo.json')).items():
    u[u.id.str[:2] == c][['id', 'geometry']].to_file(f'{T}/{uf}.geojson', driver='GeoJSON')
PY
mkdir -p public/geo/urbano
for f in "$T"/*.geojson; do uf=$(basename "$f" .geojson)
  mapshaper -i "$f" name=urbano -simplify 8% weighting=0.7 keep-shapes -filter-slivers min-area=20000m2 \
    -o "public/geo/urbano/$uf.json" format=topojson id-field=id quantization=1e5; done
