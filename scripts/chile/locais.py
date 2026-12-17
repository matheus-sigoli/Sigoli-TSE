#!/usr/bin/env python3
"""
Chile (ADR 0049): presidencial de 2025 (1ª e 2ª votação) por LOCAL DE VOTAÇÃO.

Fontes (ramo cl-servel, scripts/chile/servel-baixar.sh e escolas-baixar.sh):
- SERVEL, "Descargar datos de elección" dos relatórios Power BI: votação e participação mesa a mesa (xlsx);
- Mineduc (camada EQUIPAMIENTOS da IDE): escolas, jardins infantis e ensino superior com coordenadas. A SERVEL não
  publica as coordenadas dos locais; como quase todos são escolas, cada local é posto no ponto da escola de mesmo nome
  na mesma comuna (semelhança de nome >= 88, com uma palavra própria em comum). Local sem par fica sem ponto no mapa,
  mas seus votos continuam na comuna.

Saída: public/data/cl/locais/{eleicao}/{regiao}.json =
  {cands: [k...], lv: {id: linha}, nomes: {id: nome}, com: {id: comuna}, pts: {id: [lon, lat]}}
(linha como no arquivo da eleição: inscritos, votos emitidos, brancos, nulos, votos de cada candidato na ordem de cands).
Distritos censais (como os bairros do Brasil): se houver PASTA_INE/distritos-2017.geojson.gz (manzanas urbanas do Censo
2017 juntadas por distrito, scripts/chile/ine-distritos.py), cada local com ponto entra no distrito que o contém e o
arquivo ganha `bai` (linhas por distrito) e `nomesBai`; a malha vai para public/geo/cl/distritos/{regiao}.json.
Uso: python3 scripts/chile/locais.py PASTA_SERVEL [PASTA_INE]
"""
import collections, json, os, re, sys, unicodedata
import openpyxl
from rapidfuzz import fuzz, process

PASTA = sys.argv[1]
INE = sys.argv[2] if len(sys.argv) > 2 else None
distritos = None
if INE:
    import gzip
    from shapely.geometry import shape, Point
    from shapely.strtree import STRtree
    fc = json.load(gzip.open(f'{INE}/distritos-2017.geojson.gz'))
    feats = [f for f in fc['features'] if f['geometry']]
    geoms = [shape(f['geometry']) for f in feats]
    arvore = STRtree(geoms)
    distritos = {'ids': [f['properties']['id'] for f in feats], 'geoms': geoms, 'arvore': arvore,
                 'nomes': {f['properties']['id']: (f['properties'].get('nome') or '').title() for f in feats}, 'feats': feats}

    def distrito_de(lon, lat):
        p = Point(lon, lat)
        for i in arvore.query(p):
            if geoms[i].contains(p):
                return distritos['ids'][i]
        return None
ELEICOES = {'2025': '2025_11_Presidencial_1V_Datos_Eleccion_v2.xlsx', '2025-2v': '2025_12_Presidencial_2V_Datos_Eleccion_v2.xlsx'}
GENERICAS = set('ESCUELA LICEO COLEGIO INSTITUTO BASICA PARTICULAR CENTRO EDUCACIONAL EDUCACION JARDIN INFANTIL SALA CUNA '
                'UNIVERSIDAD SEDE DE DEL LA LAS LOS EL Y SAN SANTA CHILE COMPLEJO POLIVALENTE BICENTENARIO TECNICO PROFESIONAL '
                'RURAL MUNICIPAL ANEXO GIMNASIO L1 L2 L3 L4 L5 INTERNADO SCHOOL COLLEGE'.split())


def norm(s):
    s = unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().upper()
    s = re.sub(r'[^A-Z0-9 ]', ' ', s)
    rep = {'ESC': 'ESCUELA', 'LIC': 'LICEO', 'COL': 'COLEGIO', 'COLEG': 'COLEGIO', 'INST': 'INSTITUTO', 'INS': 'INSTITUTO',
           'BAS': 'BASICA', 'PART': 'PARTICULAR', 'EDUC': 'EDUCACIONAL', 'STA': 'SANTA', 'STO': 'SANTO', 'PDTE': 'PRESIDENTE',
           'CDTE': 'COMANDANTE', 'PROF': 'PROFESOR', 'POLIV': 'POLIVALENTE'}
    t = [rep.get(w, w) for w in s.split()]
    return ' '.join(w for w in t if w and not re.fullmatch(r'[A-Z]|[A-Z]?\d+|N|NO|NRO', w))


def proprias(s):
    return {w for w in s.split() if w not in GENERICAS and len(w) > 2}


# escolas por comuna
esc = collections.defaultdict(list)
for f, nm, cm in [('escolas-3.ndjson', 'NOM_RBD', 'NOM_COM_RB'), ('escolas-4.ndjson', 'NOM_ESTAB', 'NOM_COM_ES'), ('escolas-5.ndjson', 'NOMBRE_INS', 'COMUNA')]:
    for l in open(f'{PASTA}/{f}', encoding='utf-8'):
        a = json.loads(l)
        if not a.get('LATITUD') or not a.get('LONGITUD'):
            continue
        nome = a[nm] + (' ' + a['NOMBRE_INM'] if a.get('NOMBRE_INM') else '')
        esc[norm(a[cm])].append((norm(nome), round(a['LONGITUD'], 5), round(a['LATITUD'], 5)))


