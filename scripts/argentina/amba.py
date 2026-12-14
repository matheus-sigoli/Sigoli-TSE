#!/usr/bin/env python3
"""
Argentina, AMBA por circuito eleitoral e por radio censal (ADR 0038).

Fonte: atlas do 257arg (github.com/azha2005/257arg, Juan Cruz Rodríguez Paolini; dados CC BY 4.0):
mapas/mapaAMBA2003radios (2003) e mapas/serieAMBA2005_2023radios (2007–2023). Cada atlas traz no dataset_*.json os votos
de cada unidade (radio censal 2001/2010/2022, circuito eleitoral e partido) e no atlas_*.html o desenho delas em SVG,
numa projeção equiretangular simples (render.py: x = (lon − LON0)·cos(34,7°)·S + X0, y = (LAT1 − lat)·S + Y0), que aqui
é desfeita para voltar a lon/lat.
- Circuitos: o resultado oficial (DINE; PolAr até 2009) somado por circuito — dado observado.
- Radios censais: ESTIMATIVA do 257arg (votos do circuito repartidos entre as escolas e delas entre os radios por 1/d²),
  não resultado observado; o site avisa.
Saída intermediária: /home/claude/amba/{slug}.json (anéis em lon/lat e votos); scripts/argentina/amba-malha.mjs
faz a topologia e grava public/geo/ar/amba-{slug}.json e public/data/ar/amba/{slug}.json.
Uso: python3 scripts/argentina/amba.py CAMINHO_DO_257arg
"""
import json, math, re, sys, unicodedata
R257 = sys.argv[1]
KX = math.cos(math.radians(34.7)); LON0, LAT1 = -59.3775, -33.9233; S, X0, Y0 = 975.0, 548.0, 140.0
ELEICOES = {  # slug do site: (atlas, dataset)
    '2003': ('mapaAMBA2003radios/atlas_amba2003radios.html', 'mapaAMBA2003radios/dataset_amba2003radios.json'),
    **{s: (f'serieAMBA2005_2023radios/atlas_{x}.html', f'serieAMBA2005_2023radios/dataset_{x}.json') for s, x in [
        ('2007', '2007pres'), ('2011', '2011pres'), ('2015', '2015pres'), ('2015-2t', '2015bal'), ('2019', '2019pres'),
        ('2023', '2023pres'), ('2023-2t', '2023bal'), ('2023-paso', '2023pasocand')]},
}
CENSO = {'2003': 2001, '2007': 2001, '2011': 2010, '2015': 2010, '2015-2t': 2010, '2019': 2010, '2023': 2022, '2023-2t': 2022, '2023-paso': 2022}
norm = lambda s: re.sub(r'[^a-z ]', '', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode())
num = lambda s: int(str(s).replace('.', '').replace(',', '').split()[0]) if s and re.match(r'[\d.]+', str(s)) else 0

def aneis(d):
    """caminho SVG (M/L/Z, absolutos) → anéis em lon/lat"""
    out = []
    for sub in re.findall(r'M[^M]+', d):
        pts = [tuple(map(float, p)) for p in re.findall(r'(-?[\d.]+)[ ,](-?[\d.]+)', sub)]
        if len(pts) < 3: continue
        anel = []
        for x, y in pts: anel += [round((x - X0) / (KX * S) + LON0, 6), round(LAT1 - (y - Y0) / S, 6)]
        if anel[:2] != anel[-2:]: anel += anel[:2]
        out.append(anel)
    return out

