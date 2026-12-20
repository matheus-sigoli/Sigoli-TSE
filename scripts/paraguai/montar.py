"""Paraguai (ADR 0061): presidente (1998–2023) e Senado (2003–2023) por departamento e distrito, com os dados abertos do TSJE.

Fontes (Tribunal Superior de Justicia Electoral, publicadas em datos.gov.py; cópias no ramo bopy-fontes):
  py-Resultados-1996-a-2023-municipales-y-generales-por-distrito.csv  votos por lista e distrito (só válidos), usado em 1998
  py-resultados-2003-2021-municipales-y-generales-por-mesa.xlsx       mesa a mesa, com total, brancos e nulos (2003–2018)
  py-resultados-2023-por-local.xlsx                                    mesa a mesa (2023)
  py-08.-Padron-particip-abstenc-mesa-1996-a-2023-actualizado.csv     eleitores de cada mesa
Os distritos do TSJE são ligados aos do INE (malha do censo de 2022) pelo nome, dentro do departamento.

Uso: python3 scripts/paraguai/montar.py PASTA_DAS_FONTES PASTA_SHP
"""
import difflib
import json
import os
import re
import subprocess
import sys
import tempfile
import unicodedata
from collections import defaultdict

import openpyxl
import pandas as pd

F, SHP = sys.argv[1], sys.argv[2]
OUT = 'public/data/py'


def norm(s):
    s = unicodedata.normalize('NFD', str(s)).encode('ascii', 'ignore').decode().upper()
    for a, b in [('GRAL.', 'GENERAL '), ('GRAL ', 'GENERAL '), ('DR.', 'DOCTOR '), ('DR ', 'DOCTOR '), ('MCAL.', 'MARISCAL '),
                 ('STA.', 'SANTA '), ('CTAN.', 'CAPITAN '), ('CAP.', 'CAPITAN '), ('TTE.', 'TENIENTE '), ('TTE ', 'TENIENTE '),
                 ('PTO.', 'PUERTO '), ('SGTO.', 'SARGENTO '), ('COLON.', 'COLONIA '), ('ITAC.', 'ITACURUBI '), ('1RO.', 'PRIMERO '),
                 ('1º', 'PRIMERO '), ('1RO', 'PRIMERO ')]:
        s = s.replace(a, b)
    return re.sub(r'[^A-Z0-9]', '', s)


# malha (distritos do INE)
with tempfile.TemporaryDirectory() as t:
    subprocess.run(['mapshaper', '-i', f'{SHP}/pry_admin2.shp', '-o', f'{t}/a.csv', 'format=csv'], check=True, capture_output=True)
    G = pd.read_csv(f'{t}/a.csv')
G['id'] = G.adm2_srcid.str[2:]
NOMES = dict(zip(G.id, G.adm2_name))
DEP = {norm(n): c for n, c in zip(G.adm1_name, G.adm1_srcid.str[2:])}
DEP.update({'CAPITAL': '00', 'PDTEHAYES': '15'})
# nomes antigos ou abreviados que a comparação aproximada erra
MAN = {('SAN PEDRO', 'GRAL. F.I. RESQUIN'): '0214', ('SAN PEDRO', 'GRAL. F. RESQUIN'): '0214',
       ('CONCEPCION', 'PUENTESINHO'): '0109', ('CONCEPCION', 'VALLEMI'): '0106', ('CONCEPCION', 'SAN CARLOS'): '0105',
       ('CANINDEYU', 'SAN I.DEL CURUGUATY'): '1403', ('CANINDEYU', 'SAN ISIDRO CURUGUATY'): '1403', ('CANINDEYU', 'VILLA SAN ISIDRO CURUGUATY'): '1403',
       ('ALTO PARAGUAY', 'LA VICTORIA'): '1702', ('PDTE. HAYES', 'FORTIN E.MARTINEZ'): '1508'}
# distritos do TSJE sem área própria na malha do censo (ou de correspondência incerta): só no total do departamento
SEM = {('CONCEPCION', 'PUERTO FONCIERE'), ('SAN PEDRO', 'PUERTO YBAPOBO'), ('CAAGUAZU', 'COLONIAS UNIFICADAS'),
       ('ITAPUA', 'COLONIA DR. ESCULIES'), ('CANINDEYU', 'PUENTE KYHA'), ('PDTE. HAYES', 'CHACO-I'), ('PDTE. HAYES', 'DR. G. R. DE FRANCIA'),
       ('PDTE. HAYES', 'FORTIN B.CABALLERO'), ('PDTE. HAYES', 'POZO COLORADO'), ('ALTO PARAGUAY', 'MAYOR P. LAGERENZA'),
       ('ALTO PARAGUAY', 'PUERTO GUARANI'), ('ALTO PARAGUAY', 'PUERTO LA ESPERANZA'), ('BOQUERON', 'GRAL. EUGENIO A.GARAY'),
       ('BOQUERON', 'PEDRO P. PEÑA')}
