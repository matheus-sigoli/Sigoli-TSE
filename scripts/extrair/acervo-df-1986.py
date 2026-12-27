#!/usr/bin/env python3
"""Distrito Federal 1986, Senador por zona eleitoral (11 zonas) — imagem do acervo «DF 1986 Senador» (tabela 6.3.2.2 de um
anuário estatístico do DF: «Número de votos para o Senado Federal, segundo os partidos políticos, por zona eleitoral — 1986»,
fonte TRE-DF), transcrita em data/pesquisa/df-1986-senador-zonas.csv. Só votos por partido/coligação (sem nomes, brancos e
nulos; três vagas, eleitores com três votos). Eleitos em 1986: Maurício Corrêa (PDT), Pompeu de Sousa e Meira Filho (PMDB).
A soma das zonas confere com o total impresso, menos PDT (37.555 na 3ª zona lido como 37.565 na primeira leitura; com 555
fecha), MSP (+1) e PC do B (+1), que ficam como lidos.
Saída: data/tre/1986/df-senador-anuario.csv (o DF inteiro), public/data/1986/senador/1/zonas-cidade/df.json e
public/geo/1986/zonas-cidade/df.json (o desenho das 11 zonas de 1990, ADR 0102).
Uso: python3 scripts/extrair/acervo-df-1986.py"""
import csv, json, os, shutil, sys
sys.path.insert(0, os.path.dirname(__file__))
from comum import gravar

NOMES = {'AP': ('Aliança Popular', 'PDS'), 'MSP': ('Movimento Social Progressista', 'PSC'), 'PCdoB': ('PC do B', 'PC do B')}
rows = list(csv.reader(open('data/pesquisa/df-1986-senador-zonas.csv', encoding='utf8'), delimiter=';'))
cols, zonas = rows[0][1:], [r for r in rows[1:] if r[0] != 'TOTAL']
tot = [sum(int(z[i + 1]) for z in zonas) for i in range(len(cols))]
ordem = sorted(range(len(cols)), key=lambda i: -tot[i])
cand = lambda c: NOMES.get(c, (c, c))
linhas = [('senador', 1, '5300108', '_' + cols[i], cand(cols[i])[0], cand(cols[i])[1], tot[i]) for i in ordem]
FONTE = ('Acervo Sigoli.TSE — anuário estatístico do DF, tab. 6.3.2.2 (TRE-DF), votos para o Senado por partido/coligação '
         'nas 11 zonas eleitorais, somados (sem nomes, brancos e nulos; eleitos: Maurício Corrêa, PDT, e Pompeu de Sousa e Meira Filho, PMDB)')
gravar('data/tre/1986/df-senador-anuario.csv', linhas, {('senador', '_PMDB'), ('senador', '_PDT')}, FONTE)

# zonas: depois de scripts/tre.py (o arquivo do DF dá os candidatos e a ordem)
base = json.load(open('public/data/1986/senador/1/df.json', encoding='utf8'))
idx = {c['id']: i for i, c in enumerate(base['cands'])}
mun = {}
for z in zonas:
    c = [0] * len(base['cands'])
    for i, col in enumerate(cols):
        c[idx['_' + col]] = int(z[i + 1])
    mun[f'5300108-{int(z[0])}'] = {'t': [0, 0, 0, sum(c), 0, 0], 'c': c}
assert [sum(v['c'][i] for v in mun.values()) for i in range(len(base['cands']))] == base['total']['c']
arq = {k: base[k] for k in ('v', 'cargo', 'turno', 'tipo', 'vagas', 'atualizado', 'cands', 'partidos')}
arq.update({'abr': 'df', 'fonte': FONTE + '. Zonas: desenho das 11 zonas de 1990 (EleData-BR, traçado estimado)', 'total': base['total'], 'mun': mun})
os.makedirs('public/data/1986/senador/1/zonas-cidade', exist_ok=True)
json.dump(arq, open('public/data/1986/senador/1/zonas-cidade/df.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
shutil.copy('public/geo/1990/zonas-cidade/df.json', 'public/geo/1986/zonas-cidade/df.json')
print('zonas do DF de 1986: 11')
