#!/usr/bin/env python3
"""Distrito Federal 1990 (Governador e Senador) e 1989 (Presidente) por zona eleitoral — planilha do acervo «Eleições 1989
e 1990 no Distrito Federal.xlsx», transcrição das tabelas 3.6.13.1 a 3.6.13.6 do «Anuário Estatístico do Distrito
Federal 1991-1992» (CODEPLAN; fonte das tabelas: TRE-DF, Secretaria de Coordenação Eleitoral), também no acervo.

O site trata o DF como um município só (5300108): Governador e Senador de 1990 entram como a soma das 11 zonas
(data/tre/1990/df-anuario.csv); as zonas ficam guardadas em data/pesquisa/df-1989-1990-zonas.csv para quando houver o
desenho das zonas de 1989/1990 (o site só tem zonas do DF de 1994 em diante). O anuário traz os votos por partido, sem
nome, sem brancos e nulos; o eleitorado e o comparecimento por zona vêm da tabela 3.6.13.1 (1990).
Nomes dos candidatos (um por partido): Jornal de Brasília, «Um governo para chamar de nosso» (Roriz PTR, Carlos Saraiva
PT, Maurício Corrêa PDT, Elmo Serejo PL, Adolfo Lopes PTdoB; Senado: Valmir Campelo na chapa de Roriz, Lauro Campos PT,
Lindberg Cury PMDB, Pompeu de Sousa PSDB, Roosevelt Beltrão PMN, Dagoberto Sérvulo de Oliveira PTdoB), com os votos
que a matéria cita iguais aos do anuário (Roriz pouco mais de 360 mil, Corrêa 94,2 mil, Serejo 61,4 mil; Campelo 290,4
mil, Lauro Campos 209,7 mil).
Uso: python3 scripts/extrair/acervo-df-1990.py [planilha]
"""
import csv, os, sys
import openpyxl
sys.path.insert(0, os.path.dirname(__file__))
from comum import gravar

XLSX = sys.argv[1] if len(sys.argv) > 1 else '/mnt/user-data/uploads/Acervo de Mapas - Governador/Resultado/Eleições 1989 e 1990 no Distrito Federal.xlsx'
# totais impressos no anuário (linha TOTAL de cada tabela)
TOTAIS = {
    '1990 - GOV': {'PT': 133704, 'PTdoB': 4208, 'PTR': 366035, 'PDT': 94239, 'PL': 61485},
    '1990 - SEN': {'PT': 209743, 'PMN': 6375, 'PTdoB': 3579, 'PTR': 290422, 'PSDB': 45332, 'PMDB': 59001},
    '1989 - 2T': {'Lula': 451780, 'Collor': 268962},
}
# tabela 3.6.13.1 (1990): zona → (eleitorado, comparecimento); total do DF 893.659 e 776.639
ELEITORADO = {1: (205699, 164100), 10: (26292, 22847), 9: (66844, 59241), 11: (36381, 31774), 4: (93676, 83981), 3: (154090, 136905),
              8: (189322, 169257), 7: (20481, 18278), 5: (50348, 45171), 6: (35630, 32017), 2: (14896, 13068)}
assert sum(v[0] for v in ELEITORADO.values()) == 893659 and sum(v[1] for v in ELEITORADO.values()) == 776639
CANDS = {
    'governador': {'PTR': 'Joaquim Roriz', 'PT': 'Carlos Saraiva', 'PDT': 'Maurício Corrêa', 'PL': 'Elmo Serejo', 'PTdoB': 'Adolfo Lopes'},
    'senador': {'PTR': 'Valmir Campelo', 'PT': 'Lauro Campos', 'PMDB': 'Lindberg Cury', 'PSDB': 'Pompeu de Sousa', 'PMN': 'Roosevelt Beltrão',
                'PTdoB': 'Dagoberto Sérvulo de Oliveira'},
}
PARTIDO = {'PTdoB': 'PT do B'}
wb = openpyxl.load_workbook(XLSX, data_only=True)
zonas, linhas = [], []
for aba, cargo in (('1990 - GOV', 'governador'), ('1990 - SEN', 'senador'), ('1989 - 2T', 'presidente')):
    ws = wb[aba]
    cab = [c.value for c in ws[1]]
    n = cab.index('Total') if 'Total' in cab else cab.index('Soma') if 'Soma' in cab else None
    partidos = cab[1:n]
    soma = dict.fromkeys(partidos, 0)
    for r in ws.iter_rows(min_row=2, values_only=True):
        if not isinstance(r[0], int): continue
        assert sum(r[1:n]) == r[n], (aba, r[0])
        for p, v in zip(partidos, r[1:n]):
            soma[p] += v
            zonas.append((1989 if aba.startswith('1989') else 1990, cargo, 2 if aba.endswith('2T') else 1, r[0], p, v))
    assert soma == TOTAIS[aba], (aba, soma)
    if cargo == 'presidente': continue  # Presidente 1989 do DF já está no site (TSE), por município
    for p in sorted(partidos, key=lambda p: -soma[p]):
        linhas.append((cargo, 1, '5300108', '_' + p, CANDS[cargo][p], PARTIDO.get(p, p), soma[p]))
    linhas.append((cargo, 1, '5300108', '#eleitorado', '', '', 893659))
    linhas.append((cargo, 1, '5300108', '#comparecimento', '', '', 776639))
eleitos = {('governador', '_PTR'), ('senador', '_PTR')}
gravar('data/tre/1990/df-anuario.csv', linhas, eleitos,
       'Acervo Sigoli.TSE — Anuário Estatístico do Distrito Federal 1991-1992 (CODEPLAN; dados do TRE-DF), votos por partido '
       'nas 11 zonas eleitorais, somados (sem brancos e nulos); nomes dos candidatos: Jornal de Brasília')
with open('data/pesquisa/df-1989-1990-zonas.csv', 'w', newline='', encoding='utf8') as f:
    w = csv.writer(f, delimiter=';', lineterminator='\n')
    w.writerow(['ano', 'cargo', 'turno', 'zona', 'partido', 'votos', 'fonte'])
    for z in zonas: w.writerow([*z, 'Anuário Estatístico do Distrito Federal 1991-1992, tab. 3.6.13 (TRE-DF); planilha do acervo'])
    for z, (el, co) in sorted(ELEITORADO.items()):
        w.writerow([1990, '', '', z, '#eleitorado', el, 'Anuário Estatístico do DF 1991-1992, tab. 3.6.13.1'])
        w.writerow([1990, '', '', z, '#comparecimento', co, 'Anuário Estatístico do DF 1991-1992, tab. 3.6.13.1'])
print(f'data/pesquisa/df-1989-1990-zonas.csv: {len(zonas)} linhas por zona')