_cache = {}


def distrito(depdes, disdes):
    """(n1, n3 ou None)"""
    depdes, disdes = str(depdes).strip(), str(disdes).strip()
    ch = (depdes, disdes)
    if ch in _cache:
        return _cache[ch]
    n1 = DEP[norm(depdes)]
    if n1 == '00':
        r = ('00', '0000')
    elif ch in MAN:
        r = (n1, MAN[ch])
    elif ch in SEM:
        r = (n1, None)
    else:
        c = {norm(n): i for i, n in NOMES.items() if i[:2] == n1}
        k = norm(disdes)
        if k in c:
            r = (n1, c[k])
        else:
            best = max(c, key=lambda x: difflib.SequenceMatcher(None, k, x).ratio() + (0.3 if x.startswith(k[:6]) else 0))
            if difflib.SequenceMatcher(None, k, best).ratio() < 0.5:
                raise SystemExit(f'distrito sem par: {ch} (melhor: {NOMES[c[best]]})')
            r = (n1, c[best])
    _cache[ch] = r
    return r


def tit(s):
    s = re.sub(r'\s+', ' ', str(s)).strip().title()
    return re.sub(r'\b(De|Del|La|Las|Los|Y|Para|Un|El)\b', lambda m: m.group(1).lower(), s)


# candidatos a presidente: sigla na fonte -> (chave, candidato, sigla exibida, cor); os outros aparecem pelo nome do partido
ANR, LIB = '#d7141a', '#0052a5'
PRES = {
    1998: {'ANR': ('ANR (Colorado)', 'Raúl Cubas Grau', 'ANR (Colorado)', ANR), 'ALIANZA_D': ('Alianza Democrática', 'Domingo Laíno', 'Alianza Democrática (PLRA-PEN)', LIB)},
    2003: {'ANR': ('ANR (Colorado)', 'Nicanor Duarte Frutos', 'ANR (Colorado)', ANR), 'PLRA': ('PLRA', 'Julio César Franco', 'PLRA', LIB),
           'MPQ': ('Patria Querida', 'Pedro Fadul', 'MPQ'), 'UNACE': ('UNACE', 'Guillermo Sánchez Guffanti', 'UNACE')},
    2008: {'APC': ('APC', 'Fernando Lugo', 'Alianza Patriótica para el Cambio', LIB), 'ANR': ('ANR (Colorado)', 'Blanca Ovelar', 'ANR (Colorado)', ANR),
           'UNACE': ('UNACE', 'Lino Oviedo', 'UNACE'), 'PPQ': ('Patria Querida', 'Pedro Fadul', 'PPQ')},
    2013: {'ANR': ('ANR (Colorado)', 'Horacio Cartes', 'ANR (Colorado)', ANR), 'PA': ('Paraguay Alegre', 'Efraín Alegre', 'Alianza Paraguay Alegre', LIB),
           'AP': ('Avanza País', 'Mario Ferreiro', 'Avanza País'), 'FG': ('Frente Guasu', 'Aníbal Carrillo', 'Frente Guasu')},
    2018: {'ANR': ('ANR (Colorado)', 'Mario Abdo Benítez', 'ANR (Colorado)', ANR), 'GANAR': ('GANAR', 'Efraín Alegre', 'Alianza GANAR', LIB)},
    2023: {'ANR': ('ANR (Colorado)', 'Santiago Peña', 'ANR (Colorado)', ANR), 'CN2023': ('Concertación', 'Efraín Alegre', 'Concertación', LIB),
           'PCN': ('Cruzada Nacional', 'Paraguayo Cubas', 'Cruzada Nacional', '#7b1fa2'), 'MPNR': ('Nueva República', 'Euclides Acevedo', 'Nueva República'),
           'CN20232': ('Concertación', 'Efraín Alegre', 'Concertación', LIB),
           'PJFJ': ('Partido de la Juventud', 'José Luis Chilavert', 'Partido de la Juventud')},
}
SLUG = {'presidente': str, 'senado': lambda a: f'sen-{a}', 'intendente': lambda a: f'int-{a}'}
DATAS = {1998: '10/05/1998', 2003: '27/04/2003', 2008: '20/04/2008', 2013: '21/04/2013', 2018: '22/04/2018', 2023: '30/04/2023'}

