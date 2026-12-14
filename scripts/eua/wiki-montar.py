#!/usr/bin/env python3
"""
EUA, presidente 1824–2004 (ADR 0039): resultados por estado (tabela "Results by state" da página nacional de cada ano
na Wikipedia em inglês) e por condado (tabela por condado das páginas "{ano} United States presidential election in
{estado}"), baixados por scripts/eua/wiki-baixar.py no branch eua-fontes.
Os condados são ligados aos de hoje (FIPS de 2020) pelo nome; condados extintos ou com outro nome ficam de fora (anotado
em `faltam`), e os criados depois ficam sem dado naquele ano.
Saída: public/data/us/presidente/{ano}.json no formato de 2008–2024, generalizado para N candidatos:
cands [{k, n, s}], nac [total, v1..vN], deleg {k: delegados}, estados {UF: [total, v1..vN, d1..dN]}, condados {fips: [total, v1..vN]}.
Uso: python3 scripts/eua/wiki-montar.py CAMINHO/data/eua-wiki
"""
import collections, glob, json, os, re, sys, unicodedata
from bs4 import BeautifulSoup
BASE = sys.argv[1]
NOMES_UF = {'Alabama':'AL','Alaska':'AK','Arizona':'AZ','Arkansas':'AR','California':'CA','Colorado':'CO','Connecticut':'CT','Delaware':'DE',
 'District of Columbia':'DC','D.C.':'DC','Washington, D.C.':'DC','Florida':'FL','Georgia':'GA','Hawaii':'HI','Idaho':'ID','Illinois':'IL','Indiana':'IN','Iowa':'IA',
 'Kansas':'KS','Kentucky':'KY','Louisiana':'LA','Maine':'ME','Maryland':'MD','Massachusetts':'MA','Michigan':'MI','Minnesota':'MN',
 'Mississippi':'MS','Missouri':'MO','Montana':'MT','Nebraska':'NE','Nevada':'NV','New Hampshire':'NH','New Jersey':'NJ','New Mexico':'NM',
 'New York':'NY','North Carolina':'NC','North Dakota':'ND','Ohio':'OH','Oklahoma':'OK','Oregon':'OR','Pennsylvania':'PA','Rhode Island':'RI',
 'South Carolina':'SC','South Dakota':'SD','Tennessee':'TN','Texas':'TX','Utah':'UT','Vermont':'VT','Virginia':'VA','Washington':'WA',
 'West Virginia':'WV','Wisconsin':'WI','Wyoming':'WY'}
FIPS_UF = {}
nomes24 = {k: v.replace('\ufffd', 'ñ') for k, v in json.load(open('public/data/us/presidente/2024.json'))['nomes'].items()}
UF_FIPS = {'AL':'01','AK':'02','AZ':'04','AR':'05','CA':'06','CO':'08','CT':'09','DE':'10','DC':'11','FL':'12','GA':'13','HI':'15','ID':'16','IL':'17','IN':'18','IA':'19','KS':'20','KY':'21','LA':'22','ME':'23','MD':'24','MA':'25','MI':'26','MN':'27','MS':'28','MO':'29','MT':'30','NE':'31','NV':'32','NH':'33','NJ':'34','NM':'35','NY':'36','NC':'37','ND':'38','OH':'39','OK':'40','OR':'41','PA':'42','RI':'44','SC':'45','SD':'46','TN':'47','TX':'48','UT':'49','VT':'50','VA':'51','WA':'53','WV':'54','WI':'55','WY':'56'}
limpa = lambda s: re.sub(r'\s*\[[^\]]*\]', '', s.replace('\xad', '')).strip()
def chave(s):
    s = unicodedata.normalize('NFD', limpa(s)).encode('ascii', 'ignore').decode().lower()
    s = re.sub(r'\b(county|parish|borough|census area|municipality|city and borough)\b', '', s)
    s = s.replace('saint ', 'st ').replace('st. ', 'st ').replace('ste. ', 'ste ')
    return re.sub(r'[^a-z]', '', s)
# condados de hoje por estado: chave do nome → fips (Virgínia: cidades independentes com "city")
HOJE = collections.defaultdict(dict)
for f, n in nomes24.items():
    uf = next(u for u, x in UF_FIPS.items() if x == f[:2])
    k = chave(n)
    if re.search(r' city$', n, re.I) and uf in ('VA', 'MD', 'MO', 'NV'):
        b = chave(re.sub(r' city$', '', n, flags=re.I)); HOJE[uf][b + '#city'] = f; HOJE[uf].setdefault(b, f)
    HOJE[uf].setdefault(k, f)
