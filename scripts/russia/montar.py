#!/usr/bin/env python3
"""Rússia (ADR 0083): presidente e Duma 2000–2026 por súdito federal, distrito municipal e seção (dkobak/elections, de
Shpilkin e Shukshin) e governadores 2013–2023 (SAGE), com as coordenadas das seções do SAGE e a malha do geoBoundaries."""
import zipfile, csv, io, re, json, collections, pickle, os, sys
import pandas as pd
OUT = '/home/claude/SigoliTSE/public/data/ru'
norm_t = lambda t: re.sub(r'^\d+\s+', '', (t or '').strip())
num = lambda u: (re.search(r'\d+', u or '') or [None])[0] if u else None
co = pickle.load(open('coords.pkl', 'rb'))
p2 = pickle.load(open('ponto_distrito.pkl', 'rb'))
a2 = pd.read_parquet('a2.parquet', columns=['id', 'n1', 'shapeName'])
NOME3 = dict(zip(a2.id, a2.shapeName))
ANOS_CO = sorted({k[0] for k in co})
def nreg(r):
    r = r.lower().replace('ё', 'е')
    r = re.sub(r'\s+-\s+.*$|^город\s+|\s*\(.*?\)', '', r)
    return re.sub(r'\s+', ' ', r).strip()
por_chave = collections.defaultdict(dict); por_uik = collections.defaultdict(dict)
for (a, r, t, u), v in co.items():
    por_chave[(nreg(r), t, u)][a] = v
    if a >= 2013: por_uik[(nreg(r), u)][a] = v
# TIK -> distrito e região -> n1, pelo voto da maioria das seções com coordenadas
tik_d = collections.defaultdict(collections.Counter); reg_n1 = collections.defaultdict(collections.Counter)
for (a, r, t, u), v in co.items():
    d = p2.get(v)
    if d and isinstance(d[0], str): tik_d[(nreg(r), t)][d[0]] += 1; reg_n1[nreg(r)][d[1]] += 1
TIK = {k: c.most_common(1)[0][0] for k, c in tik_d.items()}
REG = {k: c.most_common(1)[0][0] for k, c in reg_n1.items()}
REG0 = {'Агинский Бурятский автономный округ': 'ZAB', 'Читинская область': 'ZAB', 'Пермская область': 'PER', 'Коми-Пермяцкий автономный округ': 'PER',
            'Камчатская область': 'KAM', 'Корякский автономный округ': 'KAM', 'Таймырский (Долгано-Ненецкий) автономный округ': 'KYA',
            'Эвенкийский автономный округ': 'KYA', 'Усть-Ордынский Бурятский автономный округ': 'IRK', 'Иркутская область': 'IRK',
            'Таймырский (Долгано-Ненецкий) автономный округ': 'KYA', 'Чеченская Республика': 'CE', 'Республика Ингушетия': 'IN'}
for k, v in REG0.items(): REG.setdefault(nreg(k), v)
REG.setdefault('москва', 'MOW'); REG.setdefault('санкт-петербург', 'SPE')
# TIK sem seções com coordenadas (antes de 2012 os nomes eram outros): pelo nome, comparado ao dos distritos da malha
TR = dict(zip('абвгдеёжзийклмнопрстуфхцчшщъыьэюя', ['a','b','v','g','d','e','e','zh','z','i','y','k','l','m','n','o','p','r','s','t','u','f','kh','ts','ch','sh','shch','','y','','e','yu','ya']))
lat = lambda x: ''.join(TR.get(c, c) for c in x.lower())
POR_N1 = collections.defaultdict(list)
for i, n in zip(a2.id, a2.shapeName):
    w = re.sub(r'^(городской округ|зато|город|г\.)\s+', '', n.lower())
    POR_N1[i[:-3]].append((i, re.sub(r'[^a-z]', '', lat(w).split(',')[0].replace('district', '').replace('rayon', '').replace('urban okrug', '')), bool(re.search(r'district|rayon|район', n.lower()))))
