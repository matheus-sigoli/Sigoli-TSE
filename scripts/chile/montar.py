#!/usr/bin/env python3
"""Chile, eleição presidencial 1989–2025 por comuna (ADR 0036).

Entradas (ramo chile-fontes, baixado por scripts/chile/baixar.py):
  historico/{ano}_presidencial{1,2}v/c/{código}.htm   votos de cada candidato na comuna (código interno da SERVEL)
  historico/{...}/vcomuna{201..219}.htm             válidos, nulos e brancos por comuna
  historico/{...}/mcomuna{201..219}.htm             inscritos por comuna
  mesa/{arquivo}/...                                 resultados por mesa (2013–2025)
  NOMES_CUT.json                                     {CUT: nome da comuna} (códigos únicos territoriais atuais)
Saída: public/data/cl/presidente/{eleicao}.json no formato de src/lib/simples.ts:
  {eleicao, data, cands[{k,n,s,cor}], nac, n1{região}, n3{CUT}, nomes{CUT}, ext?}, linhas [inscritos, emitidos, brancos, nulos, votos...]
Uso: python3 scripts/chile/montar.py FONTES NOMES_CUT.json
"""
import collections
import csv
import glob
import html
import io
import json
import os
import re
import sys
import unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nomes import usual  # noqa: E402

FONTES, NOMES = sys.argv[1], sys.argv[2]
nomes_cut = json.load(open(NOMES))
SAIDA = 'public/data/cl/presidente'
os.makedirs(SAIDA, exist_ok=True)


def norm(s):
    s = unicodedata.normalize('NFD', html.unescape(str(s))).encode('ascii', 'ignore').decode().upper()
    return re.sub(r'[^A-Z]', '', s)


# grafias da SERVEL que não batem com o nome oficial (de Alcatruz/participacion_comunal_chile) + algumas a mais
EQUIV = {'NAVARINO': 'CABODEHORNOS', 'AYSEN': 'AISEN', 'COYHAIQUE': 'COIHAIQUE', 'PAIHUANO': 'PAIGUANO',
         'LLAYLLAY': 'LLAILLAY', 'TREHUACO': 'TREGUACO', 'MARCHIGUE': 'MARCHIHUE', 'ALTOBIOBIO': 'ALTOBIOBIO',
         'CALERA': 'LACALERA', 'OHIGGINS': 'OHIGGINS', 'TILTIL': 'TILTIL', 'PAIGUANO': 'PAIGUANO',
         'CHOLCHOL': 'CHOLCHOL', 'TEODOROSCHMIDT': 'TEODOROSCHMIDT', 'ANTARTICA': 'ANTARTICA'}
cut_por_nome = {}
for c, n in nomes_cut.items():
    cut_por_nome[norm(n)] = c
for k, v in EQUIV.items():
    if v in cut_por_nome: cut_por_nome.setdefault(k, cut_por_nome[v])
# nomes do Alcatruz que ainda faltam (grafias alternativas)
EXTRA = {'MARCHIHUE': 'MARCHIGUE', 'AISEN': 'AYSEN', 'COIHAIQUE': 'COYHAIQUE', 'PAIGUANO': 'PAIHUANO',
         'LLAILLAY': 'LLAYLLAY', 'TREGUACO': 'TREHUACO'}
for a, b in EXTRA.items():
    if a in cut_por_nome: cut_por_nome.setdefault(b, cut_por_nome[a])


nomes_cut.setdefault('12202', 'Antártica')
cut_por_nome.update({'CABODEHORNOS': '12201', 'NAVARINOACTUALCABODEHORNOS': '12201', 'NAVARINO': '12201', 'CABODEHORNOSEXNAVARINO': '12201', 'ANTARTICA': '12202'})


def cut_de(nome):
    k = norm(nome)
    return cut_por_nome.get(k) or cut_por_nome.get(EQUIV.get(k, ''))


