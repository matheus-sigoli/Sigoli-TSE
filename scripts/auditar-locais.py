#!/usr/bin/env python3
"""Sigoli.TSE — auditoria dos locais de votação (ADR 0124): em cada ano, cargo, turno e cidade, quantos locais do cadastro
(public/geo/{ano}/locais) ficaram sem resultado e quantos resultados caíram em locais que o cadastro não tem, e os locais
"inchados" (mais votos do que eleitores no cadastro: votos de outros locais somados num só, como o 2º turno de Curitiba
em 2016). Grava data/auditoria-locais.csv (uma linha por cidade com problema) e data/auditoria-locais-resumo.csv e imprime o resumo por ano.

Uso: python3 scripts/auditar-locais.py [ano ...]
"""
import csv, glob, json, os, re, sys
from collections import defaultdict

ANOS = [int(a) for a in sys.argv[1:]] or list(range(1994, 2027, 2))
LIMITE_SEM = 0.10      # mais de 10% dos locais do cadastro sem resultado
INCHADO = 1.5          # comparecimento acima de 1,5x o eleitorado do cadastro
LOCAL = re.compile(r'^\d{5}-\d+-\d+$')  # id de local: município TSE, zona e número (os bairros são outra coisa)

def geo_locais(ano, uf):
    p = f'public/geo/locais/{uf}.json' if ano == 2026 else f'public/geo/{ano}/locais/{uf}.json'
    if not os.path.exists(p): return None
    g = json.load(open(p)); ci = {n: i for i, n in enumerate(g['campos'])}
    por = defaultdict(dict)
    for r in g['l']:
        por[str(r[ci['ibge']])][str(r[ci['id']])] = r[ci['eleitorado']] or 0
    return por

linhas = []
for ano in ANOS:
    base = f'public/data/{ano}'
    if not os.path.isdir(base): continue
    cache = {}
    resumo = defaultdict(int)
    def geo(uf):
        if uf not in cache: cache[uf] = geo_locais(ano, uf)
        return cache[uf]
    # municipais: um arquivo por cidade (zonas, bairros e locais juntos)
    for p in glob.glob(f'{base}/*/*/cidade/*.json'):
        cargo, turno = p.split('/')[3], p.split('/')[4]
        if cargo == 'vereador': continue  # mesmas seções do prefeito
        d = json.load(open(p)); ibge = os.path.basename(p)[:-5]
        res = {k: v for k, v in d['mun'].items() if LOCAL.match(k)}
        if not res: continue
        g = geo(d.get('uf', ''))
        if g is None: continue
        cad = g.get(ibge, {})
        linhas.append((ano, cargo, turno, d.get('uf', ''), ibge, cad, res))
    # gerais: um arquivo por UF
    for p in glob.glob(f'{base}/*/*/locais/*.json'):
        cargo, turno, uf = p.split('/')[3], p.split('/')[4], os.path.basename(p)[:-5]
        if cargo not in ('presidente', 'governador', 'prefeito'): continue
        d = json.load(open(p)); g = geo(uf)
        if g is None: continue
        por = defaultdict(dict)
        for k, v in d['mun'].items():
            if LOCAL.match(k): por[k.split('-')[0]][k] = v
        # o id do local começa pelo código TSE do município; o cadastro está por IBGE: casa pelo prefixo dos ids
        tse_ibge = {}
        for ib, locs in g.items():
            for i in locs: tse_ibge.setdefault(i.split('-')[0], ib)
        for tse, res in por.items():
            ib = tse_ibge.get(tse)
            # só os locais do cadastro com o mesmo código TSE: uma cidade IBGE pode ter dois (distrito emancipado depois)
            if ib: linhas.append((ano, cargo, turno, uf, ib, {i: e for i, e in g.get(ib, {}).items() if i.split('-')[0] == tse}, res))

out = []
porAno = defaultdict(lambda: defaultdict(int))
for ano, cargo, turno, uf, ibge, cad, res in linhas:
    sem = [i for i in cad if i not in res]
    fora = [i for i in res if i not in cad]
    inch = [i for i, v in res.items() if cad.get(i) and v['t'][1] > INCHADO * cad[i] + 50]
    k = porAno[(ano, cargo, turno)]
    k['cidades'] += 1
    if not cad: continue
    frac = len(sem) / len(cad)
    if frac > LIMITE_SEM or inch or fora:
        k['com_problema'] += 1
        out.append({'ano': ano, 'cargo': cargo, 'turno': turno, 'uf': uf, 'ibge': ibge, 'locais_cadastro': len(cad),
                    'locais_resultado': len(res), 'sem_resultado': len(sem), 'pct_sem': round(100 * frac, 1),
                    'fora_do_cadastro': len(fora), 'inchados': len(inch),
                    'exemplos': ' '.join((sem[:3] + fora[:2] + inch[:2]))})
os.makedirs('data', exist_ok=True)
with open('data/auditoria-locais.csv', 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(out[0].keys()) if out else ['ano'], delimiter=';')
    w.writeheader(); w.writerows(sorted(out, key=lambda r: (r['ano'], r['cargo'], r['turno'], -r['pct_sem'])))
with open('data/auditoria-locais-resumo.csv', 'w', newline='') as f:
    w = csv.writer(f, delimiter=';'); w.writerow(['ano', 'cargo', 'turno', 'cidades', 'com_problema'])
    for (ano, cargo, turno), k in sorted(porAno.items()):
        w.writerow([ano, cargo, turno, k['cidades'], k['com_problema']])
        print(f'{ano} {cargo} {turno}º: {k["cidades"]} cidades, {k["com_problema"]} com problema')
print(f'{len(out)} linhas em data/auditoria-locais.csv')
