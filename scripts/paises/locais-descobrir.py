#!/usr/bin/env python3
"""Procura camadas públicas de locais de votação com coordenadas (Chile, Peru, Uruguai) no ArcGIS Online e no geoserver
do GeoPerú; só lista o que achou (roda no GitHub Actions, locais-descobrir.yml)."""
import json, re, urllib.parse, urllib.request
UA = {'User-Agent': 'SigoliTSE/1.0 (github.com/matheus-sigoli/Sigoli-TSE)'}
def get(url, t=120):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=t).read()
for q in ['locales de votacion chile', 'locales votacion servel', 'locales de votación 2025', 'locales de votacion onpe', 'locales votacion peru 2026',
          'locales de votacion uruguay', 'circuitos electorales montevideo', 'recintos electorales chile']:
    try:
        d = json.loads(get('https://www.arcgis.com/sharing/rest/search?' + urllib.parse.urlencode({'q': q, 'f': 'json', 'num': 30})))
        print('##', q)
        for r in d.get('results', []):
            if r['type'] in ('Feature Service', 'Map Service', 'CSV', 'Shapefile', 'GeoJson', 'File Geodatabase', 'Web Map'):
                print(' ', r['type'], '|', r['title'], '|', r.get('owner'), '|', r.get('url') or '', '|', r['id'], flush=True)
    except Exception as e: print('falhou', q, e)
for url in ['https://espacialg.geoperu.gob.pe/geoserver/subsistemas/wfs?service=WFS&request=GetCapabilities',
            'https://espacialg.geoperu.gob.pe/geoserver/wfs?service=WFS&request=GetCapabilities']:
    try:
        c = get(url, 300).decode('utf8', 'replace')
        nomes = re.findall(r'<Name>([^<]+)</Name>', c)
        print('##', url, len(nomes)); print([n for n in nomes if re.search(r'lv_|local|votac|onpe|mesa', n, re.I)])
    except Exception as e: print('falhou', url, e)