# candidatos: sigla (coalizão) e cor, pelo sobrenome
CANDIDATOS = [
    (r'AYLWIN', 'Concertación (DC)', '#d32f2f'), (r'BUCHI', 'Democracia y Progreso', '#1e5aa8'), (r'ERRAZURIZ', 'Independiente', '#795548'),
    (r'FREIRUIZ', 'Concertación (DC)', '#d32f2f'), (r'ALESSANDRI', 'Unión por el Progreso', '#1e5aa8'), (r'JOSEPINERA', 'Independiente', '#5c6bc0'),
    (r'MAXNEEF', 'Ecologista', '#43a047'), (r'PIZARRO', 'MIDA (PC)', '#b71c1c'), (r'REITZE', 'Humanista', '#ffca28'),
    (r'LAGOSESCOBAR', 'Concertación (PPD)', '#d32f2f'), (r'LAVIN', 'Alianza (UDI)', '#1e5aa8'), (r'MARINMILLIE', 'PC', '#b71c1c'),
    (r'HIRSCH', 'Humanista', '#ffca28'), (r'LARRAIN', 'Ecologista', '#43a047'), (r'FREIBOLIVAR', 'Unión de Centro Centro', '#9e9d24'),
    (r'BACHELET', 'Concertación / Nueva Mayoría (PS)', '#d32f2f'), (r'SEBASTIANPINERA', 'Alianza / Chile Vamos (RN)', '#1e5aa8'),
    (r'ARRATE', 'Juntos Podemos Más (PC)', '#b71c1c'), (r'ENRIQUEZOMINAMI', 'Independiente / PRO', '#009688'),
    (r'MATTHEI', 'Alianza / Chile Vamos (UDI)', '#1e5aa8'), (r'PARISI', 'PDG', '#ff8f00'), (r'CLAUDE', 'Partido Liberal', '#fdd835'),
    (r'SFEIR', 'Partido Ecologista Verde', '#43a047'), (r'ROXANAMIRANDA', 'Partido Igualdad', '#8d6e63'), (r'ISRAEL', 'Partido Regionalista', '#90a4ae'),
    (r'JOCELYNHOLT', 'Independiente', '#a1887f'), (r'GUILLIER', 'Fuerza de Mayoría', '#d32f2f'), (r'BEATRIZSANCHEZ', 'Frente Amplio', '#8e24aa'),
    (r'KAST', 'Republicano', '#0b2545'), (r'GOIC', 'DC', '#1976d2'), (r'NAVARRO', 'País', '#6d4c41'), (r'ARTES', 'Unión Patriótica', '#7f0000'),
    (r'BORIC', 'Apruebo Dignidad (CS)', '#8e24aa'), (r'SICHEL', 'Chile Podemos Más', '#1e5aa8'), (r'PROVOSTE', 'Nuevo Pacto Social (DC)', '#d32f2f'),
    (r'JARA', 'Unidad por Chile (PC)', '#c62828'), (r'KAISER', 'Partido Nacional Libertario', '#6a1b9a'), (r'MAYNENICHOLLS', 'Independiente', '#26a69a'),
]


def info_cand(nome):
    k = norm(nome)
    for r, s, c in CANDIDATOS:
        if re.search(r, k): return s, c
    return '', None


def numero(s):
    s = re.sub(r'[^\d]', '', s or '')
    return int(s) if s else 0


def celulas(t):
    for r in re.findall(r'<TR[^>]*>(.*?)</TR>', t, re.S | re.I):
        yield [html.unescape(re.sub('<[^>]+>', '', c)).replace('\xa0', ' ').strip() for c in re.findall(r'<T[DH][^>]*>(.*?)</T[DH]>', r, re.S | re.I)]


def titulo(n):
    """'MICHELLE BACHELET JERIA' → 'Michelle Bachelet Jeria'"""
    if n != n.upper(): return n
    return ' '.join('-'.join(p.capitalize() for p in w.split('-')) if w not in ('DE', 'DEL', 'LA', 'Y') else w.lower() for w in n.split())