for slug, (atlas, dataset) in ELEICOES.items():
    html = open(f'{R257}/mapas/{atlas}', encoding='utf8').read()
    d = json.load(open(f'{R257}/mapas/{dataset}', encoding='utf8'))
    arq = json.load(open(f'public/data/ar/presidente/{slug}.json', encoding='utf8'))
    nossos = arq['cands']; n = len(nossos)
    terr = d.get('territories') or [{'k': 'radio', 'n': f'Radio {i + 1}', 'p': ''} for i in range(len(d['modes'][0]['units']))]
    units = d['modes'][0]['units']
    # nome de cada código do atlas → índice do nosso candidato
    def nome_cod(c):
        c2 = c[2:] if c.startswith('P_') else c
        x = d['candidates'].get(c2) or d['candidates'].get(c) or {}
        return x.get('n', c2)
    cache = {}
    FIXO = {'2007': {'P_L0038': 'MST', 'P_L0014': 'PO', 'P_L0060': 'MIJD', 'P_L0135': 'FITS', 'P_L0132': 'FRAL', 'P_L0051': 'PPR'}}.get(slug, {})
    def idx(c):
        if c in cache: return cache[c]
        if c in FIXO:
            cache[c] = next(i for i, k in enumerate(nossos) if k['k'] == FIXO[c]); return cache[c]
        if slug == '2007' and c.startswith('P_L0'): cache[c] = n; return n  # listas sem candidato próprio na nossa tabela
        nm = norm(nome_cod(c)); r = n
        for i, k in enumerate(nossos):
            toks = [t for t in norm(k['n']).split() if len(t) > 3]
            if toks and (norm(k['n']) in nm or toks[-1] in nm.split() and (len(toks) < 2 or toks[-2] in nm.split() or toks[0] in nm.split())):
                r = i; break
        else:
            for i, k in enumerate(nossos):
                if norm(k['n']).split()[-1] in nm.split(): r = i; break
            else:  # listas sem candidato no atlas (2007): pelo nome do partido, sem as siglas "Alianza", "Frente"
                sem = lambda x: re.sub(r'\b(alianza|frente|partido|movimiento|de|la|los|el|del|hacia)\b', '', x).split()
                for i, k in enumerate(nossos):
                    a, b = set(sem(norm(k.get('s', '')))), set(sem(nm))
                    if a and b and len(a & b) >= max(1, min(len(a), len(b)) - 1): r = i; break
        cache[c] = r; return r
    paths = {'d': {}, 'ck': {}}
    for cl, i, dd in re.findall(r'<path class="(d|ck)" data-i="(\d+)" d="([^"]+)"', html):
        paths[cl].setdefault(int(i), []).extend(aneis(dd))
    pb = [(p, aneis(dd)) for p, dd in re.findall(r'<path class="pb" data-prov="([^"]+)" d="([^"]+)"', html)]
    def linha(u):
        met = {k: v for k, v in u.get('metrics', [])}
        ele = next((num(v) for k, v in met.items() if k.startswith('Electores')), 0)
        vot = next((num(v) for k, v in met.items() if k.startswith('Votantes')), 0)
        bl = nu = 0; v = [0] * (n + 1)
        for c, x, _ in u.get('lines', []):
            if c == 'P_BLA': bl += x
            elif c in ('P_NUL', 'P_IMP', 'P_REC'): nu += x
            else: v[idx(c)] += x
        v = [round(x) for x in v]; bl, nu = round(bl), round(nu)
        if not vot: vot = sum(v) + bl + nu
        return [ele, vot, bl, nu] + [y for i, x in enumerate(v) if x for y in (i, x)]
    out = {'censo': CENSO[slug], 'radios': [], 'circuitos': [], 'partidos': [], 'uni': {}, 'nomes': {}, 'p': {}}
    for i, (t, u) in enumerate(zip(terr, units)):
        k = t.get('k')
        if k == 'radio' and i in paths['d']:
            id_ = f'r{i}'; out['radios'].append({'id': id_, 'rings': paths['d'][i]})
        elif k == 'circuito' and i in paths['ck']:
            id_ = f'c{i}'; out['circuitos'].append({'id': id_, 'rings': paths['ck'][i]})
        else: continue
        if u.get('lines'): out['uni'][id_] = linha(u)
        out['nomes'][id_] = t['n']; out['p'][id_] = t.get('p', '')
    out['partidos'] = [{'id': p, 'rings': r} for p, r in pb]
    nota = (units[0].get('note') or '')
    fonte = next((m.get('note', '') for m in d['modes'] if m.get('note')), '')
    out['fonte'] = fonte
    nomes_cod = {c: (nome_cod(c), nossos[i]['n'] if i < n else 'Outros') for c, i in cache.items()}
    json.dump(out, open(f'/home/claude/amba/{slug}.json', 'w'), ensure_ascii=False)
    tot = [0] * (n + 1)
    for k, l in out['uni'].items():
        if k[0] == 'r':
            for j in range(4, len(l), 2): tot[l[j]] += l[j + 1]
    print(slug, 'radios', len(out['radios']), 'circuitos', len(out['circuitos']), 'partidos', len(pb), 'soma radios', tot[:6], 'outros', tot[n])
    print('   ', {c: v for c, v in nomes_cod.items() if not c.startswith('P_BLA')})
