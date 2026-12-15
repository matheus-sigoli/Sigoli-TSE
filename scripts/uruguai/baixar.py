#!/usr/bin/env python3
"""
Uruguai: baixa os dados abertos da Corte Electoral (catalogodatos.gub.uy, CKAN) e as séries eleitorais (IDE Uruguay,
WFS da Corte Electoral). Roda no GitHub Actions (uy-fontes.yml); grava em data/uy/.
"""
import json, os, re, urllib.parse, urllib.request
UA = {'User-Agent': 'SigoliTSE/1.0 (github.com/matheus-sigoli/Sigoli-TSE)'}
def get(url, t=300):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=t).read()
os.makedirs('data/uy', exist_ok=True)
# séries eleitorais (camadas WFS da Corte Electoral)
cap = get('https://visualizador.ide.uy/geoserver-vectorial/CorteElectoral/wfs?service=WFS&request=GetCapabilities').decode('utf8', 'replace')
open('data/uy/wfs-capabilities.xml', 'w').write(cap)
camadas = sorted(set(re.findall(r'<Name>(CorteElectoral:[^<]+)</Name>', cap)))
print('camadas', camadas, flush=True)
camadas = [c for c in camadas if 'serie' in c.lower()][-3:]
for c in camadas:
    try:
        b = get('https://visualizador.ide.uy/geoserver-vectorial/CorteElectoral/wfs?service=WFS&version=2.0.0&request=GetFeature'
                f'&typeNames={c}&outputFormat=application/json&srsName=EPSG:4326', 600)
        open(f"data/uy/{c.split(':')[1]}.geojson", 'wb').write(b); print('ok', c, len(b), flush=True)
    except Exception as e: print('falhou', c, e, flush=True)
# todos os conjuntos da Corte Electoral
lista = json.loads(get('https://catalogodatos.gub.uy/api/3/action/package_search?q=corte-electoral&rows=100'))
pacotes = [p for p in lista['result']['results'] if p['name'].startswith('corte-electoral') and re.search(r'nacionales|balotaje', p['name'])]
indice = []
for p in pacotes:
    d = f"data/uy/{p['name']}"; os.makedirs(d, exist_ok=True)
    for r in p['resources']:
        url = r.get('url') or ''
        nome = re.sub(r'[^\w.\-]+', '_', urllib.parse.unquote(url.rsplit('/', 1)[-1]))[:120] or r['id']
        indice.append({'pacote': p['name'], 'titulo': p['title'], 'recurso': r.get('name'), 'formato': r.get('format'), 'url': url, 'arquivo': nome})
        if not url.lower().endswith(('.csv', '.json')): continue
        if (r.get('size') or 0) > 90e6: print('grande demais', url, r.get('size')); continue
        try:
            b = get(url)
            if len(b) > 90e6: print('grande demais', url, len(b)); continue
            open(f'{d}/{nome}', 'wb').write(b); print('ok', p['name'], nome, len(b), flush=True)
        except Exception as e: print('falhou', url, e, flush=True)
json.dump(indice, open('data/uy/indice.json', 'w'), ensure_ascii=False, indent=1)
