#!/usr/bin/env python3
"""
Marin (Senado 1986) e Afif (Senado 1990) no mapa por zona eleitoral de São Paulo (ADR 0118).
- Fora da capital, o arquivo por zona tem cada município inteiro: entra o voto de cada um que o arquivo por município já
  tem (a conta do Seade, scripts/seade-afif-marin.py).
- Nas 35 zonas da capital: Marin já vinha (planilha do Seade); Afif é o que sobra, como o Seade o calcula: comparecimento
  − brancos − nulos − demais candidatos, com o comparecimento, os brancos e os nulos de cada zona do «Histórico Eleitoral»
  do Seade (data/seade-zonas-sp-senado-1986-1990.json). As zonas ganham também eleitorado, abstenção, brancos e nulos.
Uso: python3 scripts/seade-afif-marin-zonas.py
"""
import json, os
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
Z = json.load(open(os.path.join(RAIZ, 'data/seade-zonas-sp-senado-1986-1990.json'), encoding='utf8'))
CAP = '3550308'
NOTA = ('Fora da capital, {nome} por município pela conta do Seade (comparecimento − brancos − nulos − demais candidatos). '
        'Nas zonas da capital, {zona}.')


def ler(p): return json.load(open(os.path.join(RAIZ, p), encoding='utf8'))


def gravar(p, d):
    json.dump(d, open(os.path.join(RAIZ, p), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print('gravou', p)


for ano, nome in ((1986, 'Marin'), (1990, 'Afif')):
    pz, pm = f'public/data/{ano}/senador/1/zonas-cidade/sp.json', f'public/data/{ano}/senador/1/sp.json'
    z, m = ler(pz), ler(pm)
    im = next(i for i, c in enumerate(m['cands']) if nome in c['nome'])
    iz = next((i for i, c in enumerate(z['cands']) if nome in c['nome']), None)
    if iz is None:
        z['cands'].append(m['cands'][im]); iz = len(z['cands']) - 1
        for r in z['mun'].values(): r['c'].append(0)
    votos = 2 if ano == 1986 else 1  # 1986: dois senadores por eleitor
    for k, r in z['mun'].items():
        ib, zona = k.split('-')
        if ib == CAP:
            s = Z['zonas'][str(5000 + int(zona))][str(ano)]
            insc, comp, abst, br, nu = s
            if ano == 1990:
                outros = sum(v for i, v in enumerate(r['c']) if i != iz)
                r['c'][iz] = comp * votos - br - nu - outros
            r['t'] = [insc, comp, abst, sum(r['c']), br, nu]
        elif not r['c'][iz]:
            mm = m['mun'].get(ib)
            if mm and mm['c'][im]:
                r['c'][iz] = mm['c'][im]
                r['t'][3] = sum(r['c'])
    cap = sum(r['c'][iz] for k, r in z['mun'].items() if k.startswith(CAP + '-'))
    tot = sum(r['c'][iz] for r in z['mun'].values())
    print(ano, nome, 'capital pelas zonas', cap, '| capital no arquivo por município', m['mun'][CAP]['c'][im], '| soma das zonas', tot, '| oficial', m['total']['c'][im])
    # o total do estado continua o oficial
    if len(z['total']['c']) < len(z['cands']): z['total']['c'].append(m['total']['c'][im])
    z['nota'] = NOTA.format(nome='Afif' if ano == 1990 else 'Marin', zona=(
        'o que sobra do comparecimento depois dos brancos, nulos e demais candidatos, com os números de cada zona do Seade'
        if ano == 1990 else 'a planilha do Seade por zona'))
    if 'Seade' not in z.get('fonte', ''):
        z['fonte'] += ' · Fundação Seade («Histórico Eleitoral», por zona)'
    gravar(pz, z)