def ler_historico(pasta):
    servel = json.load(open(os.path.join(FONTES, 'historico', 'comunas.json')))
    votos, ordem = {}, []
    for f in sorted(glob.glob(os.path.join(pasta, 'c', '*.htm'))):
        cod = os.path.basename(f)[:-4]
        cut = cut_de(servel.get(cod, ''))
        if not cut: print('  sem CUT:', cod, servel.get(cod)); continue
        t = open(f, encoding='latin-1').read()
        linha = {}
        for c in celulas(t):
            if len(c) >= 2 and c[0] and re.match(r'^[\d.\s]+$', c[1]) and 'Emitidos' not in c[0] and 'Total' not in c[0]:
                linha[c[0]] = numero(c[1])
                if c[0] not in ordem: ordem.append(c[0])
        if cut in votos:  # duas entradas da SERVEL na mesma comuna atual
            for k, v in linha.items(): votos[cut][k] = votos[cut].get(k, 0) + v
        else: votos[cut] = linha
    extra = {}
    for f in glob.glob(os.path.join(pasta, 'vcomuna*.htm')):
        for c in celulas(open(f, encoding='latin-1').read()):
            if len(c) >= 8 and c[0] and not c[0].startswith('Total') and re.match(r'^[\d.]+$', c[1] or 'x'):
                cut = cut_de(c[0])
                if not cut: print('  vcomuna sem CUT:', c[0]); continue
                e = extra.setdefault(cut, [0, 0, 0, 0])
                e[1] += numero(c[7]); e[2] += numero(c[5]); e[3] += numero(c[3])
    for f in glob.glob(os.path.join(pasta, 'mcomuna*.htm')):
        for c in celulas(open(f, encoding='latin-1').read()):
            if len(c) >= 7 and c[0] and not c[0].startswith('Total') and re.match(r'^[\d.]+$', c[6] or 'x'):
                cut = cut_de(c[0])
                if cut: extra.setdefault(cut, [0, 0, 0, 0])[0] += numero(c[6])
    return votos, ordem, extra


def linhas_planilha(ws):
    cab = None
    for r in ws.iter_rows(values_only=True):
        if cab is None:
            if r and any(isinstance(x, str) and x.strip().lower() in ('comuna', 'país', 'pais') for x in r):
                cab = [norm(x or '') for x in r]
            continue
        if any(x is not None for x in r): yield dict(zip(cab, r))


def ler_mesa(arquivo):
    """arquivos por mesa (2013–2025): planilha por comuna (candidatos, nulos e brancos), participação por mesa
    (inscritos e votantes) e, desde 2017, as mesas no exterior"""
    import openpyxl
    wb = openpyxl.load_workbook(arquivo, read_only=True)
    folhas = {w.title.lower(): w for w in wb.worksheets}
    def folha(*palavras, sem=()):
        return next((w for t, w in folhas.items() if all(p in t for p in palavras) and not any(x in t for x in sem)), None)
    votos, ordem, extra, ext = {}, [], {}, None
    especiais = {'VOTOSNULOS': 3, 'VOTOSENBLANCO': 2}
    for r in linhas_planilha(folha('comun', sem=('extranj',))):
        cut = cut_de(r.get('COMUNA') or '')
        if not cut: print('  sem CUT:', r.get('COMUNA')); continue
        nome = ' '.join(str(r.get(k) or '').strip() for k in ('NOMBRES', 'PRIMERAPELLIDO', 'SEGUNDOAPELLIDO')).strip()
        v = int(r.get('VOTOS') or 0)
        e = extra.setdefault(cut, [0, 0, 0, 0])
        if norm(nome) in especiais: e[especiais[norm(nome)]] += v; continue
        if nome not in ordem: ordem.append(nome)
        l = votos.setdefault(cut, {})
        l[nome] = l.get(nome, 0) + v
    for r in linhas_planilha(folha('particip', sem=('extranj',))):
        cut = cut_de(r.get('COMUNA') or '')
        if cut:
            e = extra.setdefault(cut, [0, 0, 0, 0])
            e[0] += int(r.get('INSCRITOS') or 0); e[1] += int(r.get('VOTACION') or 0)
    fx = folha('extranj', 'vota')
    if fx:
        c, ins = collections.Counter(), 0
        for r in linhas_planilha(fx):
            nome = ' '.join(str(r.get(k) or '').strip() for k in ('NOMBRES', 'PRIMERAPELLIDO', 'SEGUNDOAPELLIDO')).strip()
            c[nome] += int(r.get('VOTOS') or 0)
        px = folha('extranj', 'particip')
        vot = 0
        if px:
            for r in linhas_planilha(px): ins += int(r.get('INSCRITOS') or 0); vot += int(r.get('VOTACION') or 0)
        ext = (c, ins, vot)
    return votos, ordem, extra, ext


