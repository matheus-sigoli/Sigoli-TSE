#!/usr/bin/env python3
"""
Municípios do DataCross que não existem na malha do ano do site (criados pouco antes da eleição, que a malha histórica
ainda não tem) — ADR 0108. Cada um vai para o município da malha que contém o seu ponto central (camadas mh* do
DataCross): os votos somam no de origem, como o site faz com os municípios criados depois (ADR 0015).
Uso: python3 scripts/datacross-dobrar.py data/tre/1962/pr-senador-datacross.csv [...]
"""
import csv, glob, importlib.util, json, os, sys
from collections import defaultdict
from shapely.geometry import Point
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from datacross_base import D
from malha_svg import feicoes

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('dz', os.path.join(RAIZ, 'scripts/datacross-zonas.py'))
dz = importlib.util.module_from_spec(spec); spec.loader.exec_module(dz)
PONTO = {}
for f in sorted(glob.glob(os.path.join(D, 'v___u.mh*.json'))):
    u = json.load(open(f))
    for i, x, y in zip(u['id'], u['x'], u['y']):
        PONTO.setdefault(str(i), (x, y))
for arq in sys.argv[1:]:
    ano, uf = int(arq.split('/')[-2]), os.path.basename(arq)[:2]
    munis = feicoes(json.load(open(dz.arquivo_malha(ano, uf))), 'municipios')
    linhas = list(csv.reader(open(arq, encoding='utf8'), delimiter=';'))
    troca, sem = {}, set()
    for r in linhas[1:]:
        ib = r[2]
        if ib in munis or ib in troca or ib in sem:
            continue
        p = PONTO.get(ib)
        alvo = next((k for k, (g, _) in munis.items() if p and g.contains(Point(p))), None) if p else None
        (troca.__setitem__(ib, alvo) if alvo else sem.add(ib))
    if not troca:
        continue
    soma = defaultdict(int)
    ordem = []
    for r in linhas[1:]:
        r[2] = troca.get(r[2], r[2])
        k = tuple(r[:6]) + (r[7] if len(r) > 7 else '',)
        if k not in soma:
            ordem.append(k)
        soma[k] += int(r[6])
    with open(arq, 'w', encoding='utf8', newline='') as fh:
        w = csv.writer(fh, delimiter=';')
        w.writerow(linhas[0])
        for k in ordem:
            w.writerow(list(k[:6]) + [soma[k]] + ([k[6]] if len(linhas[0]) > 7 else []))
    print(f'{arq}: {len(troca)} municípios dobrados na origem{f", {len(sem)} sem lugar na malha" if sem else ""}')
