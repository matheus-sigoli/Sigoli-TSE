#!/usr/bin/env python3
"""
Planilha base para consultar os resultados exportados do site (ADR 0026): docs/planilhas/Sigoli.TSE - consulta por
município.xlsx. Abas: Leia-me, Consulta (escolha um município: votos, % e posição de cada concorrente, totais e
vencedor, tudo por fórmula), Resultados (o CSV exportado do site, mesmas colunas; vem com o exemplo do Presidente de
2022, 1º turno, no Ceará), Municípios e Concorrentes (listas da Consulta).
Uso: python3 scripts/planilha-base.py [--ano 2022 --cargo presidente --turno 1 --uf ce]
"""
import argparse, json
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule

a = argparse.ArgumentParser(); a.add_argument('--ano', type=int, default=2022); a.add_argument('--cargo', default='presidente')
a.add_argument('--turno', type=int, default=1); a.add_argument('--uf', default='ce'); a = a.parse_args()
COLUNAS = ['Ano', 'Cargo', 'Turno', 'UF', 'Código', 'Unidade', 'Tipo', 'Número', 'Concorrente', 'Partido', 'Votos', '% válidos',
           'Vencedor na unidade', 'Eleitorado', 'Comparecimento', 'Votos válidos', 'Brancos', 'Nulos']
NOME_CARGO = {'presidente': 'Presidente', 'governador': 'Governador', 'senador': 'Senador', 'prefeito': 'Prefeito',
              'deputado-federal': 'Deputado Federal', 'deputado-estadual': 'Deputado Estadual', 'vereador': 'Vereador'}
import os
muns = json.load(open(f'public/data/{a.ano}/municipios.json', encoding='utf8'))
nomes = {m['ibge']: m['nome'] for m in muns}
arq = f'public/data/{a.ano}/{a.cargo}/{a.turno}/{a.uf}.json'
if os.path.exists(arq): d = json.load(open(arq, encoding='utf8'))
else:  # arquivo da UF gerado só no build: o do Brasil, filtrado pela UF
    d = json.load(open(f'public/data/{a.ano}/{a.cargo}/{a.turno}/br.json', encoding='utf8'))
    da_uf = {m['ibge'] for m in muns if m['uf'] == a.uf}
    d['mun'] = {k: v for k, v in d['mun'].items() if k in da_uf}
def titulo(s):
    return ' '.join(w.lower() if w.lower() in ('de', 'da', 'do', 'dos', 'das', 'e') else w.capitalize() for w in s.split())
prop = d['tipo'] == 'prop'
linhas = []
for ib in sorted(d['mun'], key=lambda i: nomes.get(i, i)):
    r = d['mun'][ib]
    votos = r.get('p', []) if prop else r['c']
    conc = ([(p['n'], p['sg'], p['sg'], votos[i] if i < len(votos) else 0) for i, p in enumerate(d['partidos'])] if prop else
            [(c['n'], c['nome'], c['partido'], 0 if c.get('anulado') else votos[i]) for i, c in enumerate(d['cands'])])
    validos = r['t'][3] or sum(c[3] for c in conc)
    mx = max([c[3] for c in conc] + [0]); lid = [c for c in conc if c[3] == mx and mx > 0]
    for c in conc:
        if not c[3]: continue
        linhas.append([a.ano, NOME_CARGO.get(a.cargo, a.cargo), f'{a.turno}º', a.uf.upper(), ib, titulo(nomes.get(ib, ib)), 'Município',
                       c[0], c[1], c[2], c[3], round(c[3] / validos, 4) if validos else None, 'Sim' if len(lid) == 1 and lid[0] is c else '',
                       r['t'][0], r['t'][1], validos, r['t'][4], r['t'][5]])

wb = Workbook()
CAB = PatternFill('solid', fgColor='1F2937'); BRANCO = Font(color='FFFFFF', bold=True); NEG = Font(bold=True)
FINA = Side(style='thin', color='D1D5DB'); BORDA = Border(bottom=FINA)
VERDE = PatternFill('solid', fgColor='E8F5EE'); AMARELO = PatternFill('solid', fgColor='FFF7D6')

