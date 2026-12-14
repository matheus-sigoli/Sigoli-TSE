#!/usr/bin/env python3
"""
Espanha por seção censal: baixa no GitHub Actions (espanha-secoes.yml) o que não está no acervo de JaimeObregon:
o resultado por mesa do Congreso 2023 (infoelectoral, 02202307_MESA.zip) e o seccionado do INE de cada ano de eleição
(contornos das seções censais, shapefile). Grava em secoes-es/ (ramo espanha-secoes).
"""
import os, urllib.request, json
UA = {'User-Agent': 'Mozilla/5.0 (Sigoli.TSE; dados eleitorais)'}
def get(url, t=900):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=t).read()
os.makedirs('secoes-es', exist_ok=True)
for f in ['02202307_MESA', '02202611_MESA']:
    try:
        b = get(f'https://infoelectoral.interior.gob.es/estaticos/docxl/apliextr/{f}.zip'); open(f'secoes-es/{f}.zip', 'wb').write(b); print('ok', f, len(b))
    except Exception as e: print('falhou', f, e)
for ano in (2011, 2015, 2016, 2019, 2023, 2026):
    ok = False
    for url in (f'https://www.ine.es/prodyser/cartografia/seccionado_{ano}.zip', f'https://www.ine.es/prodyser/cartografia/seccionado_{ano}_V2.zip',
                f'https://www.ine.es/censos2011_datos/cartografia_censo2011_nacional.zip' if ano == 2011 else ''):
        if not url: continue
        try:
            b = get(url); open(f'secoes-es/seccionado_{ano}.zip', 'wb').write(b); print('ok', url, len(b)); ok = True; break
        except Exception as e: print('falhou', url, e)
    if not ok: print('sem seccionado', ano)
try:
    c = json.loads(get('https://www.ine.es/geoserver/ogc/features/v1/collections?f=json'))
    print('coleções', [x['id'] for x in c.get('collections', [])])
except Exception as e: print('coleções falhou', e)
