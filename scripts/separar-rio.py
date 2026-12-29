#!/usr/bin/env python3
"""
A cidade do Rio antes da fusão (1975) era outra UF: o Distrito Federal até 1959 e a Guanabara de 1960 a 1974 (ADR 0119).
Nos arquivos do estado do Rio desses anos em que a cidade aparece (Presidente e Vice de 1950, 1955 e 1960), ela sai do
rj.json (e o total do estado perde os votos dela) e vai para o df.json/gb.json do ano (criado se não houver; se houver só o
total, ganha o município). O mesmo nas zonas (zonas-cidade). Depois: resumo-br.mjs e juntos.py dos anos mexidos.
Uso: python3 scripts/separar-rio.py
"""
import copy, glob, json, os
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RIO = '3304557'


def soma(a, b, s=1):
    return [x + s * y for x, y in zip(a, b)]


def cheio(r, n):
    c = r['c']
    if len(c) == n: return c
    v = [0] * n
    for i in range(0, len(c), 2): v[c[i]] += c[i + 1]
    return v


anos = set()
for f in sorted(glob.glob(os.path.join(RAIZ, 'public/data/19[4-7]*/*/*/rj.json')) + sorted(glob.glob(os.path.join(RAIZ, 'public/data/19[4-7]*/*/*/zonas-cidade/rj.json')))):
    ano = int(f.split('/public/data/')[1][:4])
    if ano >= 1975: continue
    d = json.load(open(f, encoding='utf8'))
    zonas = '/zonas-cidade/' in f
    chaves = [k for k in d.get('mun', {}) if k == RIO or (zonas and k.startswith(RIO + '-'))]
    if not chaves: continue
    uf = 'df' if ano < 1960 else 'gb'
    n = len(d['cands'])
    tot_rio_t = [0] * 6; tot_rio_c = [0] * n
    for k in chaves:
        tot_rio_t = soma(tot_rio_t, d['mun'][k]['t']); tot_rio_c = soma(tot_rio_c, cheio(d['mun'][k], n))
    # o total do estado tinha a cidade? (a soma dos municípios bate com o total)
    tinha = sum(d['total']['c']) == sum(sum(cheio(r, n)) for r in d['mun'].values())
    novo = copy.deepcopy(d)
    rio = {k: d['mun'].pop(k) for k in chaves}
    if tinha:
        d['total']['t'] = soma(d['total']['t'], tot_rio_t, -1)
        d['total']['c'] = soma(d['total']['c'], tot_rio_c, -1)
    destino = f.replace('/rj.json', f'/{uf}.json')
    if os.path.exists(destino):
        x = json.load(open(destino, encoding='utf8'))
        if x.get('mun'):
            print('já tem municípios, fica:', os.path.relpath(destino, RAIZ)); json.dump(d, open(f, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); continue
        if [c['nome'] for c in x['cands']] == [c['nome'] for c in d['cands']]:
            x['mun'] = rio
        else:
            print('candidatos diferentes, fica:', os.path.relpath(destino, RAIZ)); continue
    else:
        x = novo
        x['abr'] = uf
        x['mun'] = rio
        x['total'] = {'t': tot_rio_t, 'c': tot_rio_c, 'p': d['total'].get('p', [])}
        x['pintam'] = {'c': [i for i, v in sorted(enumerate(tot_rio_c), key=lambda y: -y[1]) if v > 0][:3], 'p': []}
    json.dump(x, open(destino, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(d, open(f, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    anos.add(ano)
    print(os.path.relpath(f, RAIZ), '→', uf, len(chaves), 'unidades; total do estado tinha a cidade:', tinha)
print('anos:', sorted(anos))
