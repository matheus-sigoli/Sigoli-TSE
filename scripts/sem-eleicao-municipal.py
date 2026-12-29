#!/usr/bin/env python3
"""Sigoli.TSE — municípios sem eleição municipal (ADR 0125): lê data/sem-eleicao-municipal.csv (ano;uf;ibge;municipio;
situacao;motivo;fonte, pesquisado pelo agente pesquisador-eleitoral) e grava src/lib/semEleicaoMunicipal.ts, que o mapa
de Prefeito e Vereador usa para pintar de preto o município que não teve eleição naquele ano (e não "sem resultado").
Entram as situações sem_eleicao, nao_existia e eleicao_em_outra_data (votou noutro ano); falta_resultado e
nao_confirmado ficam fora (são lacunas do site, não ausência de eleição).

Uso: python3 scripts/sem-eleicao-municipal.py
"""
import csv, json
from collections import defaultdict

ENTRAM = {'sem_eleicao', 'nao_existia', 'eleicao_em_outra_data'}
por = defaultdict(dict)
fontes = defaultdict(dict)
with open('data/sem-eleicao-municipal.csv', encoding='utf-8') as f:
    for r in csv.DictReader(f, delimiter=';'):
        if r['situacao'].strip() not in ENTRAM: continue
        ib = r['ibge'].strip()
        if len(ib) != 7 or not ib.isdigit(): continue
        por[r['ano'].strip()][ib] = r['motivo'].strip()
# os motivos se repetem muito: uma lista de motivos e, por ano, município → índice do motivo
motivos = sorted({m for v in por.values() for m in v.values()})
idx = {m: i for i, m in enumerate(motivos)}
anos = {a: {ib: idx[m] for ib, m in sorted(v.items())} for a, v in sorted(por.items())}
with open('src/lib/semEleicaoMunicipal.ts', 'w', encoding='utf-8') as f:
    f.write('// gerado por scripts/sem-eleicao-municipal.py (data/sem-eleicao-municipal.csv, ADR 0125): por ano, os municípios que\n')
    f.write('// não tiveram eleição de Prefeito e Vereador, com o motivo; no mapa ficam em preto\n')
    f.write('const MOTIVOS: string[] = ' + json.dumps(motivos, ensure_ascii=False) + ';\n')
    f.write('const ANOS: Record<string, Record<string, number>> = ' + json.dumps(anos, ensure_ascii=False, separators=(',', ':')) + ';\n')
    f.write('/** município → motivo, dos que não tiveram eleição municipal no ano */\n')
    f.write('export const semEleicaoMunicipal = (ano: number): Record<string, string> | null => {\n')
    f.write('  const a = ANOS[String(ano)];\n  return a ? Object.fromEntries(Object.entries(a).map(([ib, i]) => [ib, MOTIVOS[i]])) : null;\n};\n')
print({a: len(v) for a, v in anos.items()}, len(motivos), 'motivos')
