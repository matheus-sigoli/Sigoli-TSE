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
# séries eleitorais (camadas WFS da Corte Electoral na IDE Uruguay; nomes das fichas de metadados)
CANDIDATAS = [('CorteElectoral', 'series_electorales_20241216'), ('CorteElectoral', 'series_electorales_20240523'),
              ('grupolimitelectoral', 'series_20250129'), ('CorteElectoral', 'series_electorales')]
for host in ('https://mapas.ide.uy/geoserver-vectorial', 'https://visualizador.ide.uy/geoserver-vectorial'):
    for ws, nome in CANDIDATAS:
        for base in (f'{host}/{ws}/wfs', f'{host}/wfs', f'{host}/ows'):
            url = (f'{base}?service=WFS&version=2.0.0&request=GetFeature&typeNames={ws}:{nome}'
                   '&outputFormat=application/json&srsName=EPSG:4326')
            try:
                b = get(url, 600)
                if b[:1] != b'{': print('não json', url, b[:200], flush=True); continue
                open(f'data/uy/{nome}.geojson', 'wb').write(b); print('ok', url, len(b), flush=True); break
            except Exception as e: print('falhou', url, e, flush=True)
    if any(f.endswith('.geojson') for f in os.listdir('data/uy')): break
# todos os conjuntos da Corte Electoral
lista = json.loads(get('https://catalogodatos.gub.uy/api/3/action/package_search?q=corte-electoral&rows=100'))
pacotes = [] if os.environ.get('SO_SERIES') else [p for p in lista['result']['results'] if p['name'].startswith('corte-electoral') and re.search(r'nacionales|balotaje', p['name'])]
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
