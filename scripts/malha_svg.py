"""
Malhas de zonas eleitorais desenhadas à mão (SVG do acervo, "Politicando o Brasil") → polígonos georreferenciados
(ADR 0100).

O SVG não tem coordenadas. O desenho do município inteiro (a união dos polígonos) é casado com o contorno real do
município (malha do site, IBGE) por uma transformação afim: primeiro pela caixa (escala em x e y, y invertido), depois
refinada (6 parâmetros, Nelder-Mead) para maximizar a sobreposição (IoU) entre o desenho e o contorno. Depois do ajuste
cada polígono é recortado pelo contorno real, e o que sobra do contorno (frestas entre os traços e a borda) vai para o
polígono vizinho mais próximo, para as zonas cobrirem o município sem buracos.

Funções usadas por scripts/rj-guanabara.py e scripts/sp-prefeito.py.
"""
import json, math, os, re
import numpy as np
from scipy.optimize import minimize
from shapely.geometry import MultiPolygon, Polygon, mapping, shape
from shapely.ops import unary_union
from shapely import affinity

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


# ------------------------------------------------------------------ caminhos SVG
_TOK = re.compile(r'[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?')


def _bez(p0, p1, p2, p3, n=8):
    return [(((1 - t) ** 3) * p0[0] + 3 * ((1 - t) ** 2) * t * p1[0] + 3 * (1 - t) * t * t * p2[0] + t ** 3 * p3[0],
             ((1 - t) ** 3) * p0[1] + 3 * ((1 - t) ** 2) * t * p1[1] + 3 * (1 - t) * t * t * p2[1] + t ** 3 * p3[1])
            for t in (i / n for i in range(1, n + 1))]


def aneis_do_caminho(d):
    """anéis (listas de pontos) de um atributo d (M, L, H, V, C, S, Q, T, Z; absolutos e relativos; arcos viram retas)"""
    toks = _TOK.findall(d)
    i, cmd = 0, None
    x = y = 0.0
    sx = sy = 0.0
    aneis, atual = [], []
    ultimo_ctrl = None

    def n():
        nonlocal i
        v = float(toks[i]); i += 1
        return v
    while i < len(toks):
        t = toks[i]
        if re.fullmatch('[A-Za-z]', t):
            cmd = t; i += 1
            if cmd in 'Zz':
                if atual:
                    aneis.append(atual)
                atual = []
                x, y = sx, sy
                continue
        elif cmd is None:
            i += 1
            continue
        rel = cmd.islower()
        c = cmd.upper()
        if c == 'M':
            nx, ny = n(), n()
            if rel:
                nx += x; ny += y
            if atual:
                aneis.append(atual)
            atual = [(nx, ny)]
            x, y = sx, sy = nx, ny
            cmd = 'l' if rel else 'L'
            ultimo_ctrl = None
        elif c == 'L':
            nx, ny = n(), n()
            if rel:
                nx += x; ny += y
            atual.append((nx, ny)); x, y = nx, ny; ultimo_ctrl = None
        elif c == 'H':
            nx = n() + (x if rel else 0)
            atual.append((nx, y)); x = nx; ultimo_ctrl = None
        elif c == 'V':
            ny = n() + (y if rel else 0)
            atual.append((x, ny)); y = ny; ultimo_ctrl = None
        elif c == 'C':
            v = [n() for _ in range(6)]
            if rel:
                v = [v[k] + (x if k % 2 == 0 else y) for k in range(6)]
            atual.extend(_bez((x, y), (v[0], v[1]), (v[2], v[3]), (v[4], v[5])))
            ultimo_ctrl = (v[2], v[3]); x, y = v[4], v[5]
        elif c == 'S':
            v = [n() for _ in range(4)]
            if rel:
                v = [v[k] + (x if k % 2 == 0 else y) for k in range(4)]
            c1 = (2 * x - ultimo_ctrl[0], 2 * y - ultimo_ctrl[1]) if ultimo_ctrl else (x, y)
            atual.extend(_bez((x, y), c1, (v[0], v[1]), (v[2], v[3])))
            ultimo_ctrl = (v[0], v[1]); x, y = v[2], v[3]
        elif c == 'Q':
            v = [n() for _ in range(4)]
            if rel:
                v = [v[k] + (x if k % 2 == 0 else y) for k in range(4)]
            q = (v[0], v[1])
            atual.extend(_bez((x, y), (x + 2 / 3 * (q[0] - x), y + 2 / 3 * (q[1] - y)), (v[2] + 2 / 3 * (q[0] - v[2]), v[3] + 2 / 3 * (q[1] - v[3])), (v[2], v[3])))
            ultimo_ctrl = None; x, y = v[2], v[3]
        elif c == 'T':
            nx, ny = n(), n()
            if rel:
                nx += x; ny += y
            atual.append((nx, ny)); x, y = nx, ny
        elif c == 'A':
            v = [n() for _ in range(7)]
            nx, ny = v[5], v[6]
            if rel:
                nx += x; ny += y
            atual.append((nx, ny)); x, y = nx, ny
    if atual:
        aneis.append(atual)
    return [a for a in aneis if len(a) >= 3]


