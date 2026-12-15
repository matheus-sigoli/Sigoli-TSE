#!/usr/bin/env python3
"""
Espanha por seção censal: baixa no GitHub Actions (espanha-secoes.yml) o seccionado do INE dos anos de eleição que não
têm o shapefile em zip (2008, e o do censo de 2001 para 2004), pela API OGC Features do INE, em GeoJSON.
Grava em secoes-es/ (ramo espanha-secoes-2). O resultado por mesa vem do acervo de JaimeObregon/infoelectoral.
"""
import json, os, time, urllib.request
UA = {'User-Agent': 'SigoliTSE/1.0 (github.com/matheus-sigoli/Sigoli-TSE)'}
def get(url, t=900):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=t).read()
os.makedirs('secoes-es', exist_ok=True)
for ano in (2004, 2008):
    try:
        b = get(f'https://www.ine.es/prodyser/cartografia/seccionado_{ano}.zip'); open(f'secoes-es/seccionado_{ano}.zip', 'wb').write(b); print('ok zip', ano, len(b))
    except Exception as e: print('sem zip', ano, e)
for nome, col in (('2008', 'Secciones_2008'), ('2001', 'Secciones_Censo_Poblacion_Viviendas_2001')):
    feats, off = [], 0
    while True:
        d = None
        for t in range(5):
            try:
                d = json.loads(get(f'https://www.ine.es/geoserver/ogc/features/v1/collections/WMS_INE_SECCIONES_G01:{col}/items?f=json&limit=1000&offset={off}')); break
            except Exception as e: print('tentativa', t, col, off, e, flush=True); time.sleep(10 * (t + 1))
        if d is None: feats = []; break
        fs = d.get('features', []); feats += fs; off += len(fs)
        print(col, off, flush=True)
        if len(fs) < 1000: break
    if feats: json.dump({'type': 'FeatureCollection', 'features': feats}, open(f'secoes-es/secciones_{nome}.geojson', 'w'))
