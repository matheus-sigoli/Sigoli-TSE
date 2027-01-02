"""
Tira Trindade e Martim Vaz (parte de Vitória, a 1.100 km da costa) dos desenhos (ADR 0150): o mapa do Espírito Santo
encolhia para caber as ilhas. Apaga de toda geometria (município, zona, estado, contorno) o polígono inteiro a leste de
34° O entre 17° e 23° S, e refaz a «bbox» da topologia sem os arcos de lá. Uso: python3 scripts/sem-trindade.py
"""
import glob, json
LESTE = -34
def pontos(t):
    tr = t.get('transform'); out = []
    for a in t['arcs']:
        x = y = 0; ps = []
        for p in a:
            if tr: x += p[0]; y += p[1]; ps.append((x * tr['scale'][0] + tr['translate'][0], y * tr['scale'][1] + tr['translate'][1]))
            else: ps.append((p[0], p[1]))
        out.append(ps)
    return out
ilha = lambda ps: ps and min(p[0] for p in ps) > LESTE and -23 < min(p[1] for p in ps) and max(p[1] for p in ps) < -17
n = 0
for f in glob.glob('public/geo/**/*.json', recursive=True):
    s = open(f).read()
    if '"Topology"' not in s[:200] and '"type":"Topology"' not in s: continue
    t = json.loads(s)
    if t.get('type') != 'Topology': continue
    A = pontos(t); mudou = False
    for o in t['objects'].values():
        for g in o.get('geometries', []):
            if g['type'] != 'MultiPolygon': continue
            fica = [poly for poly in g['arcs'] if not all(ilha(A[a if a >= 0 else ~a]) for a in poly[0])]
            if fica and len(fica) != len(g['arcs']): g['arcs'] = fica; mudou = True  # geometria só de ilha fica como está
            if len(fica) == 1: g['type'] = 'Polygon'; g['arcs'] = fica[0]
    if not mudou: continue
    if 'bbox' in t and any(not ilha(ps) for ps in A):
        xs = [p for ps in A if not ilha(ps) for p in ps]
        t['bbox'] = [min(p[0] for p in xs), min(p[1] for p in xs), max(p[0] for p in xs), max(p[1] for p in xs)]
    json.dump(t, open(f, 'w'), separators=(',', ':'))
    n += 1
print(n, 'desenhos sem Trindade e Martim Vaz')
