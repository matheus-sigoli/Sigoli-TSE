#!/usr/bin/env python3
"""
Pernambuco, Senador 1990 (3/10/1990), por município: planilha do acervo
(Mapas/PE/Resultados_Senador_PE_1990_Todos_Municipios.csv, votos válidos por candidato e Total Válidos).
Cada linha confere com a coluna Total Válidos; municípios instalados depois de 1990 vêm zerados e ficam de fora.
Saída: data/tre/1990/pe-senado.csv (formato de scripts/tre.py).
Uso: python3 scripts/extrair/pe-1990-senado.py <caminho do csv>
"""
import csv, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from comum import gravar, ibge_por_nome

CANDS = [('Marco Maciel (PFL)', '_MARCOMACIEL', 'MARCO MACIEL', 'PFL'), ('José Queiroz (PMDB)', '_JOSEQUEIROZ', 'JOSÉ QUEIROZ', 'PMDB'),
         ('Homero Lacerda (PTB)', '_HOMEROLACERDA', 'HOMERO LACERDA', 'PTB'), ('José Ailton (PT)', '_JOSEAILTON', 'JOSÉ AILTON', 'PT'),
         ('Martinez (PSL)', '_MARTINEZ', 'MARTINEZ', 'PSL')]
achar = ibge_por_nome('pe')
linhas, soma, vistos, n = [], [0] * len(CANDS), set(), 0
for r in csv.DictReader(open(sys.argv[1], encoding='utf-8-sig')):
    v = [int(r[c[0]]) for c in CANDS]
    assert sum(v) == int(r['Total Válidos']), r
    if not sum(v): continue
    ib = achar(r['Município'].split(' (')[0]); assert ib, r['Município']; assert ib not in vistos, r['Município']; vistos.add(ib)
    n += 1
    for i, ((_, num, nome, p), x) in enumerate(zip(CANDS, v)):
        linhas.append(('senador', 1, ib, num, nome, p, x)); soma[i] += x
print(n, 'municípios', soma, sum(soma))
gravar('data/tre/1990/pe-senado.csv', linhas, {('senador', '_MARCOMACIEL')},
       'Planilha do acervo Sigoli.TSE (Pernambuco, Senador 1990, votos válidos por município)')
