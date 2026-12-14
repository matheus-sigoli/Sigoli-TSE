#!/usr/bin/env python3
"""
Argentina por circuito eleitoral no país todo (ADR 0041).

Desenho: circuitos de 2021 de tartagalensis/circuitos_electorales_AR (CC BY 4.0), um GeoJSON por distrito.
Votos: DINE, escrutínio provisório por mesa somado por circuito (scripts/argentina/dine-circuitos.py no GitHub Actions,
ramo ar-fontes), presidente: 2019 (PASO e geral) e 2023 (geral e 2º turno).

Correspondência circuito do desenho ↔ circuito da DINE:
- mesmo código (5 caracteres) no mesmo distrito;
- circuito da DINE com letra que não está no desenho ("0018A") vai para o circuito-mãe de 2021 ("00018"), quando existe;
- Santa Fe numera diferente (desenho 00413/0413A, DINE 04130/04134): lá a unidade é o número-base, os desenhos e os
  códigos da DINE com o mesmo número são somados.
O que não casa fica fora do mapa (os votos seguem nos totais por departamento); a contagem sai no relatório.

Uso: python3 scripts/argentina/circuitos.py <pasta tartagalensis> <pasta ar-dine> <saída intermediária>
Saídas: public/data/ar/circ/{eleição}/{província INDEC}.json ({uni, nomes, p}) e <saída>/{província}.json (desenhos)
para scripts/argentina/circuitos-malha.mjs.
"""
import collections, csv, glob, json, os, re, sys, unicodedata

TART, DINE, SAIDA = sys.argv[1:4]
# distrito da DINE → código INDEC da província (como em /data/ar/presidente)
INDEC = {1: '02', 2: '06', 3: '10', 4: '14', 5: '18', 6: '22', 7: '26', 8: '30', 9: '34', 10: '38', 11: '42', 12: '46',
         13: '50', 14: '54', 15: '58', 16: '62', 17: '66', 18: '70', 19: '74', 20: '78', 21: '82', 22: '86', 23: '90', 24: '94'}
SF = 21
ELEICOES = ['2023', '2023-2t', '2019', '2019-paso']


def chave(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9 ]', ' ', s).split()


def base_sf(c):
    return int(c[:4]) if not c.isdigit() else int(c)


# ------------------------------------------------------------------ desenho
desenho = {}  # distrito → {código: [features]}
for f in sorted(glob.glob(os.path.join(TART, '2021', '*.geojson'))):
    g = json.load(open(f))
    for ft in g['features']:
        p = ft['properties']
        d = int(p['codprov'])
        desenho.setdefault(d, collections.defaultdict(list))[p['circuito']].append(ft)


def unidade(d, c, cods, sf_geo=False):
    """id da unidade do mapa para o circuito c (DINE) no distrito d, ou None. Santa Fe: em 2019 a DINE usa a numeração
    do desenho (00413, 0413A); em 2023, número×10 + dígito (04130, 04134)"""
    if d == SF:
        n = base_sf(c) if sf_geo else int(c) // 10 if c.isdigit() else None
        return f'{INDEC[d]}S{n:04d}' if n is not None and any(base_sf(x) == n for x in cods) else None
    if c in cods: return INDEC[d] + c
    if c[-1].isalpha() and '0' + c[:4] in cods: return INDEC[d] + '0' + c[:4]
    return None


def rotulo(cod):
    return cod.lstrip('0') or '0'


