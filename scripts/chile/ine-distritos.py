#!/usr/bin/env python3
"""
Chile: junta as manzanas urbanas do Censo 2017 (INE) por distrito censal (comuna + distrito) e grava um GeoJSON em graus
com id = código da comuna (5 dígitos) + distrito (2 dígitos), nome do distrito quando houver, população e área urbana.
Uso: python3 scripts/chile/ine-distritos.py PASTA_SHP SAIDA.geojson
"""
import glob, sys
import geopandas as gpd

shp = glob.glob(f'{sys.argv[1]}/**/*.shp', recursive=True)
print(shp)
g = gpd.read_file(shp[0])
print(len(g), list(g.columns)); print(g.drop(columns='geometry').head(3).to_string())
col = {c.upper(): c for c in g.columns}
com = next(col[c] for c in ('COMUNA', 'CUT', 'COD_COMUNA', 'CODIGO_COMUNA') if c in col)
dis = next(col[c] for c in ('DISTRITO', 'COD_DISTRITO', 'DIST') if c in col)
g['id'] = g[com].astype(int).astype(str).str.zfill(5) + g[dis].astype(int).astype(str).str.zfill(2)
pop = next((col[c] for c in ('TOTAL_PERS', 'PERSONAS', 'TOTAL_PERSONAS', 'POB') if c in col), None)
agg = {pop: 'sum'} if pop else {}
nomecol = next((col[c] for c in ('NOMBRE_DIS', 'NOM_DISTRITO', 'NOMBRE_DISTRITO') if c in col), None)
if nomecol:
    agg[nomecol] = 'first'
d = g.to_crs(4326).dissolve(by='id', aggfunc=agg or 'first').reset_index()
d['geometry'] = d.geometry.simplify(0.00005)
keep = ['id', 'geometry'] + ([pop] if pop else []) + ([nomecol] if nomecol else [])
d[keep].rename(columns={pop: 'pop', nomecol: 'nome'} if pop or nomecol else {}).to_file(sys.argv[2], driver='GeoJSON')
print(len(d), 'distritos')
