#!/usr/bin/env python3
"""
SP 1947, Governador, por município: planilha "São Paulo 1947.xlsx" do acervo (data/tre/fontes/sp-1947/), montada com
os jornais O Estado de S. Paulo e Jornal de Notícias de janeiro de 1947. Substitui a aba 1947 de
data/historico/governador/SP.xlsx (o autor a tirou de lá).

Colunas: Municípios | Adhemar | Almeida | Borghi | Tavares | Total (Úteis) | … | "Status -- Fonte" (ex.: "Final - Estado de SP
(30/01 - pg. 6)" ou "Parcial - Jornal de Notícias (23/01 - pg. 3)") | População.
Município sem voto na planilha fica fora (a capital, Santos etc. não estão nela). O resultado "Parcial" entra no mapa e
o painel avisa ao abrir o município (data/tre/1947/sp-planilha.notas.csv, ADR 0023). O total do estado continua o oficial
(data/oficial/1947.csv).
Uso: python3 scripts/extrair/sp-1947.py
"""
import csv, os, re, sys
import openpyxl
sys.path.insert(0, os.path.dirname(__file__))
from comum import chave, gravar, ibge_por_nome

ARQ = 'data/tre/fontes/sp-1947/São Paulo 1947.xlsx'
CANDS = {'ADHEMAR': ('ADEMAR DE BARROS', 'PSP'), 'ALMEIDA': ('ANTÔNIO DE ALMEIDA PRADO', 'UDN'),
         'BORGHI': ('HUGO BORGHI', 'PTN'), 'TAVARES': ('MÁRIO TAVARES', 'PSD')}
# nomes da época (decreto-lei estadual 14.334/1944) → município de hoje. Os distritos entram pelo município de hoje e o
# scripts/dobrar-malha.py os soma no município de 1947 que os continha (como Osasco, distrito de São Paulo)
NOMES = {'Xiririca': 'Eldorado', 'Araguaçu': 'Paraguaçu Paulista', 'Ubirama': 'Lençóis Paulista',
         'Icaturama': 'Santa Rosa de Viterbo', 'Valparaíba': 'Cachoeira Paulista', 'Juqueri': 'Mairiporã',
         'Monte Azul do Turvo': 'Monte Azul Paulista', 'Patrocínio do Sapucaí': 'Patrocínio Paulista',
         'Santa Bárbara do Rio Pardo': 'Águas de Santa Bárbara',
         # distritos que não viraram município: o município de hoje que os tem
         'Caucaia': 'Cotia', 'Paranapiacaba': 'Santo André', 'Pirambóia': 'Anhembi', 'Soturno': 'Arealva',
         'Pirapora': 'Pirapora do Bom Jesus'}

ws = openpyxl.load_workbook(ARQ, data_only=True).active
linhas_x = list(ws.iter_rows(values_only=True))
ic = next(i for i, r in enumerate(linhas_x) if r[0] == 'Municípios')
cab = [str(c or '').strip() for c in linhas_x[ic]]
col = {}
for j, c in enumerate(cab):  # a primeira coluna com o nome (as de % vêm depois)
    if c: col.setdefault(chave(c), j)
cand_col = {k: col[k] for k in CANDS}
st_col = next(j for j, c in enumerate(cab) if c.startswith('Status'))
achar = ibge_por_nome('sp')
linhas, notas, vistos = [], [], {}
for r in linhas_x[ic + 1:]:
    nome = (r[0] or '').strip() if isinstance(r[0], str) else ''
    if not nome: continue
    votos = {k: int(r[j]) if isinstance(r[j], (int, float)) else 0 for k, j in cand_col.items()}
    if not sum(votos.values()): continue
    base = re.sub(r'\s*\(distrito\)\s*\??\s*$', '', nome)
    ib = achar(NOMES.get(base, base))
    if not ib: continue
    if ib in vistos: print(f'  ⚠ {nome} e {vistos[ib]} no mesmo código {ib}: somados')
    vistos[ib] = nome
    for k, v in votos.items():
        n, p = CANDS[k]
        linhas.append(('governador', 1, ib, '_' + chave(n), n, p, v))
    st = str(r[st_col] or '').strip()
    distrito = f'§distrito:{base}§ ' if base != nome else ''  # scripts/dobrar-malha.py avisa se o município da época só tem o distrito
    if st.lower().startswith('parcial'):
        m = re.match(r'Parcial\s*-\s*(.+?)\s*\((\d+/\d+)', st)
        notas.append((ib, distrito + (f'Resultado parcial ({m.group(1)}, {m.group(2)}/1947).' if m else 'Resultado parcial.')))
    elif distrito: notas.append((ib, distrito.strip()))
eleitos = {('governador', '_' + chave('ADEMAR DE BARROS')): 'S'}
saida = 'data/tre/1947/sp-planilha.csv'
gravar(saida, linhas, eleitos, 'Planilha "São Paulo 1947" do acervo Sigoli.TSE (jornais O Estado de S. Paulo e Jornal de Notícias de janeiro de 1947)')
with open(saida.replace('.csv', '.notas.csv'), 'w', encoding='utf8', newline='') as f:
    w = csv.writer(f, delimiter=';', lineterminator='\n'); w.writerow(['ibge', 'nota']); w.writerows(notas)
tot = {k: sum(v for c, t, ib, n, nm, p, v in linhas if nm == CANDS[k][0]) for k in CANDS}
print(f'{saida}: {len(vistos)} municípios, {len(notas)} parciais · ' + ' | '.join(f'{CANDS[k][0]} {v}' for k, v in tot.items()))
# nomes achados por aproximação, para conferir
import json
hoje = {m['ibge']: m['nome'] for m in json.load(open('public/data/2026/municipios.json', encoding='utf8'))}
for ib, nome in sorted(vistos.items(), key=lambda x: x[1]):
    base = re.sub(r'\s*\(distrito\)\s*\??\s*$', '', nome)
    if chave(NOMES.get(base, base)) != chave(hoje.get(ib, '')): print(f'  ~ {nome} → {hoje.get(ib)}')
