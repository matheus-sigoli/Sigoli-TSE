#!/usr/bin/env python3
"""Procura no data.gouv.fr os resultados antigos (antes de 1999) por departamento ou comuna."""
import json, urllib.request, urllib.parse
UA = {'User-Agent': 'SigoliTSE/1.0 (github.com/matheus-sigoli/Sigoli-TSE)'}
get = lambda u: json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=120))
for q in ['elections presidentielles 1965', 'élection présidentielle 1995 résultats', 'élections législatives 1958', 'élections législatives 1997 résultats', 'élections européennes 1979', 'élections européennes 1994 résultats', 'resultats electoraux historiques', 'élection présidentielle 1988']:
    d = get('https://www.data.gouv.fr/api/1/datasets/?q=' + urllib.parse.quote(q) + '&page_size=12')
    print('## busca', q)
    for x in d['data']:
        print('  ', x['id'], '|', x['title'], '|', (x.get('organization') or {}).get('name'))
        if (x.get('organization') or {}).get('name', '').startswith('Minist') or 'Cevipof' in str(x.get('organization')):
            for r in x['resources'][:12]:
                print('      ', r['title'], '|', r.get('format'), '|', r.get('filesize'), '|', r['url'])