# nomes antigos e condados extintos → o condado (ou cidade) de hoje que os contém
ALIAS = {('SD', 'shannon'): '46102', ('SD', 'washabaugh'): '46071', ('AK', 'wadehampton'): '02158', ('FL', 'dade'): '12086',
         ('NV', 'ormsby'): '32510', ('VA', 'nansemond'): '51800', ('VA', 'princessanne'): '51810', ('VA', 'southnorfolk'): '51550',
         ('VA', 'norfolk#county'): '51550', ('VA', 'cliftonforge'): '51005', ('VA', 'southboston'): '51083', ('VA', 'bedfordcity'): '51019',
         ('VA', 'warwick'): '51700', ('VA', 'elizabethcity'): '51650', ('GA', 'campbell'): '13121', ('GA', 'milton'): '13121',
         ('WA', 'chehalis'): '53027', ('WA', 'clarke'): '53011', ('NM', 'donaana'): '35013', ('IN', 'lagrange'): '18087',
         ('IL', 'lasalle'): '17099', ('MO', 'stlouiscity'): '29510', ('MD', 'baltimorecity'): '24510'}
def fips_de(uf, nome):
    n = limpa(nome); k = chave(n)
    if (uf, k) in ALIAS: return ALIAS[(uf, k)]
    if re.search(r'\bcounty\b', n, re.I) and (uf, k + '#county') in ALIAS: return ALIAS[(uf, k + '#county')]
    if uf in ('VA', 'MD', 'MO', 'NV') and re.search(r'\bcity\b', n, re.I) and k + '#city' in HOJE[uf]: return HOJE[uf][k + '#city']
    return HOJE[uf].get(k)
def num(s):
    # o último número da célula (algumas trazem uma chave de ordenação escondida antes: "00013618 28,515")
    m = re.findall(r'-?\d[\d,]*', limpa(s).replace('\u2212', '-'))
    return int(m[-1].replace(',', '')) if m else 0
span_ = lambda c, a: int(re.sub(r'\D', '', str(c.get(a, 1) or 1)) or 1)
def celulas(r): return r.find_all(['th', 'td'])
def expandir(r):
    """células de uma linha de dados com as colspan repetidas, para alinhar com o cabeçalho"""
    out = []
    for c in celulas(r): out += [c] * span_(c, 'colspan')
    return out
def nome_partido(cell):
    txt = [limpa(x) for x in cell.stripped_strings if limpa(x) and not re.fullmatch(r'\[?[\w\s]{0,3}\]?', limpa(x))]
    a = cell.find('a')
    nome = limpa(a.get_text(' ', strip=True)) if a and limpa(a.get_text(' ', strip=True)) else (txt[0] if txt else '')
    resto = ' '.join(t for t in txt if t != nome)
    return nome, resto
def grade(t):
    """tabela com cabeçalho em 2 linhas → (lista de (grupo, sub) por coluna, linhas de dados)"""
    rows = t.find_all('tr')
    h0 = celulas(rows[0]); h1 = celulas(rows[1]) if len(rows) > 1 else []
    cols = []; it = iter(h1)
    for c in h0:
        span = span_(c, 'colspan'); rs = span_(c, 'rowspan')
        if rs >= 2 or not h1: cols += [(c, '')] * span
        else:
            for _ in range(span):
                sub = next(it, None); cols.append((c, sub.get_text(' ', strip=True) if sub else ''))
    return cols, rows[2:] if h1 else rows[1:]
OUTRO = re.compile(r'various|other|write|scatter|unpledged|blank|none of', re.I)
def tabela_condados(html):
    s = BeautifulSoup(html, 'html.parser')
    for t in s.find_all('table'):
        r = t.find('tr')
        if not r: continue
        c0 = celulas(r)[0].get_text(' ', strip=True)
        if not re.match(r'(County|Parish|Borough|County or (city|equivalent)|County/City|Jurisdiction)\b', limpa(c0)): continue
        cols, dados = grade(t)
        grupos = []  # (indice da coluna de votos, nome, partido)
        itot = None
        for i, (c, sub) in enumerate(cols):
            g = limpa(c.get_text(' ', strip=True))
            if i == 0: continue
            if re.match(r'Total', g): itot = i if itot is None else itot; continue
            if re.match(r'Margin', g): continue
            if sub in ('#', 'Votes', 'votes') or (sub == '' and span_(c, 'colspan') == 1 and not re.match(r'Total', g)):
                if grupos and grupos[-1][3] is c: continue
                nome, partido = nome_partido(c)
                grupos.append((i, nome, partido, c))
        if not grupos: continue
        linhas = {}
        for r in dados:
            cs = expandir(r)
            if len(cs) < len(cols) - 1: continue
            nome = limpa(cs[0].get_text(' ', strip=True))
            if not nome or re.match(r'Total', nome, re.I): continue
            vs = [num(cs[i].get_text(' ', strip=True)) if i < len(cs) else 0 for i, *_ in grupos]
            tot = num(cs[itot].get_text(' ', strip=True)) if itot is not None and itot < len(cs) else sum(vs)
            linhas[nome] = (max(tot, sum(vs)), vs)
        return [(n, p) for _, n, p, _ in grupos], linhas
    return None
