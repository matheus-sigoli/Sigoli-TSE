#!/usr/bin/env python3
"""Sergipe 1986, Senador por município — livro «Resultado das Eleições de 15 de novembro de 1986» (Assembleia Legislativa
do Estado de Sergipe), no acervo (Resultado/1986 SE resultado final 001.pdf), «Eleições majoritárias — Senador», pp. 39–42.
Transcrição (página escaneada) em data/pesquisa/se-1986-senador.csv; o cabeçalho da p. 39 repete «Cristinápolis» na coluna de
Carmópolis (a ordem é alfabética). Soma dos municípios × total impresso na p. 42: Lourival Baptista 236.278 × 236.258 (o resumo
da p. 3 dá 239.258), Francisco Rollemberg 225.448 × 225.446; os outros três conferem.
Uso: python3 scripts/extrair/acervo-se-1986.py
"""
import csv, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from comum import gravar, ibge_por_nome

CANDS = [('_PFL1', 'Lourival Baptista', 'PFL'), ('_PFL2', 'Antônio Fernandes Viana de Assis', 'PFL'),
         ('_PMDB1', 'Francisco Guimarães Rollemberg', 'PMDB'), ('_PMDB2', 'João de Seixas Dória', 'PMDB'),
         ('_PT1', 'Luiz Alberto dos Santos', 'PT')]
achar = ibge_por_nome('se')
linhas = []
for r in csv.reader(open('data/pesquisa/se-1986-senador.csv', encoding='utf8'), delimiter=';'):
    if r[0] == 'municipio': continue
    ib = achar(r[0])
    for (n, nome, p), v in zip(CANDS, r[1:]):
        linhas.append(('senador', 1, ib, n, nome, p, int(v)))
gravar('data/tre/1986/se-senador-acervo.csv', linhas, {('senador', '_PFL1'), ('senador', '_PMDB1')},
       'Acervo Sigoli.TSE — Assembleia Legislativa de Sergipe, «Resultado das Eleições de 15 de novembro de 1986» (Senador por município)')
