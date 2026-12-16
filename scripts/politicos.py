#!/usr/bin/env python3
"""Supositório eleitoral (ADR 0044): lista de políticos reais para sugerir nomes ao incluir um candidato — todos os
candidatos a Presidente, Governador e Senador dos arquivos do site (1º turno), com o partido e o cargo/ano mais recente.
Saída: public/data/politicos.json = [[nome, partido, "Cargo ano"], ...]. Uso: python3 scripts/politicos.py"""
import glob, json, os
nomes = {}
def titulo(s):
    t = s.strip().title()
    for p in (' Da ', ' De ', ' Do ', ' Dos ', ' Das ', ' E '): t = t.replace(p, p.lower())
    return t
for a in sorted((int(x) for x in os.listdir('public/data') if x.isdigit()), reverse=True):
    for cargo in ('presidente', 'governador', 'senador'):
        for f in glob.glob(f'public/data/{a}/{cargo}/1/*.json'):
            try: d = json.load(open(f))
            except Exception: continue
            for c in d.get('cands', []):
                k = c.get('nome', '').strip().upper()
                if k and k not in nomes: nomes[k] = [titulo(c['nome']), c.get('partido', ''), f'{cargo.title()} {a}']
json.dump(sorted(nomes.values()), open('public/data/politicos.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(nomes), 'políticos')