def tabela_estados(html):
    s = BeautifulSoup(html, 'html.parser')
    melhor = None
    for t in s.find_all('table'):
        rows = t.find_all('tr')
        if len(rows) < 15: continue
        nomes_estado = sum(1 for r in rows if celulas(r) and limpa(celulas(r)[0].get_text(' ', strip=True)) in NOMES_UF)
        subs = ' '.join(c.get_text(' ', strip=True) for r in rows[:3] for c in celulas(r))
        # a tabela de votos (tem as subcolunas "#" ou "Votes"), não a de percentuais ou a de pesquisas
        nota = nomes_estado + (1000 if re.search(r'(^| )(#|Votes)( |$)', subs) else 0)
        if nomes_estado >= 10 and (not melhor or nota > melhor[0]): melhor = (nota, t)
    if not melhor: return None
    t = melhor[1]; rows = t.find_all('tr')
    def uf_de(nome):
        nome = re.sub(r'\s*[†*‡§]+$', '', nome).strip()
        if nome in NOMES_UF: return NOMES_UF[nome], True
        m = re.match(r'(Maine|Nebraska|ME|NE)\b[\s-]*(\d|at-large|CD)', nome, re.I)
        if m: return {'maine': 'ME', 'me': 'ME', 'nebraska': 'NE', 'ne': 'NE'}[m.group(1).lower()], False
        return None, False
    ini = next(i for i, r in enumerate(rows) if celulas(r) and uf_de(limpa(celulas(r)[0].get_text(' ', strip=True)))[0])
    W = len(expandir(rows[ini]))
    # grade do cabeçalho com rowspan e colspan: célula de cada (linha, coluna)
    grade_ = [[None] * W for _ in range(ini)]
    for li in range(ini):
        col = 0
        for c in celulas(rows[li]):
            while col < W and grade_[li][col] is not None: col += 1
            for dl in range(span_(c, 'rowspan')):
                for dc in range(span_(c, 'colspan')):
                    if li + dl < ini and col + dc < W: grade_[li + dl][col + dc] = c
            col += span_(c, 'colspan')
    S = grade_[ini - 1]; G = grade_[ini - 2] if ini >= 2 else [None] * W
    cand = collections.OrderedDict()
    for i in range(W):
        c, sc = G[i], S[i]
        if c is None or sc is None or c is sc: continue  # coluna de uma célula só (estado, total)
        g = limpa(c.get_text(' ', strip=True)); sub = limpa(sc.get_text(' ', strip=True))
        if span_(c, 'colspan') < 2 or not g or re.match(r'(Margin|State|Total|Electoral|Citation|Source|Others?\b|Various|Candidates with|Overall|Top-2)', g): continue
        key = id(c)
        if key not in cand: cand[key] = {'nome': nome_partido(c), 'v': None, 'ev': None}
        if sub in ('#', 'Votes', 'Vote', 'votes') and cand[key]['v'] is None: cand[key]['v'] = i
        if re.search(r'lectoral|^EV$|^E$', sub) and cand[key]['ev'] is None: cand[key]['ev'] = i
    itot = next((i for i in range(W) if G[i] is not None and re.match(r'(State )?Total', limpa(G[i].get_text(' ', strip=True)), re.I) and (S[i] is None or S[i] is G[i] or limpa(S[i].get_text(' ', strip=True)) in ('#', '', 'Votes'))), None)
    est = {}
    for r in rows[ini:]:
        cs = expandir(r)
        if not cs: continue
        uf, cheio = uf_de(limpa(cs[0].get_text(' ', strip=True)))
        if not uf: continue
        # linhas de distrito (Maine/Nebraska) às vezes têm uma célula a menos (sem os delegados do estado)
        desl = W - len(cs) if not cheio and len(cs) < W else 0
        g = lambda i: num(cs[i - desl].get_text(' ', strip=True)) if i is not None and 0 <= i - desl < len(cs) else 0
        vs = [g(c['v']) for c in cand.values()]; evs = [g(c['ev']) for c in cand.values()]
        e = est.setdefault(uf, {'t': 0, 'v': [0] * len(vs), 'ev': [0] * len(vs)})
        if cheio:
            e['t'] = max(g(itot), sum(vs)); e['v'] = vs
        e['ev'] = [x + y for x, y in zip(e['ev'], evs)]
    return [c['nome'] for c in cand.values()], est
