#!/usr/bin/env python3
"""
França (ADR 0046): escolhe o desenho de cada comuna de cada eleição e grava SAIDA/{ano}.json para malha.mjs.

Desenho: comunas de 2024 (Etalab, contours-administratifs) e as comunas associadas e delegadas (as antigas comunas que se
juntaram numa "commune nouvelle" e continuam com o próprio código e contorno). Para cada código com resultado:
- se é uma comuna delegada e outra delegada da mesma comuna nova também tem resultado (a eleição é de antes da fusão),
  usa o contorno da delegada;
- senão, o contorno da comuna de 2024 com esse código; senão, o da delegada.
A comuna nova de uma delegada = a comuna de 2024 que contém o centro dela.
Uso: python3 scripts/franca/malha-prep.py COMUNAS.geojson.gz DELEGADAS.geojson.gz DEPARTAMENTOS.geojson.gz SAIDA
"""
import gzip, json, os, sys, collections

COM, DEL, DEP, SAIDA = sys.argv[1:5]
ULTRAMAR = {'971': 'ZA', '972': 'ZB', '973': 'ZC', '974': 'ZD', '976': 'ZM', '988': 'ZN', '987': 'ZP', '975': 'ZS', '986': 'ZW', '977': 'ZX', '978': 'ZX'}
n1_de = lambda code: ULTRAMAR.get(code[:3], code[:2]) if code[:2] in ('97', '98') else code[:2]
uid = lambda code: (n1_de(code) + code) if code[:2] in ('97', '98') else code
polys = lambda g: g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
com = {f['properties']['code']: f for f in json.load(gzip.open(COM))['features']}
dlg = {f['properties']['code']: f for f in json.load(gzip.open(DEL))['features']}
deps = json.load(gzip.open(DEP))['features']


def caixa(g):
    xs = [p[0] for pol in polys(g) for p in pol[0]]; ys = [p[1] for pol in polys(g) for p in pol[0]]
    return min(xs), min(ys), max(xs), max(ys)


def dentro(x, y, g):
    for pol in polys(g):
        r = pol[0]; c = False
        for i in range(len(r)):
            (x1, y1), (x2, y2) = r[i - 1], r[i]
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: c = not c
        if c: return True
    return False


cx = {k: caixa(f['geometry']) for k, f in com.items()}
mae = {}
for k, f in dlg.items():
    b = caixa(f['geometry']); x, y = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
    # centro da caixa pode cair fora: usa um vértice médio do anel se preciso
    for c, (a0, a1, a2, a3) in cx.items():
        if a0 <= x <= a2 and a1 <= y <= a3 and dentro(x, y, com[c]['geometry']): mae[k] = c; break
irmas = collections.defaultdict(set)
for k, m in mae.items(): irmas[m].add(k)
os.makedirs(SAIDA, exist_ok=True)
# FR_MALHA_ANOS=2024: só esses anos (malha das eleições de 2024, ADR 0054); os códigos vêm de todas as eleições do ano
import glob
ANOS = [int(a) for a in os.environ.get('FR_MALHA_ANOS', '2002,2007,2012,2017,2022').split(',')]
for ano in ANOS:
    codigos = set()
    for arq in glob.glob(f'public/data/fr/presidente/{ano}*.json') + glob.glob(f'public/data/fr/legislativas/leg-{ano}*.json') + glob.glob(f'public/data/fr/europeias/eur-{ano}*.json'):
        d = json.load(open(arq))
        codigos |= {k[2:] if k[:1] == 'Z' else k for k in d['n3'] if k[:2] != 'ZZ'}
    unid = []
    origem = collections.Counter()
    for c in sorted(codigos):
        f = None
        if c in dlg and any(o != c and o in codigos for o in irmas.get(mae.get(c), ())):
            f = dlg[c]; origem['delegada'] += 1
        elif c in com: f = com[c]; origem['comuna'] += 1
        elif c in dlg: f = dlg[c]; origem['delegada só'] += 1
        else: origem['sem desenho'] += 1; continue
        unid.append({'id': uid(c), 'n1': n1_de(c), 'g': f['geometry']})
    n1 = [{'id': n1_de(f['properties']['code']) if f['properties']['code'][:2] in ('97', '98') else f['properties']['code'], 'g': f['geometry']}
          for f in deps if f['properties']['code'][:3] in ULTRAMAR or len(f['properties']['code']) == 2]
    json.dump({'n3': unid, 'n1': n1}, open(f'{SAIDA}/{ano}.json', 'w'))
    print(ano, len(unid), 'comunas', dict(origem))
