#!/usr/bin/env python3
"""
CAOP (Direção-Geral do Território) -> freguesias em lon/lat, para scripts/portugal/malha.mjs e montar.py (ADR 0034).
Lê os GeoPackage do Continente (PT-TM06, EPSG:3763), da Madeira (PTRA08 UTM 28N) e dos Açores (PTRA08 UTM 26N e 25N).
Uso: python3 scripts/portugal/caop.py CONTINENTE.gpkg MADEIRA.gpkg ACORES_CO.gpkg ACORES_OCI.gpkg SAIDA.json
Saída: [{"id": DTMNFR, "n": freguesia, "m": município, "rings": [[lon, lat, lon, lat, ...], ...]}, ...]
"""
import json, math, sqlite3, struct, sys

A, F = 6378137.0, 1 / 298.257222101  # GRS80
E2 = F * (2 - F)
EP2 = E2 / (1 - E2)


def arco(phi):
    return A * ((1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256) * phi - (3 * E2 / 8 + 3 * E2 ** 2 / 32 + 45 * E2 ** 3 / 1024) * math.sin(2 * phi)
                + (15 * E2 ** 2 / 256 + 45 * E2 ** 3 / 1024) * math.sin(4 * phi) - (35 * E2 ** 3 / 3072) * math.sin(6 * phi))


def tm_inv(x, y, lon0, lat0, k0, fe, fn):
    e1 = (1 - math.sqrt(1 - E2)) / (1 + math.sqrt(1 - E2))
    M = arco(math.radians(lat0)) + (y - fn) / k0
    mu = M / (A * (1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256))
    p1 = (mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * math.sin(4 * mu)
          + (151 * e1 ** 3 / 96) * math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * math.sin(8 * mu))
    s, c, t = math.sin(p1), math.cos(p1), math.tan(p1)
    N1 = A / math.sqrt(1 - E2 * s * s); T1 = t * t; C1 = EP2 * c * c; R1 = A * (1 - E2) / (1 - E2 * s * s) ** 1.5
    D = (x - fe) / (N1 * k0)
    lat = p1 - (N1 * t / R1) * (D ** 2 / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 ** 2 - 9 * EP2) * D ** 4 / 24
                                + (61 + 90 * T1 + 298 * C1 + 45 * T1 ** 2 - 252 * EP2 - 3 * C1 ** 2) * D ** 6 / 720)
    lon = math.radians(lon0) + (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 ** 2 + 8 * EP2 + 24 * T1 ** 2) * D ** 5 / 120) / c
    return math.degrees(lon), math.degrees(lat)


PROJ = {3763: lambda x, y: tm_inv(x, y, -8.133108333, 39.668258333, 1.0, 0, 0)}
for srs, zona in ((5014, 25), (5015, 26), (5016, 28)):
    PROJ[srs] = (lambda z: lambda x, y: tm_inv(x, y, -183 + 6 * z, 0, 0.9996, 500000, 0))(zona)


def wkb(b):
    """GeoPackage -> lista de polígonos (lista de anéis [(x, y), ...])."""
    flags = b[3]
    env = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[(flags >> 1) & 7]
    o = 8 + env
    polys = []

    def ler(o):
        le = b[o] == 1
        fmt = '<' if le else '>'
        tipo = struct.unpack(fmt + 'I', b[o + 1:o + 5])[0]
        o += 5
        base, dims = tipo % 1000, 2 + (1 if tipo // 1000 in (1, 2) else 2 if tipo // 1000 == 3 else 0)
        if base == 3:
            n = struct.unpack(fmt + 'I', b[o:o + 4])[0]; o += 4
            aneis = []
            for _ in range(n):
                k = struct.unpack(fmt + 'I', b[o:o + 4])[0]; o += 4
                pts = struct.unpack(fmt + 'd' * (k * dims), b[o:o + 8 * k * dims]); o += 8 * k * dims
                aneis.append([(pts[i], pts[i + 1]) for i in range(0, len(pts), dims)])
            polys.append(aneis)
        elif base in (6, 7):
            n = struct.unpack(fmt + 'I', b[o:o + 4])[0]; o += 4
            for _ in range(n): o = ler(o)
        return o

    ler(o)
    return polys


def tabela(con, sufixo):
    return next(t for (t,) in con.execute("select table_name from gpkg_geometry_columns") if t.endswith(sufixo))


def principal(*args):
    *gpkgs, saida = args
    out = []
    for g in gpkgs:
        con = sqlite3.connect(g)
        t = tabela(con, '_freguesias')
        srs = con.execute('select srs_id from gpkg_geometry_columns where table_name=?', (t,)).fetchone()[0]
        pj = PROJ[srs]
        for dtmnfr, nome, mun, geom in con.execute(f'select dtmnfr, freguesia, municipio, geom from "{t}"'):
            rings = []
            for p in wkb(geom):
                for k, anel in enumerate(p):
                    flat = []
                    for x, y in anel:
                        lo, la = pj(x, y); flat += [round(lo, 6), round(la, 6)]
                    # convenção do shapefile (scripts/lib/shp.mjs): anel externo horário, buraco anti-horário
                    area = sum(flat[i] * flat[i + 3] - flat[i + 2] * flat[i + 1] for i in range(0, len(flat) - 2, 2))
                    if (k == 0) == (area > 0):
                        flat = [c for i in range(len(flat) - 2, -1, -2) for c in (flat[i], flat[i + 1])]
                    rings.append(flat)
            out.append({'id': dtmnfr, 'n': nome, 'm': mun, 'rings': rings})
        print(g, len(out))
    json.dump(out, open(saida, 'w'), ensure_ascii=False)


if __name__ == '__main__':
    principal(*sys.argv[1:])
