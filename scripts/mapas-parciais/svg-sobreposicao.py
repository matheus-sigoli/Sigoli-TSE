"""
Mapa parcial a partir de um SVG do acervo, pela sobreposição das formas (ADR 0152; substitui o casamento pelos centros
do svg-vencedores.py, que trocava vizinhos: Santos × Santo André em 1945).

1. Lê as formas do SVG (todas as partes, com a cor) e a malha do ano (GeoJSON).
2. Alinha: primeiro pelos limites do país; depois casa centros (atribuição ótima) e ajusta um polinômio de grau 3
   (malha → SVG) com os pares bons, várias vezes — o polinômio absorve a projeção do mapa.
3. Cada município da malha vai para o SVG e fica com a cor da forma que mais o cobre (área da interseção); se a melhor
   forma cobre menos de 40% do município, não casa.

Uso: python3 svg-sobreposicao.py MAPA.svg MALHA.geojson SAIDA.json [MALHA-DO-SVG.geojson]
  MALHA-DO-SVG: a malha em que o SVG foi desenhado, se não for a do ano (1918 e 1926 desenhados na de 1930): o alinhamento
  é feito com ela e o resultado sai na malha do ano.
  SAIDA.json: {ibge: {"cor": "#rrggbb", "cobre": 0.93}}  (as cores viram candidatos em aplicar-cores.py)
"""
import json, re, sys
import numpy as np
from svgpathtools import Document
from scipy.optimize import linear_sum_assignment
from shapely.geometry import Polygon, MultiPolygon, shape
from shapely.ops import unary_union, transform
from shapely.strtree import STRtree
from shapely.validation import make_valid

svg, malha, saida = sys.argv[1:4]
malha_reg = sys.argv[4] if len(sys.argv) > 4 else malha
import os
POR_UF = os.environ.get('POR_UF') == '1'

def cor_de(el):
    while el is not None:
        m = re.search(r'fill:\s*(#[0-9a-fA-F]{6})', el.get('style') or '')
        c = (m.group(1) if m else el.get('fill') or '')
        if c.startswith('#') and len(c) == 7: return c.lower()
        el = el.getparent() if hasattr(el, 'getparent') else None
    return None

import unicodedata
from lxml import etree
UF = {'acre': 'ac', 'alagoas': 'al', 'amapa': 'ap', 'amazonas': 'am', 'bahia': 'ba', 'ceara': 'ce', 'distrito federal': 'df',
      'espirito santo': 'es', 'goias': 'go', 'maranhao': 'ma', 'mato grosso': 'mt', 'minas gerais': 'mg', 'para': 'pa',
      'paraiba': 'pb', 'parana': 'pr', 'pernambuco': 'pe', 'piaui': 'pi', 'rio de janeiro': 'rj', 'rio grande do norte': 'rn',
      'rio grande do sul': 'rs', 'guapore': 'ro', 'rondonia': 'ro', 'rio branco': 'rr', 'roraima': 'rr', 'santa catarina': 'sc',
      'sao paulo': 'sp', 'sergipe': 'se', 'guanabara': 'rj'}
sem_acento = lambda x: unicodedata.normalize('NFKD', x).encode('ascii', 'ignore').decode().lower().strip()
INK = '{http://www.inkscape.org/namespaces/inkscape}label'
uf_do_id = {}
for el in etree.parse(svg).iter('{http://www.w3.org/2000/svg}path'):
    a, u = el, None
    while a is not None and u is None:
        u = UF.get(sem_acento((a.get(INK) or '').replace('_', ' '))); a = a.getparent()
    uf_do_id[el.get('id')] = u
formas = []
for p in Document(svg).paths():
    partes = []
    for sub in p.continuous_subpaths():
        pts = [(z.real, z.imag) for seg in sub for z in (seg.point(t) for t in (0, 0.25, 0.5, 0.75))]
        if len(pts) >= 3:
            g = make_valid(Polygon(pts))
            if g.area > 0: partes.append(g)
    if not partes: continue
    g = unary_union(partes)
    c = (re.search(r'fill:\s*(#[0-9a-fA-F]{6})', p.element.get('style') or '') or [None, None])[1] or p.element.get('fill') or ''
    formas.append({'g': g, 'cor': c.lower() if c.startswith('#') else None, 'uf': uf_do_id.get(p.element.get('id'))})
print(f'{len(formas)} formas no SVG', file=sys.stderr)

def ler(arq):
    out = []
    for f in json.load(open(arq))['features']:
        g = make_valid(shape(f['geometry']))
        if g.area > 0: out.append({'id': str(f['id']), 'g': g, 'uf': (f.get('properties') or {}).get('uf')})
    return out
mun = ler(malha); reg = ler(malha_reg) if malha_reg != malha else mun
print(f'{len(mun)} municípios na malha ({len(reg)} na do alinhamento)', file=sys.stderr)

P = np.array([[f['g'].centroid.x, f['g'].centroid.y] for f in formas])
Q = np.array([[m['g'].centroid.x, m['g'].centroid.y] for m in reg])
um_a_um = abs(len(reg) - len(formas)) <= 0.02 * len(formas)
# 1) pelos limites (o y do SVG cresce para baixo)
# pelos limites da massa de terra principal (sem ilhas longe da costa, que um mapa tem e o outro não)
continente = lambda gs: max(getattr(u := unary_union([g.buffer(0.5 if gs is formas else 0.01) for g in gs]), 'geoms', [u]), key=lambda x: x.area).bounds
bs = continente([f['g'] for f in formas]); bm = continente([m['g'] for m in reg])
sx = (bs[2] - bs[0]) / (bm[2] - bm[0]); sy = (bs[3] - bs[1]) / (bm[3] - bm[1])
lin = lambda X: np.c_[bs[0] + (X[:, 0] - bm[0]) * sx, bs[1] + (bm[3] - X[:, 1]) * sy]

