#!/bin/bash
# Bolívia e Paraguai: baixa as fontes para ./out (workflow bopy-fontes.yml).
set -u; mkdir -p out
c() { curl -sS -L -m 1200 --retry 2 -o "out/$1" "$2" -w "$1 %{http_code} %{size_download}\n"; }
# malhas (COD-AB, OCHA/HDX)
#c bol_admin_boundaries.shp.zip 'https://data.humdata.org/dataset/67333305-5479-4936-a7a3-1713ec3b7398/resource/8a61feb3-f093-46f1-be7a-5fff3fdf9e1a/download/bol_admin_boundaries.shp.zip'
#c pry_admin_boundaries.shp.zip 'https://data.humdata.org/dataset/212cd82f-bcb8-445f-8b32-aa194387f6c3/resource/13dacbb2-d1d3-4bdb-8f45-18c7a191b37a/download/pry_admin_boundaries.shp.zip'
# Paraguai: TSJE (elecciones.gov.py e datos.gov.py)
c py-sedes-2026.xlsx 'https://elecciones.gov.py/pdf/sedes-2026.xlsx'
c py-muni-2026-intendentes.xlsx 'https://elecciones.gov.py/resultados/resultado-muni-2026-intendentes.xlsx'
D='https://www.datos.gov.py/sites/default/files'
for f in resultados-2023-por-local.xlsx esquema-resultados-2023-por-local.xlsx resultados-2001-2021-municipales-y-generales-por-local.csv esquema-resultados-2001-2021-por-local.csv \
         Resultados-1996-a-2023-municipales-y-generales-por-distrito.csv esquema-resultados-1996-2023-por-distrito.csv \
         resultados-2003-2021-municipales-y-generales-por-mesa.xlsx 'Elecciones%20GeneralesPadron-hasta-2018_0.csv' \
         08.-Padron-particip-abstenc-mesa-1996-a-2023-actualizado.csv resultados-2000-y-2011-vicepresidente-y-referendum-por-distrito.csv; do
  n=$(echo "$f" | sed 's/%20/_/g')
  c "py-$n" "$D/$f"
  if file "out/py-$n" | grep -qi 'HTML'; then c "py-$n" "https://web.archive.org/web/2025id_/$D/$f"; fi
done
file out/*; ls -la out
# guarda também o que já estava no ramo (malhas)
git fetch -q --depth 1 "https://github.com/${GITHUB_REPOSITORY}.git" bopy-fontes 2>/dev/null && git --work-tree=out checkout FETCH_HEAD -- bol_admin_boundaries.shp.zip pry_admin_boundaries.shp.zip py-sedes-2026.xlsx py-muni-2026-intendentes.xlsx 2>&1 | tail -1
ls -la out