def por_nome(r, t):
    n1 = REG.get(nreg(r))
    if not n1: return None
    if len(POR_N1[n1]) == 1: return POR_N1[n1][0][0]  # Moscou e São Petersburgo: a cidade inteira
    cidade = bool(re.search(r'городск|,', t.lower()))
    if ',' in t: t = t.split(',')[0]
    w = re.sub(r'^(г\.|город|тик|территориальная)\s*', '', t.lower())
    w = re.split(r'[\s,(№N]', w.replace('ё', 'е'))[0]
    w = re.sub(r'[^a-z]', '', lat(w))
    if len(w) < 4: return None
    def pref(a, b):
        k = 0
        while k < min(len(a), len(b)) and a[k] == b[k]: k += 1
        return k
    sc = sorted(((pref(w, nm) + (0.5 if cidade and not dist_ else 0), i) for i, nm, dist_ in POR_N1[n1]), reverse=True)
    if not sc or sc[0][0] < 5.5 - (0.5 if not cidade else 0) or (len(sc) > 1 and sc[1][0] == sc[0][0]): return None
    return sc[0][1]
# sem mapa: Crimeia/Sebastopol (anexados) e o exterior/Baikonur
FORA = re.compile(r'Крым|Севастополь|за пределами|Байконур|Иностранные|Донецк|Луганск|Запорож|Херсон', re.I)