PARTIDO_K = [(r'^Democratic(\b|$)(?!.*Republican)', 'D'), (r'^(Republican|National Union)\b', 'R')]
PT = {'Democratic': 'Partido Democrata', 'Republican': 'Partido Republicano', 'Whig': 'Partido Whig', 'Prohibition': 'Partido da Proibição',
      'Socialist': 'Partido Socialista', 'Democratic-Republican': 'Partido Democrata-Republicano', 'Greenback': 'Partido Greenback',
      'Libertarian': 'Partido Libertário', 'Independent': 'Independente', 'National Republican': 'Partido Nacional Republicano',
      'Free Soil': 'Partido do Solo Livre', 'Populist': 'Partido Populista', 'Progressive': 'Partido Progressista',
      'Progressive "Bull Moose"': 'Partido Progressista ("Bull Moose")', 'American Independent': 'Partido Independente Americano',
      'Green': 'Partido Verde', 'Nullifier': 'Partido Nulificador', 'Anti-Masonic': 'Partido Antimaçônico', 'Liberty': 'Partido da Liberdade',
      'American': 'Partido Americano ("Know Nothing")', '(Southern) Democratic': 'Democrata (do Sul)', '(Northern) Democratic': 'Democrata (do Norte)',
      'National Union': 'União Nacional (republicanos e democratas de guerra)', 'Democratic/Liberal Republican': 'Republicano Liberal, com apoio democrata',
      'Union Labor': 'Partido Trabalhista da União', 'Democratic/Populist': 'Partido Democrata e Partido Populista', 'National Democrat': 'Democrata Nacional',
      'Social Democratic': 'Partido Social-Democrata', 'Independence': 'Partido da Independência', 'Farmer-Labor': 'Partido Agrário-Trabalhista',
      'Union': 'Partido da União', 'Dixiecrat': 'Democratas dos Direitos dos Estados ("Dixiecrat")', 'Unpledged Democratic': 'Democratas sem compromisso',
      'Reform': 'Partido da Reforma'}
# cor-base de cada candidato fora de D e R (o resto o site atribui; o Matheus define na planilha de cores)
COR = {'Whig': '#e8c25b', 'National Republican': '#e5c766', 'Free Soil': '#7cb342', 'Liberty': '#8d6e63', 'American': '#c71585',
       'Constitutional Union': '#f4a460', '(Southern) Democratic': '#7fb3e6', '(Northern) Democratic': '#2a63c9', 'Greenback': '#2e8b57',
       'Prohibition': '#a0522d', 'Populist': '#9acd32', 'Socialist': '#c2185b', 'Social Democratic': '#c2185b', 'Progressive': '#16a085',
       'Progressive "Bull Moose"': '#f39c12', 'Union': '#795548', 'Dixiecrat': '#f57c00', 'American Independent': '#f5a623',
       'Independent': '#8e8e8e', 'Reform': '#6a1b9a', 'Libertarian': '#e6c700', 'Green': '#2e7d32', 'Nullifier': '#9e9e9e',
       'Anti-Masonic': '#a1887f', 'Democratic/Liberal Republican': '#5dade2', 'Union Labor': '#bc8f8f', 'National Democrat': '#90caf9',
       'Independence': '#bdbdbd', 'Farmer-Labor': '#8bc34a', 'Unpledged Democratic': '#b39ddb'}
