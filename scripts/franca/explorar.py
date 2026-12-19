#!/usr/bin/env python3
"""Recursos dos conjuntos do CDSP (Sciences Po) e do Ministério com resultados antigos."""
import json, urllib.request
UA = {'User-Agent': 'SigoliTSE/1.0 (github.com/matheus-sigoli/Sigoli-TSE)'}
get = lambda u: json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=120))
for ds in ['54aeb906c751df6643de6534', '547744abc751df097472f5d4', '5369937aa3a729239d2041db', '57ba033988ee387651b627a9']:
    d = get(f'https://www.data.gouv.fr/api/1/datasets/{ds}/')
    print('##', d['title'], '|', d.get('license'), '|', (d.get('description') or '')[:600].replace('\n', ' '))
    for r in d['resources']:
        print('  ', r['title'], '|', r.get('format'), '|', r.get('filesize'), '|', r['url'])