PART = [  # (padrão, chave, nome, sigla, cor)
    (r'КОММУНИСТЫ РОССИИ', 'KR', 'Comunistas da Rússia', 'Comunistas da Rússia', '#8b0000'),
    (r'КПРФ|Коммунистическая партия Российской Федерации', 'KPRF', 'Partido Comunista da Federação Russa', 'KPRF', '#cc1111'),
    (r'ЕДИНАЯ РОССИЯ|Единая Россия', 'ER', 'Rússia Unida', 'Rússia Unida', '#0c2c84'),
    (r'ЛДПР|Либерально-демократическ', 'LDPR', 'Partido Liberal-Democrata da Rússia', 'LDPR', '#3a8ee6'),
    (r'СПРАВЕДЛИВАЯ РОССИЯ', 'SR', 'Rússia Justa', 'Rússia Justa', '#f28c28'),
    (r'ЯБЛОКО', 'Yabloko', 'Yabloko', 'Yabloko', '#1fa12c'),
    (r'НОВЫЕ ЛЮДИ', 'NL', 'Novas Pessoas', 'Novas Pessoas', '#00b2b2'),
    (r'ПЕНСИОНЕР', 'Pens', 'Partido dos Aposentados', 'Aposentados', '#8e44ad'),
    (r'РОДИНА|Родина', 'Rodina', 'Rodina (Pátria)', 'Rodina', '#6d4c41'),
    (r'СОЮЗ ПРАВЫХ СИЛ', 'SPS', 'União das Forças de Direita', 'SPS', '#e91e63'),
    (r'ПАТРИОТЫ РОССИИ', 'PR', 'Patriotas da Rússia', 'Patriotas da Rússia', '#a1887f'),
    (r'Аграрная', 'Agr', 'Partido Agrário da Rússia', 'Partido Agrário', '#4caf50'),
    (r'ЗЕЛЕНАЯ АЛЬТЕРНАТИВА', 'ZA', 'Alternativa Verde', 'Alternativa Verde', '#9ccc65'),
    (r'Зелен|ЗЕЛЁН|ЗЕЛЕН', 'Zel', 'Partido Ecológico «Os Verdes»', 'Os Verdes', '#2e7d32'),
    (r'ПАРТИЯ РОСТА', 'Rost', 'Partido do Crescimento', 'Partido do Crescimento', '#26a69a'),
    (r'ПАРНАС', 'PARNAS', 'Partido da Liberdade do Povo (PARNAS)', 'PARNAS', '#ffb300'),
    (r'Гражданская Платформа', 'GP', 'Plataforma Cívica', 'Plataforma Cívica', '#5c6bc0'),
    (r'Гражданская Сила', 'GS', 'Força Cívica', 'Força Cívica', '#78909c'),
    (r'ПРАВОЕ ДЕЛО', 'PD', 'Causa Justa', 'Causa Justa', '#d81b60'),
    (r'СВОБОДЫ И СПРАВЕДЛИВОСТИ', 'RPSS', 'Partido Russo da Liberdade e da Justiça', 'RPSS', '#7e57c2'),
    (r'прямой демократии', 'PPD', 'Partido da Democracia Direta', 'Democracia Direta', '#00acc1'),
    (r'Демократическая партия России', 'DPR', 'Partido Democrático da Rússia', 'DPR', '#90a4ae'),
    (r'ЕДИНЕНИЕ', 'Edin', 'Unidade (Yedineniye)', 'Yedineniye', '#bcaaa4'),
]
CAND = {  # sobrenome -> (nome, partido/sigla, cor)
    'ГОВОРУХИН': ('Stanislav Govorukhin', 'Independente', None), 'ДЖАБРАИЛОВ': ('Umar Dzhabrailov', 'Independente', None),
    'ЖИРИНОВСКИЙ': ('Vladimir Jirinovski', 'LDPR', '#3a8ee6'), 'ЗЮГАНОВ': ('Guennadi Ziuganov', 'KPRF', '#cc1111'),
    'ПАМФИЛОВА': ('Ella Pamfilova', 'Independente', None), 'ПОДБЕРЕЗКИН': ('Alexei Podberezkin', 'Independente', None),
    'ПУТИН': ('Vladimir Putin', 'Independente', '#0c2c84'), 'СКУРАТОВ': ('Iuri Skuratov', 'Independente', None),
    'ТИТОВ': ('Titov', 'Independente', None), 'ТУЛЕЕВ': ('Aman Tuleiev', 'Independente', None),
    'ЯВЛИНСКИЙ': ('Grigori Iavlinski', 'Yabloko', '#1fa12c'), 'ГЛАЗЬЕВ': ('Serguei Glaziev', 'Independente', '#6d4c41'),
    'МАЛЫШКИН': ('Oleg Malychkin', 'LDPR', '#3a8ee6'), 'МИРОНОВ': ('Serguei Mironov', 'Rússia Justa', '#f28c28'),
    'ХАКАМАДА': ('Irina Khakamada', 'Independente', '#e91e63'), 'ХАРИТОНОВ': ('Nikolai Kharitonov', 'KPRF', '#cc1111'),
    'БОГДАНОВ': ('Andrei Bogdanov', 'DPR', '#90a4ae'), 'МЕДВЕДЕВ': ('Dmitri Medvedev', 'Rússia Unida', '#0c2c84'),
    'ПРОХОРОВ': ('Mikhail Prokhorov', 'Independente', '#00897b'), 'БАБУРИН': ('Serguei Baburin', 'ROS', None),
    'ГРУДИНИН': ('Pavel Grudinin', 'KPRF', '#cc1111'), 'СОБЧАК': ('Ksenia Sobtchak', 'Iniciativa Cívica', '#ffb300'),
    'СУРАЙКИН': ('Maxim Suraikin', 'Comunistas da Rússia', '#8b0000'), 'ДАВАНКОВ': ('Vladislav Davankov', 'Novas Pessoas', '#00b2b2'),
    'СЛУЦКИЙ': ('Leonid Slutski', 'LDPR', '#3a8ee6'),
    'ЕЛЬЦИН': ('Boris Iéltsin', 'Independente', '#0c2c84'),
}
TITOV = {2000: 'Konstantin Titov', 2018: 'Boris Titov'}
def partido(n):
    for pat, k, nome, s, cor in PART:
        if re.search(pat, n, re.I): return {'k': s, 'n': nome, 's': s, 'cor': cor}
    t = re.sub(r'^\d+\.\s*', '', n).strip(' "«»')
    return {'k': t, 'n': t, 's': t}
def candidato(n, ano):
    t = re.sub(r'^\d+\.\s*', '', n).strip()
    sob = t.split()[0].upper()
    if sob in CAND:
        nome, s, cor = CAND[sob]
        if sob == 'ТИТОВ': nome = TITOV.get(ano, nome)
        return {'k': nome, 'n': nome, 's': s, **({'cor': cor} if cor else {})}
    return {'k': t, 'n': t, 's': t}

def coluna(h, *pref):
    for p in pref:
        for i, x in enumerate(h):
            if x.startswith(p): return i
    return None