# ---- Leia-me
ws = wb.active; ws.title = 'Leia-me'
texto = [
    ('Sigoli.TSE — consulta de resultados por município', Font(bold=True, size=14)),
    ('', None),
    ('Como usar', NEG),
    ('1. No site, abra o mapa da eleição (ano, cargo, turno e estado). No botão de baixar do mapa, escolha "Planilha (CSV)".', None),
    ('2. Abra o CSV no Excel, selecione tudo (Ctrl+A), copie e cole na aba Resultados a partir da célula A1, por cima do exemplo.', None),
    ('3. Atualize as listas: na aba Municípios e na aba Concorrentes, cole os nomes únicos das colunas Unidade (F) e Concorrente (I)', None),
    ('   (Dados → Remover duplicatas). Com o Excel 365, as fórmulas UNIQUE já prontas nessas abas fazem isso sozinhas.', None),
    ('4. Na aba Consulta, escolha o município na célula amarela: votos, %, posição, totais e vencedor aparecem por fórmula.', None),
    ('', None),
    ('Colunas da aba Resultados (as mesmas do CSV do site)', NEG),
    ('Uma linha por unidade (município, zona, bairro, local de votação ou estado) e concorrente com voto. Concorrente = candidato', None),
    ('(cargos majoritários) ou partido (deputados e vereadores: votos nominais + legenda). "% válidos" = votos ÷ votos válidos da unidade.', None),
    ('"Vencedor na unidade" = Sim no mais votado (empate: ninguém). Eleitorado, comparecimento, válidos, brancos e nulos são da unidade', None),
    ('(repetidos em cada linha dela). Nas eleições antigas do acervo, sem eleitorado, brancos e nulos, essas colunas vêm com 0.', None),
    ('', None),
    (f'Exemplo que vem na planilha: {NOME_CARGO.get(a.cargo, a.cargo)} {a.ano}, {a.turno}º turno, {a.uf.upper()} ({len(d["mun"])} municípios). Fonte: {d.get("fonte") or "TSE"}.', None),
]
for i, (t, f) in enumerate(texto, 1):
    c = ws.cell(i, 1, t)
    if f: c.font = f
ws.column_dimensions['A'].width = 130

# ---- Resultados
wr = wb.create_sheet('Resultados')
wr.append(COLUNAS)
for l in linhas: wr.append(l)
for j, c in enumerate(COLUNAS, 1):
    wr.cell(1, j).fill = CAB; wr.cell(1, j).font = BRANCO
    wr.column_dimensions[get_column_letter(j)].width = {'Unidade': 26, 'Concorrente': 28, 'Cargo': 16, 'Vencedor na unidade': 11}.get(c, 12)
for row in wr.iter_rows(min_row=2, min_col=12, max_col=12):
    for c in row: c.number_format = '0.00%'
for col in (11, 14, 15, 16, 17, 18):
    for row in wr.iter_rows(min_row=2, min_col=col, max_col=col):
        for c in row: c.number_format = '#,##0'
wr.freeze_panes = 'A2'; wr.auto_filter.ref = f'A1:{get_column_letter(len(COLUNAS))}{len(linhas) + 1}'

# ---- listas
munis = sorted({l[5] for l in linhas}, key=lambda s: s.lower())
concs = []
for l in linhas:
    if l[8] not in concs: concs.append(l[8])
wm = wb.create_sheet('Municípios'); wm.append(['Unidade'])
for m in munis: wm.append([m])
wc = wb.create_sheet('Concorrentes'); wc.append(['Concorrente', 'Partido'])
part = {l[8]: l[9] for l in linhas}
tot = {}
for l in linhas: tot[l[8]] = tot.get(l[8], 0) + l[10]
for c in sorted(concs, key=lambda c: -tot[c]): wc.append([c, part[c]])
for w in (wm, wc):
    w.cell(1, 1).fill = CAB; w.cell(1, 1).font = BRANCO; w.column_dimensions['A'].width = 32
wc.cell(1, 2).fill = CAB; wc.cell(1, 2).font = BRANCO

