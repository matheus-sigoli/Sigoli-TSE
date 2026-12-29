#!/usr/bin/env python3
"""Sigoli.TSE — arquivos do painel administrativo (artefato interno, ADR 0122): junta a cobertura dos mapas
(scripts/cobertura.py), a auditoria dos locais (scripts/auditar-locais.py, ADR 0124) e os municípios sem eleição
(data/sem-eleicao-municipal.csv, ADR 0125) em admin/*.csv, com o nome de cada cidade. Fora do git.
Uso: python3 scripts/cobertura.py && python3 scripts/auditar-locais.py && python3 scripts/painel-admin.py
"""
import csv, json, os
nomes = {str(m['ibge']): m['nome'].title() for m in json.load(open('public/data/2026/municipios.json')) if m.get('uf') != 'zz'}
os.makedirs('admin', exist_ok=True)
def copiar(origem, destino, extra=None, sep=';'):
    if not os.path.exists(origem): print('sem', origem); return
    with open(origem, encoding='utf-8') as f: r = list(csv.DictReader(f, delimiter=sep))
    if extra: r = [extra(x) for x in r]
    with open(destino, 'w', newline='', encoding='utf-8') as f:
        if not r: f.write(''); return
        w = csv.DictWriter(f, fieldnames=list(r[0].keys())); w.writeheader(); w.writerows(r)
    print(len(r), 'linhas em', destino)
def comNome(x):
    y = {'ano': x['ano'], 'cargo': x['cargo'], 'turno': x['turno'], 'uf': x['uf'], 'cidade': nomes.get(x['ibge'], x['ibge'])}
    y.update({k: v for k, v in x.items() if k not in y})
    return y
copiar('data/auditoria-locais.csv', 'admin/locais.csv', comNome)
copiar('data/auditoria-locais-resumo.csv', 'admin/locais-resumo.csv')
copiar('data/sem-eleicao-municipal.csv', 'admin/sem-eleicao.csv')
