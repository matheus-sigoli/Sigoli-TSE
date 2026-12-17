#!/bin/bash
# Chile: baixa os pacotes "Descargar datos de elección" dos relatórios Power BI da SERVEL (bucket público
# recursos-powerbi), com a votação mesa a mesa e os locais de votação com coordenadas. Roda no Actions.
mkdir -p out
b=https://recursos-powerbi.s3.us-east-1.amazonaws.com/download
for p in 2025/2025_12_Presidencial_2V_Datos_Eleccion_v2 2025/2025_12_Presidencial_2V_Datos_Eleccion \
         2025/2025_11_Presidencial_1V_Datos_Eleccion 2025/2025_11_Presidencial_Datos_Eleccion 2025/2025_11_Presidencial_1V_Datos_Eleccion_v2 \
         2025/2025_11_Parlamentaria_Presidencial_Datos_Eleccion 2025/2025_11_Elecciones_Generales_Datos_Eleccion \
         2021/2021_12_Presidencial_2V_Datos_Eleccion 2021/2021_11_Presidencial_1V_Datos_Eleccion; do
  f=out/$(basename $p).zip
  code=$(curl -sS -m 900 -o $f -w '%{http_code}' "$b/$p.zip")
  echo "$code $p $(wc -c < $f)"; [ "$code" = 200 ] || rm -f $f
done
curl -sS -m 60 "https://recursos-powerbi.s3.us-east-1.amazonaws.com/?list-type=2&prefix=download/" | head -c 3000; echo


python3 scripts/chile/powerbi-locais.py || echo 'falhou locais'