def ler_dkobak(ano):
    z = zipfile.ZipFile(f'/home/claude/dkobak/elections/data/{ano}.csv.zip')
    f = io.TextIOWrapper(z.open(z.namelist()[0]), encoding='utf-8')
    r = csv.reader(f); h = next(r)
    if ano == 2026:
        ir, it, iu = h.index('region'), h.index('tik'), h.index('uik')
        ins, nul, val = h.index('registered'), h.index('invalid'), h.index('valid')
        cs = list(range(h.index('suspicious') + 1, len(h)))
    else:
        ir, it, iu = h.index('region'), h.index('tik'), h.index('uik')
        ins = coluna(h, 'Число избирателей')
        nul = coluna(h, 'Общее число недействительных', 'Число недействительных')
        val = coluna(h, 'Число действительных')
        cs = [i for i, x in enumerate(h) if not (x.startswith('Число') or x.startswith('Общее')) and x not in ('region', 'tik', 'uik', 'oik', 'url', 'level', '')]
    contra = [i for i in cs if h[i] == 'Против всех']
    cs = [i for i in cs if i not in contra]
    out = []
    for x in r:
        if len(x) < len(h) - 1: continue
        g = lambda i: int(float(x[i] or 0))
        try: linha = [g(ins), g(val) + g(nul), sum(g(i) for i in contra), g(nul)] + [g(i) for i in cs]
        except ValueError: continue
        out.append((x[ir], norm_t(x[it]), num(x[iu]), x[iu], linha))
    return [h[i] for i in cs], out

def coord(ano, r, t, u):
    d = por_chave.get((nreg(r), t, u))
    if d and ano in d: return d[ano]
    if ano <= 2012: return None  # antes de 2013 a numeração das seções era outra
    # desde 2013 o número da seção é único na região (o nome da TIK pode mudar de uma eleição para outra)
    d = por_uik.get((nreg(r), u))
    if not d: return None
    viz = sorted(d, key=lambda a: abs(a - ano))
    return d[viz[0]]

