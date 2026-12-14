#!/usr/bin/env python3
"""
Eleições antigas pela Wikipedia (ADR 0040), das tabelas baixadas por scripts/paises/wiki-baixar.py (ramo paises-fontes):
- Argentina 1916, 1931 e 1951 por província ("Elecciones presidenciales de Argentina de {ano}");
- México 1920, 1964, 1970, 1976, 1982 e 1988 por estado ("Elecciones federales de México de {ano}");
- Espanha 1989 e 1993 por província ("Elecciones generales de España de {ano}": só os partidos que elegeram deputados
  em cada província; o total de válidos da província sai do percentual do partido mais votado).
Uso: python3 scripts/paises/wiki-montar.py CAMINHO/data/paises-wiki
"""
import json, re, sys, unicodedata
from bs4 import BeautifulSoup
BASE = sys.argv[1]
norm = lambda s: re.sub(r'[^a-z]', '', unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode().lower())
limpa = lambda s: re.sub(r'\s*\[[^\]]*\]\s*​?', '', s.replace('\xad', '')).strip()
def num(s):
    s = limpa(s).replace('’', "'").replace("'", '')
    if ' ! ' in s: s = s.split(' ! ')[-1]
    m = re.findall(r'\d[\d.,]*', s)
    if not m: return 0
    x = m[-1]
    return int(re.sub(r'[.,]', '', x)) if not re.fullmatch(r'\d+,\d{1,2}', x) else 0
def pct(s):
    m = re.search(r'(\d+)[,.](\d+)', limpa(s)); return float(f'{m.group(1)}.{m.group(2)}') if m else 0
span = lambda c, a: int(re.sub(r'\D', '', str(c.get(a, 1) or 1)) or 1)
def grade(t, ini):
    rows = t.find_all('tr'); W = sum(span(c, 'colspan') for c in rows[ini].find_all(['th', 'td']))
    g = [[None] * W for _ in range(ini)]
    for li in range(ini):
        col = 0
        for c in rows[li].find_all(['th', 'td']):
            while col < W and g[li][col] is not None: col += 1
            for dl in range(span(c, 'rowspan')):
                for dc in range(span(c, 'colspan')):
                    if li + dl < ini and col + dc < W: g[li + dl][col + dc] = c
            col += span(c, 'colspan')
    return g, W
def expandir(r):
    out = []
    for c in r.find_all(['th', 'td']): out += [c] * span(c, 'colspan')
    return out
def tabela(f, unidades):
    """a tabela por unidade: [(nome_coluna_grupo, índice da coluna de votos)], linhas {codigo: células}"""
    s = BeautifulSoup(open(f).read(), 'html.parser')
    melhor = None
    for t in s.find_all('table'):
        rows = t.find_all('tr')
        cods = [unidades.get(norm(limpa(r.find(['th', 'td']).get_text(' ', strip=True)))) for r in rows if r.find(['th', 'td'])]
        n = len(set(c for c in cods if c))
        if n >= 10 and (not melhor or n > melhor[0]): melhor = (n, t)
    t = melhor[1]; rows = t.find_all('tr')
    ini = next(i for i, r in enumerate(rows) if unidades.get(norm(limpa(r.find(['th', 'td']).get_text(' ', strip=True)))))
    g, W = grade(t, ini)
    cols = []
    for i in range(1, W):
        grp = g[0][i]; sub = g[-1][i] if ini >= 2 else None
        if grp is None: continue
        nome = limpa(grp.get_text(' ', strip=True)); subtxt = limpa(sub.get_text(' ', strip=True)) if sub is not None and sub is not grp else ''
        if re.match(r'(Total|Participaci|Registrados|Inscritos|Nulos|Blancos|Votos v|Margen|Electores|Distrito|Provincia|Estado)', nome, re.I) and not re.search(r'Otros', nome): 
            cols.append(('_' + norm(nome)[:12], i, subtxt)); continue
        cols.append((nome, i, subtxt))
    linhas = {}
    for r in rows[ini:]:
        cs = expandir(r)
        if not cs: continue
        cod = unidades.get(norm(limpa(cs[0].get_text(' ', strip=True))))
        if cod: linhas[cod] = cs
    return cols, linhas

