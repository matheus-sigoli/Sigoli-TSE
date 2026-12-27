#!/usr/bin/env python3
"""Piauí 1986, Senador por município — fotos do acervo («PI 1986 Senador», «Eleições 86 — Senadores», pp. 512–518 de um
anuário), transcritas em data/pesquisa/pi-1986-senador.csv: 116 municípios, Ciro, Hugo, Meireles, Lustosa, Chagas, Helvídio,
brancos, nulos e total (dois votos por eleitor). Cada linha fecha com o total impresso e cada coluna com o total do estado,
depois de duas leituras corrigidas por essa conta (Landri Sales, Hugo 1.868; Paulistana, Chagas 5.658, com correção à mão
na página). Eleitos: Hugo Napoleão (PFL) e Chagas Rodrigues (PMDB). A tabela só dá o sobrenome: os outros ficam assim e
sem partido, que a fonte não diz.
Uso: python3 scripts/extrair/acervo-pi-1986-senador.py"""
import csv, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from comum import gravar, ibge_por_nome

CANDS = [('_CIRO', 'Ciro', ''), ('_HUGO', 'Hugo Napoleão', 'PFL'), ('_MEIRELES', 'Meireles', ''), ('_LUSTOSA', 'Lustosa', ''),
         ('_CHAGAS', 'Chagas Rodrigues', 'PMDB'), ('_HELVIDIO', 'Helvídio', '')]
achar = ibge_por_nome('pi')
linhas = []
for r in csv.DictReader(open('data/pesquisa/pi-1986-senador.csv', encoding='utf8'), delimiter=';'):
    ib = achar({'Alagoinha': 'Alagoinha do Piauí'}.get(r['municipio'], r['municipio']))
    for (n, nome, p), k in zip(CANDS, ['ciro', 'hugo', 'meireles', 'lustosa', 'chagas', 'helvidio']):
        linhas.append(('senador', 1, ib, n, nome, p, int(r[k])))
    linhas += [('senador', 1, ib, '#brancos', '', '', int(r['brancos'])), ('senador', 1, ib, '#nulos', '', '', int(r['nulos']))]
gravar('data/tre/1986/pi-senador-acervo.csv', linhas, {('senador', '_HUGO'), ('senador', '_CHAGAS')},
       'Acervo Sigoli.TSE — «Eleições 86 — Senadores», por município (fotos do anuário na pasta RESULTADOS)')
