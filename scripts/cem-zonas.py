#!/usr/bin/env python3
"""
CEM-USP → GeoJSON das zonas × município com o id do site (`{ibge}-{zona}`), para scripts/cem-zonas.mjs.
Os zips vêm do ramo cem-fontes (workflow .github/workflows/cem-fontes.yml; lista em scripts/cem/lista.txt).
Uso: python3 scripts/cem-zonas.py PASTA_DOS_ZIPS SAIDA   (grava SAIDA/{ano}-RMSP.geojson e SAIDA/{ano}-ESP.geojson)
"""
import glob, os, re, sys, tempfile, zipfile
import geopandas as g
src, out = sys.argv[1:3]
os.makedirs(out, exist_ok=True)
for z in sorted(glob.glob(f'{src}/EL*_ZE_RMSP*.zip') + glob.glob(f'{src}/EL*_ZE_ESP*.zip')):
    with tempfile.TemporaryDirectory() as d:
        zipfile.ZipFile(z).extractall(d)
        x = g.read_file(glob.glob(f'{d}/**/*.shp', recursive=True)[0]).to_crs(4326)
    ano = int(re.search(r'EL(\d{4})', z).group(1)); tipo = 'ESP' if '_ESP' in z else 'RMSP'
    mc = [c for c in x.columns if c.upper() in ('CD_MUN_I', 'CD_MUN')][0]
    x['id'] = x[mc].astype(int).astype(str) + '-' + x['ZE_NUM'].astype(int).astype(str)
    x = x.dissolve(by='id').reset_index()
    x[['id', 'geometry']].to_file(f'{out}/{ano}-{tipo}.geojson', driver='GeoJSON')
    print(ano, tipo, len(x))
