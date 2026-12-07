#!/usr/bin/env python3
"""
PA 1990, Governador 2º turno (25/11/1990), por município: listagens do SERPRO para o TRE-PA (PDF do acervo,
"Resultado_eleições_1990_-_Governador_2º_turno.pdf"; texto em data/tre/fontes/pa-1990/governador-2turno.txt, pdftotext
-layout). Páginas 1–3: "Relação dos municípios totalizados" (eleitorado, comparecimento, abstenção); páginas seguintes:
"Demonstrativo da votação do candidato" (VP-001; o cabeçalho diz 03/10/90, mas é a divulgação final de 03/12, do 2º
turno: só os dois candidatos) com os votos por município (Belém por zona).
Conferência: votos ÷ comparecimento = percentual impresso; soma de cada candidato = VOTAÇÃO TOTAL impressa.
Grava data/tre/1990/pa-2turno.csv. Uso: python3 scripts/extrair/pa-1990-2t.py
"""
import collections, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from comum import gravar, ibge_por_nome

TXT = 'data/tre/fontes/pa-1990/governador-2turno.txt'
CANDS = {'14': ('SAHID XERFAN', 'PTB', 701403), '15': ('JADER BARBALHO', 'PMDB', 708703)}
# OCR da fonte e nomes da época → o de hoje
CORR = {'BAIA°': 'BAIAO', 'CAP ANEMA': 'CAPANEMA', 'CAPITA() FOCO': 'CAPITAO POCO', 'CAPITA° FOCO': 'CAPITAO POCO', 'MAR ACANA': 'MARACANA',
        'SAL VATERRA': 'SALVATERRA', 'SAO SEBASTIA0 DA BOA VISTA': 'SAO SEBASTIAO DA BOA VISTA', 'CAME TA': 'CAMETA',
        'MAR ABA': 'MARABA', 'POR TEL': 'PORTEL', 'ALMERIM': 'ALMEIRIM', 'VIZEU': 'VISEU', 'SANTA MARTA DAS BARREIRAS': 'SANTA MARIA DAS BARREIRAS',
        'BEL. EM': 'BELEM', 'ALTAM IRA': 'ALTAMIRA', 'BENEV IDES': 'BENEVIDES', 'ALENGUER': 'ALENQUER', 'TucumA': 'TUCUMA', 'mAE DO RIO': 'MAE DO RIO'}
num = lambda s: int(re.sub(r'\D', '', s) or 0)
achar = ibge_por_nome('pa')
txt = open(TXT, encoding='utf8').read()
paginas = re.split(r'PODER JUDI', txt)
votos = {k: collections.Counter() for k in CANDS}; comp = {}; eleit = {}
LIN = re.compile(r"([A-Za-z°()0. ][A-Za-z°()0. -]*?[A-Za-z°)])\s+(\d{1,3}(?:\.\d{3})?)\s+-?([\d:.]+)\s+(\d{1,3}[,.]\d\d)")
ZONA = re.compile(r'\b(0\d\d)\s+([\d.]+)\s+([\d.]+)\s+(\d{1,3}[,.]\d\d)')
for p in paginas:
    m = re.search(r'NUMERO\s*-\s*(\d+)', p)
    if m and 'DEMONSTRATIVO' in p:
        n = m.group(1)
        for z in ZONA.finditer(p):  # Belém por zona
            v, c = num(z.group(2)), num(z.group(3))
            votos[n]['1501402'] += v; comp.setdefault(('belem', z.group(1)), c)
        for l in p.split('\n'):
            for mm in LIN.finditer(l):
                nome = CORR.get(mm.group(1).strip(), mm.group(1).strip())
                if nome.strip() in ('ZONA', '') or re.fullmatch(r'0\d\d', nome.strip()): continue
                ib = achar(nome)
                if not ib: continue
                v, c, pct = num(mm.group(2)), num(mm.group(3)), float(mm.group(4).replace(',', '.'))
                if c and abs(100 * v / c - pct) > 0.06: print(f'  ⚠ {n} {nome}: {v}/{c} ≠ {pct}%')
                votos[n][ib] += v; comp[ib] = c
    elif 'MUNICIPIOS TOTALIZADOS' in p.upper() or 'TOTALIZADOS' in p:
        for l in p.split('\n'):
            mm = re.match(r"\s*(\S.*?\S)\s{2,}(\d[\d.]*)\s+100,00\s+'?([\d.]+)\s+'?([\d.]+)\s+'?([\d.]+)\s+'?([\d.]+)", l)
            if mm:
                nome = CORR.get(mm.group(1).strip(), mm.group(1).strip())
                ib = achar(nome)
                if ib: eleit[ib] = (num(mm.group(3)), num(mm.group(5)))
comp['1501402'] = sum(c for k, c in comp.items() if isinstance(k, tuple))
for n, (nome, part, total) in CANDS.items():
    s = sum(votos[n].values()); print(f'{nome}: {len(votos[n])} municípios, soma {s} (impresso {total})' + ('' if s == total else ' ⚠ DIFERENTE'))
linhas = []
for ib in sorted(set(votos['14']) | set(votos['15'])):
    for n, (nome, part, _) in CANDS.items(): linhas.append(('governador', 2, ib, n, nome, part, votos[n][ib]))
    c = comp.get(ib) or eleit.get(ib, (None, None))[1]  # o do demonstrativo (confere com o percentual impresso)
    if c: linhas.append(('governador', 2, ib, '#comparecimento', '', '', c))
    # eleitorado: só se o OCR da relação leu todos os municípios (senão o total do estado sairia pela metade)
    if len(eleit) == len(set(votos['14']) | set(votos['15'])) and ib in eleit: linhas.append(('governador', 2, ib, '#eleitorado', '', '', eleit[ib][0]))
print(len(eleit), 'municípios na relação de totalizados (eleitorado)')
gravar('data/tre/1990/pa-2turno.csv', linhas, {('governador', '15', 2): 'S'},
       'TRE-PA/SERPRO, relação dos municípios totalizados e demonstrativo da votação do candidato (VP-001), 2º turno de 1990, divulgação final de 03/12/1990')
