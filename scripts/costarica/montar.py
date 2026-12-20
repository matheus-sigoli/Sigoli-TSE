"""Costa Rica (ADR 0062): eleição presidencial por província, cantão e distrito administrativo, 2002–2026.

Fonte: "Cómputo de votos" do Tribunal Supremo de Elecciones (www.tse.go.cr/estadisticas_elecciones.html), em Excel:
os quadros por partido "según cantón y distrito administrativo" (2010–2026) ou "según cantón, distrito y distrito
electoral" (2002 e 2006, onde se lê só a linha de cada distrito). Cada linha: juntas, eleitorado, votos recebidos,
válidos por partido, nulos e brancos. O voto no exterior (desde 2014) vem do quadro por província.
Os nomes dos candidatos: os dos arquivos que o site já tinha (ADR 0050) e, em 2022 e 2026, as listas do TSE.

Uso: python3 scripts/costarica/montar.py PASTA_COM_OS_ZIPS_EXTRAIDOS
"""
import glob
import json
import os
import re
import sys
import unicodedata
import warnings
from collections import defaultdict

import openpyxl
import xlrd

warnings.filterwarnings('ignore')
X = sys.argv[1]
OUT = 'public/data/cr/presidente'
PROV = {'SAN JOSE': '01', 'ALAJUELA': '02', 'CARTAGO': '03', 'HEREDIA': '04', 'GUANACASTE': '05', 'PUNTARENAS': '06', 'LIMON': '07'}


def norm(s):
    s = unicodedata.normalize('NFD', str(s)).encode('ascii', 'ignore').decode().upper()
    return re.sub(r'\s+', ' ', re.sub(r'[^A-Z0-9 ]', ' ', s)).strip()


def num(x):
    if x in (None, '', '-'):
        return 0
    try:
        return int(round(float(x)))
    except (TypeError, ValueError):
        return 0


def folhas(f):
    if f.endswith('.xls'):
        wb = xlrd.open_workbook(f, on_demand=True)
        for n in wb.sheet_names():
            sh = wb.sheet_by_name(n)
            yield n, [sh.row_values(i) for i in range(sh.nrows)]
    else:
        wb = openpyxl.load_workbook(f, read_only=True, data_only=True)
        for n in wb.sheetnames:
            yield n, [list(r) for r in wb[n].iter_rows(values_only=True)]


