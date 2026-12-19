#!/usr/bin/env python3
"""Lista os recursos dos conjuntos de dados da França no data.gouv.fr (para escolher o que baixar)."""
import json, urllib.request, urllib.parse, sys
UA = {'User-Agent': 'SigoliTSE/1.0 (github.com/matheus-sigoli/Sigoli-TSE)'}
def get(u):
    return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=120))
for ds in ['donnees-des-elections-agregees', '649db7717013c57353de997a', 'bureaux-de-vote-et-adresses-de-leurs-electeurs']:
    try:
        d = get(f'https://www.data.gouv.fr/api/1/datasets/{ds}/')
        print('##', ds, '|', d['title'], '|', d.get('last_update'))
        for r in d['resources']:
            print('  ', r['title'], '|', r.get('format'), '|', r.get('filesize'), '|', r['url'])
    except Exception as e: print('erro', ds, e)
for q in ['contours bureaux de vote', 'resultats elections legislatives bureau de vote', 'elections europeennes bureau de vote']:
    d = get('https://www.data.gouv.fr/api/1/datasets/?q=' + urllib.parse.quote(q) + '&page_size=15')
    print('## busca', q)
    for x in d['data']:
        print('  ', x['id'], '|', x['slug'], '|', x['title'], '|', (x.get('organization') or {}).get('name'), '|', x.get('last_update'))
