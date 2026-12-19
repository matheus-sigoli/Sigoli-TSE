#!/usr/bin/env python3
"""
França (ADR 0055): eleições antigas.
- Presidenciais 1965–1988 e legislativas 1958–1988 por departamento: CDSP (Sciences Po), "Elections présidentielles
  1965-2012" e "Elections législatives 1958-2012" (data.gouv.fr, ODbL), resultados por circunscrição somados por
  departamento.
- Presidenciais de 1995 e legislativas de 1993 e 1997 por comuna: Ministère de l'Intérieur (data.gouv.fr, xls).
Legislativas: votos somados por nuance, como nas recentes (scripts/franca/eleicoes.py).
Antes de 1968 Paris e a Seine-et-Oise eram departamentos únicos ("75" e "78") e antes de 1976 a Córsega era um só
("20"): o arquivo traz "alias" para pintar os departamentos de hoje com o resultado do de então.
Uso: python3 scripts/franca/antigas.py PASTA (com PRESIDENTIELLES_1965-2012-csv/, LEGISLATIVES_1958-2012-csv/ e *.xls)
"""
import collections, csv, glob, json, os, re, sys, unicodedata
import xlrd

D = sys.argv[1]
ULTRAMAR = {'971': 'ZA', '972': 'ZB', '973': 'ZC', '974': 'ZD', '976': 'ZM', '988': 'ZN', '987': 'ZP', '975': 'ZS', '986': 'ZW', '977': 'ZX', '978': 'ZX'}
sys.path.insert(0, os.path.dirname(__file__))
from eleicoes_nuances import N  # noqa: E402