def ler_quadro(rows):
    """{distrito (PPCCDD): [eleitorado, recebidos, nulos, brancos, {partido: votos}]} e os nomes"""
    titulo = norm(' '.join(str(x) for r in rows[:6] for x in r if x not in (None, '')))
    m = re.search(r'(' + '|'.join(PROV) + r')', titulo)
    if not m:
        return None
    p = PROV[m.group(1)]
    # cabeçalho: a linha com ELECTORADO, a coluna TOTAL GENERAL, a de TOTAL (válidos) e as de NULOS e BLANCOS
    cab = None
    for i, r in enumerate(rows[:15]):
        if any(norm(x).startswith('ELECTOR') for x in r if x):
            cab = i
            break
    if cab is None:
        return None
    hdr = rows[cab:cab + 4]
    def col(pred):
        for r in hdr:
            for j, x in enumerate(r):
                if x not in (None, '') and pred(norm(x)):
                    return j
        return None
    c_el = col(lambda s: s.startswith('ELECTOR'))
    c_tg = col(lambda s: s == 'TOTAL GENERAL')
    c_nu = col(lambda s: s.startswith('NULOS') or s == 'VOTOS NULOS')
    c_bl = col(lambda s: s.startswith('BLANCOS') or s == 'VOTOS BLANCOS')
    # linha dos partidos: a que tem TOTAL seguido de nomes
    partidos = {}
    for r in hdr:
        js = [j for j, x in enumerate(r) if x not in (None, '') and norm(x) == 'TOTAL']
        if js and js[0] != c_tg:
            j0 = js[0]
            for j in range(j0 + 1, len(r)):
                if r[j] in (None, ''):
                    continue
                s = norm(r[j])
                if s.startswith('NULOS') or s.startswith('BLANCOS') or s.startswith('ABSTENC') or s.startswith('VOTOS'):
                    break
                partidos[j] = s
            break
    res, nomes = {}, {}
    cant = None
    eleitoral = 'ELECTORAL' in titulo
    seq = ncant = 0
    for r in rows[cab + 3:]:
        if not r or r[0] in (None, ''):
            continue
        lab = norm(r[0])
        mc = re.match(r'CANTON (\d+) (.*)', lab) or re.match(r'CANTON ()(?:DE )?(.*)', lab)
        md = re.match(r'DISTRITO (\d+) (.*)', lab)
        if mc:
            ncant = int(mc.group(1)) if mc.group(1) else ncant + 1  # "CANTÓN DE POCOCÍ" sem número: o seguinte
            if p == '03' and ncant == 15:  # "CANTÓN 15 TURRIALBA" (2º turno de 2018 e 2022): é o 5
                ncant = 5
            cant = f'{p}{ncant:02d}'
            seq = 0
            nomes[cant] = re.sub(r'\d+/$', '', re.sub(r'^CANT[OÓ]N\s+(\d+\s+|DE\s+)?', '', str(r[0]).strip(), flags=re.I)).strip().title()
        elif cant and (md or (not eleitoral and not lab.startswith(('PROVINCIA', 'TOTAL')) and isinstance(r[1], (int, float)))):
            # 2010–2026: alguns quadros trazem só o nome do distrito, na ordem do código
            seq = int(md.group(1)) if md else seq + 1
            d = f'{cant}{seq:02d}'
            if d in res:  # 2002/2006: a mesma linha não se repete; se repetir, é outro quadro
                continue
            nomes[d] = re.sub(r'\d+/$', '', re.sub(r'^DISTRITO\s+\d+\s+', '', str(r[0]).strip(), flags=re.I)).strip().title()
            res[d] = [num(r[c_el]), num(r[c_tg]), num(r[c_nu]) if c_nu is not None else 0, num(r[c_bl]) if c_bl is not None else 0,
                      {nm: num(r[j]) for j, nm in partidos.items()}]
    return p, titulo, res, nomes


def ler_ano(arqs, cargo='PRESIDENCIA'):
    """{'1': {...}, '2': {...}} por volta (FEBRERO = 1ª, ABRIL = 2ª)"""
    voltas = defaultdict(dict)
    nomes = {}
    for f in arqs:
        for n, rows in folhas(f):
            t = norm(' '.join(str(x) for r in rows[:6] for x in r if x not in (None, '')))
            if cargo not in t or 'DISTRITO' not in t or 'CANTON' not in t:
                continue
            if 'SEGUN PROVINCIA' in t or 'COSTA RICA' in t.split('PRESIDENCIA')[0][:40] and 'SAN JOSE' not in t[:80]:
                continue
            q = ler_quadro(rows)
            if not q:
                continue
            p, titulo, res, nm = q
            volta = '2' if 'ABRIL' in titulo else '1'
            if 'ELECTORAL' in titulo and any(k[:2] == p for k in voltas[volta]):
                continue  # já lido do quadro por distrito administrativo
            voltas[volta].update(res)
            nomes.update(nm)
    return voltas, nomes


