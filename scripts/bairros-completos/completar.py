#!/usr/bin/env python3
"""Bairros completos (ADR 0153): a malha de bairros do IBGE (Censo 2022) só cobre a parte da cidade com bairros oficiais
(a mediana é ~15% da área; Florianópolis, 26%). Aqui cada cidade com malha fica inteira:
  - o resto do município (fora dos bairros do IBGE) é repartido pelo vizinho mais próximo (Voronoi de pontos da divisa
    de cada bairro e dos bairros do cadastro do TSE sem área, de todos os anos com locais);
  - bairro do IBGE ganha o pedaço mais perto dele (propriedade `x: 1`, aumentado);
  - bairro do TSE sem área (origem 't') ganha a área dele (`x: 2`, aproximado) e deixa de ser círculo no site.
Grava GeoJSON em PASTA/{uf}/{ibge}.geojson; depois `node scripts/bairros-completos/topo.mjs PASTA`.
Uso: python3 scripts/bairros-completos/completar.py PASTA [uf ...]"""
import glob, json, os, sys
from shapely import MultiPoint, voronoi_polygons, make_valid
from shapely.geometry import shape, mapping, Point
from shapely.ops import unary_union
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from topo import topo2geo

OUT = sys.argv[1]
UFS = sys.argv[2:] or sorted(os.listdir('public/geo/bairros'))
ANOS = [2002, 2006, 2008, 2010, 2012, 2014, 2016, 2018, 2020, 2022, 2024, 2026]


def pontos_tse(uf):
    r = {}
    for a in ANOS:
        p = f'public/data/{a}/bairros/{uf}.json'
        if not os.path.exists(p): continue
        for b in json.load(open(p))['b']:
            if b[3] == 't' and b[4] is not None and not b[0].endswith('-sem-bairro'): r.setdefault(b[1], {})[b[0]] = (b[2], b[4], b[5])
    return r


def poligonal(g):
    g = make_valid(g)
    if g.geom_type in ('Polygon', 'MultiPolygon'): return g
    ps = [x for x in getattr(g, 'geoms', []) if x.geom_type in ('Polygon', 'MultiPolygon')]
    return unary_union(ps) if ps else None


for uf in UFS:
    mun = {i: g for i, _, g in topo2geo(json.load(open(f'public/geo/uf/{uf}.json')))}
    tse = pontos_tse(uf)
    os.makedirs(f'{OUT}/{uf}', exist_ok=True)
    n = 0
    for f in sorted(glob.glob(f'public/geo/bairros/{uf}/*.json')):
        ib = os.path.basename(f)[:-5]
        t = json.load(open(f))
        if 'arcs' not in t or ib not in mun: continue
        M = mun[ib]
        bs = [(i, p, g) for i, p, g in topo2geo(t) if not g.is_empty]
        U = unary_union([g for _, _, g in bs])
        R = M.difference(U)
        if R.area < 0.002 * M.area: continue
        passo = (M.area ** 0.5) / 160
        pts, dono = [], []
        for k, (_, _, g) in enumerate(bs):
            linha = g.boundary
            q = max(4, int(linha.length / passo))
            for j in range(q):
                pts.append(linha.interpolate(j / q, normalized=True)); dono.append(k)
        extras = []
        for tid, (nome, lon, lat) in tse.get(ib, {}).items():
            pt = Point(lon, lat)
            if U.contains(pt) or not M.buffer(passo).contains(pt): continue  # dentro de bairro do IBGE: fica círculo
            extras.append((tid, nome)); pts.append(pt); dono.append(len(bs) + len(extras) - 1)
        vistos, p2, d2 = set(), [], []
        for pt, d in zip(pts, dono):
            kk = (round(pt.x, 7), round(pt.y, 7))
            if kk in vistos: continue
            vistos.add(kk); p2.append(pt); d2.append(d)
        pts, dono = p2, d2
        cel = voronoi_polygons(MultiPoint(pts), extend_to=M.envelope.buffer(passo * 4), ordered=True)
        grupos = {}
        for c, d in zip(cel.geoms, dono): grupos.setdefault(d, []).append(c)
        feats = []
        for k, (i, p, g) in enumerate(bs):
            ext = poligonal(unary_union(grupos.get(k, [])).intersection(R)) if k in grupos else None
            geo = poligonal(unary_union([g, ext])) if ext is not None and not ext.is_empty else g
            props = dict(p or {})
            if ext is not None and not ext.is_empty and ext.area > 1e-9: props['x'] = 1
            feats.append({'type': 'Feature', 'id': i, 'properties': props, 'geometry': mapping(geo)})
        for e, (tid, nome) in enumerate(extras):
            k = len(bs) + e
            geo = poligonal(unary_union(grupos.get(k, [])).intersection(R))
            if geo is None or geo.is_empty: continue
            feats.append({'type': 'Feature', 'id': tid, 'properties': {'n': nome, 'x': 2}, 'geometry': mapping(geo)})
        json.dump({'type': 'FeatureCollection', 'features': feats}, open(f'{OUT}/{uf}/{ib}.geojson', 'w'))
        n += 1
    print(uf, n, 'cidades completadas', flush=True)