DATAS = {
    'presi1965t1': '05/12/1965', 'presi1965t2': '19/12/1965', 'presi1969t1': '01/06/1969', 'presi1969t2': '15/06/1969',
    'presi1974t1': '05/05/1974', 'presi1974t2': '19/05/1974', 'presi1981t1': '26/04/1981', 'presi1981t2': '10/05/1981',
    'presi1988t1': '24/04/1988', 'presi1988t2': '08/05/1988', 'presi1995t1': '23/04/1995', 'presi1995t2': '07/05/1995',
    'legi1958t1': '23/11/1958', 'legi1958t2': '30/11/1958', 'legi1962t1': '18/11/1962', 'legi1962t2': '25/11/1962',
    'legi1967t1': '05/03/1967', 'legi1967t2': '12/03/1967', 'legi1968t1': '23/06/1968', 'legi1968t2': '30/06/1968',
    'legi1973t1': '04/03/1973', 'legi1973t2': '11/03/1973', 'legi1978t1': '12/03/1978', 'legi1978t2': '19/03/1978',
    'legi1981t1': '14/06/1981', 'legi1981t2': '21/06/1981', 'legi1986': '16/03/1986', 'legi1988t1': '05/06/1988',
    'legi1988t2': '12/06/1988', 'legi1993t1': '21/03/1993', 'legi1993t2': '28/03/1993', 'legi1997t1': '25/05/1997',
    'legi1997t2': '01/06/1997',
}
# presidenciais: sobrenome do arquivo → nome, partido, cor
P = {
    'MITTERRAND': ('François Mitterrand', 'PS', '#f06292'), 'DE GAULLE': ('Charles de Gaulle', 'UNR', '#1a237e'),
    'LECANUET': ('Jean Lecanuet', 'MRP', '#ff8f00'), 'TIXIER-VIGNANCOUR': ('Jean-Louis Tixier-Vignancour', 'EXD', '#37474f'),
    'MARCILHACY': ('Pierre Marcilhacy', 'DVD', '#90caf9'), 'BARBU': ('Marcel Barbu', 'DIV', '#9e9e9e'),
    'POMPIDOU': ('Georges Pompidou', 'UDR', '#1a237e'), 'POHER': ('Alain Poher', 'CD', '#ff8f00'), 'DUCLOS': ('Jacques Duclos', 'PCF', '#d10000'),
    'DEFFERRE': ('Gaston Defferre', 'SFIO', '#f06292'), 'ROCARD': ('Michel Rocard', 'PSU', '#ec407a'), 'DUCATEL': ('Louis Ducatel', 'DIV', '#9e9e9e'),
    'KRIVINE': ('Alain Krivine', 'LCR', '#8b0000'), 'GISCARD D\'ESTAING': ('Valéry Giscard d\'Estaing', 'UDF', '#2b6fd1'),
    'CHABAN-DELMAS': ('Jacques Chaban-Delmas', 'UDR', '#1a237e'), 'ROYER': ('Jean Royer', 'DVD', '#90caf9'), 'LAGUILLER': ('Arlette Laguiller', 'LO', '#7b1fa2'),
    'DUMONT': ('René Dumont', 'ECO', '#3aa357'), 'LE PEN': ('Jean-Marie Le Pen', 'FN', '#0d2c6b'), 'MULLER': ('Émile Muller', 'MDSF', '#ffb74d'),
    'RENOUVIN': ('Bertrand Renouvin', 'NAR', '#795548'), 'HERAUD': ('Guy Héraud', 'DIV', '#9e9e9e'), 'SEBAG': ('Jean-Claude Sebag', 'DIV', '#bdbdbd'),
    'MARCHAIS': ('Georges Marchais', 'PCF', '#d10000'), 'CHIRAC': ('Jacques Chirac', 'RPR', '#1a237e'), 'BOUCHARDEAU': ('Huguette Bouchardeau', 'PSU', '#ec407a'),
    'CREPEAU': ('Michel Crépeau', 'MRG', '#ffb74d'), 'LALONDE': ('Brice Lalonde', 'ECO', '#3aa357'), 'DEBRE': ('Michel Debré', 'DVD', '#5c6bc0'),
    'GARAUD': ('Marie-France Garaud', 'DVD', '#90caf9'), 'BOUSSEL': ('Pierre Boussel', 'MPPT', '#8b0000'), 'LAJOINIE': ('André Lajoinie', 'PCF', '#d10000'),
    'JUQUIN': ('Pierre Juquin', 'DVG', '#ad1457'), 'WAECHTER': ('Antoine Waechter', 'Verts', '#3aa357'), 'BARRE': ('Raymond Barre', 'UDF', '#2b6fd1'),
    'HUE': ('Robert Hue', 'PCF', '#d10000'), 'JOSPIN': ('Lionel Jospin', 'PS', '#f06292'), 'VOYNET': ('Dominique Voynet', 'Verts', '#3aa357'),
    'BALLADUR': ('Édouard Balladur', 'UDF', '#2b6fd1'), 'DE VILLIERS': ('Philippe de Villiers', 'MPF', '#283593'), 'VILLIERS DE': ('Philippe de Villiers', 'MPF', '#283593'),
    'CHEMINADE': ('Jacques Cheminade', 'POE', '#9e9d24'),
}


def dep_id(x):
    x = str(x).strip()
    if re.fullmatch(r'\d+(\.0)?', x): x = str(int(float(x)))
    if x in ULTRAMAR: return ULTRAMAR[x]
    return x.zfill(2) if x.isdigit() else x.upper()


def num(x):
    try: return int(float(str(x).replace(' ', '').replace('\u00a0', '') or 0))
    except ValueError: return 0


def alias_de(n1):
    a = {}
    if '75' in n1 and '92' not in n1: a.update({'92': '75', '93': '75', '94': '75'})
    if '78' in n1 and '91' not in n1: a.update({'91': '78', '95': '78'})
    if '20' in n1: a.update({'2A': '20', '2B': '20'})
    return a


def lista_nuances(tot):
    val = sum(tot.values()) or 1
    fica = [k for k, v in tot.most_common() if v / val >= 0.003][:20]
    out = []
    for k in fica:
        nome, cor = N.get(k.upper(), (k, None))
        out.append({'k': k, 'n': nome, 's': k, **({'cor': cor} if cor else {})})
    return out, fica


