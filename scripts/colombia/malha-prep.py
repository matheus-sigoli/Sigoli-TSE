#!/usr/bin/env python3
"""
Colômbia (ADR 0047): departamentos e municípios do COD-AB da OCHA/HDX (limites do DANE, 2020) → JSON para
scripts/paises/malha-simples.mjs. Ids pelo código DIVIPOLA: departamento "05", município "05001".
Uso: python3 scripts/colombia/malha-prep.py col_admin_boundaries.gdb SAIDA.json
"""
import json, sys
import pyogrio

GDB, SAIDA = sys.argv[1:3]
n1 = pyogrio.read_dataframe(GDB, layer='col_admin1')
n3 = pyogrio.read_dataframe(GDB, layer='col_admin2')
out = {
    'n1': [{'id': r.adm1_srcid[2:], 'g': json.loads(json.dumps(r.geometry.__geo_interface__))} for r in n1.itertuples()],
    'n3': [{'id': r.adm2_srcid[2:], 'n1': r.adm2_srcid[2:4], 'nome': r.adm2_name, 'g': json.loads(json.dumps(r.geometry.__geo_interface__))} for r in n3.itertuples()],
}
json.dump(out, open(SAIDA, 'w'))
print(len(out['n1']), 'departamentos', len(out['n3']), 'municípios')
