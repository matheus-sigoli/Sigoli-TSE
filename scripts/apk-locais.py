#!/usr/bin/env python3
"""
Sigoli.TSE — áreas dos locais de votação a partir do app "Mapas por local do estado" (APK do Atlas Eleitoral,
@mroctoz; pasta tse-lv do autor), malha atualizada. Gera a mesma entrada do scripts/gpkg-locais.py ({uf}/{ibge}.json:
{ibge, tse, f: [{l: ["zona-local", …], p: polígonos lon/lat}]}) para o scripts/areas-gpkg.mjs.

No APK, assets/www/malha/{UF}.json = {q, polys: [[ibge, município TSE, bairro, nome do local, partes]]}: cada parte é
[ilha, anéis], cada anel em deltas inteiros de coordenadas na policônica SIRGAS 2000 (meridiano central −54°, falso
leste 5.000.000 e falso norte 10.000.000 m) divididas por q. É a mesma malha dos GeoPackages do Atlas
(tse-lv/dados/malha/{ibge}.gpkg), mas sem o número da zona e do local: o local vem do cadastro de 2026
(public/geo/locais/{uf}.json), pelo nome e bairro na cidade; se não casar, pelos locais cujo ponto está dentro da área
(ou o mais próximo). Os locais que ficarem sem área o areas-gpkg.mjs encaixa pela área que contém o ponto deles.

Uso: python3 scripts/apk-locais.py PASTA_MALHA_DO_APK PASTA_SAIDA
"""
import collections, json, math, os, re, sys, unicodedata
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'extrair', 'malha_estadual'))
from shp import inv

FE, FN = 5_000_000, 10_000_000


def norm(s):
    s = ''.join(c for c in unicodedata.normalize('NFD', str(s or '')) if unicodedata.category(c) != 'Mn').upper()
    return re.sub(r'[^A-Z0-9]+', ' ', s).strip()


def dentro(x, y, anel):
    c = False
    for (x0, y0), (x1, y1) in zip(anel, anel[1:] + anel[:1]):
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0: c = not c
    return c


def decodificar(partes, q):
    """partes do APK → polígonos [[anel externo, buracos…]] em lon/lat (1e-5°); o 1º anel de cada parte é o externo"""
    polys = []
    for _ilha, aneis in partes:
        poly = []
        for r in aneis:
            x = y = 0; pts = []
            for i in range(0, len(r), 2):
                x += r[i]; y += r[i + 1]
                lon, lat = inv(x * q - FE, y * q - FN)
                p = [round(lon, 5), round(lat, 5)]
                if not pts or pts[-1] != p: pts.append(p)
            if len(pts) >= 4:
                if pts[0] != pts[-1]: pts.append(pts[0])
                poly.append(pts)
        if poly: polys.append(poly)
    return polys


pasta, saida = sys.argv[1], sys.argv[2]
tot = collections.Counter()
for arq in sorted(n for n in os.listdir(pasta) if re.fullmatch(r'[A-Z]{2}\.json', n)):
    uf = arq[:2].lower()
    m = json.load(open(os.path.join(pasta, arq), encoding='utf8'))
    q = m.get('q', 1)
    cad = json.load(open(f'public/geo/locais/{uf}.json', encoding='utf8'))
    ci = {n: i for i, n in enumerate(cad['campos'])}
    porCidade = collections.defaultdict(list)
    for l in cad['l']:
        porCidade[str(l[ci['ibge']])].append({'id': l[ci['id']], 'zl': '-'.join(l[ci['id']].split('-')[1:]), 'nome': norm(l[ci['nome']]),
                                              'bairro': norm(l[ci['bairro']]), 'lon': l[ci['lon']], 'lat': l[ci['lat']]})
    cidades = collections.defaultdict(list)
    for p in m['polys']: cidades[str(p[0])].append(p)
    os.makedirs(os.path.join(saida, uf), exist_ok=True)
    for ib, polys in sorted(cidades.items()):
        locs = porCidade.get(ib, [])
        porNomeBairro = collections.defaultdict(list); porNome = collections.defaultdict(list)
        for l in locs:
            porNomeBairro[(l['nome'], l['bairro'])].append(l); porNome[l['nome']].append(l)
        usados = set(); f = []; tse = str(polys[0][1]) if polys[0][1] else None
        areas = [(p, decodificar(p[4], q)) for p in polys]
        pendentes = []
        # 1) nome e bairro; 2) só o nome (único na cidade)
        for p, geo in areas:
            if not geo: continue
            ls = [l for l in porNomeBairro.get((norm(p[3]), norm(p[2])), []) if l['id'] not in usados]
            if not ls:
                c = [l for l in porNome.get(norm(p[3]), []) if l['id'] not in usados]
                ls = c if len({(l['lon'], l['lat']) for l in c}) == 1 else []
            if ls:
                usados.update(l['id'] for l in ls); f.append({'l': [l['zl'] for l in ls], 'p': geo}); tot['nome'] += 1
            else: pendentes.append(geo)
        # 3) pelo ponto: os locais ainda sem área dentro dela (ou, se nenhum, qualquer local dentro; ou o mais próximo)
        for geo in pendentes:
            dentro_ = [l for l in locs if l['lon'] is not None and any(dentro(l['lon'], l['lat'], pl[0]) and not any(dentro(l['lon'], l['lat'], h) for h in pl[1:]) for pl in geo)]
            ls = [l for l in dentro_ if l['id'] not in usados] or dentro_[:1]
            if not ls and locs:
                cx = sum(pt[0] for pt in geo[0][0]) / len(geo[0][0]); cy = sum(pt[1] for pt in geo[0][0]) / len(geo[0][0])
                com = [l for l in locs if l['lon'] is not None]
                if com: ls = [min(com, key=lambda l: (l['lon'] - cx) ** 2 + (l['lat'] - cy) ** 2)]
            if not ls: tot['sem local'] += 1; continue
            usados.update(l['id'] for l in ls); f.append({'l': [l['zl'] for l in ls], 'p': geo}); tot['ponto'] += 1
        if f:
            json.dump({'ibge': ib, 'tse': tse, 'f': f}, open(os.path.join(saida, uf, f'{ib}.json'), 'w'), separators=(',', ':'))
            tot['cidades'] += 1
    print(uf, len(cidades), 'cidades,', len(m['polys']), 'áreas', flush=True)
print(dict(tot))
