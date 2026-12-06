#!/usr/bin/env python3
"""
1958 com a malha municipal de 1960 (pedido do autor): copia public/geo/1960 (uf/*.json, br.json, estados.json) para
public/geo/1958 e liga os municípios criados entre 1958 e 1960 (sem resultado em 1958) ao município de 1958 que os
continha, pela malha que o ano usava antes (a de 1955, hoje em public/geo/1958): um ponto de dentro do município novo
cai no polígono antigo = a sede. Grava data/malhas-historicas/agrupar/1958-{uf}.csv ("ibge;sede"), que o
scripts/juntos.py usa (o novo pinta e seleciona junto com a sede). Município novo cuja sede antiga também não tem
resultado fica cinza (não inventa vizinho).
O resultado de um código que não existe na malha de 1960 (ex.: SP, Pinhalzinho, distrito de Bragança Paulista em 1960)
é somado no polígono de 1960 que o contém (como o scripts/dobrar-malha.py).
Rodar depois de historico.py/tre.py e antes de juntos.py e pintam.mjs:
  python3 scripts/extrair/malha-1960-em-1958.py && python3 scripts/juntos.py --ano 1958 && node scripts/pintam.mjs --ano 1958
"""
import glob, json, os, shutil

ANO, DE = 1958, 1960


def decodificar(topo, objeto='municipios'):
    """topojson → {id: [anéis de polígonos [(lon, lat)]]} (anéis externos e buracos juntos; a paridade resolve)"""
    t = topo.get('transform')
    arcos = []
    for a in topo['arcs']:
        x = y = 0; pts = []
        for p in a:
            if t:
                x += p[0]; y += p[1]
                pts.append((x * t['scale'][0] + t['translate'][0], y * t['scale'][1] + t['translate'][1]))
            else: pts.append((p[0], p[1]))
        arcos.append(pts)
    def anel(idx):
        pts = []
        for i in idx:
            seg = arcos[i] if i >= 0 else arcos[~i][::-1]
            pts.extend(seg if not pts else seg[1:])
        return pts
    out = {}
    for g in topo['objects'][objeto]['geometries']:
        gid = str((g.get('properties') or {}).get('id', g.get('id')))
        if g.get('type') == 'Polygon': polys = [g['arcs']]
        elif g.get('type') == 'MultiPolygon': polys = g['arcs']
        else: continue
        out.setdefault(gid, []).extend(anel(r) for p in polys for r in p)
    return out


def dentro(pt, aneis):
    x, y = pt; c = False
    for r in aneis:
        for (x0, y0), (x1, y1) in zip(r, r[1:] + r[:1]):
            if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0: c = not c
    return c


def ponto_dentro(aneis):
    """um ponto de dentro: varre a caixa em grade até achar (o centro do maior anel, se servir)"""
    maior = max(aneis, key=len)
    cx = sum(p[0] for p in maior) / len(maior); cy = sum(p[1] for p in maior) / len(maior)
    if dentro((cx, cy), aneis): return (cx, cy)
    xs = [p[0] for p in maior]; ys = [p[1] for p in maior]
    for n in (8, 16, 32, 64):
        for i in range(1, n):
            for j in range(1, n):
                q = (min(xs) + (max(xs) - min(xs)) * i / n, min(ys) + (max(ys) - min(ys)) * j / n)
                if dentro(q, aneis): return q
    return maior[0]


if open(f'public/geo/{ANO}/uf/sp.json', 'rb').read() == open(f'public/geo/{DE}/uf/sp.json', 'rb').read():
    raise SystemExit(f'public/geo/{ANO} já tem a malha de {DE} (o script já rodou): nada a fazer')
nomes = {m['ibge']: m['nome'] for m in json.load(open('public/data/2026/municipios.json', encoding='utf8'))}
lista = json.load(open(f'public/geo/{DE}/malhas.json'))
antigas = {}
for arq in lista:
    if arq.startswith('uf/') and os.path.exists(f'public/geo/{ANO}/{arq}'):
        antigas[arq[3:-5]] = decodificar(json.load(open(f'public/geo/{ANO}/{arq}', encoding='utf8')))
    shutil.copyfile(f'public/geo/{DE}/{arq}', f'public/geo/{ANO}/{arq}')
shutil.copyfile(f'public/geo/{DE}/malhas.json', f'public/geo/{ANO}/malhas.json')

for uf, velha in sorted(antigas.items()):
    nova = decodificar(json.load(open(f'public/geo/{ANO}/uf/{uf}.json', encoding='utf8')))
    arqs = [p for p in glob.glob(f'public/data/{ANO}/*/[12]/{uf}.json')]
    dados = [(p, json.load(open(p, encoding='utf8'))) for p in arqs]
    dados = [(p, d) for p, d in dados if not d.get('resumo') and d.get('mun')]
    if not dados: continue
    # 1) resultado de código fora da malha de 1960: soma no polígono que o contém
    for p, d in dados:
        mudou = False
        for k in [k for k in d['mun'] if k not in nova]:
            if k not in velha: print(f'  ⚠ {uf} {k} sem polígono em nenhuma malha'); continue
            pt = ponto_dentro(velha[k]); dest = next((i for i, a in nova.items() if dentro(pt, a)), None)
            if not dest: print(f'  ⚠ {uf} {k} fora da malha de {DE}'); continue
            a1 = d['mun'].pop(k); b1 = d['mun'].setdefault(dest, {'t': [0] * len(a1['t']), 'c': [0] * len(a1['c'])})
            b1['t'] = [x + y for x, y in zip(b1['t'], a1['t'])]; b1['c'] = [x + y for x, y in zip(b1['c'], a1['c'])]
            if 'p' in a1: b1['p'] = [x + y for x, y in zip(b1.get('p', [0] * len(a1['p'])), a1['p'])]
            print(f'  {uf} {os.path.basename(os.path.dirname(os.path.dirname(p)))}: {nomes.get(k, k)} somado em {nomes.get(dest, dest)}')
            mudou = True
        if mudou:
            d.pop('pintam', None)
            json.dump(d, open(p, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    # 2) município novo sem resultado: a sede antiga (com resultado em algum cargo)
    com = set().union(*(set(d['mun']) for _, d in dados))
    linhas = []
    for i, a in sorted(nova.items()):
        if i in com: continue
        pt = ponto_dentro(a)
        sede = next((k for k, b in velha.items() if dentro(pt, b)), None)
        if sede and sede != i and sede in com: linhas.append((i, sede))
    arq_g = f'data/malhas-historicas/agrupar/{ANO}-{uf}.csv'
    extra = []
    if os.path.exists(arq_g):  # o que já havia (ex.: "*;vizinho" da PB) fica, depois da lista
        extra = [l.split(';') for l in open(arq_g, encoding='utf8').read().strip().split('\n')[1:] if l.strip()]
        ja = {a for a, _ in linhas}
        extra = [e for e in extra if e[0] == '*' or e[0] not in ja]
    if linhas or extra:
        with open(arq_g, 'w', encoding='utf8') as f:
            f.write('ibge;sede\n')
            for a, b in linhas + [tuple(e) for e in extra]: f.write(f'{a};{b}\n')
    print(f'{uf.upper()}: {len(nova)} municípios na malha de {DE}, {len(com)} com resultado em {ANO}, {len(linhas)} ligados à sede de {ANO}')
