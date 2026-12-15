#!/usr/bin/env python3
"""
Uruguai (ADR 0043): casa as séries dos resultados (por CRV) com os polígonos da camada "Series Electorales" da Corte
Electoral (dez/2024) e regrava o nível n3 dos arquivos de 2014–2024 por unidade do mapa.

- Uma CRV pode receber duas séries ("PBB PBC"): as duas ficam na mesma unidade.
- A camada desenha um polígono por série ou por grupo de séries contíguas, com o nome da primeira (em Montevidéu, "AAA"
  cobre AAA, AAB, ABA e ABB): série sem polígono próprio vai para o polígono de nome imediatamente anterior no mesmo
  departamento.
- Séries "?ZZ" (eleitores sem série fixa no departamento) não têm lugar no mapa: ficam só no total do departamento.
Unidade = departamento + nome do primeiro polígono dela. Grava a correspondência em SAIDA/unidades.json (para malha.mjs).
Uso: python3 scripts/uruguai/series.py SERIES.geojson SAIDA
"""
import bisect, collections, json, os, sys, unicodedata, re

GEO, SAIDA = sys.argv[1:3]
DADOS = 'public/data/uy/presidente'
ELEICOES = ['2024', '2024-2v', '2019', '2019-2v', '2014', '2014-2v']
norm = lambda s: re.sub(r'[^a-z]', '', unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower())
DEP = {'montevideo': 'MO', 'canelones': 'CA', 'maldonado': 'MA', 'rocha': 'RO', 'treintaytres': 'TT', 'cerrolargo': 'CL',
       'rivera': 'RV', 'artigas': 'AR', 'salto': 'SA', 'paysandu': 'PA', 'rionegro': 'RN', 'soriano': 'SO', 'colonia': 'CO',
       'sanjose': 'SJ', 'flores': 'FS', 'florida': 'FD', 'lavalleja': 'LA', 'durazno': 'DU', 'tacuarembo': 'TA'}
g = json.load(open(GEO))
poligonos = {}  # série do polígono → departamento
for f in g['features']:
    poligonos[f['properties']['serie']] = DEP[norm(f['properties']['depto'])]
par = {}
def raiz(x):
    par.setdefault(x, x)
    while par[x] != x: par[x] = par[par[x]]; x = par[x]
    return x
def unir(a, b): par[raiz(a)] = raiz(b)
arqs = {s: json.load(open(f'{DADOS}/{s}.json')) for s in ELEICOES}
dep_da_serie = {}
for a in arqs.values():
    for k in a['n3']:
        ss = k[2:].split()
        for s in ss: raiz(s); dep_da_serie[s] = k[:2]
        for s in ss[1:]: unir(ss[0], s)
for s in poligonos: raiz(s)
comp = collections.defaultdict(set)
for x in list(par): comp[raiz(x)].add(x)
ordem = collections.defaultdict(list)  # departamento → nomes de polígonos em ordem
for s, d in poligonos.items(): ordem[d].append(s)
for d in ordem: ordem[d].sort()
unidade_da_serie = {}
for c in comp.values():
    if any(s.endswith('ZZ') for s in c): continue
    polys = sorted(c & set(poligonos))
    if not polys:
        s0 = min(c); d = dep_da_serie.get(s0) or poligonos.get(s0)
        lista = ordem.get(d, [])
        i = bisect.bisect_right(lista, s0) - 1
        if i < 0: continue
        polys = [lista[i]]
    for s in c: unidade_da_serie[s] = polys
# polígonos que caem em mais de uma unidade (cadeias): junta tudo numa unidade só
par2 = {}
def r2(x):
    par2.setdefault(x, x)
    while par2[x] != x: par2[x] = par2[par2[x]]; x = par2[x]
    return x
for ps in unidade_da_serie.values():
    for p in ps[1:]: par2[r2(ps[0])] = r2(p)
for p in poligonos: r2(p)
grupo = collections.defaultdict(list)
for p in poligonos: grupo[r2(p)].append(p)
uid_do_poligono = {}
for ps in grupo.values():
    ps.sort(); uid = poligonos[ps[0]] + ps[0]
    for p in ps: uid_do_poligono[p] = uid
uid_da_serie = {s: uid_do_poligono[ps[0]] for s, ps in unidade_da_serie.items()}
membros = collections.defaultdict(set)
for s, u in uid_da_serie.items(): membros[u].add(s)
for p, u in uid_do_poligono.items(): membros[u].add(p)
nome = {u: 'Série ' + ms[0] if len(ms) == 1 else f'Séries {ms[0]}–{ms[-1]}' for u, ms in ((u, sorted(m)) for u, m in membros.items())}
os.makedirs(SAIDA, exist_ok=True)
json.dump({'poligono': uid_do_poligono, 'nome': nome}, open(f'{SAIDA}/unidades.json', 'w'), ensure_ascii=False)
for slug, a in arqs.items():
    n = len(a['cands'])
    novo = collections.defaultdict(lambda: [0] * (4 + n))
    fora = 0; tot = 0
    for k, lin in a['n3'].items():
        tot += lin[1]
        u = uid_da_serie.get(k[2:].split()[0])
        if not u: fora += lin[1]; continue
        for i, x in enumerate(lin): novo[u][i] += x
    a['n3'] = dict(novo); a['nomes'] = {u: nome[u] for u in novo}
    json.dump(a, open(f'{DADOS}/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(slug, len(novo), 'unidades;', f'fora do mapa {100 * fora / tot:.2f}% dos votos')
print(len(set(uid_do_poligono.values())), 'unidades no mapa;', len(poligonos), 'polígonos')
