#!/usr/bin/env python3
"""
República Velha (1889–1930, ADR 0098): quais UFs têm página em cada ano e cargo — as que têm arquivo em
public/data/{ano}/{cargo}/1/{uf}.json (resultado por município ou só o total do estado). Grava
src/lib/republica-velha-paginas.json ({"ano/cargo": [ufs]}), lido por src/lib/anos.ts (temPaginaUf): o site gera só essas
páginas (o Worker do site tem limite de 20 mil arquivos) e não manda o usuário para estado sem eleição.
Rodar depois do pipeline dos anos (tre.py/oficial.py/...). Uso: python3 scripts/republica-velha-paginas.py
"""
import glob, json, os

out = {}
for d in sorted(glob.glob('public/data/1[89][0-9][0-9]/*/1')):
    ano, cargo = int(d.split('/')[2]), d.split('/')[3]
    if not 1889 <= ano <= 1930: continue
    ufs = sorted(os.path.basename(f)[:2] for f in glob.glob(f'{d}/[a-z][a-z].json') if os.path.basename(f) not in ('br.json', 'zz.json'))
    if ufs: out[f'{ano}/{cargo}'] = ufs
json.dump(out, open('src/lib/republica-velha-paginas.json', 'w', encoding='utf8'), ensure_ascii=False, indent=0, sort_keys=True)
print(len(out), 'ano/cargo,', sum(len(v) for v in out.values()), 'páginas de UF')