# ---- Consulta
wq = wb.create_sheet('Consulta', 1)
wq['A1'] = 'Consulta por município'; wq['A1'].font = Font(bold=True, size=14)
wq['A3'] = 'Município'; wq['A3'].font = NEG
wq['B3'] = munis[0] if munis else ''; wq['B3'].fill = AMARELO; wq['B3'].font = Font(bold=True, size=12)
nM = len(munis) + 1
dv = DataValidation(type='list', formula1=f"='Municípios'!$A$2:$A${max(nM, 2000)}", allow_blank=False)
wq.add_data_validation(dv); dv.add('B3')
R = "Resultados!"
info = [('Eleição', f'=IFERROR(INDEX({R}$B:$B,MATCH($B$3,{R}$F:$F,0))&" "&INDEX({R}$A:$A,MATCH($B$3,{R}$F:$F,0))&", "&INDEX({R}$C:$C,MATCH($B$3,{R}$F:$F,0))&" turno","")'),
        ('UF', f'=IFERROR(INDEX({R}$D:$D,MATCH($B$3,{R}$F:$F,0)),"")'),
        ('Código', f'=IFERROR(INDEX({R}$E:$E,MATCH($B$3,{R}$F:$F,0)),"")'),
        ('Eleitorado', f'=IFERROR(INDEX({R}$N:$N,MATCH($B$3,{R}$F:$F,0)),"")'),
        ('Comparecimento', f'=IFERROR(INDEX({R}$O:$O,MATCH($B$3,{R}$F:$F,0)),"")'),
        ('Votos válidos', f'=IFERROR(INDEX({R}$P:$P,MATCH($B$3,{R}$F:$F,0)),"")'),
        ('Brancos', f'=IFERROR(INDEX({R}$Q:$Q,MATCH($B$3,{R}$F:$F,0)),"")'),
        ('Nulos', f'=IFERROR(INDEX({R}$R:$R,MATCH($B$3,{R}$F:$F,0)),"")'),
        ('Vencedor', f'=IFERROR(INDEX({R}$I:$I,MATCH(1,INDEX(({R}$F$1:$F$200000=$B$3)*({R}$M$1:$M$200000="Sim"),0),0)),"empate ou sem dado")')]
for i, (k, f) in enumerate(info, 5):
    wq.cell(i, 1, k).font = NEG; c = wq.cell(i, 2, f)
    if k in ('Eleitorado', 'Comparecimento', 'Votos válidos', 'Brancos', 'Nulos'): c.number_format = '#,##0'
wq.cell(9, 3, '=IFERROR(B9/B8,"")').number_format = '0.0%'; wq.cell(9, 4, 'do eleitorado')
lin0 = 16
for j, h in enumerate(['Concorrente', 'Partido', 'Votos', '% válidos', 'Posição'], 1):
    c = wq.cell(lin0, j, h); c.fill = CAB; c.font = BRANCO
n = len(concs)
for k in range(n):
    r = lin0 + 1 + k
    wq.cell(r, 1, f"='Concorrentes'!A{k + 2}")
    wq.cell(r, 2, f"='Concorrentes'!B{k + 2}")
    wq.cell(r, 3, f'=IF(A{r}="","",SUMIFS({R}$K:$K,{R}$F:$F,$B$3,{R}$I:$I,A{r}))').number_format = '#,##0'
    wq.cell(r, 4, f'=IF(OR(C{r}="",$B$10=""),"",C{r}/$B$10)').number_format = '0.00%'
    wq.cell(r, 5, f'=IF(OR(C{r}="",C{r}=0),"",RANK(C{r},$C${lin0 + 1}:$C${lin0 + n}))')
    for j in range(1, 6): wq.cell(r, j).border = BORDA
wq.conditional_formatting.add(f'A{lin0 + 1}:E{lin0 + n}', FormulaRule(formula=[f'$E{lin0 + 1}=1'], fill=VERDE, font=NEG))
wq.cell(lin0 + n + 2, 1, 'Soma').font = NEG
wq.cell(lin0 + n + 2, 3, f'=SUM(C{lin0 + 1}:C{lin0 + n})').number_format = '#,##0'
wq.cell(lin0 + n + 3, 1, 'Confere com os votos válidos?')
wq.cell(lin0 + n + 3, 3, f'=IF(C{lin0 + n + 2}=B10,"Sim","Não (concorrente fora da lista: atualize a aba Concorrentes)")')
wq.column_dimensions['A'].width = 30; wq.column_dimensions['B'].width = 30
for col in 'CDE': wq.column_dimensions[col].width = 14
wq.freeze_panes = 'A4'
saida = 'docs/planilhas/Sigoli.TSE - consulta por município.xlsx'
wb.save(saida)
print(saida, len(linhas), 'linhas,', len(munis), 'municípios,', n, 'concorrentes')
