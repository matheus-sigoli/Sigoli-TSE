#!/bin/bash
# Colômbia: procura as fontes oficiais de 2022 (2ª volta) e 2026 por município. Grava em ./out.
set -u; mkdir -p out
echo "== CEDAE (Strapi) arquivos de presidência"
for q in presidencia 2022 2026; do
  curl -sS -m 60 "https://cmscedae.registraduria.gov.co/api/upload/files?filters%5Bname%5D%5B%24containsi%5D=$q&pagination%5BpageSize%5D=200" -o out/cedae-$q.json -w "$q HTTP %{http_code}\n"
  jq -r '.[]?|"\(.name) \(.url) \(.size)"' out/cedae-$q.json 2>/dev/null | grep -iE "presiden|2022|2026" | head -40
done
echo "== resultados.registraduria.gov.co"
curl -sS -m 60 -o out/nomenclator.json -w "nomenclator HTTP %{http_code} %{size_download}\n" https://resultados.registraduria.gov.co/json/nomenclator.json
head -c 800 out/nomenclator.json; echo
echo "== MOE 2ª volta 2022 (tentativas)"
for u in 'https://www.moe.org.co/wp-content/uploads/2022/06/Escrutinio-definitivo-2da-vuelta-presidencial-2022.xlsx' 'https://www.moe.org.co/wp-content/uploads/2022/07/Escrutinio-definitivo-2da-vuelta-presidencial-2022.xlsx' 'https://www.moe.org.co/wp-content/uploads/2022/06/Escrutinio-definitivo-segunda-vuelta-presidencial-2022.xlsx'; do
  curl -sS -L -m 120 -o /dev/null -w "%{http_code} %{size_download} $u\n" "$u"
done
echo "== MOE busca"
curl -sS -m 60 'https://www.moe.org.co/wp-json/wp/v2/media?search=escrutinio&per_page=100' -o out/moe-media.json -w "moe media HTTP %{http_code}\n"
jq -r '.[]?|.source_url' out/moe-media.json | head -60
curl -sS -m 60 'https://www.moe.org.co/wp-json/wp/v2/media?search=vuelta&per_page=100' -o out/moe-media2.json -w "moe media2 HTTP %{http_code}\n"
jq -r '.[]?|.source_url' out/moe-media2.json | grep -iE "xls|csv|zip" | head -60
ls -la out
