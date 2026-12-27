#!/usr/bin/env python3
"""Referendo de 6 de janeiro de 1963 (parlamentarismo ou presidencialismo), por município — DataCross
(datacross-br.pages.dev, de @datacross_br e @mroctoz; dados em huggingface.co/datasets/octoz/eledata), que cita «TSE,
Seção de Arquivo: Referendo de 1963» e, por município, «Boletins do TSE e dos TREs, em planilha de pesquisador».
No site entra como o cargo «Sistema de governo», com os nomes do plebiscito de 1993: Não = PRESIDENCIALISMO, Sim = PARLAMENTARISMO.
Grava data/tre/1963/{uf}-datacross.csv (a Guanabara como gb) e data/tre/1963/totais-uf.json (o total de cada estado,
também de SP e do MA, que só têm o total).
Uso: python3 scripts/extrair/datacross-1963.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from comum import gravar
from datacross_base import pacote, unidades

UF = {11: 'ro', 12: 'ac', 13: 'am', 14: 'rr', 15: 'pa', 16: 'ap', 21: 'ma', 22: 'pi', 23: 'ce', 24: 'rn', 25: 'pb', 26: 'pe', 27: 'al',
      28: 'se', 29: 'ba', 31: 'mg', 32: 'es', 33: 'rj', 34: 'gb', 35: 'sp', 41: 'pr', 42: 'sc', 43: 'rs', 51: 'mt', 52: 'go', 53: 'df'}
C = [('v19001', '_PRESIDENCIALISMO', 'PRESIDENCIALISMO', 'PRESIDENCIALISMO'), ('v19002', '_PARLAMENTARISMO', 'PARLAMENTARISMO', 'PARLAMENTARISMO')]
FONTE = ('DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz) — TSE, Seção de Arquivo: Referendo de 1963; '
         'por município, boletins do TSE e dos TREs, em planilha de pesquisador')
os.makedirs('data/tre/1963', exist_ok=True)
u = unidades('mh1963'); n, col = pacote('v/el_ref_1963_1.mh1963.bin')
por = {}
for i in range(n):
    if col['v19001'][i] != col['v19001'][i]: continue
    uf = UF.get(int(u['uf'][i]))
    ib = str(u['id'][i])
    if ib == '3304557': uf = 'gb'
    if not uf: continue
    L = por.setdefault(uf, [])
    for k, num, nome, p in C: L.append(('sistema', 1, ib, num, nome, p, int(col[k][i])))
    for k, alvo in (('brancos', '#brancos'), ('nulos', '#nulos'), ('comp', '#comparecimento'), ('aptos', '#eleitorado')):
        v = col[k][i]
        if v == v: L.append(('sistema', 1, ib, alvo, '', '', int(v)))
for uf, L in por.items(): gravar(f'data/tre/1963/{uf}-datacross.csv', L, {('sistema', '_PRESIDENCIALISMO')}, FONTE)
uu = unidades('uh1960'); n, col = pacote('v/el_ref_1963_1.uh1960.bin')
tot = {}
for i in range(n):
    uf = UF.get(int(uu['id'][i]))
    if uf and col['v19001'][i] == col['v19001'][i]:
        tot[uf] = {k: int(col[k][i]) for k in ('v19001', 'v19002', 'brancos', 'nulos', 'comp', 'aptos')}
json.dump(tot, open('data/tre/1963/totais-uf.json', 'w'), indent=0)
print(len(por), 'UFs por município;', len(tot), 'totais')
