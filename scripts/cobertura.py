#!/usr/bin/env python3
"""
Cobertura dos mapas para o painel administrativo (ADR 0122): por ano, cargo, turno e UF, quantos municípios têm votos,
quantos são parciais (só % ou só o vencedor, ADR 0121), se há zonas, bairros e locais, e se o estado só tem o total.
Grava admin/cobertura.json (não vai para o site público; vai com o Worker do painel).
Uso: python3 scripts/cobertura.py
"""
import glob, json, os, re
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(RAIZ, 'public/data')
saida = {'gerado': None, 'e': []}
for f in sorted(glob.glob(os.path.join(D, '*/*/*/*.json'))):
    rel = os.path.relpath(f, D).split('/')
    if len(rel) != 4: continue
    ano, cargo, turno, arq = rel
    if not re.fullmatch(r'\d{4}', ano) or not re.fullmatch(r'[a-z]{2}\.json', arq) or arq in ('br.json', 'zz.json'): continue
    uf = arq[:2]
    try: d = json.load(open(f, encoding='utf8'))
    except Exception: continue
    if not isinstance(d, dict) or 'mun' not in d: continue
    mun = d['mun']
    votos = sum(1 for r in mun.values() if not r.get('q'))
    parc = sum(1 for r in mun.values() if r.get('q'))
    base = os.path.join(D, ano, cargo, turno)
    tem = lambda n: os.path.exists(os.path.join(base, n, f'{uf}.json'))
    saida['e'].append([int(ano), cargo, int(turno), uf, votos, parc, int(tem('zonas-cidade') or tem('zonas')), int(tem('bairros')), int(tem('locais')),
                       int(not mun and any((d.get('total') or {}).get('c') or [0])), len(os.listdir(os.path.join(base, 'cidade'))) if os.path.isdir(os.path.join(base, 'cidade')) else 0])
import datetime
saida['gerado'] = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='minutes')
saida['campos'] = ['ano', 'cargo', 'turno', 'uf', 'municipios_com_votos', 'municipios_parciais', 'zonas', 'bairros', 'locais', 'so_total', 'cidades_detalhadas']
os.makedirs(os.path.join(RAIZ, 'admin'), exist_ok=True)
json.dump(saida, open(os.path.join(RAIZ, 'admin/cobertura.json'), 'w'), separators=(',', ':'))
print(len(saida['e']), 'linhas', os.path.getsize(os.path.join(RAIZ, 'admin/cobertura.json')) // 1024, 'KB')
