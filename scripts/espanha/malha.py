#!/usr/bin/env python3
"""
Malha da Espanha para o site: es-atlas 0.6.0 (IGN, Centro de Descargas del CNIG) → public/geo/es/espanha.json.
As Canárias são deslocadas para o sudoeste da península (como nos mapas da imprensa espanhola), com uma moldura.
Objetos: municipios (id = código INE de 5 dígitos), provincias (2 dígitos), comunidades, e a moldura das Canárias.
Uso: malha.py PASTA_ES_ATLAS
"""
import json, pathlib, sys
RAIZ = pathlib.Path(__file__).resolve().parents[2]
DESLOC = (6.0, 6.5)  # graus (lon, lat) somados às Canárias

def main(pasta):
    t = json.loads((pathlib.Path(pasta) / 'municipalities.json').read_text())
    sx, sy = t['transform']['scale']
    dx, dy = round(DESLOC[0] / sx), round(DESLOC[1] / sy)
    canarias = set()
    def arcos(g):
        a = g.get('arcs')
        if a is None: return []
        def flat(x):
            if isinstance(x, int): yield x
            else:
                for y in x: yield from flat(y)
        return list(flat(a))
    objs = t['objects']
    eh_canarias = {
        'municipalities': lambda g: str(g.get('id', '')).startswith(('35', '38')),
        'provinces': lambda g: str(g.get('id', '')) in ('35', '38'),
        'autonomous_regions': lambda g: str(g.get('id', '')) == '05',
    }
    for nome, teste in eh_canarias.items():
        for g in objs[nome]['geometries']:
            if teste(g):
                canarias.update(i if i >= 0 else ~i for i in arcos(g))
    for i in canarias:
        t['arcs'][i][0][0] += dx; t['arcs'][i][0][1] += dy
    # nomes e chaves que o site usa
    for g in objs['municipalities']['geometries']:
        g['properties'] = {'n': g.get('properties', {}).get('name')}
    for g in objs['provinces']['geometries']:
        g['properties'] = {'n': g.get('properties', {}).get('name')}
    for g in objs['autonomous_regions']['geometries']:
        g['properties'] = {'n': g.get('properties', {}).get('name')}
    # Gibraltar não vota na Espanha: sai da malha
    objs['provinces']['geometries'] = [g for g in objs['provinces']['geometries'] if str(g.get('id')) != '54']
    objs['autonomous_regions']['geometries'] = [g for g in objs['autonomous_regions']['geometries'] if str(g.get('id')) != '20']
    objs['municipalities']['geometries'] = [g for g in objs['municipalities']['geometries'] if not str(g.get('id', '')).startswith('54')]
    novos = {'municipios': objs['municipalities'], 'provincias': objs['provinces'], 'comunidades': objs['autonomous_regions']}
    t['objects'] = novos
    # bbox: recalcula pelas coordenadas (quantizadas)
    xs, ys = [], []
    for a in t['arcs']:
        x = y = 0
        for p in a:
            x += p[0]; y += p[1]; xs.append(x); ys.append(y)
    tx, ty = t['transform']['translate']
    t['bbox'] = [tx + min(xs) * sx, ty + min(ys) * sy, tx + max(xs) * sx, ty + max(ys) * sy]
    out = RAIZ / 'public/geo/es/espanha.json'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(t, separators=(',', ':')))
    print(out, len(objs['municipalities']['geometries']), 'municípios', round(out.stat().st_size / 1e6, 2), 'MB', 'bbox', [round(v, 2) for v in t['bbox']])

if __name__ == '__main__':
    main(sys.argv[1])
