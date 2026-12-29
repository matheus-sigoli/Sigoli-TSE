#!/usr/bin/env python3
"""
Cobertura dos mapas para o painel administrativo (ADR 0122, artefato interno): por ano, cargo, turno e UF, quantos
municípios do mapa daquele ano têm votos, quantos são parciais (só % ou só o vencedor, ADR 0121), se há zonas,
bairros e locais, se o estado só tem o total, e a situação (completo, parcial, só o total).
Grava admin/cobertura.csv (fora do git).
Uso: python3 scripts/cobertura.py
"""
import csv, glob, json, os, re
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(RAIZ, 'public/data')
G = os.path.join(RAIZ, 'public/geo')
_malhas = {}
def no_mapa(ano, uf):
    """municípios no mapa do estado naquele ano (a malha do ano, se o ano tem fusões; senão a de 2026)"""
    k = (ano, uf)
    if k in _malhas: return _malhas[k]
    tro = []
    p = os.path.join(G, str(ano), 'malhas.json')
    if os.path.exists(p):
        try: tro = json.load(open(p))
        except Exception: tro = []
    arq = os.path.join(G, str(ano), 'uf', f'{uf}.json') if f'uf/{uf}.json' in tro else os.path.join(G, 'uf', f'{uf}.json')
    n = 0
    if os.path.exists(arq):
        t = json.load(open(arq)); o = t['objects'].get('municipios') or list(t['objects'].values())[0]
        n = sum(1 for g in o['geometries'] if str(g.get('id')) not in ('4300001', '4300002'))
    _malhas[k] = n
    return n
UF_COD = {}
for m in json.load(open(os.path.join(D, '2026', 'municipios.json'))):
    if m.get('uf') and m['uf'] != 'zz': UF_COD[str(m['ibge'])[:2]] = m['uf']
_cid = {}
def cidades(base, uf):
    if base not in _cid:
        c = {}
        pasta = os.path.join(base, 'cidade')
        if os.path.isdir(pasta):
            for n in os.listdir(pasta): u = UF_COD.get(n[:2]); c[u] = c.get(u, 0) + 1
        _cid[base] = c
    return _cid[base].get(uf, 0)
linhas = []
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
    so_total = int(not mun and any((d.get('total') or {}).get('c') or [0]))
    mapa = no_mapa(int(ano), uf) if uf not in ('gb',) else 1
    # 2º turno: só onde houve, então qualquer município com votos é o mapa inteiro daquele turno
    sit = 'só o total' if so_total else 'completo' if votos and (turno == '2' or votos >= mapa * 0.98) else 'parcial' if votos + parc else 'sem dados'
    linhas.append({'ano': int(ano), 'cargo': cargo, 'turno': int(turno), 'uf': uf, 'situacao': sit, 'municipios_no_mapa': mapa,
                   'municipios_com_votos': votos, 'municipios_parciais': parc, 'zonas': int(tem('zonas-cidade') or tem('zonas')),
                   'bairros': int(tem('bairros')), 'locais': int(tem('locais')), 'so_total': so_total,
                   'cidades_detalhadas': cidades(base, uf)})
os.makedirs(os.path.join(RAIZ, 'admin'), exist_ok=True)
with open(os.path.join(RAIZ, 'admin/cobertura.csv'), 'w', newline='', encoding='utf-8') as fo:
    w = csv.DictWriter(fo, fieldnames=list(linhas[0].keys())); w.writeheader(); w.writerows(linhas)
print(len(linhas), 'linhas em admin/cobertura.csv')
