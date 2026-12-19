#!/usr/bin/env python3
"""Conjuntos do Ministère de l'Intérieur com resultados de eleições antigas por comuna."""
import json, urllib.request, urllib.parse
UA = {'User-Agent': 'SigoliTSE/1.0 (github.com/matheus-sigoli/Sigoli-TSE)'}
get = lambda u: json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=120))
vistos = set()
for q in ['Election présidentielle 1988 Résultats', 'Election présidentielle 1981 Résultats', 'Election présidentielle 1974', 'Elections législatives 1993 Résultats', 'Elections législatives 1988 Résultats', 'Elections législatives 1986', 'Elections européennes 1994 Résultats', 'Elections européennes 1989', 'Elections européennes 1984', 'Elections européennes 1979', 'Référendum 1992 Résultats']:
    d = get('https://www.data.gouv.fr/api/1/datasets/?q=' + urllib.parse.quote(q) + '&page_size=10')
    for x in d['data']:
        if x['id'] in vistos: continue
        vistos.add(x['id'])
        org = (x.get('organization') or {}).get('name', '')
        print('##', x['id'], '|', x['title'], '|', org, '|', (x.get('description') or '')[:150].replace('\n', ' '))
        if 'Minist' in org:
            for r in x['resources'][:6]:
                print('     ', r['title'], '|', r.get('format'), '|', r.get('filesize'), '|', r['url'])
