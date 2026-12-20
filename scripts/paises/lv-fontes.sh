#!/bin/bash
# Fontes dos locais de votação. Grava em ./out.
set -u; mkdir -p out
# Colômbia: DIVIPOLE de 2026 com coordenadas dos puestos (Registraduría)
#curl -sS -L -m 600 --retry 2 -o out/co-divipole-2026-geo.pdf 'https://wapp.registraduria.gov.co/electoral/2026/congreso-de-la-republica/IMG/pdf/Divipole_definitiva_%20Elecciones_Congreso_2026_GEO_CITREP_Exterior_L_V_v5.pdf' -w "co divipole HTTP %{http_code} %{size_download}\n"
#curl -sS -L -m 600 --retry 2 -o out/co-puestos-2023-geo.pdf 'https://wapp.registraduria.gov.co/electoral/elecciones-territoriales-2023/pdf/20231006_puestos-de-votacion-georreferenciacion_territoriales.pdf' -w "co 2023 HTTP %{http_code} %{size_download}\n"
ls -la out
# Peru: resultados por mesa da ONPE (datos abiertos)
curl -sS -L -m 600 --retry 2 -o out/pe-2021-2v.zip 'https://cuentadatosabiertos.blob.core.windows.net/dataset/Resultados_2da_vuelta_Version_ONPE.zip' -w "pe 2021 2v HTTP %{http_code} %{size_download}\n"
curl -sS -L -m 120 -o out/pe-2021-2v-dic.xlsx 'https://www.datosabiertos.gob.pe/sites/default/files/Diccionario_EleccionesPresidenciales_2021_2daVuelta_ONPE.xlsx' -w "pe dic HTTP %{http_code} %{size_download}\n"
(cd out && unzip -o -q pe-2021-2v.zip && ls -la && for f in *.csv; do echo "== $f"; head -3 "$f"; done)
