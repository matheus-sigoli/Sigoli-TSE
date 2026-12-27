#!/usr/bin/env python3
"""Rio de Janeiro 1986, Senador por município — o mesmo PDF do TRE-RJ/SERPRO do governador (scripts/extrair/tre-rj-1986.py,
«Candidatos mais votados no município», 101 páginas, pasta RESULTADOS). Cada página traz, na linha SENADOR, os votos dos
partidos que aparecem no cabeçalho (os oito maiores daquele lugar) e «OUTROS» com o resto, mais brancos e nulos. Lido por OCR
(tesseract, com a posição de cada coluna) e, onde não fechou, à mão na imagem; transcrito em data/pesquisa/rj-1986-senador.csv
(64 municípios e as 26 zonas da capital). Conferências: em cada página partidos + brancos + nulos = 2 × votantes (dois votos
por eleitor); a soma dos votantes dá o comparecimento do estado (6.857.163); as zonas somam exatamente a página da capital; PDS,
PT, PSB, PND, brancos e nulos batem com o total do estado (p. 2); PDT fica 2 abaixo (3.136.807 × 3.136.809), como lido.
PFL e PL só aparecem onde estão entre os oito maiores — no resto estão dentro de «Outros partidos» (o PL de Hélio Ferraz teve
1.157.400 votos no estado, quase todos na capital, onde está em «outros»). Votos por partido, sem nomes: o PMDB somava Nelson
Carneiro (eleito), José Colagrossi e Hélio Fernandes; o PDT, Marcello Alencar e José Frejat; o PFL, Afonso Arinos (eleito) e
Hydekel Freitas. As zonas da capital (25 zonas e a 117ª) não têm desenho de 1986 e ficam só na tabela.
Uso: python3 scripts/extrair/acervo-rj-1986-senador.py"""
import csv, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from comum import gravar, ibge_por_nome

P = ['PMDB', 'PDT', 'PFL', 'PL', 'PSB', 'PT', 'PDS', 'PND', 'OUTROS']
NOME = {'OUTROS': ('Outros partidos', 'OUTROS')}
achar = ibge_por_nome('rj')
linhas = []
for r in csv.DictReader(open('data/pesquisa/rj-1986-senador.csv', encoding='utf8'), delimiter=';'):
    if r['zona']: continue
    ib = achar(r['municipio'])
    for p in P:
        if r[p.lower()]:
            nome, sig = NOME.get(p, (p, p))
            linhas.append(('senador', 1, ib, '_' + p, nome, sig, int(r[p.lower()])))
    linhas += [('senador', 1, ib, '#brancos', '', '', int(r['brancos'])), ('senador', 1, ib, '#nulos', '', '', int(r['nulos'])),
               ('senador', 1, ib, '#comparecimento', '', '', int(r['votantes']))]
gravar('data/tre/1986/rj-senador.csv', linhas, {('senador', '_PMDB'), ('senador', '_PFL')},
       'TRE-RJ/SERPRO, candidatos mais votados no município, eleições de 15/11/1986 — votos para o Senado por partido '
       '(os oito maiores de cada município e «outros»; eleitos: Nelson Carneiro, PMDB, e Afonso Arinos, PFL)')
