#!/usr/bin/env python3
"""
Tocantins, Governador 1988 (primeira eleição do estado, 15/11/1988), por município: imagem da tabela do acervo
(Mapas/TO/tocantins 1988.webp), transcrita à mão. Cada linha confere com a coluna Total da tabela e o total do estado
(Siqueira Campos 163.819, José Freire 84.926, Osvaldo Alencar 13.399; 262.144 válidos). Nomes da época
("... de Goiás", "... do Norte") → municípios de hoje.
Saída: data/tre/1988/to-planilha.csv (formato de scripts/tre.py). Uso: python3 scripts/extrair/to-1988.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from comum import gravar

# município: (Siqueira Campos, José Freire, Osvaldo Alencar, total da tabela)
T = """Almas 1858 869 88 2815
Alvorada 2454 1483 109 4046
Ananás 1749 1831 132 3712
Araguacema 1881 1536 195 3612
Araguaçu 3266 1575 117 4958
Araguaína 21282 4500 725 26507
Araguatins 3868 2234 206 6308
Arapoema 2438 1084 184 3706
Arraias 3402 2414 159 5975
Augustinópolis 2055 1132 296 3483
Aurora do Norte 952 1036 62 2050
Axixá de Goiás 1487 1084 401 2972
Babaçulândia 1978 281 148 2407
Brejinho de Nazaré 1254 536 112 1902
Colinas de Goiás 4882 2814 383 8079
Colméia 2074 1926 307 4307
Conceição do Norte 956 729 65 1750
Couto Magalhães 874 192 125 1191
Cristalândia 2381 1654 146 4181
Dianópolis 2703 1902 231 4836
Dois Irmãos de Goiás 1410 717 173 2300
Dueré 1618 1231 124 2973
Fátima 1139 728 53 1920
Figueirópolis 1570 1145 59 2774
Filadélfia 1956 1354 112 3422
Formoso do Araguaia 2455 1735 291 4481
Goiatins 3187 1321 208 4716
Guaraí 4814 2564 157 7535
Gurupi 11747 5926 1057 18730
Itacajá 2156 1626 152 3934
Itaguatins 1870 1446 592 3908
Itaporã de Goiás 787 651 27 1465
Lizarda 520 372 54 946
Miracema do Norte 5359 2142 578 8079
Miranorte 3053 1386 255 4694
Monte do Carmo 1695 702 107 2504
Natividade 2904 1629 267 4800
Nazaré 1968 1077 124 3169
Nova Olinda 1658 964 71 2693
Novo Acordo 1121 1111 112 2344
Palmeirópolis 2060 1724 280 4064
Paraíso do Norte de Goiás 5626 2949 203 8778
Paranã 1615 796 202 2613
Pedro Afonso 2351 804 78 3233
Peixe 1764 798 360 2922
Pindorama de Goiás 980 786 37 1803
Pium 1560 1109 96 2765
Ponte Alta do Bom Jesus 1009 794 57 1860
Ponte Alta do Norte 1465 722 87 2274
Porto Nacional 7318 3199 463 10980
Presidente Kennedy 1865 1356 79 3300
Rio Sono 690 588 56 1334
São Sebastião do Tocantins 1396 474 967 2837
Silvanópolis 1086 677 68 1831
Sítio Novo de Goiás 1153 996 322 2471
Taguatinga 2105 1164 162 3431
Tocantínia 2029 1196 435 3660
Tocantinópolis 6009 1928 306 8243
Wanderlândia 2302 612 188 3102
Xambioá 2655 1615 189 4459"""
ATUAL = {'Aurora do Norte': 'Aurora do Tocantins', 'Axixá de Goiás': 'Axixá do Tocantins', 'Colinas de Goiás': 'Colinas do Tocantins',
         'Conceição do Norte': 'Conceição do Tocantins', 'Dois Irmãos de Goiás': 'Dois Irmãos do Tocantins',
         'Itaporã de Goiás': 'Itaporã do Tocantins', 'Miracema do Norte': 'Miracema do Tocantins', 'Paraíso do Norte de Goiás': 'Paraíso do Tocantins',
         'Pindorama de Goiás': 'Pindorama do Tocantins', 'Ponte Alta do Norte': 'Ponte Alta do Tocantins', 'Sítio Novo de Goiás': 'Sítio Novo do Tocantins'}
CANDS = [('_SIQUEIRACAMPOS', 'SIQUEIRA CAMPOS', 'PDC'), ('_JOSEFREIRE', 'JOSÉ FREIRE', 'PMDB'), ('_OSVALDOALENCAR', 'OSVALDO ALENCAR', 'PT')]

import json, re, unicodedata
lista = [m for m in json.load(open('public/data/2026/municipios.json', encoding='utf8')) if m['uf'] == 'to']
ch = lambda s: re.sub(r'[^A-Z]', '', unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode().upper())
idx = {ch(m['nome']): m['ibge'] for m in lista}
linhas, soma = [], [0, 0, 0]
for l in T.split('\n'):
    *nome, a, b, c, tot = l.split()
    nome = ' '.join(nome)
    v = [int(a), int(b), int(c)]
    assert sum(v) == int(tot), (nome, v, tot)
    ib = idx.get(ch(ATUAL.get(nome, nome)))
    assert ib, nome
    for (num, n, p), x in zip(CANDS, v):
        linhas.append(('governador', 1, ib, num, n, p, x)); soma[CANDS.index((num, n, p))] += x
assert soma == [163819, 84926, 13399], soma
os.makedirs('data/tre/1988', exist_ok=True)
gravar('data/tre/1988/to-planilha.csv', linhas, {('governador', '_SIQUEIRACAMPOS')},
       'Tabela do acervo Sigoli.TSE (Tocantins, Governador 1988, votos válidos por município)')
