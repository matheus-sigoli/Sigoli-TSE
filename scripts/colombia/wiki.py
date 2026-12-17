#!/usr/bin/env python3
"""
Colômbia (ADR 0047): eleições só por departamento, das tabelas da Wikipedia em espanhol (que citam o preconteo/escrutínio
da Registraduría) → public/data/co/presidente/{eleicao}.json com n3 vazio (o explorador mostra só departamentos).
- 2022, 2º turno: «Elecciones presidenciales de Colombia de 2022»;
- 2026, 1º e 2º turnos: «Elecciones presidenciales de Colombia de 2026».
Uso: python3 scripts/colombia/wiki.py PASTA_HTML  (HTML do REST da Wikipedia, baixado por scripts/paises/wiki-baixar.sh)
"""
import io, json, re, sys, unicodedata
import pandas as pd

PASTA = sys.argv[1]
SAIDA = 'public/data/co/presidente'
DEP = {'amazonas': '91', 'antioquia': '05', 'arauca': '81', 'atlantico': '08', 'bogota': '11', 'bogota d.c.': '11', 'bolivar': '13',
       'boyaca': '15', 'caldas': '17', 'caqueta': '18', 'casanare': '85', 'cauca': '19', 'cesar': '20', 'choco': '27', 'cordoba': '23',
       'cundinamarca': '25', 'guainia': '94', 'guaviare': '95', 'huila': '41', 'la guajira': '44', 'magdalena': '47', 'meta': '50',
       'narino': '52', 'norte de santander': '54', 'putumayo': '86', 'quindio': '63', 'risaralda': '66', 'san andres': '88',
       'san andres y providencia': '88', 'santander': '68', 'sucre': '70', 'tolima': '73', 'valle del cauca': '76', 'vaupes': '97',
       'vichada': '99'}
EXTERIOR = ('consulados', 'exterior')
# sobrenome na tabela → (nome, sigla, cor)
CAND = {
    'De la Espriella': ('Abelardo de la Espriella', 'Defensores de la Patria', '#1f4fa3'),
    'Cepeda': ('Iván Cepeda', 'Pacto Histórico', '#8c00a0'),
    'Valencia': ('Paloma Valencia', 'Centro Democrático', '#3a75c4'),
    'Fajardo': ('Sergio Fajardo', 'Dignidad & Compromiso', '#2e9d3a'),
    'López': ('Claudia López', 'Con Claudia', '#f39200'),
    'Botero': ('Santiago Botero', 'Romper el Sistema', None),
    'Lizcano': ('Mauricio Lizcano', 'Firme con Lizcano', None),
    'Uribe': ('Miguel Uribe Londoño', 'Partido Demócrata', None),
    'Garvin': ('Sondra Garvin', '', None),
    'Barreras': ('Roy Barreras', 'La Fuerza', None),
    'Murillo': ('Luis Gilberto Murillo', '', None),
    'Caicedo': ('Carlos Caicedo', '', None),
    'Matamoros': ('Gustavo Matamoros', 'Partido Ecologista', None),
    'Petro': ('Gustavo Petro', 'Pacto Histórico', '#8c00a0'),
    'Hernández': ('Rodolfo Hernández', 'Liga Anticorrupción', '#ffc400'),
}


def sem_acento(s):
    return unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode().lower().strip()


def tabelas(arq):
    h = open(f'{PASTA}/{arq}', encoding='utf-8').read()
    h = re.sub(r'(rowspan|colspan)="(\d+)[^"]*"', r'\1="\2"', h)
    return pd.read_html(io.StringIO(h))


def num(v):
    s = re.sub(r'[^\d]', '', str(v))
    return int(s) if s else 0


def montar(t, slug, data):
    cols = [([str(x) for x in c if 'Unnamed' not in str(x)] if isinstance(c, tuple) else [str(c)]) or ['-'] for c in t.columns]
    ic = [(i, c[0]) for i, c in enumerate(cols) if c[-1] == 'Votos' and c[0] in CAND]
    ib = next(i for i, c in enumerate(cols) if c[-1] == 'Votos' and c[0].lower().startswith('en blanco'))
    inu = [i for i, c in enumerate(cols) if c[-1] == 'Votos' and (c[0].lower().startswith('nulos') or c[0].lower().startswith('no marcados'))]
    n1, ext = {}, None
    for _, r in t.iterrows():
        nome = sem_acento(str(r.iloc[0]))
        vs = [num(r.iloc[i]) for i, _ in ic]
        if not sum(vs):
            continue
        b, n = num(r.iloc[ib]), sum(num(r.iloc[i]) for i in inu)
        l = [0, sum(vs) + b + n, b, n] + vs
        if nome.startswith(('fuente', 'total')):
            continue
        if nome.startswith(EXTERIOR):
            ext = l
        elif nome in DEP:
            n1[DEP[nome]] = l
        else:
            raise SystemExit(f'departamento desconhecido: {nome}')
    assert len(n1) == 33, (slug, len(n1))
    tot = [sum(c) for c in zip(*n1.values(), *([ext] if ext else []))]
    ordem = sorted(range(len(ic)), key=lambda i: -tot[4 + i])
    re_ord = lambda l: l[:4] + [l[4 + i] for i in ordem]
    cands = []
    for i in ordem:
        nome, sig, cor = CAND[ic[i][1]]
        cands.append({'k': sig or nome, 'n': nome, 's': sig, **({'cor': cor} if cor else {})})
    arq = {'eleicao': slug, 'data': data, 'cands': cands, 'nac': re_ord(tot), 'n1': {k: re_ord(v) for k, v in n1.items()}, 'n3': {}, 'nomes': {}}
    if ext:
        arq['ext'] = re_ord(ext)
    json.dump(arq, open(f'{SAIDA}/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    v = re_ord(tot)
    print(slug, '; '.join(f"{c['n']} {x:,} ({x * 100 / sum(v[4:]):.2f}%)" for c, x in zip(cands, v[4:]) if x * 100 / sum(v[4:]) > 1), '| brancos', v[2], 'nulos', v[3])


def achar(ts, primeira_col, n_cands_min):
    out = []
    for t in ts:
        c0 = t.columns[0]
        c0 = c0[0] if isinstance(c0, tuple) else c0
        if str(c0).startswith(primeira_col) and len(t) >= 33:
            out.append(t)
    return out


t22 = achar(tabelas('Elecciones_presidenciales_de_Colombia_de_2022.html'), 'Departamento', 2)
montar(t22[-1], '2022-2t', '19/06/2022')
t26 = achar(tabelas('Elecciones_presidenciales_de_Colombia_de_2026.html'), 'Departamento', 2)
montar(t26[0], '2026', '31/05/2026')
montar(t26[-1], '2026-2t', '21/06/2026')
