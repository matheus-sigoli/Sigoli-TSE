#!/usr/bin/env python3
"""
Vices que o TSE não traz (Governador 1982–1990; chapas de 1994–2010 sem ligação no cadastro), da pesquisa do Matheus
(data/vices-manuais.csv: ano, uf, cargo, candidato, partido, vice, partido_vice, fonte; ADR 0137). Aplica em todos os
níveis do ano e cargo (estado, Brasil, zonas, bairros, locais) ao candidato de mesmo nome no arquivo da UF; só onde o
candidato ainda não tem vice.

Uso: python3 scripts/vices-manuais.py
"""
import csv, glob, json, os, unicodedata
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sa = lambda s: unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().upper().strip()
regras = {}
for r in csv.DictReader(open(os.path.join(RAIZ, 'data/vices-manuais.csv'), encoding='utf8')):
    regras.setdefault((r['ano'], r['cargo']), {})[(r['uf'], sa(r['candidato']))] = {'tipo': 'v', 'nome': r['vice'], 'partido': r['partido_vice']}
tot = 0
for (ano, cargo), rs in sorted(regras.items()):
    achados = set()
    for f in glob.glob(os.path.join(RAIZ, f'public/data/{ano}/{cargo}/*/**/*.json'), recursive=True):
        try: d = json.load(open(f, encoding='utf8'))
        except Exception: continue
        if not isinstance(d, dict) or not isinstance(d.get('cands'), list): continue
        uf = (d.get('abr') or os.path.basename(f)[:-5]).lower()
        mud = False
        for c in d['cands']:
            v = rs.get((uf, sa(c.get('nome'))))
            if not v: continue
            achados.add((uf, sa(c.get('nome'))))
            if not c.get('vices'): c['vices'] = [v]; mud = True
        if mud: json.dump(d, open(f, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    falta = [k for k in rs if k not in achados]
    tot += len(achados)
    print(f'{ano} {cargo}: {len(achados)} de {len(rs)} vices postos' + (f'; sem par: {falta}' if falta else ''))
print(tot, 'no total')
