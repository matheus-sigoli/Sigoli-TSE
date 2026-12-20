#!/bin/bash
# Japão e Reino Unido (ADR 0064): fontes → ./out (ramo jpuk-fontes)
set -u; mkdir -p out/jp out/uk; cd out
UA="Mozilla/5.0 (X11; Linux x86_64) SigoliTSE/1.0 (+https://github.com/matheus-sigoli/Sigoli-TSE)"
baixa() { curl -sS -L -m 300 -A "$UA" -o "$2" "$1" -w "$1 %{http_code} %{size_download}\n"; }
# ---------- Japão: páginas de resultados do MIC (soumu.go.jp), câmara baixa 41–51 e alta 18–27
for t in shugiin sangiin; do
  for n in $(seq 18 51); do
    [ $t = shugiin ] && [ $n -lt 41 ] && continue
    [ $t = sangiin ] && [ $n -gt 27 ] && continue
    d=jp/$t$n; mkdir -p $d
    for p in index.html shikuchouson.html; do baixa "https://www.soumu.go.jp/senkyo/senkyo_s/data/$t$n/$p" $d/$p >/dev/null; done
    grep -q "main_content\|\.xls" $d/index.html 2>/dev/null || { echo "$t$n sem página"; rm -rf $d; continue; }
    # links xls/xlsx/csv nas duas páginas (e nas subpáginas da página por município)
    for sub in $(grep -ohE 'href="[^"]*\.html"' $d/shikuchouson.html 2>/dev/null | sed 's/href="//;s/"$//' | grep -v '^http' | grep -v index | sort -u | head -60); do
      baixa "https://www.soumu.go.jp/senkyo/senkyo_s/data/$t$n/$sub" "$d/sub-$(basename $sub)" >/dev/null
    done
    grep -ohE 'href="[^"]*\.(xls|xlsx|csv)"' $d/*.html | sed 's/href="//;s/"$//' | sort -u | while read u; do
      case $u in http*) url=$u;; /*) url=https://www.soumu.go.jp$u;; *) url=https://www.soumu.go.jp/senkyo/senkyo_s/data/$t$n/$u;; esac
      baixa "$url" "$d/$(basename $u)" >/dev/null
    done
    echo "$t$n: $(ls $d | wc -l) arquivos"
  done
done
# malha: COD-AB do Japão (HDX)
baixa "https://data.humdata.org/api/3/action/package_show?id=cod-ab-jpn" jp/hdx.json
u=$(python3 -c "import json;print([r['url'] for r in json.load(open('jp/hdx.json'))['result']['resources'] if r['url'].lower().endswith('.zip') and 'shp' in r['url'].lower()][0])" 2>/dev/null)
[ -n "$u" ] && baixa "$u" jp/jpn_admin_boundaries.shp.zip
# ---------- Reino Unido
# House of Commons Library: resultados 1918–2019 por circunscrição (CBP-8647) e 2024 (CBP-10009)
for b in CBP-8647 CBP-10009; do
  baixa "https://commonslibrary.parliament.uk/research-briefings/${b,,}/" uk/$b.html >/dev/null
  grep -ohE 'https://researchbriefings\.files\.parliament\.uk/documents/[^"]+' uk/$b.html | sort -u | while read u; do baixa "$u" "uk/$(basename "$u" | sed 's/%20/_/g')"; done
done
# contornos (ONS, ArcGIS): circunscrições de 2024 e de 2010/2019, em páginas de 1000
for s in Westminster_Parliamentary_Constituencies_July_2024_Boundaries_UK_BGC Westminster_Parliamentary_Constituencies_Dec_2019_Boundaries_UK_BGC Westminster_Parliamentary_Constituencies_December_2019_Boundaries_UK_BGC; do
  for off in 0 1000; do
    baixa "https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services/$s/FeatureServer/0/query?where=1%3D1&outFields=*&outSR=4326&f=geojson&resultOffset=$off&resultRecordCount=1000" "uk/$s-$off.geojson"
  done
done
ls -la jp uk | head -80
