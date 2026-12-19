#!/usr/bin/env python3
"""Mostra as colunas e as eleições dos dados agregados (data.gouv.fr) e um pedaço dos contornos dos bureaux."""
import json, urllib.request, subprocess, sys
import pandas as pd
UA = {'User-Agent': 'SigoliTSE/1.0 (github.com/matheus-sigoli/Sigoli-TSE)'}
B = 'https://data-pipeline-open.s3.sbg.io.cloud.ovh.net/elections/'
for f in ['general_results.parquet', 'candidats_results.parquet']:
    subprocess.run(['curl', '-sSL', '-o', f, B + f], check=True)
g = pd.read_parquet('general_results.parquet')
print(g.dtypes); print(g.head(3).T)
ids = g['id_election'].value_counts().sort_index()
print(ids.to_string())
c = pd.read_parquet('candidats_results.parquet')
print(c.dtypes); print(c.head(3).T)
for e in ['2022_pres_t1', '2024_legi_t1', '2024_euro_t1', '2002_legi_t1']:
    s = c[c.id_election == e]
    print('##', e, len(s)); print(s.head(5).T)
    for col in s.columns:
        if s[col].dtype == object and s[col].nunique() < 60: print(' ', col, s[col].value_counts().head(40).to_dict())
gg = g[g.id_election == '2022_pres_t1']; print(gg.head(10).to_string())
print(urllib.request.urlopen(urllib.request.Request('https://static.data.gouv.fr/resources/donnees-des-elections-agregees/20260324-132009/nuances.csv', headers=UA)).read().decode()[:4000])
# contornos: primeiros bytes
r = urllib.request.urlopen(urllib.request.Request('https://data-pipeline-open.s3.sbg.io.cloud.ovh.net/reu/contours-france-entiere-latest-v2.geojson', headers=UA))
print(r.read(3000).decode('utf-8', 'replace'))