def poligono_dos_aneis(aneis):
    """regra par-ímpar: cada anel alterna dentro/fora (buracos de anéis contidos em outros)"""
    ps = [Polygon(a).buffer(0) for a in aneis]
    ps = [p for p in ps if p.area > 0]
    g = Polygon()
    for p in ps:
        g = g.symmetric_difference(p)
    return g.buffer(0)


def ler_svg(caminho):
    """[(id, desc, cor, geometria em coordenadas do SVG)] para cada <path> (o translate do path é aplicado)"""
    s = open(caminho, encoding='utf-8').read()
    out = []
    for m in re.finditer(r'<path\b(.*?)(?:/>|>(.*?)</path>)', s, re.S):
        attrs, dentro = m.group(1), m.group(2) or ''
        d = re.search(r'\sd="([^"]*)"', attrs)
        if not d:
            continue
        pid = re.search(r'\sid="([^"]*)"', attrs)
        cor = re.search(r'fill[:=]"?(#[0-9a-fA-F]{6})', attrs)
        tr = re.search(r'transform="translate\(([-\d.]+)[ ,]+([-\d.]+)\)"', attrs)
        desc = re.search(r'<desc[^>]*>(.*?)</desc>', dentro, re.S)
        g = poligono_dos_aneis(aneis_do_caminho(d.group(1)))
        if tr:
            g = affinity.translate(g, float(tr.group(1)), float(tr.group(2)))
        out.append((pid.group(1) if pid else None, desc.group(1).strip() if desc else None, cor.group(1).lower() if cor else None, g))
    return out


# ------------------------------------------------------------------ malha do site
def feicoes(t, obj, so=None):
    tr = t.get('transform')
    arcs = []
    for a in t['arcs']:
        if tr:
            x = y = 0
            pts = []
            for dx, dy in a:
                x += dx; y += dy
                pts.append((x * tr['scale'][0] + tr['translate'][0], y * tr['scale'][1] + tr['translate'][1]))
        else:
            pts = [tuple(p) for p in a]
        arcs.append(pts)

    def anel(idxs):
        pts = []
        for i in idxs:
            s = arcs[i] if i >= 0 else arcs[~i][::-1]
            pts.extend(s if not pts else s[1:])
        return pts

    def geom(g):
        polys = [g['arcs']] if g['type'] == 'Polygon' else g['arcs']
        out = []
        for p in polys:
            rs = [r for r in (anel(x) for x in p) if len(r) >= 4]
            if rs:
                out.append(Polygon(rs[0], rs[1:]).buffer(0))
        return unary_union(out)
    return {str(g['id']): (geom(g), g.get('properties') or {}) for g in t['objects'][obj]['geometries']
            if g.get('type') and (so is None or str(g['id']) == so)}


def contorno_municipio(uf, ibge):
    t = json.load(open(os.path.join(RAIZ, 'public/geo/uf', uf + '.json')))
    return feicoes(t, 'municipios', ibge)[ibge][0]


# ------------------------------------------------------------------ ajuste
def _aplicar(g, p):
    a, b, c, d, e, f = p
    return affinity.affine_transform(g, [a, b, d, e, c, f])  # x' = a x + b y + c ; y' = d x + e y + f


def ajustar(desenho, alvo):
    """transformação afim (a, b, c, d, e, f) que leva o desenho (y para baixo) ao contorno real; e o IoU final"""
    x0, y0, x1, y1 = desenho.bounds
    X0, Y0, X1, Y1 = alvo.bounds
    sx = (X1 - X0) / (x1 - x0)
    sy = (Y1 - Y0) / (y1 - y0)
    p0 = np.array([sx, 0, X0 - sx * x0, 0, -sy, Y1 + sy * y0])
    esc = np.array([abs(sx), abs(sx), (X1 - X0), abs(sy), abs(sy), (Y1 - Y0)])
    alvo_s = alvo.simplify((X1 - X0) / 2000)
    des_s = desenho.simplify((x1 - x0) / 2000)

    def custo(q):
        g = _aplicar(des_s, p0 + q * esc * 0.1)
        i = g.intersection(alvo_s).area
        return -i / (g.area + alvo_s.area - i)
    iou0 = -custo(np.zeros(6))
    r = minimize(custo, np.zeros(6), method='Nelder-Mead', options={'xatol': 1e-5, 'fatol': 1e-7, 'maxiter': 4000, 'maxfev': 6000})
    p = p0 + r.x * esc * 0.1
    return p, iou0, -r.fun