ANTIGOS = {
    'LIBERACION NACIONAL': 'PLN', 'UNIDAD SOCIAL CRISTIANA': 'PUSC', 'ACCION CIUDADANA': 'PAC', 'MOVIMIENTO LIBERTARIO': 'ML',
    'RENOVACION COSTARRICENSE': 'RC', 'UNION PARA EL CAMBIO': 'UPC', 'UNION NACIONAL': 'UN', 'ACCESIBILIDAD SIN EXCLUSION': 'PASE',
    'FRENTE AMPLIO': 'Frente Amplio', 'PATRIA NUEVA': 'Patria Nueva', 'RESTAURACION NACIONAL': 'Restauración Nacional',
    'INTEGRACION NACIONAL': 'PIN',
}
NOVOS = {
    2022: {'LIBERACION NACIONAL': ('PLN', 'José María Figueres', 'PLN', '#00843d'), 'PROGRESO SOCIAL DEMOCRATICO': ('PPSD', 'Rodrigo Chaves', 'Progreso Social Democrático', None),
           'NUEVA REPUBLICA': ('PNR', 'Fabricio Alvarado', 'Nueva República', None), 'LIBERAL PROGRESISTA': ('PLP', 'Eli Feinzaig', 'Liberal Progresista', None),
           'UNIDAD SOCIAL CRISTIANA': ('PUSC', 'Lineth Saborío', 'PUSC', '#1f3a93'), 'FRENTE AMPLIO': ('Frente Amplio', 'José María Villalta', 'Frente Amplio', '#b8860b')},
    2026: {'PUEBLO SOBERANO': ('PPSO', 'Laura Fernández', 'Pueblo Soberano', None), 'LIBERACION NACIONAL': ('PLN', 'Álvaro Ramos', 'PLN', '#00843d'),
           'COALICION AGENDA CIUDADANA': ('CAC', 'Claudia Dobles', 'Coalición Agenda Ciudadana', None), 'FRENTE AMPLIO': ('Frente Amplio', 'Ariel Robles', 'Frente Amplio', '#b8860b'),
           'UNIDAD SOCIAL CRISTIANA': ('PUSC', 'Juan Carlos Hidalgo', 'PUSC', '#1f3a93'), 'NUEVA REPUBLICA': ('PNR', 'Fabricio Alvarado', 'Nueva República', None),
           'LIBERAL PROGRESISTA': ('PLP', 'Eli Feinzaig', 'Liberal Progresista', None), 'AVANZA': ('Avanza', 'José Miguel Aguilar', 'Avanza', None),
           'UNIDOS PODEMOS': ('PUP', 'Natalia Díaz', 'Unidos Podemos', None), 'CENTRO DEMOCRATICO Y SOCIAL': ('CDS', 'Ana Virginia Calzada', 'Centro Democrático y Social', None),
           'ESPERANZA NACIONAL': ('PEN', 'Claudio Alpízar', 'Esperanza Nacional', None), 'INTEGRACION NACIONAL': ('PIN', 'Luis Esteban Amador', 'PIN', None)},
}
# deputados: siglas e cores dos partidos (as mesmas da eleição presidencial)
SIGLAS = {**{k: v for k, v in ANTIGOS.items()}, 'PROGRESO SOCIAL DEMOCRATICO': 'PPSD', 'NUEVA REPUBLICA': 'PNR', 'LIBERAL PROGRESISTA': 'PLP',
          'PUEBLO SOBERANO': 'PPSO', 'COALICION AGENDA CIUDADANA': 'CAC', 'UNIDOS PODEMOS': 'PUP', 'AVANZA': 'Avanza'}
NOMES_P = {'LIBERACION NACIONAL': 'Liberación Nacional', 'UNIDAD SOCIAL CRISTIANA': 'Unidad Social Cristiana', 'ACCION CIUDADANA': 'Acción Ciudadana',
           'MOVIMIENTO LIBERTARIO': 'Movimiento Libertario', 'RENOVACION COSTARRICENSE': 'Renovación Costarricense', 'FRENTE AMPLIO': 'Frente Amplio',
           'RESTAURACION NACIONAL': 'Restauración Nacional', 'INTEGRACION NACIONAL': 'Integración Nacional', 'PROGRESO SOCIAL DEMOCRATICO': 'Progreso Social Democrático',
           'NUEVA REPUBLICA': 'Nueva República', 'LIBERAL PROGRESISTA': 'Liberal Progresista', 'PUEBLO SOBERANO': 'Pueblo Soberano',
           'COALICION AGENDA CIUDADANA': 'Coalición Agenda Ciudadana', 'UNIDOS PODEMOS': 'Unidos Podemos', 'ACCESIBILIDAD SIN EXCLUSION': 'Accesibilidad sin Exclusión',
           'UNION NACIONAL': 'Unión Nacional', 'UNION PARA EL CAMBIO': 'Unión para el Cambio', 'PATRIA NUEVA': 'Patria Nueva', 'AVANZA': 'Avanza'}
