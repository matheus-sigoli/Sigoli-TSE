#!/usr/bin/env python3
"""
Sigoli.TSE — distritos e subdistritos do IBGE (Censo 2022) para as cidades sem malha de bairros (ADR 0028).

Lê o GeoPackage de subdistritos do IBGE (BR_subdistritos_CD2022, o mesmo do app do Atlas: tse-lv/dados/malhas_adicionais/
Subdistritos.gpkg; SIRGAS 2000) e grava, para cada cidade sem bairros do IBGE (public/geo/bairros/{uf}/cidades.json)
e com mais de uma divisão, a entrada do scripts/divisoes.mjs: SAIDA/{uf}.json = { ibge: [{ id: CD_SUBDIST,
props: { n: nome, t: 'd' (o distrito inteiro) | 's' (subdistrito de um distrito dividido) }, rings: [[x, y, …]] }] }.
Anéis no sentido do shapefile (externo horário, buraco anti-horário), em graus com 6 casas.

Uso: python3 scripts/divisoes-gpkg.py Subdistritos.gpkg SAIDA
"""
import collections, json, os, sqlite3, struct, sys

UF = {'11': 'ro', '12': 'ac', '13': 'am', '14': 'rr', '15': 'pa', '16': 'ap', '17': 'to', '21': 'ma', '22': 'pi', '23': 'ce',
      '24': 'rn', '25': 'pb', '26': 'pe', '27': 'al', '28': 'se', '29': 'ba', '31': 'mg', '32': 'es', '33': 'rj', '35': 'sp',
      '41': 'pr', '42': 'sc', '43': 'rs', '50': 'ms', '51': 'mt', '52': 'go', '53': 'df'}


def wkb_poligonos(b):
    """geometria do GeoPackage → [[anel, …], …] (polígonos com anéis [(x, y)])"""
    flags = b[3]; env = (flags >> 1) & 7
    off = 8 + {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[env]
    polys = []
    def ler(o):
        le = b[o] == 1; e = '<' if le else '>'
        tipo, = struct.unpack_from(e + 'I', b, o + 1); o += 5
        dims = 3 if (tipo & 0x80000000) or 1000 <= (tipo & 0xFFFF) < 2000 else 4 if 3000 <= (tipo & 0xFFFF) < 4000 else 2
        base = (tipo & 0xFFFF) % 1000
        if base == 3:
            n, = struct.unpack_from(e + 'I', b, o); o += 4; aneis = []
            for _ in range(n):
                k, = struct.unpack_from(e + 'I', b, o); o += 4
                pts = struct.unpack_from(e + 'd' * (k * dims), b, o); o += 8 * k * dims
                aneis.append([(pts[i], pts[i + 1]) for i in range(0, len(pts), dims)])
            polys.append(aneis); return o
        if base == 6:
            n, = struct.unpack_from(e + 'I', b, o); o += 4
            for _ in range(n): o = ler(o)
            return o
        raise ValueError(f'geometria {tipo}')
    ler(off)
    return polys


def area(r): return sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(r, r[1:] + r[:1])) / 2


arq, saida = sys.argv[1], sys.argv[2]
os.makedirs(saida, exist_ok=True)
c = sqlite3.connect(arq)
tab = c.execute("select table_name from gpkg_contents where data_type='features'").fetchone()[0]
linhas = c.execute(f"select CD_MUN, CD_DIST, NM_DIST, CD_SUBDIST, NM_SUBDIST, geom from '{tab}'").fetchall()
porMun = collections.defaultdict(list)
for l in linhas:
    if l[0]: porMun[l[0]].append(l)
subPorDist = collections.Counter(l[1] for l in linhas)
porUf = collections.defaultdict(dict); n = 0
for mun, ls in porMun.items():
    uf = UF[mun[:2]]
    idx = f'public/geo/bairros/{uf}/cidades.json'
    com_bairros = json.load(open(idx)) if os.path.exists(idx) else {}
    if mun in com_bairros or len(ls) < 2: continue
    feats = []
    for cd_mun, cd_dist, nm_dist, cd_sub, nm_sub, g in ls:
        aneis = []
        for poly in wkb_poligonos(g):
            for i, r in enumerate(poly):
                if len(r) < 4: continue
                r = r[:-1] if r[0] == r[-1] else r
                a = area(r)
                if (i == 0 and a > 0) or (i > 0 and a < 0): r = r[::-1]  # externo horário, buraco anti-horário
                r = r + [r[0]]
                aneis.append([v for x, y in r for v in (round(x, 6), round(y, 6))])
        if not aneis: continue
        dividido = subPorDist[cd_dist] > 1
        feats.append({'id': cd_sub, 'props': {'n': nm_sub if dividido else nm_dist, 't': 's' if dividido else 'd'}, 'rings': aneis})
    if len(feats) > 1:
        porUf[uf][mun] = feats; n += 1
for uf, cidades in porUf.items():
    json.dump(cidades, open(os.path.join(saida, f'{uf}.json'), 'w'), separators=(',', ':'))
    print(uf, len(cidades), 'cidades,', sum(len(v) for v in cidades.values()), 'divisões', flush=True)
print(n, 'cidades sem bairros do IBGE ganham distritos/subdistritos')