def iou(a, b):
    i = a.intersection(b).area
    return i / (a.area + b.area - i)


def georreferenciar(unidades, alvo, p=None):
    """unidades: {id: geometria no SVG}; p: transformação já ajustada (senão ajusta aqui).
    Devolve ({id: geometria em lon/lat, recortada e sem frestas}, relatório)"""
    desenho = unary_union(list(unidades.values())).buffer(0)
    if p is None:
        p, iou_caixa, _ = ajustar(desenho, alvo)
    else:
        iou_caixa = None
    geo = {k: _aplicar(g, p).buffer(0) for k, g in unidades.items()}
    # recorta pelo contorno real e reparte as frestas (o que do contorno não caiu em nenhum polígono) pelo mais próximo
    geo = {k: g.intersection(alvo) for k, g in geo.items()}
    # sobreposições (traços que se cruzam): fica com quem veio antes
    vistos = Polygon()
    for k in list(geo):
        geo[k] = geo[k].difference(vistos).buffer(0)
        vistos = vistos.union(geo[k])
    sobra = alvo.difference(vistos).buffer(0)
    area_sobra = sobra.area
    if not sobra.is_empty:
        # frestas (os traços entre as zonas formam uma rede só): cada ponto vai para a zona mais próxima — células de
        # Voronoi dos pontos das bordas de cada zona
        import shapely
        passo = math.sqrt(alvo.area) / 800
        pts, dono, visto = [], [], set()
        for k, g in geo.items():
            if g.is_empty:
                continue
            for x, y in shapely.get_coordinates(shapely.segmentize(g.boundary, passo)):
                q = (round(x, 9), round(y, 9))
                if q not in visto:
                    visto.add(q); pts.append(q); dono.append(k)
        from shapely.geometry import MultiPoint
        cel = shapely.voronoi_polygons(MultiPoint(pts), extend_to=alvo.envelope.buffer(1), ordered=True)
        partes = {}
        for k, c in zip(dono, cel.geoms):
            partes.setdefault(k, []).append(c)
        for k, cs in partes.items():
            pedaco = unary_union(cs).intersection(sobra)
            if not pedaco.is_empty:
                geo[k] = unary_union([geo[k], pedaco]).buffer(0)
    des = _aplicar(desenho, p)
    rel = {'iou_caixa': iou_caixa, 'iou': iou(des, alvo), 'transformacao': [float(x) for x in p], 'fresta': area_sobra / alvo.area,
           'desenho': des}
    return geo, rel


# ------------------------------------------------------------------ TopoJSON simples (um arco por anel)
def topologia(feats, obj, casas=5, tol=0.00015):
    """feats: [(id, geometria, propriedades)] → Topology quantizada (arcos não compartilhados); simplifica cada
    polígono com tolerância tol (graus, ~15 m)"""
    arcs, geoms = [], []
    xs, ys = [], []

    def anel(c):
        pts = [[round(x, casas), round(y, casas)] for x, y in c]
        arcs.append(pts)
        for x, y in pts:
            xs.append(x); ys.append(y)
        return len(arcs) - 1
    for fid, g, props in feats:
        if g.is_empty:
            continue
        g = g.simplify(tol, preserve_topology=True).buffer(0)
        polys = list(g.geoms) if isinstance(g, MultiPolygon) else [g]
        polys = [p for p in polys if isinstance(p, Polygon) and p.area > 0]
        if not polys:
            continue
        from shapely.geometry.polygon import orient
        ps = []
        for p in polys:
            p = orient(p, sign=-1.0)  # anel externo no sentido horário (convenção do d3-geo)
            ps.append([[anel(p.exterior.coords)]] + [[anel(r.coords)] for r in p.interiors])
        if len(ps) == 1:
            geoms.append({'type': 'Polygon', 'arcs': ps[0], 'id': fid, 'properties': props})
        else:
            geoms.append({'type': 'MultiPolygon', 'arcs': ps, 'id': fid, 'properties': props})
    # quantizado e com deltas, como o decodificador do site (src/lib/topojson.ts) espera
    x0, y0, x1, y1 = min(xs), min(ys), max(xs), max(ys)
    q = 10 ** 6
    sx, sy = (x1 - x0) / (q - 1) or 1, (y1 - y0) / (q - 1) or 1
    qarcs = []
    for a in arcs:
        px = py = 0
        out = []
        for x, y in a:
            ix, iy = round((x - x0) / sx), round((y - y0) / sy)
            if out and ix == px and iy == py:
                continue
            out.append([ix - px, iy - py])
            px, py = ix, iy
        qarcs.append(out)
    return {'type': 'Topology', 'bbox': [x0, y0, x1, y1], 'transform': {'scale': [sx, sy], 'translate': [x0, y0]},
            'objects': {obj: {'type': 'GeometryCollection', 'geometries': geoms}}, 'arcs': qarcs}
