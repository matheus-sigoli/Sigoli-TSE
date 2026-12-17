#!/bin/bash
# Colômbia: baixa os resultados presidenciais oficiais por município (CEDAE/Registraduría, 1958–2018),
# a 1ª volta de 2022 mesa a mesa (MOE, base de escrutínio da Registraduría) e a malha municipal (HDX COD-AB).
# Roda no Actions (co-fontes.yml); grava em ./out.
set -u
mkdir -p out/cedae
while read -r u; do
  f=$(basename "$u")
  curl -sS -L -m 300 --retry 3 -o "out/cedae/$f" "$u" && echo "OK $f $(wc -c < out/cedae/$f)" || echo "FALHOU $u"
done < scripts/paises/co-cedae-urls.txt
curl -sS -L -m 600 --retry 3 -o out/moe-2022-1v.xlsx 'https://www.moe.org.co/wp-content/uploads/2022/06/Escrutinio-definitivo-1ra-vuelta-presidencial-2022.xlsx'; ls -l out/moe-2022-1v.xlsx
curl -sS -m 60 'https://data.humdata.org/api/3/action/package_show?id=cod-ab-col' -o out/hdx.json
jq -r '.result.resources[]?|"\(.name) \(.url)"' out/hdx.json
url=$(jq -r '[.result.resources[]?|select(.url|test("adm2|ADM2|shp|geojson";"i"))][0].url // empty' out/hdx.json)
for u in $(jq -r '.result.resources[]?|.url' out/hdx.json | grep -iE 'geojson|shp\.zip|gdb\.zip' ); do
  curl -sS -L -m 600 -o "out/$(basename "$u" | cut -d'?' -f1)" "$u" && echo "baixado $u"
done
curl -sS -L -m 300 -o out/gb-col-adm2.geojson 'https://github.com/wmgeolab/geoBoundaries/raw/main/releaseData/gbOpen/COL/ADM2/geoBoundaries-COL-ADM2.geojson' && ls -l out/gb-col-adm2.geojson
head -c 600 out/gb-col-adm2.geojson; echo
for f in out/cedae/*.csv; do echo "== $f"; head -3 "$f"; done | head -60
ls -la out
