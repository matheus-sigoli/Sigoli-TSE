"""
Mapa parcial a partir de um SVG do acervo (ADR 0131): cada município do SVG pintado com a cor-base do vencedor.

O SVG não traz o código do município, mas agrupa os municípios por estado (rótulo do grupo no Inkscape). Em cada estado,
alinha o SVG à malha do ano (afim, refeito até estabilizar) e casa forma e município um a um pela menor distância entre os
centros (atribuição ótima). Uma forma em cinza (ou de cor fora da lista) não dá vencedor.

Uso: python3 svg-vencedores.py MAPA.svg MALHA.geojson CORES.json SAIDA.json
  CORES.json: {"#cd0000": "PTB", "#004fa4": "PRCON:50", ...}  (cor do SVG → sigla; «:50» = faixa do degradê, 50% a 59%)
  SAIDA.json: {ibge: sigla}
"""
import json, re, sys, unicodedata
import numpy as np
from lxml import etree
from svgpathtools import Document
from scipy.optimize import linear_sum_assignment
from shapely.geometry import Polygon, shape
from shapely.validation import make_valid

svg, malha, cores_f, saida = sys.argv[1:5]
cores = {k.lower(): v for k, v in json.load(open(cores_f)).items()}
UF = {'acre': '12', 'alagoas': '27', 'amapa': '16', 'amazonas': '13', 'bahia': '29', 'ceara': '23', 'distrito federal': '53',
      'espirito santo': '32', 'goias': '52', 'maranhao': '21', 'mato grosso': '51', 'mato grosso do sul': '50', 'minas gerais': '31',
      'para': '15', 'paraiba': '25', 'parana': '41', 'pernambuco': '26', 'piaui': '22', 'rio de janeiro': '33', 'rio grande do norte': '24',
      'rio grande do sul': '43', 'rondonia': '11', 'guapore': '11', 'roraima': '14', 'rio branco': '14', 'santa catarina': '42',
      'sao paulo': '35', 'sergipe': '28', 'tocantins': '17', 'guanabara': '33', 'fernando de noronha': '26'}
# na malha antiga, códigos de hoje: o Mato Grosso de antes inclui o MS (50), Goiás inclui o TO (17); o Distrito Federal
# de antes de 1960 é a cidade do Rio (grupo próprio no SVG)
JUNTOS = {'50': '51', '17': '52'}
sem_acento = lambda s: unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower().strip()
INK = '{http://www.inkscape.org/namespaces/inkscape}label'

def uf_do(el):
    while el is not None:
        lb = el.get(INK) or el.get('id') or ''
        k = sem_acento(lb.replace('_', ' '))
        if k in UF: return UF[k]
        el = el.getparent()
    return None

# formas por estado: o caminho inteiro (com ilhas); o centro é o do maior pedaço
doc = Document(svg)
lx = etree.parse(svg)
por_id = {el.get('id'): el for el in lx.iter('{http://www.w3.org/2000/svg}path')}
formas = []
for path in doc.paths():
    el = path.element
    c = (re.search(r'fill:\s*(#[0-9a-fA-F]{6})', el.get('style') or '') or [None, None])[1]
    c = (c or el.get('fill') or '').lower()
    uf = uf_do(por_id.get(el.get('id')))
    maior = None
    for sub in path.continuous_subpaths():
        pts = [(z.real, z.imag) for seg in sub for z in (seg.point(0), seg.point(0.5))]
        if len(pts) < 3: continue
        pg = make_valid(Polygon(pts))
        if pg.area > 0 and (maior is None or pg.area > maior.area): maior = pg
    if maior is None: continue
    uf = uf or 'XX'
    formas.append({'uf': uf, 'cor': cores.get(c), 'pt': np.array([maior.centroid.x, maior.centroid.y]), 'area': maior.area})

g = json.load(open(malha))
mun = []
for f in g['features']:
    gm = shape(f['geometry'])
    maior = max(getattr(gm, 'geoms', [gm]), key=lambda p: p.area)
    mun.append({'id': str(f['id']), 'uf': JUNTOS.get(str(f['id'])[:2], str(f['id'])[:2]), 'pt': np.array([maior.centroid.x, maior.centroid.y])})