CORES = {'PLN': '#00843d', 'PUSC': '#1f3a93', 'PAC': '#f4c300', 'ML': '#c11f2f', 'Frente Amplio': '#b8860b', 'Restauración Nacional': '#1e88e5'}
DATAS = {'2002': '03/02/2002', '2002-2t': '07/04/2002', '2006': '05/02/2006', '2010': '07/02/2010', '2014': '02/02/2014', '2014-2t': '06/04/2014',
         '2018': '04/02/2018', '2018-2t': '01/04/2018', '2022': '06/02/2022', '2022-2t': '03/04/2022', '2026': '01/02/2026'}


def gravar(slug, ano, dados, nomes, cargo='presidente'):
    os.makedirs(f'public/data/cr/{cargo}', exist_ok=True)
    antes = f'public/data/cr/{cargo}/{slug}.json'
    ref = f'/tmp/cr-antes/presidente/{slug}.json'
    ant = json.load(open(ref)) if os.path.exists(ref) and cargo == 'presidente' else None
    tot = defaultdict(int)
    for l in dados.values():
        for k, v in l[4].items():
            tot[k] += v
    val = sum(tot.values())
    if cargo == 'diputados':
        chave = {p: SIGLAS.get(p, p.title()) for p in tot if tot[p] >= 0.01 * val}
        cands = [{'k': chave[p], 'n': p.title() if p not in SIGLAS else NOMES_P.get(p, p.title()), 's': chave[p] if p in SIGLAS else '',
                  **({'cor': CORES[chave[p]]} if chave[p] in CORES else {})} for p in sorted(chave, key=lambda p: -tot[p])]
    elif ano in NOVOS:
        mapa = NOVOS[ano]
        chave = {p: mapa[p][0] for p in tot if p in mapa and tot[p] >= 0.01 * val}
        cands = [{'k': mapa[p][0], 'n': mapa[p][1], 's': mapa[p][2], **({'cor': mapa[p][3]} if mapa[p][3] else {})}
                 for p in sorted(chave, key=lambda p: -tot[p])]
    else:
        por_k = {c['k']: c for c in ant['cands'] if c['k'] != 'Outros'}
        chave = {p: ANTIGOS[p] for p in tot if p in ANTIGOS and ANTIGOS[p] in por_k}
        cands = [por_k[chave[p]] for p in sorted(chave, key=lambda p: -tot[p])]
        falta = set(por_k) - set(chave.values())
        if falta:
            raise SystemExit(f'{slug}: sem coluna para {falta}: {sorted(tot)}')
    outros = [p for p in tot if p not in chave and tot[p] > 0]
    if outros:
        cands.append({'k': 'Outros', 'n': 'Outros', 's': '', 'cor': '#9e9e9e'})
    ks = [c['k'] for c in cands]
    def linha(l):
        v = defaultdict(int)
        for p, x in l[4].items():
            v[chave.get(p, 'Outros')] += x
        return [l[0], l[1], l[3], l[2]] + [v[k] for k in ks]
    n3 = {d: linha(l) for d, l in sorted(dados.items())}
    soma = lambda ls: [sum(x) for x in zip(*ls)]
    n2 = {c: soma([l for d, l in n3.items() if d[:4] == c]) for c in sorted({d[:4] for d in n3})}
    n1 = {p: soma([l for d, l in n3.items() if d[:2] == p]) for p in sorted({d[:2] for d in n3})}
    arq = {'eleicao': slug, 'data': DATAS[slug.replace('dip-', '')], 'cands': cands, 'nac': soma(list(n1.values())), 'n1': n1, 'n2': n2, 'n3': n3,
           'nomes': {k: nomes.get(k, k) for k in list(n2) + list(n3)}}
    json.dump(arq, open(antes, 'w'), ensure_ascii=False, separators=(',', ':'))
    v = sum(arq['nac'][4:])
    print(slug, 'distritos', len(n3), 'eleitorado', arq['nac'][0], 'recebidos', arq['nac'][1], 'válidos', v,
          ' '.join(f"{c['s'] or c['k']} {x / v:.2%}" for c, x in list(zip(cands, arq['nac'][4:]))[:4]),
          '| antes:', ant['nac'][1] if ant else '-')


