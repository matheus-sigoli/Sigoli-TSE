#!/usr/bin/env python3
"""
Espanha por seção censal: baixa no GitHub Actions (espanha-secoes.yml) o seccionado do INE dos anos de eleição sem o
shapefile em zip (2008, e 2004 com o de 2004/2001), pelo WFS do INE num pedido só (shape-zip ou GeoJSON).
Grava em secoes-es/ (ramo espanha-secoes-2). O resultado por mesa vem do acervo de JaimeObregon/infoelectoral.
"""
import os, urllib.request
UA = {'User-Agent': 'SigoliTSE/1.0 (github.com/matheus-sigoli/Sigoli-TSE)'}
os.makedirs('secoes-es', exist_ok=True)
BASE = 'https://www.ine.es/geoserver/WMS_INE_SECCIONES_G01/wfs?service=WFS&version=1.0.0&request=GetFeature'
for nome, col in (('2008', 'Secciones_2008'), ('2001', 'Secciones_Censo_Poblacion_Viviendas_2001')):
    for fmt, ext in (('SHAPE-ZIP', 'zip'), ('application/json', 'geojson')):
        url = f'{BASE}&typeName=WMS_INE_SECCIONES_G01:{col}&outputFormat={fmt}'
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=3000).read()  # o servidor do INE às vezes devolve 502: tenta de novo no laço abaixo
            if len(b) < 10000: print('pequeno', nome, fmt, b[:300], flush=True); continue
            open(f'secoes-es/secciones_{nome}.{ext}', 'wb').write(b); print('ok', nome, fmt, len(b), flush=True); break
        except Exception as e: print('falhou', nome, fmt, e, flush=True)
