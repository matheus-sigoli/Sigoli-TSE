#!/usr/bin/env python3
"""
Senador 1986 em São Paulo por zona eleitoral — ADR 0105.

Votos: planilha do acervo «senador-1986-no-brasil-por-zonas-eleitorais.csv» (a mesma de scripts/extrair/acervo-senador-zonas.py):
a capital vem nas suas 35 zonas; os outros municípios vêm inteiros, com a zona a que pertencem no código.
Desenho: na capital, as zonas da malha de 1985 a 1992 do acervo (Politicando o Brasil, ADR 0100; mesma numeração);
fora dela, cada município é uma área (o polígono da malha de 1985 do site), com o número da sua zona.
Saída: public/data/1986/senador/1/zonas-cidade/sp.json e public/geo/1986/zonas-cidade/sp.json.
Uso: python3 scripts/sp-senador-1986-zonas.py [pasta da planilha]
"""
import csv, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from malha_svg import feicoes, topologia

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PASTA = sys.argv[1] if len(sys.argv) > 1 else '/mnt/user-data/uploads/Acervo de Mapas - Governador/Resultado'
SP = '3550308'
rows = [r for r in csv.DictReader(open(f'{PASTA}/senador-1986-no-brasil-por-zonas-eleitorais.csv', encoding='utf-8-sig'), delimiter=';') if r['uf'] == 'SP']
cols = list(rows[0].keys())[10:]
base = json.load(open(os.path.join(RAIZ, 'public/data/1986/senador/1/sp.json'), encoding='utf8'))
idx = {c['id']: i for i, c in enumerate(base['cands'])}
mun = {}
for r in rows:
    ib, z = r['codigo'][:7], int(r['codigo'][7:] or 0)
    c = [0] * len(base['cands'])
    for col in cols:
        if r[col].strip():
            c[idx['_' + col.replace(' ', '').replace('[', '').replace(']', '')]] += int(r[col])
    if not any(c):
        continue
    k = f'{ib}-{z}'
    assert k not in mun, k
    mun[k] = {'t': [0, 0, 0, sum(c), 0, 0], 'c': c}
# a soma das zonas da capital = o município no arquivo do estado; os outros municípios = o arquivo do estado
cap = [sum(v['c'][i] for k, v in mun.items() if k.startswith(SP)) for i in range(len(base['cands']))]
assert cap == base['mun'][SP]['c'], (cap, base['mun'][SP]['c'])
for k, v in mun.items():
    ib = k.split('-')[0]
    if ib != SP:
        assert v['c'] == base['mun'][ib]['c'], k
arq = {k: base[k] for k in ('v', 'cargo', 'turno', 'tipo', 'vagas', 'atualizado', 'cands', 'partidos')}
arq.update({'abr': 'sp', 'fonte': base['fonte'] + '. Zonas da capital: malha das zonas de 1985 a 1992 do acervo (Politicando o Brasil)',
            'total': base['total'], 'mun': mun})
os.makedirs(os.path.join(RAIZ, 'public/data/1986/senador/1/zonas-cidade'), exist_ok=True)
json.dump(arq, open(os.path.join(RAIZ, 'public/data/1986/senador/1/zonas-cidade/sp.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))

# desenho: zonas da capital (malha de 1985–1992) + os outros municípios da malha de 1986
cap_topo = json.load(open(os.path.join(RAIZ, 'public/geo/1988/cidade/3550308.json')))['zonas']['topo']
feats = [(k, g, p) for k, (g, p) in feicoes(cap_topo, 'zonas').items()]
uf = json.load(open(os.path.join(RAIZ, 'public/geo/1986/uf/sp.json')))
munis = feicoes(uf, 'municipios')
for k in mun:
    ib, z = k.split('-')
    if ib == SP:
        continue
    g, _ = munis[ib]
    feats.append((k, g, {'id': k, 'ibge': ib, 'zona': z}))
feats.sort(key=lambda f: f[0])
topo = topologia(feats, 'zonas', tol=0.0006)
os.makedirs(os.path.join(RAIZ, 'public/geo/1986/zonas-cidade'), exist_ok=True)
json.dump(topo, open(os.path.join(RAIZ, 'public/geo/1986/zonas-cidade/sp.json'), 'w'), separators=(',', ':'))
print(f'{len(mun)} áreas ({sum(1 for k in mun if k.startswith(SP))} zonas da capital); municípios do estado sem linha na planilha: {len(set(base["mun"]) - {k.split("-")[0] for k in mun})}')