def base(X, grau=3):
    x, y = (X[:, 0] - bm[0]) / (bm[2] - bm[0]), (X[:, 1] - bm[1]) / (bm[3] - bm[1])
    return np.column_stack([x ** i * y ** j for i in range(grau + 1) for j in range(grau + 1 - i)])

# 1b) contorno do país (ICP): pontos da borda da massa principal, afim e depois grau 3 — vale mesmo com malhas diferentes
from scipy.spatial import cKDTree
def borda(gs, buf):
    u = unary_union([g.buffer(buf) for g in gs]); u = max(getattr(u, 'geoms', [u]), key=lambda x: x.area)
    L = u.exterior; return np.array([L.interpolate(t, normalized=True).coords[0] for t in np.linspace(0, 1, 4000, endpoint=False)])
Bs = borda([f['g'] for f in formas], 0.5); Bm = borda([m['g'] for m in reg], 0.01)
arv_b = cKDTree(Bs); Tb = lin(Bm)
for it in range(40):
    d, j = arv_b.query(Tb); bom = d <= np.quantile(d, 0.9)
    grau = 1 if it < 20 else 3
    cb, *_ = np.linalg.lstsq(base(Bm[bom], grau), Bs[j[bom]], rcond=None)
    Tb = base(Bm, grau) @ cb
print(f'  contorno: distância mediana {np.median(arv_b.query(Tb)[0]):.3f}', file=sys.stderr)
T = base(Q, 3) @ cb; coef = cb
for it in range(10 if um_a_um else 0):
    D = np.linalg.norm(T[:, None, :] - P[None, :, :], axis=2)
    if um_a_um: r, c = linear_sum_assignment(D)
    else:  # contagens diferentes: só os vizinhos mais próximos um do outro
        c0 = D.argmin(1); r0 = D.argmin(0); r = np.array([i for i in range(len(Q)) if r0[c0[i]] == i]); c = c0[r]
    d = D[r, c]; bom = d <= np.quantile(d, 0.75 if it < 5 else 0.85)
    grau = 1 if it < 2 else 3
    coef, *_ = np.linalg.lstsq(base(Q[r[bom]], grau), P[c[bom]], rcond=None)
    T = base(Q, grau) @ coef
    print(f'  volta {it}: distância mediana {np.median(d):.3f}', file=sys.stderr)

# mapa desenhado noutra malha, com os estados nos grupos (1945): afim por estado, com os vizinhos mais próximos
afim_uf = {}
if POR_UF and not um_a_um and sum(f['uf'] is not None for f in formas) > len(formas) / 2:
    for u in sorted({f['uf'] for f in formas if f['uf']}):
        iF = [k for k, f in enumerate(formas) if f['uf'] == u]; iM = [k for k, m in enumerate(reg) if m['uf'] == u]
        if len(iF) < 4 or len(iM) < 4: continue
        Pu, Qu, Tu = P[iF], Q[iM], T[iM]; M = None
        for it in range(8):
            D = np.linalg.norm(Tu[:, None, :] - Pu[None, :, :], axis=2)
            c0 = D.argmin(1); r0 = D.argmin(0); r = np.array([i for i in range(len(Qu)) if r0[c0[i]] == i])
            if len(r) < 4: break
            c = c0[r]; d = D[r, c]; bom = d <= np.quantile(d, 0.8)
            M, *_ = np.linalg.lstsq(np.c_[Qu[r[bom]], np.ones(bom.sum())], Pu[c[bom]], rcond=None)
            Tu = np.c_[Qu, np.ones(len(Qu))] @ M
        if M is not None: afim_uf[u] = M
    print(f'  afim por estado: {len(afim_uf)} estados', file=sys.stderr)

def para_svg(x, y, z=None):
    X = np.column_stack([np.atleast_1d(x), np.atleast_1d(y)])
    Y = base(X, 3) @ coef
    return Y[:, 0], Y[:, 1]

arvore = STRtree([f['g'] for f in formas])
res = {}
for m in mun:
    M = afim_uf.get(m['uf'])
    g = transform((lambda x, y, z=None: tuple((np.c_[np.atleast_1d(x), np.atleast_1d(y), np.ones(np.size(x))] @ M).T)) if M is not None else para_svg, m['g'])
    if not g.is_valid: g = make_valid(g)
    m['gs'] = g
    melhor, a = None, 0
    for k in arvore.query(g):
        inter = g.intersection(formas[k]['g']).area
        if inter > a: melhor, a = k, inter
    if melhor is not None and g.area and a / g.area >= 0.4:
        res[m['id']] = {'cor': formas[melhor]['cor'], 'cobre': round(a / g.area, 3)}
print(f'{len(res)} municípios casados', file=sys.stderr)
json.dump(res, open(saida, 'w'), sort_keys=True)
if len(sys.argv) > 5:  # imagem de conferência: formas do SVG (cinza) e municípios alinhados (vermelho) num recorte
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    x0, y0, x1, y1 = map(float, sys.argv[5].split(','))
    fig, ax = plt.subplots(figsize=(10, 10))
    for f in formas:
        for q in getattr(f['g'], 'geoms', [f['g']]):
            if q.geom_type == 'Polygon': ax.fill(*q.exterior.xy, color=f['cor'] or '#eee', ec='k', lw=0.3)
    for m in mun:
        g = m['gs']
        for q in getattr(g, 'geoms', [g]):
            if q.geom_type == 'Polygon': ax.plot(*q.exterior.xy, color='red', lw=0.6)
    ax.set_xlim(x0, x1); ax.set_ylim(y1, y0); ax.set_aspect('equal'); fig.savefig(saida + '.png', dpi=90)