def ponto(comuna, local):
    c = esc.get(norm(comuna)) or []
    if not c:
        return None
    alvo = norm(local)
    m = process.extractOne(alvo, [x[0] for x in c], scorer=fuzz.token_set_ratio)
    if not m or m[1] < 88 or not (proprias(alvo) & proprias(m[0])):
        return None
    return list(c[m[2]][1:])


def ler(arq, aba):
    ws = openpyxl.load_workbook(arq, read_only=True)[aba]
    for r in ws.iter_rows(min_row=8, values_only=True):
        if r[0] is not None:
            yield r


for slug, xlsx in ELEICOES.items():
    base = json.load(open(f'public/data/cl/presidente/{slug}.json'))
    cod = {norm(v): k for k, v in base['nomes'].items() if len(k) == 5}
    # grafias da SERVEL de 2025 diferentes das do arquivo histórico
    for a, b in {'AYSEN': '11201', 'CABO DE HORNOS EX NAVARINO': '12201', 'COYHAIQUE': '11101', 'LLAY LLAY': '05703',
                 'MARCHIGUE': '06204', 'HIGGINS': '11302', 'PAIHUANO': '04105', 'TREHUACO': '16207'}.items():
        cod[a] = b
    # candidato pelo primeiro nome + primeiro sobrenome, contra a chave do arquivo da eleição (ex.: joseantoniokastrist)
    chaves = [c['k'] for c in base['cands']]
    arq = f'{PASTA}/{xlsx}'
    linhas = collections.defaultdict(lambda: [0] * (4 + len(chaves)))
    nomes, com, sem_comuna = {}, {}, set()
    ids = {}

    def idl(comuna, local):
        k = (comuna, local)
        if k not in ids:
            c = cod.get(norm(comuna))
            if not c:
                sem_comuna.add(comuna)
                return None
            n = sum(1 for x in ids.values() if x and x.startswith(c + '-')) + 1
            ids[k] = f'{c}-{n:03d}'
            nomes[ids[k]] = local.strip().title().replace(' De ', ' de ').replace(' Del ', ' del ').replace(' La ', ' la ').replace(' Y ', ' y ')
            com[ids[k]] = c
        return ids[k]

    for r in ler(arq, 'Participación en Chile'):
        i = idl(r[4], r[6])
        if i:
            linhas[i][0] += r[8] or 0
            linhas[i][1] += r[9] or 0
    faltou = collections.Counter()
    for r in ler(arq, 'Votación en Chile'):
        i = idl(r[4], r[6])
        if not i:
            continue
        v = r[12] or 0
        if r[9] == 'VOTOS NULOS':
            linhas[i][3] += v
        elif r[9] == 'VOTOS EN BLANCO':
            linhas[i][2] += v
        else:
            k = re.sub(r'[^a-z]', '', unicodedata.normalize('NFD', f'{r[9]}{r[10]}{r[11] or ""}').encode('ascii', 'ignore').decode().lower())
            j = next((x for x, c in enumerate(chaves) if k.startswith(c) or c.startswith(k[:len(c)])), None)
            if j is None:
                faltou[k] += v
            else:
                linhas[i][4 + j] += v
    assert not faltou, faltou
    pts = {}
    for (comuna, local), i in ids.items():
        p = ponto(comuna, local)
        if p:
            pts[i] = p
    por_reg = collections.defaultdict(lambda: {'cands': chaves, 'lv': {}, 'nomes': {}, 'com': {}, 'pts': {}})
    for i, l in linhas.items():
        g = por_reg[i[:2]]
        g['lv'][i] = l
        g['nomes'][i] = nomes[i]
        g['com'][i] = com[i]
        if i in pts:
            g['pts'][i] = pts[i]
            if distritos:
                d = distrito_de(*pts[i])
                # o distrito tem de ser da mesma comuna do local (evita ponto de escola homônima perto da divisa)
                if d and d[:5] == com[i]:
                    g.setdefault('bai', {})
                    g.setdefault('nomesBai', {})
                    g['bai'][d] = [a + b for a, b in zip(g['bai'].get(d, [0] * len(l)), l)]
                    g['nomesBai'][d] = distritos['nomes'].get(d) or d
    os.makedirs(f'public/data/cl/locais/{slug}', exist_ok=True)
    for reg, g in por_reg.items():
        json.dump(g, open(f'public/data/cl/locais/{slug}/{reg}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    if distritos:
        nb = sum(len(g.get('bai', {})) for g in por_reg.values())
        print(slug, nb, 'distritos censais com local')
    tv = sum(l[1] for l in linhas.values())
    tp = sum(l[1] for i, l in linhas.items() if i in pts)
    soma = [sum(c) for c in zip(*linhas.values())]
    print(slug, len(linhas), 'locais;', len(pts), f'com ponto ({tp * 100 / tv:.1f}% dos votos); sem comuna: {sorted(sem_comuna)}')
    print('  total locais', soma[:4], 'cands', soma[4:], '| arquivo da eleição (país sem exterior):', [a - (b or 0) for a, b in zip(base['nac'], base.get('ext', [0] * len(base['nac'])))][:6])


# malha dos distritos por região (para scripts/paises/malha-simples.mjs)
if distritos:
    prep = {'n1': [], 'n3': [{'id': f['properties']['id'], 'n1': f['properties']['id'][:2], 'g': f['geometry']} for f in distritos['feats']]}
    json.dump(prep, open('/tmp/cl-distritos-prep.json', 'w'))
    print('prep dos distritos em /tmp/cl-distritos-prep.json')