# nome de cada lista (sigla -> nome) tirado do CSV por distrito
CSV = pd.read_csv(f'{F}/py-Resultados-1996-a-2023-municipales-y-generales-por-distrito.csv', sep=';', encoding='latin1')
NOMELISTA = defaultdict(dict)
for r in CSV.drop_duplicates(['año', 'siglas_lista']).itertuples():
    NOMELISTA[r.año][str(r.siglas_lista).strip().upper()] = tit(r.nombre_lista)

# eleitores por mesa
PAD = pd.read_csv(f'{F}/py-08.-Padron-particip-abstenc-mesa-1996-a-2023-actualizado.csv', sep=';', encoding='latin1',
                  usecols=[0, 2, 3, 5, 7, 9, 11, 13])
PAD.columns = ['ano', 'tipo', 'dep', 'dis', 'zon', 'loc', 'mesa', 'electores']
PAD = PAD[PAD.tipo == 'padrón']
INSCR = {a: {(r.dep, r.dis, r.zon, r.loc, r.mesa): r.electores for r in g.itertuples()} for a, g in PAD.groupby('ano')}


def cands_de(ano, siglas, totais, pres):
    m = PRES.get(ano, {}) if pres else {}
    cs = []
    for s in siglas:
        if s in m:
            c = {'k': m[s][0], 'n': m[s][1], 's': m[s][2]}
            if len(m[s]) > 3:
                c['cor'] = m[s][3]
        else:
            nome = NOMELISTA[ano].get(s.upper(), s)
            c = {'k': s, 'n': nome if not pres else nome, 's': s}
            if s == 'ANR':
                c.update(k='ANR (Colorado)', s='ANR (Colorado)', cor=ANR)
            elif s == 'PLRA':
                c['cor'] = LIB
        cs.append(c)
    return cs


