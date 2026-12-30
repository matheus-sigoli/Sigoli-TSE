#!/usr/bin/env python3
"""
Israel: baixa as fontes públicas das eleições para o Knesset (roda no GitHub Actions: o container não alcança esses sites).
- data.gov.il (CKAN, API datastore_search — o download direto dos arquivos é recusado a robôs): resultados da Comissão
  Central de Eleições (conjunto votes-knesset: por localidade 19ª–25ª, por urna 16ª–25ª) e os dicionários de localidades,
  autoridades locais e distritos.
- OpenStreetMap (Overpass): limites administrativos de Israel e da Judeia e Samaria (níveis 4, 5, 6, 8).
Saída em data/il/. User-Agent: o do projeto (o Overpass recusa o padrão do Python). Uso: python3 scripts/israel/baixar.py
"""
import json, os, time, urllib.parse, urllib.request

OUT = 'data/il'
os.makedirs(OUT, exist_ok=True)
log = open(f'{OUT}/_log.txt', 'a', encoding='utf8')


def pegar(url, dados=None):
    for t in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=dados, headers={'User-Agent': 'Sigoli.TSE (github.com/matheus-sigoli/Sigoli-TSE) baixar.py'}), timeout=600) as r:
                b = r.read()
            print('ok', len(b), url[:160], file=log, flush=True)
            return b
        except Exception as e:
            print('FALHOU', t, url[:160], e, file=log, flush=True)
            time.sleep(20 * (t + 1))
    return None


def datastore(rid, nome):
    linhas, campos, off = [], None, 0
    while True:
        b = pegar('https://data.gov.il/api/3/action/datastore_search?' + urllib.parse.urlencode({'resource_id': rid, 'limit': 20000, 'offset': off}))
        if not b: break
        r = json.loads(b)['result']
        campos = campos or [f['id'] for f in r['fields']]
        linhas += r['records']
        off += len(r['records'])
        if not r['records'] or off >= r.get('total', 0): break
        time.sleep(1)
    if campos:
        json.dump({'campos': campos, 'linhas': linhas}, open(f'{OUT}/{nome}.json', 'w', encoding='utf8'), ensure_ascii=False)


P = json.load(open(f'{OUT}/_ckan.json', encoding='utf8')) if os.path.exists(f'{OUT}/_ckan.json') else {}
if not P:
    for q in ['votes-knesset', 'מילון יישובים', 'מילון רשויות מקומיות', 'מחוזות']:
        b = pegar('https://data.gov.il/api/3/action/package_search?' + urllib.parse.urlencode({'q': q, 'rows': 50}))
        for p in json.loads(b)['result']['results'] if b else []: P[p['name']] = p
os.makedirs(f'{OUT}/votos', exist_ok=True)
for r in ([] if os.path.exists(f'{OUT}/votos/25-ishuv.json.gz') else P['votes-knesset']['resources']):
    import re
    k = re.search(r'ה-(\d+)', r['name']).group(1); tipo = 'ishuv' if 'ישוב' in r['name'] else 'kalpi'
    datastore(r['id'], f'votos/{k}-{tipo}')
os.makedirs(f'{OUT}/dic', exist_ok=True)
for pk in [] if os.listdir(f'{OUT}/dic') else ('data-dictionary-person', 'data-doctionary-business', 'dictionaries', 'municipal-authorities'):
    for r in P.get(pk, {}).get('resources', []):
        if r.get('datastore_active') and any(w in r['name'] for w in ('יישובים', 'רשויות', 'מחוזות', 'נפות', 'מוניציפ')):
            datastore(r['id'], f'dic/{pk}-{r["id"][:8]}')

# OpenStreetMap: limites (Israel + Judeia e Samaria), com geometria
q = '''[out:json][timeout:900];
(relation["boundary"="administrative"]["admin_level"~"^(4|5|6|7|8)$"](29.3,34.2,33.4,35.95););
out geom;'''
b = pegar('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': q}).encode())
if b: open(f'{OUT}/osm-limites.json', 'wb').write(b)
q2 = '''[out:json][timeout:600];
(node["place"~"^(city|town|village|hamlet|isolated_dwelling|locality|neighbourhood)$"](29.3,34.2,33.4,35.95););
out;'''
b = pegar('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': q2}).encode())
if b: open(f'{OUT}/osm-lugares.json', 'wb').write(b)
print('fim', file=log)
