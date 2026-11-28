#!/usr/bin/env python3
"""
Estados sem eleição para Governador (no mapa do Brasil, ficam em preto): planilha do acervo "Mapas de Governador.xlsx"
(cópia em data/acervo/). Linha 1 = as eleições (ano, "1990 2T"…; fórmulas "=K1+4" = 4 anos depois da coluna à esquerda
de 2), coluna A = UF; "SEM ELEIÇÃO", "INEXISTENTE", "TERRITORIO FEDERAL…" e "PERTENCIA A…" (células mescladas valem
para todas as colunas da mescla) = sem eleição.
Saída: src/lib/semEleicao.ts ({"ano-turno": [ufs]}). Uso: python3 scripts/extrair/sem-eleicao.py
"""
import json, re
import openpyxl

ws = openpyxl.load_workbook('data/acervo/Mapas de Governador.xlsx').active
anos = {}
for c in range(2, ws.max_column + 1):
    v = ws.cell(1, c).value
    if isinstance(v, str) and v.startswith('='):
        ref = re.match(r'=([A-Z]+)1\+(\d+)', v)
        col = openpyxl.utils.column_index_from_string(ref.group(1))
        v = anos[col][0] + int(ref.group(2)); anos[c] = (v, 1)
    elif isinstance(v, (int, float)): anos[c] = (int(v), 1)
    else:
        m = re.match(r'(\d{4})\s*(\d)T', str(v)); anos[c] = (int(m.group(1)), int(m.group(2)))
valor = {}
for r in ws.merged_cells.ranges:
    for row in range(r.min_row, r.max_row + 1):
        for col in range(r.min_col, r.max_col + 1): valor[(row, col)] = ws.cell(r.min_row, r.min_col).value
SEM = re.compile(r'SEM ELEI|INEXISTENTE|TERRIT|PERTENCIA', re.I)
saida = {}
for row in range(2, ws.max_row + 1):
    uf = ws.cell(row, 1).value
    if not uf or len(str(uf)) != 2: continue
    for col, (ano, turno) in anos.items():
        v = valor.get((row, col), ws.cell(row, col).value)
        if v and SEM.search(str(v)): saida.setdefault(f'{ano}-{turno}', []).append(str(uf).lower())
with open('src/lib/semEleicao.ts', 'w', encoding='utf8') as f:
    f.write('// gerado por scripts/extrair/sem-eleicao.py (planilha "Mapas de Governador" do acervo): estados sem eleição para\n'
            '// Governador em cada ano e turno ("ano-turno"); no mapa do Brasil ficam em preto\n')
    f.write('export const SEM_ELEICAO_GOVERNADOR: Record<string, string[]> = ' + json.dumps(saida, ensure_ascii=False) + ';\n')
print({k: len(v) for k, v in saida.items()})
