#!/bin/bash
# Chile: baixa a cartografia de manzanas do Censo 2017 (INE, via geoportal.cl) e junta as manzanas por distrito censal
# (scripts/chile/ine-distritos.py). Roda no Actions (cl-ine.yml); grava ./out/distritos-2017.geojson.gz.
set -e
mkdir -p out tmp
U='https://www.ine.gob.cl/docs/default-source/geodatos-abiertos/cartografia/censo-2017/siedu/shp/microdatos_manzana.zip?sfvrsn=972b0c54_3'
for i in 1 2 3 4 5 6; do
  curl -sS -L -m 1800 -C - -o tmp/manzana.zip "$U" || true
  unzip -tq tmp/manzana.zip >/dev/null 2>&1 && break
  echo "tentativa $i: $(wc -c < tmp/manzana.zip) bytes"
done
ls -la tmp; unzip -oq tmp/manzana.zip -d tmp/m; find tmp/m | head -20
pip install -q geopandas pyogrio
python3 scripts/chile/ine-distritos.py tmp/m out/distritos-2017.geojson
gzip -9 out/distritos-2017.geojson; ls -la out