COR_NOME = {'Andrew Jackson': '#2a63c9', 'John Quincy Adams': '#e5c766', 'William Crawford': '#4caf50', 'Henry Clay': '#9c27b0', 'Ross Perot': '#6a1b9a'}
def sobrenome(n): return chave(n.split(',')[0].split()[-1]) if n.split() else ''
anos = sorted(int(d) for d in os.listdir(BASE) if d.isdigit() and int(d) >= 1824 and int(d) <= 2004)
resumo = {}
for ano in anos:
    nac_html = open(f'{BASE}/{ano}/nacional.html').read() if os.path.exists(f'{BASE}/{ano}/nacional.html') else ''
    te = tabela_estados(nac_html) if nac_html else None
    if not te: print(ano, 'sem tabela de estados'); continue
    nomes, est = te
    # candidatos: quem teve delegado ou ≥ 0,5% do voto popular
    tv = [sum(e['v'][i] for e in est.values()) for i in range(len(nomes))]
    tev = [sum(e['ev'][i] for e in est.values()) for i in range(len(nomes))]
    T = sum(tv) or 1
    keep = [i for i in range(len(nomes)) if tev[i] > 0 or tv[i] / T >= 0.005]
    keep.sort(key=lambda i: (-tev[i], -tv[i]))
    cands = []; usados = set()
    for i in keep:
        n, p = nomes[i]
        k = next((kk for rx, kk in PARTIDO_K if re.search(rx, p)), None)
        if not k or k in usados: k = sobrenome(n).upper()[:12] or f'C{i}'
        usados.add(k)
        cands.append({'k': k, 'n': n, 's': p, '_i': i})
    CHAPA = {'Roosevelt': 'Franklin D. Roosevelt', 'Hoover': 'Herbert Hoover', 'Thomas': 'Norman Thomas', 'Nixon': 'Richard Nixon',
             'McGovern': 'George McGovern', 'Hospers': 'John Hospers', 'Schmitz': 'John G. Schmitz'}
    for c in cands:
        if re.match(r'Unpledged', c['n']):  # 1960: eleitores sem compromisso, que votaram em Harry F. Byrd
            c['n'], c['k'] = 'Eleitores sem compromisso (Harry F. Byrd)', 'BYRD'
        if '/' in c['n']:
            c['n'] = CHAPA.get(c['n'].split('/')[0], c['n'].split('/')[0])
            if c['k'] not in ('D', 'R'): c['k'] = sobrenome(c['n']).upper()
    N = len(cands)
    estados = {}
    for uf, e in est.items():
        vs = [e['v'][c['_i']] for c in cands]; evs = [e['ev'][c['_i']] for c in cands]
        estados[uf] = [max(e['t'], sum(vs))] + vs + evs
    nac = [sum(x[0] for x in estados.values())] + [sum(x[1 + j] for x in estados.values()) for j in range(N)]
    deleg = {c['k']: sum(x[1 + N + j] for x in estados.values()) for j, c in enumerate(cands)}
    # condados
    condados, fontes, faltam = {}, {}, collections.defaultdict(list)
    for uf in sorted(estados):
        f = f'{BASE}/{ano}/{uf}.html'
        if not os.path.exists(f): fontes[uf] = 'wiki-estado'; continue
        tc = tabela_condados(open(f).read())
        if not tc: fontes[uf] = 'wiki-estado'; continue
        cg, linhas = tc
        mapa = []  # coluna do condado → índice do candidato (ou None = outros)
        for n, p in cg:
            j = next((j for j, c in enumerate(cands) if sobrenome(c['n']) == sobrenome(n) and sobrenome(n)), None)
            mapa.append(None if OUTRO.search(n + ' ' + p) else j)
        n_ok = 0
        for nome, (tot, vs) in linhas.items():
            fp = fips_de(uf, nome)
            if not fp: faltam[uf].append(nome); continue
            v = [0] * N
            for x, j in zip(vs, mapa):
                if j is not None: v[j] += x
            prev = condados.get(fp)
            condados[fp] = [tot + (prev[0] if prev else 0)] + [a + (prev[1 + i] if prev else 0) for i, a in enumerate(v)]
            n_ok += 1
        fontes[uf] = 'wiki' if n_ok else 'wiki-estado'
    for c in cands:
        c.pop('_i', None)
        if c['k'] not in ('D', 'R'):
            cor = COR_NOME.get(c['n']) or COR.get(c['s'])
            if cor: c['cor'] = cor
        c['s'] = PT.get(c['s'], c['s'])
    out = {'ano': ano, 'v': 2, 'cands': cands, 'nac': nac, 'deleg': deleg, 'estados': estados, 'condados': condados,
           'nomes': {f: nomes24[f] for f in condados if f in nomes24}, 'fontes': fontes, 'faltam': {k: v for k, v in faltam.items()}}
    json.dump(out, open(f'public/data/us/presidente/{ano}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    nfalt = sum(len(v) for v in faltam.values())
    resumo[ano] = (len(estados), len(condados), nfalt)
    print(ano, [(c['k'], c['n'], c['s'][:25], deleg[c['k']]) for c in cands], 'estados', len(estados), 'condados', len(condados), 'sem par', nfalt)