def montar(slug, data, votos, ordem, extra, ext=None):
    if ext:
        c, ins, vot = ext
        ext = [ins, vot, c.get('VOTOS EN BLANCO', 0), c.get('VOTOS NULOS', 0)]
        ext_v = c
    tot = collections.Counter()
    for l in votos.values():
        for k, v in l.items(): tot[k] += v
    ordem = sorted(ordem, key=lambda k: -tot[k])
    cands = []
    for i, n in enumerate(ordem):
        s, cor = info_cand(n)
        c = {'k': re.sub(r'[^a-z]', '', norm(n).lower())[:24], 'n': usual(titulo(n)), 's': s}
        if cor: c['cor'] = cor
        cands.append(c)
    n3 = {}
    for cut, l in votos.items():
        e = extra.get(cut, [0, 0, 0, 0])
        n3[cut] = e[:4] + [l.get(k, 0) for k in ordem]
    soma = lambda ls: [sum(x) for x in zip(*ls)] if ls else []
    n1 = {}
    for cut, l in n3.items(): n1.setdefault(cut[:2], []).append(l)
    n1 = {k: soma(v) for k, v in n1.items()}
    nac = soma(list(n3.values()))
    if ext:
        ext = ext + [ext_v.get(k, 0) for k in ordem]
        nac = [a + b for a, b in zip(nac, ext)]
    out = {'eleicao': slug, 'data': data, 'cands': cands, 'nac': nac, 'n1': n1, 'n3': n3,
           'nomes': {c: nomes_cut.get(c, c) for c in n3}}
    if ext: out['ext'] = ext
    json.dump(out, open(os.path.join(SAIDA, f'{slug}.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    val = sum(nac[4:])
    print(slug, len(n3), 'comunas;', ', '.join(f"{c['n']} {nac[4 + i]:,} ({nac[4 + i] / val:.2%})" for i, c in enumerate(cands[:3])))


HIST = [('1989', '1989_presidencial1v', '14/12/1989'), ('1993', '1993_presidencial1v', '11/12/1993'),
        ('1999', '1999_presidencial1v', '12/12/1999'), ('1999-2v', '1999_presidencial2v', '16/01/2000'),
        ('2005', '2005_presidencial1v', '11/12/2005'), ('2005-2v', '2005_presidencial2v', '15/01/2006'),
        ('2009', '2009_presidencial1v', '13/12/2009'), ('2009-2v', '2009_presidencial2v', '17/01/2010')]
for slug, pasta, data in HIST:
    votos, ordem, extra = ler_historico(os.path.join(FONTES, 'historico', pasta))
    montar(slug, data, votos, ordem, extra)

MESA = [('2013', '2013_11_Presidencial_DatosEleccion', '17/11/2013'), ('2013-2v', '2013_12_Presidencial_2V_DatosEleccion', '15/12/2013'),
        ('2017', '2017_11_Presidencial_Datos_Eleccion', '19/11/2017'), ('2017-2v', '2017_12_Presidencial_2V_Datos_Eleccion', '17/12/2017'),
        ('2021', '2021_11_Presidencial_1V_Datos_Eleccion', '21/11/2021'), ('2021-2v', '2021_12_Presidencial_2V_Datos_Eleccion', '19/12/2021'),
        ('2025', '2025_11_Presidencial_1V_Datos_Eleccion_v2', '16/11/2025'), ('2025-2v', '2025_12_Presidencial_2V_Datos_Eleccion_v2', '14/12/2025')]
for slug, nome, data in MESA:
    votos, ordem, extra, ext = ler_mesa(os.path.join(FONTES, 'mesa', nome, nome + '.xlsx'))
    montar(slug, data, votos, ordem, extra, ext)