def gravar(slug, cargo, data, cands, mesas, locais_nomes=None):
    """mesas: lista de (dep, dis, depdes, disdes, chave_local, [inscritos, emitidos, brancos, nulos, votos...])"""
    n1, n3, ext = defaultdict(lambda: [0] * (4 + len(cands))), defaultdict(lambda: [0] * (4 + len(cands))), [0] * (4 + len(cands))
    lv = defaultdict(lambda: defaultdict(lambda: [0] * (4 + len(cands))))
    com = {}
    for depdes, disdes, loc, l in mesas:
        if str(depdes).strip().upper() == 'EXTERIOR':
            alvo = [ext]
        else:
            a, b = distrito(depdes, disdes)
            alvo = [n1[a]] + ([n3[b]] if b else [])
            if loc is not None:
                alvo.append(lv[a][loc])
                com[loc] = b
        for t in alvo:
            for i, x in enumerate(l):
                t[i] += int(x or 0)
    nac = [sum(t[i] for t in list(n1.values()) + [ext]) for i in range(4 + len(cands))]
    # tira candidatos sem voto nenhum
    vivos = [i for i in range(len(cands)) if nac[4 + i] > 0]
    corta = lambda l: l[:4] + [l[4 + i] for i in vivos]
    cands = [cands[i] for i in vivos]
    arq = {'eleicao': slug, 'data': data, 'cands': cands, 'nac': corta(nac), 'n1': {k: corta(v) for k, v in sorted(n1.items())},
           'n3': {k: corta(v) for k, v in sorted(n3.items())}}
    arq['nomes'] = {k: NOMES[k] for k in arq['n3']}
    if any(ext):
        arq['ext'] = corta(ext)
    os.makedirs(f'{OUT}/{cargo}', exist_ok=True)
    json.dump(arq, open(f'{OUT}/{cargo}/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    v = sum(arq['nac'][4:])
    print(cargo, slug, 'insc', arq['nac'][0], 'emit', arq['nac'][1], 'válidos', v, ' '.join(f"{c['s']} {x / v:.2%}" for c, x in list(zip(cands, arq['nac'][4:]))[:5]))
    return arq


def de_1998():
    d = CSV[(CSV.año == 1998) & CSV.cand_desc.str.startswith('PRESIDENTE')]
    tot = d.groupby('siglas_lista').votos.sum()
    sig = sorted([s for s in tot.index if tot[s] > 0], key=lambda x: -tot[x])
    cands = cands_de(1998, sig, tot, True)
    mesas = []
    for (dd, ds), g in d.groupby(['depdes', 'disdes']):
        v = g.groupby('siglas_lista').votos.sum()
        val = [int(v.get(s, 0)) for s in sig]
        mesas.append((dd, ds, None, [0, sum(val), 0, 0] + val))
    gravar('1998', 'presidente', DATAS[1998], cands, mesas)


def ler_mesas():
    """blocos (tipo, ano, cargo) -> lista de dicts por mesa"""
    wb = openpyxl.load_workbook(f'{F}/py-resultados-2003-2021-municipales-y-generales-por-mesa.xlsx', read_only=True)
    blocos = defaultdict(list)
    cab = None
    for r in wb.active.iter_rows(values_only=True):
        if r[3] == 'departamento':
            cab = [x for x in r if x]
            continue
        blocos[(r[0], int(str(r[1])[3:]), r[2])].append(dict(zip(cab[3:], r[3:len(cab)])))
    return blocos


def de_mesas(ano, cargo, linhas, pres):
    listas = [k for k in linhas[0] if k.startswith('lista')]
    sig = {k: re.sub(r'^lista\d+', '', k).upper() for k in listas}
    tot = defaultdict(int)
    for m in linhas:
        for k in listas:
            tot[sig[k]] += m[k] or 0
    siglas = sorted([s for s in dict.fromkeys(sig.values()) if tot[s] > 0], key=lambda x: -tot[x])
    cands = cands_de(ano, siglas, tot, pres)
    idx = {s: i for i, s in enumerate(siglas)}
    ins = INSCR.get(ano, {})
    mesas = []
    for m in linhas:
        val = [0] * len(siglas)
        for k in listas:
            if sig[k] in idx:
                val[idx[sig[k]]] += m[k] or 0
        chave = (m['departamento'], m['distrito'], m['zona'], m['local'], m['nromesa'])
        loc = f"{m['departamento']}-{m['distrito']}-{m['zona']}-{m['local']}"
        mesas.append((m['des_departamento'], m['des_distrito'], loc, [ins.get(chave, 0), m['total'], m['blancos'], m['nulos']] + val))
    return gravar(SLUG[cargo](ano), cargo, DATAS[ano], cands, mesas)


def de_2023():
    wb = openpyxl.load_workbook(f'{F}/py-resultados-2023-por-local.xlsx', read_only=True)
    rows = wb.active.iter_rows(values_only=True)
    cab = next(rows)
    por = defaultdict(list)
    for r in rows:
        por[r[0]].append(r)
    cod = lambda x: int(str(x).split('-', 1)[0])
    nom = lambda x: str(x).split('-', 1)[1]
    listas = [i for i, k in enumerate(cab) if k.startswith('lista')]
    sig = {i: re.sub(r'^lista\d+', '', cab[i]).upper() for i in listas}
    iN, iB, iT = cab.index('nulos'), cab.index('blancos'), cab.index('total')
    ins = INSCR[2023]
    for cargo, rot, pres in (('presidente', '1-PRESIDENTE Y VICEPRESIDENTE', True), ('senado', '2-SENADORES', False)):
        linhas = por[rot]
        tot = defaultdict(int)
        for r in linhas:
            for i in listas:
                tot[sig[i]] += r[i] or 0
        siglas = sorted([s for s in dict.fromkeys(sig.values()) if tot[s] > 0], key=lambda x: -tot[x])
        cands = cands_de(2023, siglas, tot, pres)
        idx = {s: i for i, s in enumerate(siglas)}
        mesas = []
        for r in linhas:
            val = [0] * len(siglas)
            for i in listas:
                if sig[i] in idx:
                    val[idx[sig[i]]] += r[i] or 0
            d, di, z, lo = cod(r[1]), cod(r[2]), cod(r[3]), cod(r[4])
            mesas.append((nom(r[1]), nom(r[2]), f'{d}-{di}-{z}-{lo}', [ins.get((d, di, z, lo, r[5]), 0), r[iT], r[iB], r[iN]] + val))
        gravar(SLUG[cargo](2023), cargo, DATAS[2023], cands, mesas)


def por_partido(ano, regs, data):
    """intendentes: cada distrito tem seus candidatos; o mapa mostra a organização (partido ou aliança) mais votada.
    regs: (depdes, disdes, [inscritos, emitidos, brancos, nulos], {sigla: votos}, nome por sigla)"""
    tot, venc, nomes = defaultdict(int), defaultdict(int), {}
    por_dis = defaultdict(lambda: defaultdict(int))
    for dd, ds, _, v, nm in regs:
        nomes.update(nm)
        for k, x in v.items():
            tot[k] += x
            por_dis[(dd, ds)][k] += x
    for v in por_dis.values():
        if v:
            venc[max(v, key=v.get)] += 1
    total = sum(tot.values())
    fica = sorted([k for k in tot if venc[k] or tot[k] >= 0.01 * total], key=lambda k: -tot[k])
    outros = [k for k in tot if k not in fica and tot[k] > 0]
    cands = []
    for k in fica:
        c = {'k': k, 'n': nomes.get(k) or NOMELISTA[ano].get(k, k), 's': k}
        if k == 'ANR':
            c.update(k='ANR (Colorado)', s='ANR (Colorado)', cor=ANR)
        elif k == 'PLRA':
            c['cor'] = LIB
        cands.append(c)
    if outros:
        cands.append({'k': 'Outros', 'n': f'Outras {len(outros)} organizações', 's': '', 'cor': '#9e9e9e'})
    idx = {k: i for i, k in enumerate(fica)}
    mesas = []
    for dd, ds, base, v, _ in regs:
        val = [0] * len(cands)
        for k, x in v.items():
            val[idx[k] if k in idx else len(fica)] += x
        mesas.append((dd, ds, None, base + val))
    gravar(f'int-{ano}', 'intendente', data, cands, mesas)


MUNI = {1996: '17/11/1996', 2001: '18/11/2001', 2006: '05/11/2006', 2010: '07/11/2010', 2015: '15/11/2015', 2021: '10/10/2021', 2026: '04/10/2026'}


def muni_csv(ano):
    d = CSV[(CSV.año == ano) & (CSV.cand_desc == 'INTENDENTE')]
    regs = []
    for (dd, ds), g in d.groupby(['depdes', 'disdes']):
        v = {str(k).strip().upper(): int(x) for k, x in g.groupby('siglas_lista').votos.sum().items() if x > 0}
        regs.append((dd, ds, [0, sum(v.values()), 0, 0], v, {}))
    por_partido(ano, regs, MUNI[ano])


def muni_mesas(ano, linhas):
    listas = [k for k in linhas[0] if k.startswith('lista')]
    sig = {k: re.sub(r'^lista\d+', '', k).upper() for k in listas}
    ins = INSCR.get(ano, {})
    regs = []
    for m in linhas:
        v = defaultdict(int)
        for k in listas:
            if m[k]:
                v[sig[k]] += m[k]
        chave = (m['departamento'], m['distrito'], m['zona'], m['local'], m['nromesa'])
        regs.append((m['des_departamento'], m['des_distrito'], [ins.get(chave, 0), m['total'], m['blancos'], m['nulos']], v, {}))
    por_partido(ano, regs, MUNI[ano])


def muni_2026():
    wb = openpyxl.load_workbook(f'{F}/py-muni-2026-intendentes.xlsx', read_only=True)
    rows = wb.active.iter_rows(values_only=True)
    cab = next(rows)
    i = {k: n for n, k in enumerate(cab)}
    mesas = {}
    for r in rows:
        ch = (r[i['DEPARTAMENTO']], r[i['DISTRITO']], r[i['ZONA']], r[i['LOCAL']], r[i['NRO_MESA']])
        if ch not in mesas:
            nom = lambda x: str(x).split(' - ', 1)[1]
            mesas[ch] = (nom(ch[0]), nom(ch[1]), [r[i['CANT_ELECTOR']], r[i['TOTAL_MESA']], r[i['VOT_BLANCO']], r[i['VOT_NULO']]], defaultdict(int), {})
        s = str(r[i['SIGLA']]).strip().upper()
        mesas[ch][3][s] += r[i['VOTO_LISTA']] or 0
        mesas[ch][4][s] = tit(r[i['NOMLISTA']])
    por_partido(2026, list(mesas.values()), MUNI[2026])


de_1998()
B = ler_mesas()
for (tipo, ano, cargo), linhas in sorted(B.items()):
    if tipo != 'generales':
        continue
    if cargo.startswith('PRESIDENTE'):
        de_mesas(ano, 'presidente', linhas, True)
    elif cargo == 'SENADORES':
        de_mesas(ano, 'senado', linhas, False)
de_2023()
for a in (1996, 2001):
    muni_csv(a)
for (tipo, ano, cargo), linhas in sorted(B.items()):
    if tipo == 'municipales' and cargo == 'INTENDENTE':
        muni_mesas(ano, linhas)
muni_2026()