def gravar(pasta, slug, data, cands, n1, n3, nomes, nota=None):
    k = len(cands)
    nac = [sum(l[i] for l in n1.values()) for i in range(4 + k)]
    out = {'eleicao': slug, 'data': data, 'cands': cands, 'nac': nac, 'n1': n1, 'n3': n3, 'nomes': nomes}
    al = alias_de(n1)
    if al: out['alias'] = al
    os.makedirs(f'public/data/fr/{pasta}', exist_ok=True)
    json.dump(out, open(f'public/data/fr/{pasta}/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    v = sum(nac[4:]) or 1
    print(slug, len(n1), 'departamentos', len(n3), 'comunas;', ', '.join(f"{c['n']} {nac[4 + i] / v:.1%}" for i, c in enumerate(cands[:4])), flush=True)


def ler_csv(nome):
    f = glob.glob(f'{D}/*/cdsp_{nome}_circ.csv')[0]
    return list(csv.reader(open(f, encoding='utf-8-sig')))


# ---------- presidenciais por departamento (CDSP), 1965–1988
for nome in [k for k in DATAS if k.startswith('presi') and k[5:9] != '1995']:
    r = ler_csv(nome)
    cab = r[0]
    cands_col = [(i, re.sub(r'\s*\(.*\)$', '', c).strip()) for i, c in enumerate(cab) if i >= 7]
    n1 = collections.defaultdict(lambda: [0] * (4 + len(cands_col)))
    for row in r[1:]:
        if not row or not row[0].strip() or not row[3].strip(): continue
        d = dep_id(row[0]); l = n1[d]
        l[0] += num(row[3]); l[1] += num(row[4]); l[2] += num(row[6]); l[3] += 0
        for j, (i, _) in enumerate(cands_col): l[4 + j] += num(row[i])
    # ordem pelos votos nacionais
    tot = [sum(l[4 + j] for l in n1.values()) for j in range(len(cands_col))]
    ordem = sorted(range(len(cands_col)), key=lambda j: -tot[j])
    cands = []
    for j in ordem:
        sob = cands_col[j][1].upper()
        nomec, part, cor = P.get(sob, (sob.title(), '', None))
        cands.append({'k': part + '-' + sob if part else sob, 'n': nomec, 's': part, **({'cor': cor} if cor else {})})
    n1o = {d: l[:4] + [l[4 + j] for j in ordem] for d, l in n1.items()}
    ano = nome[5:9]; t2 = nome.endswith('t2')
    gravar('presidente', ano + ('-2t' if t2 else ''), DATAS[nome], cands, n1o, {}, {})

# ---------- legislativas por departamento (CDSP), 1958–1988
for nome in [k for k in DATAS if k.startswith('legi') and k[4:8] in ('1958', '1962', '1967', '1968', '1973', '1978', '1981', '1986', '1988')]:
    r = ler_csv(nome)
    cab = r[0]
    largo = 'nuance' not in ' '.join(cab).lower()
    ini = max(i for i, c in enumerate(cab) if c.strip() in ('Exprimés', 'Blancs et nuls', 'Taux de participation (%)')) + 1
    i_exp = cab.index('Exprimés')
    if largo:
        codigos = r[1][ini:] if not r[1][0].strip() else cab[ini:]
        corpo = r[2:] if not r[1][0].strip() else r[1:]
        codigos = [c.strip().upper().replace('RADICAUX GAUCHE', 'MRG') for c in codigos]
    else:
        corpo = r[1:]
        cols = [(i, c) for i, c in enumerate(cab)]
        nu_i = [i for i, c in cols if c.strip().endswith('nuance')]
        vx_i = [i for i, c in cols if c.strip().endswith(' voix')]
    vot = collections.defaultdict(collections.Counter)
    ger = collections.defaultdict(lambda: [0, 0, 0, 0])
    for row in corpo:
        if not row or not row[0].strip() or not row[3].strip(): continue
        d = dep_id(row[0]); g = ger[d]
        g[0] += num(row[3]); g[1] += num(row[4]); g[2] += num(row[4]) - num(row[i_exp])
        if largo:
            for j, c in enumerate(codigos):
                if ini + j < len(row): vot[d][c or 'DIV'] += num(row[ini + j])
        else:
            for a, b in zip(nu_i, vx_i):
                if a < len(row) and row[a].strip(): vot[d][row[a].strip().upper()] += num(row[b])
    tot = collections.Counter()
    for c in vot.values(): tot.update(c)
    cands, fica = lista_nuances(tot)
    resto = any(k not in fica for k in tot)
    if resto: cands.append({'k': 'AUTRES', 'n': 'Outros', 's': '', 'cor': '#9e9e9e'})
    n1 = {}
    for d, g in ger.items():
        l = g + [vot[d].get(k, 0) for k in fica]
        if resto: l.append(sum(v for k, v in vot[d].items() if k not in fica))
        n1[d] = l
    ano = nome[4:8]; t2 = nome.endswith('t2')
    gravar('legislativas', f'leg-{ano}' + ('-2t' if t2 else ''), DATAS[nome], cands, n1, {}, {})

# ---------- por comuna (Ministère): presidenciais 1995, legislativas 1993 e 1997
nomes_2002 = json.load(open('public/data/fr/presidente/2002.json'))['nomes']


def uid(dep, com):
    d = dep_id(dep)
    c = str(int(float(com))) if re.fullmatch(r'\d+(\.0)?', str(com).strip()) else str(com).strip()
    if d[:1] == 'Z':
        insee = [k for k, v in ULTRAMAR.items() if v == d][0][:3] + c.zfill(2)[-2:]
        return d, d + insee
    return d, (d if len(d) == 2 else d[:2]) + c.zfill(3)


for arq, tipo, ano in [('pres1995-comm.xls', 'pres', '1995'), ('legi1993-comm.xls', 'legi', '1993'), ('legi1997-comm.xls', 'legi', '1997')]:
    b = xlrd.open_workbook(f'{D}/{arq}', on_demand=True)
    for t, sheet in enumerate(['Tour 1', 'Tour 2'], 1):
        s = b.sheet_by_name(sheet)
        cab = [str(x).strip() for x in s.row_values(0)]
        i_dep, i_com, i_nome = 0, cab.index('Code de la commune'), cab.index('Libellé de la commune')
        i_ins, i_vot, i_bn = cab.index('Inscrits'), cab.index('Votants'), cab.index('Blancs et nuls')
        voix = [i for i, c in enumerate(cab) if c == 'Voix']
        ger, vot, nomes = {}, collections.defaultdict(collections.Counter), {}
        for r in range(1, s.nrows):
            row = s.row_values(r)
            if not str(row[0]).strip(): continue
            d, u = uid(row[i_dep], row[i_com])
            g = ger.setdefault(u, [0, 0, 0, 0])
            g[0] += num(row[i_ins]); g[1] += num(row[i_vot]); g[2] += num(row[i_bn])
            nomes[u] = nomes_2002.get(u) or str(row[i_nome]).strip().title()
            for v in voix:
                if tipo == 'pres':
                    sob = str(row[v - 2]).strip().upper()
                    if sob: vot[u][sob] += num(row[v])
                else:
                    nu = str(row[v - 1]).strip().upper()
                    if nu: vot[u][nu] += num(row[v])
        tot = collections.Counter()
        for c in vot.values(): tot.update(c)
        if tipo == 'pres':
            fica = [k for k, _ in tot.most_common()]
            cands = []
            for sob in fica:
                nomec, part, cor = P.get(sob, (sob.title(), '', None))
                cands.append({'k': part + '-' + sob.replace(' ', '') if part else sob, 'n': nomec, 's': part, **({'cor': cor} if cor else {})})
            resto = False
        else:
            cands, fica = lista_nuances(tot)
            resto = any(k not in fica for k in tot)
            if resto: cands.append({'k': 'AUTRES', 'n': 'Outros', 's': '', 'cor': '#9e9e9e'})
        n3 = {}
        for u, g in ger.items():
            l = g + [vot[u].get(k, 0) for k in fica]
            if resto: l.append(sum(v for k, v in vot[u].items() if k not in fica))
            n3[u] = l
        n1 = {}
        for u, l in n3.items():
            d = u[:2]
            if d not in n1: n1[d] = [0] * len(l)
            for i, x in enumerate(l): n1[d][i] += x
        slug = (ano if tipo == 'pres' else f'leg-{ano}') + ('-2t' if t == 2 else '')
        gravar('presidente' if tipo == 'pres' else 'legislativas', slug, DATAS[f"{'presi' if tipo == 'pres' else 'legi'}{ano}t{t}"], cands, n1, n3, nomes)
