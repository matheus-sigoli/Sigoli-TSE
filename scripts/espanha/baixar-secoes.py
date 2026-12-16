#!/usr/bin/env python3
"""
Espanha por seção censal: baixa no GitHub Actions (espanha-secoes.yml) o seccionado do INE de 2008 (para a eleição de
2008; os de 2001 e de 2011 em diante já estão no ramo espanha-secoes(-2)). Tenta o WFS num pedido só e, se falhar, a API
OGC Features em páginas de 500. Grava em secoes-es/ (ramo espanha-secoes-3).
"""
import json, os, time, urllib.request
UA = {'User-Agent': 'SigoliTSE/1.0 (github.com/matheus-sigoli/Sigoli-TSE)'}
def get(url, t=1800):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=t).read()
os.makedirs('secoes-es', exist_ok=True)
col = 'Secciones_2008'
WFS = f'https://www.ine.es/geoserver/WMS_INE_SECCIONES_G01/wfs?service=WFS&version=1.0.0&request=GetFeature&typeName=WMS_INE_SECCIONES_G01:{col}&outputFormat=SHAPE-ZIP'
feito = False
for t in range(3):
    try:
        b = get(WFS)
        if len(b) > 10000: open('secoes-es/secciones_2008.zip', 'wb').write(b); print('ok wfs', len(b), flush=True); feito = True; break
        print('pequeno', b[:300], flush=True)
    except Exception as e: print('falhou wfs', t, e, flush=True); time.sleep(30)
if not feito:
    feats, off = [], 0
    while True:
        d = None
        for t in range(6):
            try:
                d = json.loads(get(f'https://www.ine.es/geoserver/ogc/features/v1/collections/WMS_INE_SECCIONES_G01:{col}/items?f=json&limit=500&offset={off}', 600)); break
            except Exception as e: print('tentativa', t, off, e, flush=True); time.sleep(15 * (t + 1))
        if d is None: print('desistiu em', off); break
        fs = d.get('features', []); feats += fs; off += len(fs); print(off, flush=True)
        if len(fs) < 500: break
    if feats and d is not None: json.dump({'type': 'FeatureCollection', 'features': feats}, open('secoes-es/secciones_2008.geojson', 'w'))