def montar(ano, cargo, slug, data, nomes_cands, linhas, locais=True):
    nc = len(nomes_cands)
    soma = lambda acc, l: [a + b for a, b in zip(acc, l)] if acc else list(l)
    nac = None; n1 = {}; n3 = {}; ext = None; lv = collections.defaultdict(dict)
    sem3 = 0; tot = 0
    for r, t, u, unome, l in linhas:
        tot += l[0]
        nac = soma(nac, l)
        if FORA.search(r):
            if re.search(r'за пределами|Байконур|Иностранные', r): ext = soma(ext, l)
            continue
        pt = coord(ano, r, t, u) if u else None
        d = p2.get(pt) if pt else None
        dist = d[0] if d and isinstance(d[0], str) else (TIK.get((nreg(r), t)) or por_nome(r, t))
        reg = dist[:-3] if dist else REG.get(nreg(r))
        if not reg: sem3 += l[0]; continue
        n1[reg] = soma(n1.get(reg), l)
        if dist: n3[dist] = soma(n3.get(dist), l)
        else: sem3 += l[0]
        if locais and pt and dist:
            k = f'{t}|{u}'
            lon = pt[1] + 360 if pt[1] < -90 else pt[1]
            lv[reg][k] = (l, f'Seção nº {u} ({t})', dist, [round(lon, 5), round(pt[0], 5)])
    meta = [candidato(n, ano) if cargo == 'presidente' else partido(n) for n in nomes_cands]
    # junta colunas com a mesma chave (ex.: dois blocos com a mesma sigla)
    chaves = list(dict.fromkeys(m['k'] for m in meta))
    idx = [chaves.index(m['k']) for m in meta]
    def junta(l):
        o = l[:4] + [0] * len(chaves)
        for i, v in enumerate(l[4:]): o[4 + idx[i]] += v
        return o
    cands = [next(m for m in meta if m['k'] == k) for k in chaves]
    arq = {'eleicao': slug, 'data': data, 'cands': cands, 'nac': junta(nac), 'n1': {k: junta(v) for k, v in n1.items()},
           'n3': {k: junta(v) for k, v in n3.items()}, 'nomes': {k: NOME3[k] for k in n3}}
    if ext: arq['ext'] = junta(ext)
    os.makedirs(f'{OUT}/{cargo}', exist_ok=True)
    json.dump(arq, open(f'{OUT}/{cargo}/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    nlv = 0
    if locais and lv:
        for reg, d in lv.items():
            os.makedirs(f'{OUT}/locais/{slug}', exist_ok=True)
            ks = sorted(d)
            ids = {k: str(i) for i, k in enumerate(ks)}
            json.dump({'cands': chaves, 'lv': {ids[k]: junta(d[k][0]) for k in ks}, 'nomes': {ids[k]: d[k][1] for k in ks},
                       'com': {ids[k]: d[k][2] for k in ks}, 'pts': {ids[k]: d[k][3] for k in ks}},
                      open(f'{OUT}/locais/{slug}/{reg}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
            nlv += len(ks)
    v = arq['nac']; tv = sum(v[4:]) or 1
    print(slug, data, f'{tot:,}', 'insc;', f'sem distrito {100*sem3/max(tot,1):.1f}%;', len(n1), 'n1', len(n3), 'n3', nlv, 'seções |',
          '; '.join(f"{c['k']} {x*100/tv:.1f}%" for c, x in zip(cands, v[4:]) if x * 100 / tv >= 3))
    return slug

DATAS = {2000: '26/03/2000', 2003: '07/12/2003', 2004: '14/03/2004', 2007: '02/12/2007', 2008: '02/03/2008', 2011: '04/12/2011',
         2012: '04/03/2012', 2016: '18/09/2016', 2018: '18/03/2018', 2021: '19/09/2021', 2024: '17/03/2024', 2026: '20/09/2026'}
PRES = {2000, 2004, 2008, 2012, 2018, 2024}

GOV_PART = {'United Russia': 'Единая Россия', 'Communist Party': 'КПРФ', 'Liberal Democratic Party': 'ЛДПР', 'A Just Russia': 'СПРАВЕДЛИВАЯ РОССИЯ',
            'A Just Russia – For Truth': 'СПРАВЕДЛИВАЯ РОССИЯ', 'Yabloko': 'ЯБЛОКО', 'New People': 'НОВЫЕ ЛЮДИ', 'Communists of Russia': 'КОММУНИСТЫ РОССИИ',
            'Civic Platform': 'Гражданская Платформа', 'Patriots of Russia': 'ПАТРИОТЫ РОССИИ', 'Party of Growth': 'ПАРТИЯ РОСТА',
            'Russian Party of Pensioners for Social Justice': 'ПЕНСИОНЕР', 'Russian Party of Freedom and Justice': 'СВОБОДЫ И СПРАВЕДЛИВОСТИ',
            "People's Freedom Party": 'ПАРНАС', 'Rodina': 'РОДИНА'}
def ler_gov(ano):
    """governadores (SAGE): votos por seção; a SAGE não traz os nulos, só os válidos"""
    z = zipfile.ZipFile(f'/home/claude/rufonte/csv_{ano}.zip'); n = [x for x in z.namelist() if x.endswith('.csv')][0]
    est = {}; nomes = []
    for x in csv.DictReader(io.TextIOWrapper(z.open(n), encoding='utf-8-sig')):
        if 'governor' not in x['election_type']: continue
        p = x['party'] or 'Outros'
        p = GOV_PART.get(p, 'Independentes' if p == 'Independent' else p)
        if p not in nomes: nomes.append(p)
        k = (x['NAME1'], norm_t(x['NAME2']), num(x['NAME3']))
        e = est.setdefault(k, {'reg': int(float(x['reg'] or 0)), 'tv': int(float(x['total_votes'] or 0)), 'v': collections.Counter()})
        e['v'][p] += int(float(x['votes'] or 0))
    linhas = [(r, t, u, u, [e['reg'], e['tv'], 0, 0] + [e['v'][p] for p in nomes]) for (r, t, u), e in est.items()]
    return nomes, linhas
GOV_DATAS = {2019: '08/09/2019', 2020: '13/09/2020', 2022: '11/09/2022', 2023: '10/09/2023'}
def gov(ano):
    nomes, linhas = ler_gov(ano)
    return montar(ano, 'governador', f'gov-{ano}', GOV_DATAS[ano], nomes, linhas, locais=False)

if __name__ == '__main__':
    for ano in [a for a in GOV_DATAS if str(a) in sys.argv[1:] and 'gov' in sys.argv]: gov(ano)
    if 'gov' in sys.argv: sys.exit()
    for ano in [int(a) for a in sys.argv[1:]] or sorted(DATAS):
        nomes, linhas = ler_dkobak(ano)
        cargo = 'presidente' if ano in PRES else 'duma'
        montar(ano, cargo, str(ano) if cargo == 'presidente' else f'duma-{ano}', DATAS[ano], nomes, linhas, locais=ano >= 2012)
