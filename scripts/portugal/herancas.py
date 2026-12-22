"""Portugal (ADR 0070): freguesias criadas depois de uma eleição (Ilha, em Santana, 1989; Jardim da Serra, em Câmara de Lobos,
1996; Parque das Nações, 2012…) não têm resultado próprio nela e ficavam cinzentas no mapa. A área delas era da freguesia vizinha
do mesmo concelho; a herdeira é a vizinha (com resultado nesta eleição) com a maior divisa em comum, e o mapa pinta a nova com o
resultado dela. Grava `herda` {nova: herdeira} em cada public/data/pt/*/*.json.
Uso: python3 scripts/portugal/herancas.py"""
import json, glob, collections

def arcos(caop):
    """{id da freguesia: {arco: comprimento}} das malhas de public/geo/pt/{caop}/*.json"""
    r = {}
    for f in glob.glob(f'public/geo/pt/{caop}/*.json'):
        if f.endswith('portugal.json'): continue
        t = json.load(open(f)); ob = t['objects'].get('freguesias')
        if not ob: continue
        comp = [len(a) for a in t['arcs']]
        for g in ob['geometries']:
            c = collections.Counter()
            def anda(x):
                if isinstance(x, int): c[(f, x if x >= 0 else ~x)] += comp[x if x >= 0 else ~x]
                else:
                    for y in x: anda(y)
            anda(g.get('arcs', []))
            r[g['id']] = c
    return r

cache = {}
for f in sorted(glob.glob('public/data/pt/*/*.json')):
    d = json.load(open(f))
    caop = d.get('caop', '2024')
    if caop not in cache: cache[caop] = arcos(caop)
    A = cache[caop]
    # linha zerada = a freguesia ainda não existia nesta eleição
    for i in [k for k, v in d['freg'].items() if not v[0] and not v[1]]: del d['freg'][i]
    herda = {}
    for i in A:
        if i in d['freg']: continue
        viz = [(sum(v for k, v in A[i].items() if k in A[j]), j) for j in A if j != i and j[:4] == i[:4] and j in d['freg']]
        viz = [x for x in viz if x[0] > 0]
        if viz: herda[i] = max(viz)[1]
    if herda: d['herda'] = herda
    else: d.pop('herda', None)
    json.dump(d, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f, len(herda), list(herda.items())[:4])
