#!/bin/bash
# Bolívia (ADR 0061): malha de departamentos, províncias e municípios do COD-AB (OCHA/HDX, fonte: Ministerio de Desarrollo
# Rural y Tierras / GeoBolivia) com os códigos do INE/OEP (DDPPSS) → public/geo/bo/pais.json (n1, n2, n3) e {dep}.json (n2, n3).
# Uso: bash scripts/bolivia/malha.sh PASTA_SHP (bol_admin3.shp) ADMIN_CSV_DO_OEP (resultados/datos/presidente/admin.csv)
set -eu
S=$1; A=$2; T=$(mktemp -d); D=public/geo/bo; mkdir -p $D
mapshaper -i $S/bol_admin3.shp -o $T/a3.csv format=csv
python3 - "$T/a3.csv" "$A" "$T/ids.csv" <<'PY'
import csv, re, sys, unicodedata
import pandas as pd
def n(s): return re.sub(r'[^A-Z]', '', unicodedata.normalize('NFD', str(s)).encode('ascii', 'ignore').decode().upper().replace('TIOC', ''))
a = pd.read_csv(sys.argv[1]); adm = pd.read_csv(sys.argv[2]); adm = adm[adm.CodigoPais == 32]
oep = {f"{r.CodigoDepartamento:02d}{r.CodigoProvincia:02d}{r.CodigoSeccion:02d}": r.NombreMunicipio for r in adm.drop_duplicates(['CodigoDepartamento', 'CodigoProvincia', 'CodigoSeccion']).itertuples()}
out = []
for r in a.itertuples():
    i = str(r.adm3_srcid)[2:] if isinstance(r.adm3_srcid, str) else None
    if not i:
        dep = str(r.adm1_srcid)[2:]
        c = [k for k, v in oep.items() if k[:2] == dep and n(v) == n(r.adm3_name)]
        i = c[0] if len(c) == 1 else None
    if not i:
        raise SystemExit(f'sem código: {r.adm3_name}')
    out.append((r.adm3_pcode, i))
pd.DataFrame(out, columns=['pcode', 'id']).to_csv(sys.argv[3], index=False)
print(len(out), 'municípios; sem geometria:', sorted(set(oep) - {i for _, i in out}))
PY
mapshaper -i $S/bol_admin3.shp -join $T/ids.csv keys=adm3_pcode,pcode string-fields=id -proj wgs84 \
  -each 'k=id.slice(0,4), l=id.slice(0,2)' -filter-fields id,k,l -o $T/m.json format=geojson precision=0.00001
mapshaper -i $T/m.json name=n3 -simplify 10% keep-shapes weighted -clean -dissolve k name=n2 + -target n3 -dissolve l name=n1 + \
  -target n2 -rename-fields id=k -target n1 -rename-fields id=l -target n3 -filter-fields id -target n1,n2,n3 \
  -o $D/pais.json format=topojson id-field=id target=n1,n2,n3 quantization=1e5 bbox
for l in 01 02 03 04 05 06 07 08 09; do
  mapshaper -i $T/m.json name=n3 -filter "l=='$l'" -simplify 25% keep-shapes weighted -clean -dissolve k name=n2 + \
    -target n2 -rename-fields id=k -target n3 -filter-fields id -target n2,n3 -o $D/$l.json format=topojson id-field=id target=n2,n3 quantization=1e5 bbox
done
