#!/usr/bin/env python3
"""Põe o nome do candidato onde os dados só trazem a sigla do partido (fontes antigas com votos por partido ou sem o nome).
Os nomes vêm da Wikipédia em português (artigo «Eleições estaduais em <UF> em <ano>», coluna fonte de
data/nomes-candidatos.csv), ligados pelo partido na UF; num Senado com votos somados por partido (vários candidatos do mesmo
partido), o nome lista os candidatos do partido, eleitos primeiro. Só troca quem tem nome igual à sigla. Rodar de novo depois
de scripts/tre.py, resumo-br, estados e juntos (eles regravam os arquivos).
Uso: python3 scripts/nomes-candidatos.py"""
import csv, glob, json, os

def gravar(p, d):
    json.dump(d, open(p, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))

n = 0
for r in csv.DictReader(open('data/nomes-candidatos.csv', encoding='utf8'), delimiter=';'):
    base = f"public/data/{r['ano']}/{r['cargo']}/{r['turno']}"
    for p in [f"{base}/{r['uf']}.json", f"{base}/zonas-cidade/{r['uf']}.json"]:
        if not os.path.exists(p):
            continue
        d = json.load(open(p, encoding='utf8'))
        mud = False
        for c in d.get('cands', []):
            if c.get('partido') == r['partido'] and (c.get('nome') or '').strip() == r['partido']:
                c['nome'] = r['nome']; mud = True; n += 1
        if mud:
            gravar(p, d)
    for p in [f'{base}/br.json', f'{base}/estados.json']:
        if not os.path.exists(p):
            continue
        d = json.load(open(p, encoding='utf8'))
        mud = False
        for c in (d.get('eleitos') or {}).get(r['uf'], []):
            if c.get('partido') == r['partido'] and (c.get('nome') or '').strip() == r['partido']:
                c['nome'] = r['nome']; mud = True; n += 1
        if mud:
            gravar(p, d)
print(n, 'nomes trocados')