def recodificar(dados, nomes, ref):
    """códigos de 2026 (os da malha): um distrito cujo nome não bate com o do mesmo código vai para o código que tem esse
    nome na mesma província (quadros sem número, que contamos em ordem, e os distritos que mudaram de cantão: Río Cuarto,
    Monteverde e Puerto Jiménez viraram cantões)"""
    chave = lambda x: norm(x).replace(' ', '')
    por_nome = defaultdict(list)
    for c, nm in ref.items():
        if len(c) == 6:
            por_nome[(c[:2], chave(nm))].append(c)
    novo, nn = {}, {}
    ok = lambda c: c in ref and chave(ref[c]) == chave(nomes.get(c, ''))
    for c, l in dados.items():  # primeiro os que batem
        if ok(c):
            novo[c] = l
            nn[c] = ref[c]
    for c, l in dados.items():
        if ok(c):
            continue
        nm = nomes.get(c, '')
        if c == '060702' and chave(nm) == 'JIMENEZ':  # 2002: o distrito Jiménez de Golfito é o atual cantão Puerto Jiménez
            nm = 'Puerto Jiménez'
        cs = [x for x in por_nome.get((c[:2], chave(nm)), []) if x not in novo]
        alvo = cs[0] if len(cs) == 1 else c
        if alvo in novo:
            print(f'  aviso: {c} {nm} sem lugar próprio (fica fora do mapa)')
            alvo = 'x' + c
        novo[alvo] = l
        nn[alvo] = ref.get(alvo, nm)
    for c, nm in nomes.items():
        if len(c) == 4:
            nn[c] = ref.get(c, nm)
    return novo, nn


ANOS = {
    2002: glob.glob(f'{X}/computovotos_febreroabril2002/*.xls'),
    2006: glob.glob(f'{X}/computovotos_febrero2006/CAPITULO [23]*.xls'),
    2010: glob.glob(f'{X}/computovotos_febrero2010/[12] *.xlsm'),
    2014: glob.glob(f'{X}/computovotos_febrero_abril_2014/*.xlsm'),
    2018: glob.glob(f'{X}/computovotos_febrero_abril_2018/*.xlsm'),
    2022: glob.glob(f'{X}/computovotos_febrero_abril_2022/*.xlsm'),
    2026: glob.glob(f'{X}/computovotos_febrero2026/*.xlsm'),
}
REF = ler_ano(ANOS[2026])[1]
for ano, arqs in ANOS.items():
    voltas, nomes = ler_ano(arqs)
    for volta, dados in sorted(voltas.items()):
        d, nm = recodificar(dados, nomes, REF)
        gravar(f'{ano}' if volta == '1' else f'{ano}-2t', ano, d, nm)
    # deputados (lista por província; o mapa mostra o voto de cada distrito)
    dv, dn = ler_ano(arqs, 'DIPUTA')
    if dv.get('1'):
        d, nm = recodificar(dv['1'], dn, REF)
        gravar(f'dip-{ano}', ano, d, nm, 'diputados')