# ------------------------------------------------------------------ votos
os.makedirs(SAIDA, exist_ok=True)
relatorio = {}
secoes_nome = {}
secao_dine = {}
for slug in ELEICOES:
    arq = os.path.join(DINE, f'{slug}.csv')
    if not os.path.exists(arq): continue
    pres = json.load(open(f'public/data/ar/presidente/{slug}.json'))
    cands = pres['cands']
    n = len(cands)
    for r in csv.DictReader(open(os.path.join(DINE, f'{slug}-ambitos.csv'), encoding='utf-8-sig')):
        secoes_nome[(int(r['distrito_id']), int(r['seccion_id']))] = r['seccion_nombre']

    def idx_de(ag):
        a = chave(ag)
        for i, c in enumerate(cands):
            s = chave(c['s'])
            if s and (a[:len(s)] == s or s[:len(a)] == a): return i
        return n
    idxs = {}
    sf_geo = any(r.split(';')[0] == '21' and r.split(';')[2][-1].isalpha() for r in open(arq))
    linhas = collections.defaultdict(lambda: [0, 0, 0, 0] + [0] * (n + 1))
    nao = collections.Counter()
    tot = collections.Counter()
    for r in csv.DictReader(open(arq), delimiter=';'):
        d = int(r['distrito_id']); c = r['circuito_id']; c = c[1:] if len(c) == 6 and c[0] == '0' else c; t = r['tipo']; v = int(r['votos'])
        u = unidade(d, c, desenho.get(d, {}), sf_geo)
        if t != 'ELECTORES': tot['votos'] += v
        if not u:
            if t != 'ELECTORES': nao['votos'] += v
            nao[(d, c)] = 1
            continue
        secao_dine.setdefault(u, int(r['seccion_id']))
        x = linhas[(d, u)]
        if t == 'ELECTORES': x[0] += v
        elif t == 'POSITIVO':
            if r['agrupacion'] not in idxs: idxs[r['agrupacion']] = idx_de(r['agrupacion'])
            x[4 + idxs[r['agrupacion']]] += v
        elif t == 'EN BLANCO': x[2] += v
        elif t == 'NULO': x[3] += v
        if t != 'ELECTORES': x[1] += v
    print(slug, 'agrupações →', {k: (cands[i]['k'] if i < n else 'outros') for k, i in idxs.items()})
    por_prov = collections.defaultdict(lambda: {'uni': {}, 'nomes': {}, 'p': {}})
    for (d, u), x in linhas.items():
        comp = x[:4]
        for i, v in enumerate(x[4:]):
            if v: comp += [i, v]
        o = por_prov[INDEC[d]]
        o['uni'][u] = comp
    os.makedirs(f'public/data/ar/circ/{slug}', exist_ok=True)
    for prov, o in por_prov.items():
        o['fonte'] = (f'DINE, escrutinio provisorio {slug[:4]}: votos por mesa sumados por circuito electoral. '
                      'Circuitos 2021: tartagalensis/circuitos_electorales_AR (CC BY 4.0).')
        json.dump(o, open(f'public/data/ar/circ/{slug}/{prov}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    relatorio[slug] = {'circuitos_sem_desenho': sum(1 for k in nao if k != 'votos'),
                       'votos_fora_pct': round(100 * nao['votos'] / max(tot['votos'], 1), 2),
                       'unidades': len(linhas)}
    relatorio[slug + '_sem_desenho'] = collections.Counter(INDEC[k[0]] for k in nao if k != 'votos')

# ------------------------------------------------------------------ desenhos por província, com nome e seção
nomes_por_prov = collections.defaultdict(dict)
for d, cods in desenho.items():
    prov = INDEC[d]
    grupos = collections.defaultdict(list)
    for c, fts in cods.items():
        u = f'{prov}S{base_sf(c):04d}' if d == SF else prov + c
        grupos[u].append((c, fts))
    unidades = []
    for u, itens in grupos.items():
        rings, deptos = [], set()
        for c, fts in itens:
            for ft in fts:
                if ft['properties'].get('coddepto'): deptos.add(int(ft['properties']['coddepto']))
                gm = ft['geometry']
                polys = gm['coordinates'] if gm['type'] == 'MultiPolygon' else [gm['coordinates']] if gm['type'] == 'Polygon' else []
                for pol in polys:
                    for r in pol:
                        if len(r) >= 4: rings.append([round(v, 6) for pt in r for v in pt[:2]])
        if not rings: continue
        cs = sorted(c for c, _ in itens)
        nome = f'Circuito {rotulo(cs[0])}' + (f'–{rotulo(cs[-1])}' if len(cs) > 1 else '')
        sec = secao_dine.get(u) or (min(deptos) if deptos else 0)
        p = secoes_nome.get((d, sec), '')
        nomes_por_prov[prov][u] = (nome, p)
        unidades.append({'id': u, 'secao': sec, 'rings': rings})
    json.dump({'unidades': unidades}, open(os.path.join(SAIDA, f'{prov}.json'), 'w'))

for slug in ELEICOES:
    for f in glob.glob(f'public/data/ar/circ/{slug}/*.json'):
        prov = os.path.basename(f)[:2]
        o = json.load(open(f))
        o['nomes'] = {u: v[0] for u, v in nomes_por_prov[prov].items()}
        o['p'] = {u: v[1] for u, v in nomes_por_prov[prov].items()}
        json.dump(o, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
print(json.dumps(relatorio, ensure_ascii=False, indent=1, default=dict))
