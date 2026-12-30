"""
Circuitos de 2003, 2007, 2011 e 2015 (1º e 2º turno) a partir do mapa interativo do acervo
(«mapa_argentina_2003_2023.html», pasta Resultado; ADR 0132).

O HTML traz, por eleição, os votos de cada candidato por unidade (circuito, ou o total de um departamento ou cidade onde
não há circuito) e a ligação de cada desenho de circuito de 2021 a uma unidade. Entram só as unidades que são um circuito
com um desenho só (as fundidas ou só com o total do departamento ficam de fora; o total da província continua o oficial).
Conferido com a DINE em 2023 (2º turno): 1.783 de 1.786 circuitos iguais.

Uso: python3 scripts/argentina/circuitos-html.py MAPA.html
"""
import json, os, re, sys, collections, unicodedata
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
html = open(sys.argv[1], encoding='utf8').read()
sc = re.findall(r'<script[^>]*>(.*?)</script>', html, re.S)
sc = next(s for s in sc if 'const DB=' in s)
db, _ = json.JSONDecoder().raw_decode(sc[sc.find('const DB=') + 9:])
G = db['T']['2021']['objects']['c']['geometries']
PROV = {'Buenos Aires Ciudad': '02', 'Ciudad Autónoma de Buenos Aires': '02', 'Buenos Aires': '06', 'Catamarca': '10', 'Córdoba': '14',
        'Corrientes': '18', 'Chaco': '22', 'Chubut': '26', 'Entre Ríos': '30', 'Formosa': '34', 'Jujuy': '38', 'La Pampa': '42', 'La Rioja': '46',
        'Mendoza': '50', 'Misiones': '54', 'Neuquén': '58', 'Río Negro': '62', 'Salta': '66', 'San Juan': '70', 'San Luis': '74',
        'Santa Cruz': '78', 'Santa Fe': '82', 'Santiago del Estero': '86', 'Tucumán': '90', 'Tierra del Fuego': '94'}
ELEICOES = {'2003': '2003', '2007': '2007', '2011': '2011', '2015-1': '2015', '2015-2': '2015-2t'}
sa = lambda s: unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
FONTE = ('Mapa interativo «Argentina 2003 a 2023 por circuito» do acervo Sigoli.TSE (votos por circuito electoral, '
         'compilados dos resultados oficiais por mesa). Circuitos 2021: tartagalensis/circuitos_electorales_AR (CC BY 4.0).')

# ids dos desenhos do site (public/geo/ar/circ): circuito com letra sem desenho próprio vai para o circuito-mãe;
# Santa Fe usa o número-base («82S0413», ADR 0041)
MALHA = {}
def id_site(pc, c):
    if pc not in MALHA:
        g = json.load(open(os.path.join(RAIZ, f'public/geo/ar/circ/{pc}.json')))
        MALHA[pc] = {x['id'] for x in list(g['objects'].values())[0]['geometries']}
    base = re.match(r'\d+', c).group(0) if re.match(r'\d+', c) else c
    for cand in ((pc + c.zfill(5), pc + base.zfill(5)) if pc != '82' else (f'82S{base.zfill(4)}',)):
        if cand in MALHA[pc]: return cand
    return None

for el, slug in ELEICOES.items():
    e = db['E'][el]
    site = json.load(open(os.path.join(RAIZ, f'public/data/ar/presidente/{slug}.json'), encoding='utf8'))
    nomes_site = [sa(c.get('n') or c.get('nome') or '') for c in site['cands']]
    n = len(site['cands'])
    idx = []
    for c in e['cands']:
        nome = sa(re.sub(r'\s*\(.*$', '', c)).replace('c. kirchner', 'kirchner')
        if nome in ('others', 'outros'): idx.append(n); continue
        sob = nome.split()[-1] if nome != 'rodriguez saa' else 'rodriguez saa'
        js = [j for j, s in enumerate(nomes_site) if s.endswith(sob) or sob in s]
        if len(js) != 1: sys.exit(f'{el}: candidato {c!r} não casou ({js})')
        idx.append(js[0])
    geos = collections.defaultdict(list)
    for g, k in enumerate(e['a']['2021']): geos[k].append(g)
    por_prov = collections.defaultdict(lambda: {'uni': {}, 'nomes': {}, 'p': {}})
    for k, gs in geos.items():
        u = e['u'][k]
        if u['t'] != 0 or len(gs) != 1: continue
        pr = G[gs[0]]['properties']; pc = PROV[pr['p']]
        cid = id_site(pc, str(pr['c']))
        if not cid: continue
        d = por_prov[pc]
        v = d.setdefault('_v', {}).setdefault(cid, collections.defaultdict(int))
        for j, x in zip(idx, u['v']): v[j] += x
        d['nomes'][cid] = f'Circuito {re.sub(r"^82S0*", "", cid) if pc == "82" else cid[2:].lstrip("0")}'; d['p'][cid] = (pr.get('n') or '').upper()
    for d in por_prov.values():
        for cid, v in d.pop('_v', {}).items():
            lin = [0, 0, 0, 0]
            for j in sorted(v):
                if v[j]: lin += [j, v[j]]
            d['uni'][cid] = lin
    pasta = os.path.join(RAIZ, f'public/data/ar/circ/{slug}'); os.makedirs(pasta, exist_ok=True)
    for pc, d in por_prov.items():
        json.dump({**d, 'fonte': FONTE}, open(os.path.join(pasta, f'{pc}.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(slug, sum(len(d['uni']) for d in por_prov.values()), 'circuitos em', len(por_prov), 'províncias; candidatos', idx)