# SVG sem os estados nos grupos: o mapa inteiro de uma vez (com o ajuste local, abaixo)
if sum(f['uf'] == 'XX' for f in formas) > len(formas) / 2:
    for m in mun: m['uf'] = 'XX'
else:
    formas = [f for f in formas if f['uf'] != 'XX']

# antes de 1960 o Distrito Federal (a cidade do Rio) está na malha com o código do RJ
if not any(m['uf'] == '53' for m in mun):
    for f in formas:
        if f['uf'] == '53': f['uf'] = '33'

# alinhamento do país inteiro pelos centros de cada estado (média dos centros), depois por estado
ufs = sorted({f['uf'] for f in formas} & {m['uf'] for m in mun})
if ufs == ['XX']:
    # pelos limites (o y do SVG cresce para baixo)
    P = np.array([f['pt'] for f in formas]); Q = np.array([m['pt'] for m in mun])
    sx = (P[:, 0].max() - P[:, 0].min()) / (Q[:, 0].max() - Q[:, 0].min()); sy = (P[:, 1].max() - P[:, 1].min()) / (Q[:, 1].max() - Q[:, 1].min())
    M0 = np.array([[sx, 0], [0, -sy], [P[:, 0].min() - sx * Q[:, 0].min(), P[:, 1].min() + sy * Q[:, 1].max()]])
else:
    cs = np.array([np.mean([f['pt'] for f in formas if f['uf'] == u], axis=0) for u in ufs])
    cm = np.array([np.mean([m['pt'] for m in mun if m['uf'] == u], axis=0) for u in ufs])
    M0, *_ = np.linalg.lstsq(np.c_[cm, np.ones(len(cm))], cs, rcond=None)  # malha → SVG

res, relatorio = {}, []
for u in ufs:
    F = [f for f in formas if f['uf'] == u]; G = [m for m in mun if m['uf'] == u]
    P = np.array([f['pt'] for f in F]); Q = np.array([m['pt'] for m in G])
    M = M0
    for it in range(8):
        T = np.c_[Q, np.ones(len(Q))] @ M
        D = np.linalg.norm(T[:, None, :] - P[None, :, :], axis=2)
        r, c = linear_sum_assignment(D)
        # refaz o afim com os pares mais próximos (os 80% melhores)
        d = D[r, c]; bom = d <= np.quantile(d, 0.8)
        if bom.sum() >= 4:
            M, *_ = np.linalg.lstsq(np.c_[Q[r[bom]], np.ones(bom.sum())], P[c[bom]], rcond=None)
    T = np.c_[Q, np.ones(len(Q))] @ M
    if u == 'XX':
        # sem estados: ajuste local, cada município com o afim dos 30 pares bons mais próximos
        from scipy.spatial import cKDTree
        for it in range(5):
            D = np.linalg.norm(T[:, None, :] - P[None, :, :], axis=2)
            r, c = linear_sum_assignment(D)
            d = D[r, c]; bom = d <= np.quantile(d, 0.7)
            rb, cb = r[bom], c[bom]; tr = cKDTree(Q[rb])
            T2 = T.copy()
            for k in range(len(Q)):
                _, nn = tr.query(Q[k], 30)
                Mk, *_ = np.linalg.lstsq(np.c_[Q[rb[nn]], np.ones(len(nn))], P[cb[nn]], rcond=None)
                T2[k] = np.r_[Q[k], 1] @ Mk
            T = T2
    D = np.linalg.norm(T[:, None, :] - P[None, :, :], axis=2)
    r, c = linear_sum_assignment(D)
    escala = np.sqrt(np.median([f['area'] for f in F]))
    n = 0
    for i, j in zip(r, c):
        # longe demais do centro da forma (mais que o tamanho típico de um município do estado): não casa
        if D[i, j] > 1.5 * escala: continue
        if F[j]['cor']: res[G[i]['id']] = F[j]['cor']; n += 1
    relatorio.append(f'{u}: {len(F)} formas, {len(G)} municípios, {n} com vencedor')
print('\n'.join(relatorio), file=sys.stderr)
print(f'{len(res)} municípios com vencedor', file=sys.stderr)
json.dump(res, open(saida, 'w'), ensure_ascii=False, indent=0, sort_keys=True)
