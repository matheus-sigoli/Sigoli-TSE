#!/usr/bin/env python3
"""
Correções de nome e partido de candidatos com fonte (data/correcoes-candidatos.csv: ano, uf, cargo, nome, novo_nome,
novo_partido, fonte). Diferente de partidos-candidatos.py (que só preenche partido vazio), troca o que já existe.
Aplica em todos os arquivos do cargo no ano (estado, zonas, cidade, br.json, estados.json). Depois: resumo-br.mjs e juntos.py.
Uso: python3 scripts/correcoes-candidatos.py
"""
import csv, glob, json, os
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
n = 0
for r in csv.DictReader(open(os.path.join(RAIZ, 'data/correcoes-candidatos.csv'), encoding='utf8')):
    for f in glob.glob(os.path.join(RAIZ, f"public/data/{r['ano']}/{r['cargo']}/**/*.json"), recursive=True):
        base = os.path.basename(f)[:-5]
        estado = base == r['uf'] or f'/zonas-cidade/{r["uf"]}.json' in f or '/cidade/' in f
        a = json.load(open(f, encoding='utf8'))
        mudou = False
        def troca(o, uf_ok):
            global mudou
            if isinstance(o, dict):
                ok = uf_ok or o.get('uf') == r['uf']
                if ok and o.get('nome') == r['nome']:
                    if r['novo_nome']: o['nome'] = r['novo_nome']; mudou = True
                    if r['novo_partido'] and o.get('partido') != r['novo_partido']: o['partido'] = r['novo_partido']; mudou = True
                for k, v in o.items():
                    troca(v, ok or (k == r['uf']))
            elif isinstance(o, list):
                for v in o: troca(v, uf_ok)
        troca(a, estado)
        if mudou:
            json.dump(a, open(f, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); n += 1; print(' ', os.path.relpath(f, RAIZ))
print(n, 'arquivos')