# ---------------- Argentina ----------------
PROV_AR = {'capitalfederal': '02', 'buenosaires': '06', 'catamarca': '10', 'cordoba': '14', 'corrientes': '18', 'chaco': '22', 'presidenteperon': '22',
           'chubut': '26', 'entrerios': '30', 'formosa': '34', 'jujuy': '38', 'lapampa': '42', 'evaperon': '42', 'larioja': '46', 'mendoza': '50',
           'misiones': '54', 'neuquen': '58', 'rionegro': '62', 'salta': '66', 'sanjuan': '70', 'sanluis': '74', 'santacruz': '78', 'santafe': '82',
           'santiagodelestero': '86', 'tucuman': '90', 'tierradelfuego': '94'}
DATA_AR = {1916: ('2 de abril de 1916', '7a05c73c4b'), 1931: ('8 de novembro de 1931', '320a0703fb'), 1951: ('11 de novembro de 1951', 'eaa1c83a7b')}
COR_AR = {'UCR': '#e10019', 'PS': '#ff69b4', 'PDP': '#2e7d32', 'PP': '#318ce7', 'PD': '#283593', 'Concordancia': '#1a237e', 'PC': '#8b0000', 'Conservador': '#1a237e', 'UCR-A': '#ef6c00'}
for ano, (data, malha) in DATA_AR.items():
    cols, linhas = tabela(f'{BASE}/ar/{ano}-0.html', PROV_AR)
    cands, idx = [], []
    for nome, i, sub in cols:
        if nome.startswith('_') or re.match(r'(Otros|Blancos|Nulos)', nome): continue
        if sub and not re.match(r'Votos', sub): continue
        if any(c['_g'] == nome for c in cands): continue
        m = re.match(r'(.+?)\s*\((.+?)\)', nome)
        chapa, part = (m.group(1), m.group(2)) if m else (nome, '')
        pres = chapa.split('/')[0].strip()
        k = re.sub(r'[^A-Z]', '', part.upper())[:8] or pres.upper()[:8]
        if any(c['k'] == k for c in cands): k += str(len(cands))
        cands.append({'k': k, 'n': pres, 's': (part or chapa).strip(), '_g': nome}); idx.append(i)
    iblanc = next((i for n, i, s in cols if re.match(r'(Blancos|Nulos)', n) and (not s or re.match(r'Votos', s))), None)
    prov = {}
    for cod, cs in linhas.items():
        v = [num(cs[i].get_text(' ', strip=True)) if i < len(cs) else 0 for i in idx]
        bl = num(cs[iblanc].get_text(' ', strip=True)) if iblanc is not None and iblanc < len(cs) else 0
        outros = next((num(cs[i].get_text(' ', strip=True)) for n, i, s in cols if n.startswith('Otros') and (not s or s.startswith('Votos')) and i < len(cs)), 0)
        prov[cod] = {'censo': 0, 'votantes': sum(v) + bl + outros, 'blancos': bl, 'nulos': 0, 'v': v + [outros]}
    NOMES_AR = {'Yrigoyen': 'Hipólito Yrigoyen', 'Rojas': 'Ángel D. Rojas', 'De la Torre': 'Lisandro de la Torre', 'de la Torre': 'Lisandro de la Torre',
                'Justo': 'Juan B. Justo' if ano == 1916 else 'Agustín P. Justo', 'Perón': 'Juan Domingo Perón', 'Balbín': 'Ricardo Balbín',
                'Pastor': 'Reynaldo Pastor', 'Ghioldi': 'Rodolfo Ghioldi', 'Palacios': 'Alfredo Palacios', 'Giacobini': 'Giacobini', 'Molinas': 'Luciano Molinas'}
    PART_AR = {'UCR': 'Unión Cívica Radical', 'Conservador': 'Partido Conservador', 'PDP': 'Partido Demócrata Progresista', 'PS': 'Partido Socialista',
               'Concordancia / PDN': 'Concordancia (Partido Demócrata Nacional)', 'Concordancia / UCR-A': 'Concordancia (UCR Antipersonalista)',
               'Alianza': 'Alianza Civil (PDP e PS)', 'PP': 'Partido Peronista', 'PD': 'Partido Demócrata', 'PCA': 'Partido Comunista',
               'PSP': 'Partido Socialista Popular'}
    for c in cands:
        del c['_g']
        c['n'] = NOMES_AR.get(c['n'], c['n'])
        sig = c['s']; c['s'] = PART_AR.get(sig, sig)
        c['cor'] = {'UCR': '#e10019', 'PP': '#318ce7', 'PDP': '#2e7d32', 'PS': '#ff69b4', 'Conservador': '#1a237e', 'Concordancia / PDN': '#1a237e',
                    'Concordancia / UCR-A': '#ef6c00', 'Alianza': '#2e7d32', 'PD': '#283593', 'PCA': '#8b0000', 'PSP': '#f06292'}.get(sig)
        if c['cor']: continue
        c['cor'] = next((x for k, x in COR_AR.items() if c['s'].startswith(k) or k in c['s'].split()), None) or '#8e8e8e'
    cands.append({'k': 'OUT', 'n': 'Outros', 's': 'Outros partidos', 'cor': '#9e9e9e'})
    nac = {'censo': 0, 'votantes': sum(p['votantes'] for p in prov.values()), 'blancos': sum(p['blancos'] for p in prov.values()), 'nulos': 0,
           'v': [sum(p['v'][j] for p in prov.values()) for j in range(len(cands))]}
    out = {'eleicao': str(ano), 'tipo': 'presidente', 'data': data, 'malha': malha, 'fonte': 'Wikipedia (es), por província',
           'nota': f'Resultado por província: tabela de «Elecciones presidenciales de Argentina de {ano}» na Wikipedia em espanhol (CC BY-SA 4.0). Sem dado por departamento.',
           'cands': cands, 'nac': nac, 'prov': prov, 'uni': {}, 'nomes': {}}
    json.dump(out, open(f'public/data/ar/presidente/{ano}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print('AR', ano, [(c['n'], c['s'], v) for c, v in zip(cands, nac['v'])], len(prov), 'províncias')

# ---------------- México ----------------
EST_MX = {'aguascalientes': '01', 'bajacalifornia': '02', 'bajacaliforniasur': '03', 'campeche': '04', 'coahuila': '05', 'colima': '06', 'chiapas': '07',
          'chihuahua': '08', 'distritofederal': '09', 'ciudaddemexico': '09', 'durango': '10', 'guanajuato': '11', 'guerrero': '12', 'hidalgo': '13',
          'jalisco': '14', 'mexico': '15', 'estadodemexico': '15', 'michoacan': '16', 'morelos': '17', 'nayarit': '18', 'nuevoleon': '19', 'oaxaca': '20',
          'puebla': '21', 'queretaro': '22', 'quintanaroo': '23', 'sanluispotosi': '24', 'sinaloa': '25', 'sonora': '26', 'tabasco': '27',
          'tamaulipas': '28', 'tlaxcala': '29', 'veracruz': '30', 'yucatan': '31', 'zacatecas': '32', 'territoriodebajacalifornia': '02',
          'territoriodebajacaliforniasur': '03', 'territoriodequintanaroo': '23', 'territoriodebajacalifornianorte': '02', 'territoriodetepic': '18'}
COR_MX = {'PRI': '#009150', 'PAN': '#05338D', 'PPS': '#e30613', 'PARM': '#a1887f', 'FDN': '#FFD700', 'PMS': '#d32f2f', 'PDM': '#795548', 'PRT': '#c62828',
          'PSUM': '#b71c1c', 'PST': '#ff7043', 'PSD': '#00838f', 'PCM': '#b71c1c', 'PLC': '#8e24aa', 'PNC': '#5d4037'}
NOMES_MX = {'Díaz Ordaz': ('Gustavo Díaz Ordaz', 'PRI'), 'González Torres': ('José González Torres', 'PAN'), 'Echeverría': ('Luis Echeverría', 'PRI'),
            'González Morfín': ('Efraín González Morfín', 'PAN'), 'De la Madrid': ('Miguel de la Madrid', 'PRI'), 'Madero': ('Pablo Emilio Madero', 'PAN'),
            'Martínez Verdugo': ('Arnoldo Martínez Verdugo', 'PSUM'), 'González Golláz': ('Ignacio González Gollaz', 'PDM'), 'Ibarra': ('Rosario Ibarra', 'PRT'),
            'Díaz Cerecedo': ('Cándido Díaz Cerecedo', 'PST'), 'Moreno': ('Manuel Moreno Sánchez', 'PSD'), 'Salinas': ('Carlos Salinas de Gortari', 'PRI'),
            'Cárdenas': ('Cuauhtémoc Cárdenas', 'FDN'), 'Clouthier': ('Manuel Clouthier', 'PAN'), 'Magaña': ('Gumersindo Magaña', 'PDM'),
            'Álvaro Obregón Salido': ('Álvaro Obregón', 'PLC'), 'Alfredo Robles Domínguez': ('Alfredo Robles Domínguez', 'PNR'),
            'Nicolás Zúñiga y Miranda': ('Nicolás Zúñiga y Miranda', 'ZUNIGA')}
PARTIDO_MX = {'PRI': 'Partido Revolucionario Institucional', 'PAN': 'Partido Acción Nacional', 'PSUM': 'Partido Socialista Unificado de México',
              'PDM': 'Partido Demócrata Mexicano', 'PRT': 'Partido Revolucionario de los Trabajadores', 'PST': 'Partido Socialista de los Trabajadores',
              'PSD': 'Partido Social Demócrata', 'FDN': 'Frente Democrático Nacional', 'PLC': 'Partido Liberal Constitucionalista',
              'PNR': 'Partido Nacional Republicano', 'ZUNIGA': 'Independente'}
DATAS_MX = {1920: '05/09/1920', 1964: '05/07/1964', 1970: '05/07/1970', 1976: '04/07/1976', 1982: '04/07/1982', 1988: '06/07/1988'}
import glob, os
for ano, data in DATAS_MX.items():
    f = next((x for x in [f'{BASE}/mx/{ano}-0.html', f'{BASE}/mx/{ano}-1.html'] if os.path.exists(x)), None)
    try: cols, linhas = tabela(f, EST_MX)
    except Exception as e: print('MX', ano, 'sem tabela', e); continue
    cands, idx = [], []
    inoreg = None
    for nome, i, sub in cols:
        if nome.startswith('_'): continue
        if sub and not re.match(r'(Votos|#)', sub): continue
        if re.search(r'no registrad', nome, re.I): inoreg = i; continue
        if re.search(r'(Otros|[Nn]ulos)', nome): continue
        if any(c['_g'] == nome for c in cands): continue
        m = re.match(r'(.+?)\s*\((.+?)\)', nome)
        pres, part = (m.group(1).strip(), m.group(2).strip()) if m else (nome, '')
        k = re.split(r'[\s+,/-]', part)[0].upper() if part else norm(pres).upper()[:8]
        cands.append({'k': k, 'n': pres, 's': part or pres, '_g': nome}); idx.append(i)
    estados = {}
    for cod, cs in linhas.items():
        v = [num(cs[i].get_text(' ', strip=True)) if i < len(cs) else 0 for i in idx]
        nr = num(cs[inoreg].get_text(' ', strip=True)) if inoreg is not None and inoreg < len(cs) else 0
        tot = next((num(cs[i].get_text(' ', strip=True)) for n, i, s in cols if n.startswith('_total') and i < len(cs)), 0)
        prev = estados.get(cod)
        lin = [0, max(tot, sum(v) + nr), 0, nr] + v
        estados[cod] = [a + b for a, b in zip(prev, lin)] if prev else lin
    for c in cands:
        del c['_g']
        if c['n'] in NOMES_MX: c['n'], k = NOMES_MX[c['n']]; c['k'] = k or c['k']
        if c['s'] == c['n'] or not c['s'] or c['s'] in NOMES_MX: c['s'] = PARTIDO_MX.get(c['k'], c['k'])
        c['cor'] = COR_MX.get(c['k'], '#8e8e8e')
    nac = [sum(e[j] for e in estados.values()) for j in range(4 + len(cands))]
    out = {'ano': str(ano), 'data': data, 'cands': cands, 'nac': nac, 'estados': estados, 'mun': {}, 'nomes': {},
           'fonte': f'Wikipedia em espanhol (CC BY-SA 4.0), «Elecciones federales de México de {ano}», tabela por estado'}
    json.dump(out, open(f'public/data/mx/presidente/{ano}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print('MX', ano, [(c['k'], c['n']) for c in cands], nac[:6], len(estados), 'estados')

# ---------------- Espanha ----------------
ts = open('src/lib/espanha.ts').read()
PROV_ES = {norm(n): c for c, n in re.findall(r"'(\d\d)': \['([^']+)'", ts.split('export const PROVINCIAS')[1].split('};')[0])}
PROV_ES.update({'lacoruna': '15', 'acoruna': '15', 'gerona': '17', 'girona': '17', 'lerida': '25', 'lleida': '25', 'orense': '32', 'ourense': '32',
                'guipuzcoa': '20', 'gipuzkoa': '20', 'vizcaya': '48', 'bizkaia': '48', 'alava': '01', 'araba': '01', 'baleares': '07', 'islasbaleares': '07',
                'illesbalears': '07', 'navarra': '31', 'asturias': '33', 'cantabria': '39', 'larioja': '26', 'madrid': '28', 'murcia': '30',
                'santacruzdetenerife': '38', 'laspalmas': '35', 'castellon': '12', 'castello': '12', 'alicante': '03', 'valencia': '46', 'ceuta': '51', 'melilla': '52'})
def k_es(sig):
    s = norm(sig).upper()
    for pre, k in [('PSC', 'PSOE'), ('PSOE', 'PSOE'), ('PSE', 'PSOE'), ('PSDEG', 'PSOE'), ('PP', 'PP'), ('IU', 'IU'), ('IC', 'IU'), ('EU', 'IU'), ('CIU', 'CIU'),
                   ('CDS', 'CDS'), ('PNV', 'PNV'), ('EAJ', 'PNV'), ('HB', 'BILDU'), ('EE', 'EE'), ('EA', 'EA'), ('PA', 'PA'), ('PAR', 'PAR'), ('UV', 'UV'),
                   ('AIC', 'CC'), ('CC', 'CC'), ('ERC', 'ERC'), ('BNG', 'BNG'), ('CHA', 'CHA'), ('PRC', 'PRC'), ('UPN', 'UPN')]:
        if s == pre or s.startswith(pre) and pre in ('PSOE', 'PSC', 'PSE', 'IU', 'PP', 'EAJ') and not s.startswith('PAR'):
            return k
    return None
for ano, slug in [(1989, '1989-10'), (1993, '1993-06')]:
    s = BeautifulSoup(open(f'{BASE}/es/{ano}-0.html').read(), 'html.parser')
    tabs = s.find_all('table')
    sem_esp = lambda x: re.sub(r'(?<=\d)[\s\xa0](?=\d)', '', x)
    nac = []
    for r in tabs[0].find_all('tr')[2:]:
        cs = [limpa(sem_esp(c.get_text(' ', strip=True))) for c in r.find_all(['th', 'td'])]
        if len(cs) < 3 or not re.search(r'\d', cs[2]): continue
        m = re.search(r'\(([^)]+)\)', cs[0]); sig = m.group(1) if m else cs[0][:12]
        nome = re.sub(r'\s*\([^)]*\)\s*\w?$', '', cs[0]).strip()
        nac.append({'s': sig, 'n': nome, 'v': num(cs[2]), 'esc': num(cs[4].split()[0]) if len(cs) > 4 and re.match(r'\d', cs[4]) else 0})
    partidos = [p for p in nac if p['esc'] or p['v'] >= 100000]
    for p in partidos: p['k'] = k_es(p['s'])
    # tabela por província (com rowspan na comunidade e na circunscrição)
    prov = {}; atual = None
    for r in tabs[1].find_all('tr')[1:]:
        cs = r.find_all(['th', 'td']); txt = [limpa(sem_esp(c.get_text(' ', strip=True))) for c in cs]
        # a linha pode começar pela comunidade (rowspan), pela circunscrição (rowspan) ou já pelo partido
        for t in txt[:2]:
            nomep = norm(re.sub(r'\d+\s*diputad\w*', '', t))
            if nomep in PROV_ES: atual = PROV_ES[nomep]
        resto = [t for t in txt if not norm(re.sub(r'\d+\s*diputad\w*', '', t)) in PROV_ES and norm(t) not in ('andalucia', 'aragon', 'canarias', 'cataluna', 'galicia', 'paisvasco', 'castillayleon', 'castillalamancha', 'comunidadvalenciana', 'extremadura', 'baleares', 'islasbaleares')]
        if atual is None or len(resto) < 3 or not re.search(r'\d', resto[1]): continue
        sig, v, pc = resto[0], num(resto[1]), pct(resto[2])
        prov.setdefault(atual, []).append((sig, v, pc))
    # alinha com a lista nacional (pela sigla ou pela chave de cor)
    def idx(sig):
        for i, p in enumerate(partidos):
            if norm(p['s']) == norm(sig): return i
        k = k_es(sig)
        for i, p in enumerate(partidos):
            if k and p['k'] == k: return i
        return None
    saida_prov = {}
    for cod, lst in prov.items():
        v = [0] * len(partidos)
        for sig, x, pc in lst:
            i = idx(sig)
            if i is not None: v[i] += x
        validos = round(max((x / (pc / 100) for _, x, pc in lst if pc > 0), default=sum(v)))
        saida_prov[cod] = {'censo': 0, 'votantes': validos, 'blancos': 0, 'nulos': 0, 'v': v + [0]}  # 'Outros' só no total nacional: por província não se sabe quem são
    lista = [{'k': p['k'], 's': p['s'], 'n': p['n'], 'inclui': []} for p in partidos] + [{'k': None, 's': 'Outros', 'n': 'Outros partidos', 'inclui': []}]
    tot_out = sum(p['v'] for p in nac) - sum(p['v'] for p in partidos)
    es = {'censo': 0, 'votantes': sum(p['v'] for p in nac), 'blancos': 0, 'nulos': 0, 'v': [p['v'] for p in partidos] + [tot_out]}
    out = {'eleicao': slug, 'provisorio': False, 'fonte': f'Wikipedia em espanhol (CC BY-SA 4.0), «Elecciones generales de España de {ano}»',
           'so_prov': True, 'nota': 'Por província só há, na Wikipedia, os partidos que elegeram deputados nela; o resto vai a "Outros".',
           'partidos': lista, 'es': es, 'prov': saida_prov, 'mun': {}}
    json.dump(out, open(f'public/data/es/congreso/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print('ES', ano, [(p['s'], p['k'], p['v']) for p in partidos], len(saida_prov), 'províncias')
