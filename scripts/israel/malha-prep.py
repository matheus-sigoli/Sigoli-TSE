#!/usr/bin/env python3
"""
Israel: malha para scripts/paises/malha-simples.mjs — distritos (n1) e autoridades locais (n3) dos limites administrativos do
OpenStreetMap (Overpass → osmtogeojson), casados por nome com a lista oficial de autoridades (data.gov.il).
Uso: python3 scripts/israel/malha-prep.py LIMITES.geojson PASTA_IL_FONTES SAIDA.json
"""
import gzip, json, re, sys
geo, F, saida = sys.argv[1:4]
fs = [f for f in json.load(open(geo))['features'] if f['geometry']['type'] in ('Polygon', 'MultiPolygon')]
A = json.load(gzip.open(f'{F}/dic/municipal-authorities-c4916937.json.gz'))['linhas']
DIST = {'IL-JM': 'JM', 'IL-Z': 'N', 'IL-HA': 'H', 'IL-M': 'C', 'IL-TA': 'TA', 'IL-D': 'S'}
DIST_A = {'ירושלים': 'JM', 'הצפון': 'N', 'חיפה': 'H', 'המרכז': 'C', 'תל אביב': 'TA', 'הדרום': 'S', 'אזור יהודה והשומרון': 'JS'}
n1 = []
for f in fs:
    p = f['properties']
    if p.get('admin_level') != '4': continue
    i = DIST.get(p.get('ISO3166-2'))
    if not i and p.get('name:he') == 'יהודה ושומרון': i = 'JS'
    if i: n1.append({'id': i, 'g': f['geometry']})
assert sorted(x['id'] for x in n1) == sorted(set(DIST_A.values())), [x['id'] for x in n1]
def k(s):
    s = (s or '').replace('מועצה אזורית', '').replace('מועצה מקומית', '').replace('עיריית', '')
    s = re.sub(r'[^\u05d0-\u05ea]', '', s); s = re.sub('[יו]', '', s)
    return s[1:] if s.startswith('ה') and len(s) > 4 else s
ALIAS = {'טירת כרמל': 'טירת הכרמל', "מג'דל שמס": "מג'דל א-שמס", 'שבלי - אום אל-גנם': "שבלי - אום אל-ר'נם",
         'הגליל העליון': 'מועצה אזורית גליל עליון', 'הגליל התחתון': 'מועצה אזורית גליל תחתון'}
por = {}
for f in fs:
    p = f['properties']
    if p.get('admin_level') not in ('7', '8'): continue
    for t in ('name:he', 'name', 'official_name:he', 'alt_name:he', 'old_name:he'):
        if p.get(t): por.setdefault(k(p[t]), f)
n3, falta = [], []
for a in A:
    f = por.get(k(ALIAS.get(a['LocalAuthorityName'].strip(), a['LocalAuthorityName'])))
    if f is None or not a['LocalAuthorityDistrict']: falta.append(a['LocalAuthorityName']); continue
    n3.append({'id': str(a['LocalAuthorityCode']), 'n1': DIST_A[a['LocalAuthorityDistrict']], 'g': f['geometry']})
json.dump({'n1': n1, 'n3': n3}, open(saida, 'w'))
print(len(n1), 'distritos,', len(n3), 'autoridades; sem polígono no OSM:', falta)
