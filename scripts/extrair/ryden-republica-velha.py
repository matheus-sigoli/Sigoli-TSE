#!/usr/bin/env python3
"""
República Velha (1889–1930) por município, das planilhas compiladas por Ryden_BR (cópias em data/tre/fontes/ryden/):
as abas ligadas (hiperlink) na planilha "Eleições estaduais conhecidas Republica Velha" — Governador/Presidente de
estado, Vice e Senador por município — e a planilha "1902" (Presidente e Vice da República em Pernambuco por município).

Cada aba: linha "Municipios" (blocos "Candidatos a …"), linha dos candidatos ("Nome (PARTIDO)", par votos/%), uma linha por
município, "Total:" (a soma da planilha) e "Fonte". Os números entram como estão; o que não fecha (candidatos ≠ total do
município; soma dos municípios ≠ "Total:"; ≠ total do estado na planilha estadual) vai para data/tre/{ano}/{uf}-ryden.notas.csv.

Município da época → código do IBGE do município de hoje que é a sede, pelo nome: primeiro na malha municipal do acervo da
época (1900 até 1904, 1911 de 1905 a 1915, 1920 depois, que já traz o código e o nome da época; data/malhas-historicas/BR{ano}), depois nas outras
malhas do acervo e nos nomes de hoje, com a grafia antiga normalizada (y→i, ph→f, th→t, letras dobradas…) e APELIDOS.
O que casou por nome antigo e o que não casou: data/tre/{ano}/{uf}-ryden.nomes-antigos.csv.

Fora (anotado em data/pesquisa/ryden-divergencias.md): Minas 1894 (distritos com o município marcado "(?)", em andamento),
Minas 1930 (a planilha avisa: passada por IA, não revisada, "NÃO UTILIZAR ainda"), Pernambuco 1911 (por município só as
apurações da oposição e do governo; a oficial é por distrito) e os governadores de Pernambuco de 1919–1930 (só por
distrito eleitoral): esses entram só com o total do estado (data/oficial).

Saída: data/tre/{ano}/{uf}-ryden.csv (+ .fonte.txt, .notas.csv, .nomes-antigos.csv). Depois, por ano: tre.py, oficial.py,
dobrar-malha.py, presidente-br.py/resumo-br.mjs, estados.py, malha-historica.mjs, estados-malha.py, juntos.py, pintam.mjs.
Uso: python3 scripts/extrair/ryden-republica-velha.py
"""
import collections, csv, glob, gzip, json, os, re, sys, unicodedata
import openpyxl

PASTA = 'data/tre/fontes/ryden'
CREDITO = 'compilado por Ryden_BR'

# (arquivo, aba, ano, uf, opções)
ABAS = [
    ('Eleições Alagoas.xlsx', '01091906 (senador)', 1906, 'al', {'cargo': 'senador', 'eleicao': 'Senador, 1º de setembro de 1906'}),
    ('Eleições Alagoas.xlsx', '12031918', 1918, 'al', {'eleicao': 'Governador e Vice, 12 de março de 1918'}),
    ('Eleições Alagoas.xlsx', '12031921', 1921, 'al', {'eleicao': 'Governador e Vice, 12 de março de 1921'}),
    ('Ceara.xlsx', '30011915 (senador)', 1915, 'ce', {'cargo': 'senador', 'eleicao': 'Senador, 30 de janeiro de 1915'}),
    ('Eleições Espirito Santo.xlsx', '23041928', 1928, 'es', {'eleicao': 'Presidente do estado e Vice, 23 de abril de 1928'}),
    ('Eleições Minas Gerais.xlsx', '07031898', 1898, 'mg', {'eleicao': 'Presidente do estado e Vice, 7 de março de 1898'}),
    ('Eleições Minas Gerais.xlsx', '07031902', 1902, 'mg', {'eleicao': 'Presidente do estado e Vice, 7 de março de 1902', 'andamento': True}),
    ('Eleições Minas Gerais.xlsx', '07031910', 1910, 'mg', {'eleicao': 'Presidente do estado e Vice, 7 de março de 1910'}),
    ('Eleições Minas Gerais.xlsx', '07031922', 1922, 'mg', {'eleicao': 'Presidente do estado e Vice, 7 de março de 1922'}),
    ('Eleições Pernambuco.xlsx', '30011915 (senador)', 1915, 'pe', {'cargo': 'senador', 'eleicao': 'Senador, 30 de janeiro de 1915'}),
    ('Eleições Piaui.xlsx', '07041912', 1912, 'pi', {'eleicao': 'Governador e Vice, 7 de abril de 1912'}),
    ('Eleições Piaui.xlsx', '07041916', 1916, 'pi', {'eleicao': 'Governador, 7 de abril de 1916 (apuração da dissidência, a reconhecida)'}),
    ('Eleições Piaui.xlsx', '07041928', 1928, 'pi', {'eleicao': 'Governador, 7 de abril de 1928'}),
    ('Eleições Rio Grande do Sul.xlsx', '25111922', 1922, 'rs', {'eleicao': 'Presidente do estado, 25 de novembro de 1922'}),
    ('Eleições Rio de Janeiro.xlsx', '11071897', 1897, 'rj', {'eleicao': 'Presidente do estado e Vice, 11 de julho de 1897', 'vices': 3}),
    ('Eleições Rio de Janeiro.xlsx', '10071910', 1910, 'rj', {'eleicao': 'Presidente do estado e Vice, 10 de julho de 1910', 'vices': 3}),
    ('Eleições São Paulo.xlsx', '1892', 1892, 'sp', {'eleicao': 'Presidente do estado, 1892', 'andamento': True}),
    ('Eleições São Paulo.xlsx', '1898 (Suplementar)', 1898, 'sp', {'eleicao': 'Presidente do estado, eleição suplementar de 6 de outubro de 1898'}),
    ('Eleições São Paulo.xlsx', '21051902 (Suplementar)', 1902, 'sp', {'eleicao': 'Presidente do estado, eleição suplementar de 21 de maio de 1902 (incompleta)'}),
    ('Eleições São Paulo.xlsx', '15021904', 1904, 'sp', {'eleicao': 'Presidente do estado e Vice, 15 de fevereiro de 1904'}),
    ('Eleições São Paulo.xlsx', '01031908', 1908, 'sp', {'eleicao': 'Presidente do estado e Vice, 1º de março de 1908'}),
    ('Eleições São Paulo.xlsx', '01031912', 1912, 'sp', {'eleicao': 'Presidente do estado e Vice, 1º de março de 1912'}),
    ('Eleições São Paulo.xlsx', '01031916', 1916, 'sp', {'eleicao': 'Presidente do estado e Vice, 1º de março de 1916'}),
    ('Eleições São Paulo.xlsx', '01031920', 1920, 'sp', {'eleicao': 'Presidente do estado e Vice, 1º de março de 1920', 'andamento': True}),
]
PLANILHA_1902 = [('1902.xlsx', 'Pernambuco Presidente', 1902, 'pe', 'presidente'), ('1902.xlsx', 'Pernambuco Vice-Presidente', 1902, 'pe', 'vice-presidente')]

# eleitos (nome como na planilha, sem o partido) — o resultado oficial, que nem sempre é o mais votado na apuração por município
ELEITOS = {
    (1918, 'al', 'governador'): ['José Fernandes Barros Lima'], (1918, 'al', 'vice-governador'): ['José Paulino de Albuquerque'],
    (1912, 'pi', 'governador'): ['Miguel Rosa'], (1916, 'pi', 'governador'): ['Euripides de Aguiar'],
    (1915, 'ce', 'senador'): ['Francisco Sá'], (1915, 'pe', 'senador'): ['Rosa e Silva'],
    (1902, 'pe', 'presidente'): ['Rodrigues Alves'], (1902, 'pe', 'vice-presidente'): ['Silvano Brandão'],
}

CAPITAL = {'al': 'Maceió', 'ce': 'Fortaleza', 'es': 'Vitória', 'pi': 'Teresina', 'sp': 'São Paulo', 'pe': 'Recife', 'rj': 'Niterói',
           'mg': 'Belo Horizonte', 'rs': 'Porto Alegre'}

# nome da planilha → nome na malha da época ou de hoje (chave sem acento), quando a grafia sozinha não basta
APELIDOS = {
    'al': {'ALAGOAS': 'Alagôas', 'EUCIDESMALTA': 'Euclides Malta', 'SAOLUIZDEQUITUDE': 'São Luiz do Quitunde', 'SAOLUIZ': 'São Luiz do Quitunde',
           'SAJOSEDOLAGE': 'São José da Lage', 'CAMARAGIBE': 'Passo de Camaragibe', 'SANTAANADOIPANEMA': "Sant'Anna do Ipanema",
           'SANTAANA': "Sant'Anna do Ipanema", 'SANTALUZIA': 'Santa Luzia do Norte', 'PRDOCOLEGIO': 'Porto Real do Collegio',
           'COLEGIO': 'Porto Real do Collegio', 'PARAIBA': 'Parahyba', 'SMIGUELDOSCAMPOS': 'São Miguel dos Campos', 'PALMEIRA': 'Palmeira dos Indios'},
    'ce': {'MECEJANA': 'Messejana', 'TRAHIRY': 'Trahiry', 'REDEMPCAO': 'Redenção', 'CRATHEUS': 'Crateús', 'COITE': 'Coité',
           'PETENCOSTES': 'Pentecoste', 'RIACHODOSANGUE': 'Jaguaretama', 'UNIAO': 'Jaguaruana', 'SBERNARDO': 'Russas',
           'BREJODOSSANTOS': 'Brejo Santo'},
    'pe': {'IGUASSU': 'Igarassu', 'PAODALHO': 'Paudalho', 'AMARAGY': 'Amaraji', 'BEREJO': 'Brejo da Madre de Deus', 'VILABELLA': 'Vila Bella',
           'SAOLOURENCO': 'São Lourenço da Matta', 'GOYTA': 'Gloria do Goitá', 'TARACATU': 'Tacaratú'},
    'sp': {'CARMODAFRANCA': 'Ituverava', 'CARMODEFRANCA': 'Ituverava', 'CONCEICAODOSGUARULHOS': 'Guarulhos', 'CONCEICAODEGUARULHOS': 'Guarulhos',
           'SJOAODORIOCLARO': 'Rio Claro', 'SPEDRODEPIRACICABA': 'São Pedro', 'SLUIZDOPIRATININGA': 'São Luiz do Paraitinga',
           'SAOLUIZDOPIRATININGA': 'São Luiz do Paraitinga', 'SLUIZ': 'São Luiz do Paraitinga', 'SAOLUIZ': 'São Luiz do Paraitinga',
           'REMEDIOSDOTIETE': 'Remedios da Ponte do Tieté', 'SADABOAVISTA': 'Santo Antonio da Bôa Vista', 'SBATISTADORIOVERDE': 'Itaporanga'},
    'mg': {'SANTANNADEFERROS': "Sant'Anna dos Ferros", 'SJOAONEPUNOCEMO': 'São João Nepomuceno', 'VILANEPONUCEMO': 'Villa Nepomuceno',
           'VILLADOAREADO': 'Areado', 'VILLAPLATINAITUYUTABA': 'Villa Platina', 'VILLAJOAOPINHEIRO': 'João Pinheiro'},
    'rs': {'SJBATISTACAMAQUAM': 'São João do Camaquam', 'DORESDOCAMAQUAM': 'Dores de Camaquam', 'SLUIZ': 'São Luiz Gonzaga', 'SANGELO': 'Santo Angelo',
           'SANTAVITORIA': 'Santa Victoria do Palmar'},
    'es': {'ITAPAMERIM': 'Itapemirim', 'GUAPERY': 'Guarapary', 'CHAVES': 'Alfredo Chaves'},
}

H = 'data/malhas-historicas'
CODIGO_UF = {'11': 'ro', '12': 'ac', '13': 'am', '14': 'rr', '15': 'pa', '16': 'ap', '17': 'to', '21': 'ma', '22': 'pi', '23': 'ce',
             '24': 'rn', '25': 'pb', '26': 'pe', '27': 'al', '28': 'se', '29': 'ba', '31': 'mg', '32': 'es', '33': 'rj', '35': 'sp',
             '41': 'pr', '42': 'sc', '43': 'rs', '50': 'ms', '51': 'mt', '52': 'go', '53': 'df'}


def sem_acento(s):
    return ''.join(c for c in unicodedata.normalize('NFD', str(s)) if unicodedata.category(c) != 'Mn')


def chave(s):
    return re.sub(r'[^A-Z]', '', sem_acento(s).upper())


ABREV = [(r'\bE\.\s*S(anto)?\.?\s', 'Espirito Santo '), (r'\bEspir\.\s*', 'Espirito '), (r'\bV\.\s*N\.\s*', 'Vila Nova '),
         (r'\bN\.\s*S\.\s*', 'Nossa Senhora '), (r'\bD\.\s+', 'Dom '), (r'\bB\.\s+do\s', 'Belém do '), (r'\bSto\.?\s', 'Santo '),
         (r'\bSta\.?\s', 'Santa '), (r'\bP\.\s*R\.\s', 'Porto Real '), (r'\bF\.\s*de\s*P\.\s', 'Francisco de Paula ')]


def expandir(s):
    for a, b in ABREV: s = re.sub(a, b, s)
    return s


def grafia(s):
    """chave com a ortografia antiga normalizada (Parahyba = Paraíba, Theophilo = Teófilo, Collatina = Colatina…)"""
    k = chave(expandir(s))
    k = re.sub(r'^(SAO|SANTO|SANTA|SAN|STO|STA|S)(?=[A-Z])', 'S', k)  # S. José = São José; Sto/Sta = Santo/Santa
    for a, b in (('PH', 'F'), ('TH', 'T'), ('Y', 'I'), ('Z', 'S'), ('K', 'C'), ('W', 'V'), ('CT', 'T'), ('MF', 'NF'), ('MPC', 'NC')):
        k = k.replace(a, b)
    k = re.sub(r'(?<![CLN])H', '', k)  # Parahiba → Paraiba (mas não CH, LH, NH)
    k = re.sub(r'(.)\1+', r'\1', k)  # letras dobradas
    k = k.replace('SANTAANA', 'SANTANA').replace('SANTANA', 'SANTANA')
    return k


GEOM = collections.defaultdict(dict)  # malha → código → anéis


def malha(m):
    out = collections.defaultdict(dict)
    for f in glob.glob(f'{H}/{m}/*.geojson.gz'):
        for ft in json.load(gzip.open(f))['features']:
            uf = CODIGO_UF.get(ft['id'][:2])
            uf = {'ms': 'mt', 'to': 'go'}.get(uf, uf)
            out[uf][ft['id']] = ft['properties']['n']
            GEOM[m][ft['id']] = [r for p in ft['geometry']['coordinates'] for r in p]
    return out


def dentro(pt, rings):
    x, y = pt; ins = False
    for r in rings:
        for i in range(len(r)):
            x1, y1 = r[i - 1][:2]; x2, y2 = r[i][:2]
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: ins = not ins
    return ins


def ponto(rings):  # ponto interior: meio do maior trecho horizontal na latitude do centro da caixa (como dobrar-malha.py)
    ys = [p[1] for r in rings for p in r]; y = (min(ys) + max(ys)) / 2 + 1e-7
    xs = sorted(r[i - 1][0] + (r[i][0] - r[i - 1][0]) * (y - r[i - 1][1]) / (r[i][1] - r[i - 1][1])
                for r in rings for i in range(len(r)) if (r[i - 1][1] > y) != (r[i][1] > y))
    seg = max(((xs[i + 1] - xs[i], (xs[i] + xs[i + 1]) / 2) for i in range(0, len(xs) - 1, 2)), default=(0, xs[0] if xs else 0))
    return seg[1], y


def na_epoca(cod, de, epoca, uf):
    """município de outra malha do acervo que não está na da época (nem existe hoje): o polígono da época onde fica"""
    pt = ponto(GEOM[de][cod])
    return next((k for k in MALHAS[epoca][uf] if dentro(pt, GEOM[epoca][k])), None)


MALHAS = {m: malha(m) for m in ('BR1900', 'BR1911', 'BR1920', 'BR1940', 'BR1872')}
HOJE = collections.defaultdict(dict)
for m in json.load(open('public/data/2026/municipios.json', encoding='utf8')):
    if m['uf'] != 'zz': HOJE[m['uf']][m['ibge']] = m['nome']
NOME_HOJE = {k: v for d in HOJE.values() for k, v in d.items()}


def malha_do_ano(ano):
    # a malha mais próxima da eleição que tem os municípios da planilha (1910: Minas já tinha os criados depois de 1900)
    return 'BR1900' if ano <= 1904 else 'BR1911' if ano <= 1915 else 'BR1920'


def achador(ano, uf):
    """nome da planilha → (código, como casou, nome na malha da época)"""
    epoca = malha_do_ano(ano)
    fontes = [(epoca, MALHAS[epoca][uf])] + [(m, MALHAS[m][uf]) for m in ('BR1900', 'BR1911', 'BR1920', 'BR1940', 'BR1872') if m != epoca] + [('hoje', HOJE[uf])]
    idx = []
    for nome_f, d in fontes:
        ex, gr = collections.defaultdict(set), collections.defaultdict(set)
        for cod, n in d.items():
            ex[chave(n)].add(cod); gr[grafia(n)].add(cod)
        idx.append((nome_f, ex, gr))

    def achar(nome):
        nome = re.sub(r'\s+', ' ', str(nome)).strip()
        tentativas = [nome]
        if chave(nome) == 'CAPITAL': tentativas = [CAPITAL[uf]]
        m = re.match(r'(.*?)\s*\((.*)\)\s*$', nome)
        if m and re.match(r'(?i)^prov\.?\s', m.group(2)):  # "Bocaina (prov São João da Bocaina)": o provável, avisado
            cod, como = achar(re.sub(r'(?i)^prov\.?\s*', '', m.group(2)))
            return cod, (f'provável, segundo a planilha; {como}' if cod else como)
        if '?' in nome:  # "Pouso Alto (de novo?)", "? (Chute: …)": a própria planilha duvida; fica só no total
            return None, 'não casado: a planilha marca dúvida («?»)'
        if m: tentativas += [m.group(1), m.group(2)]
        if chave(nome) in APELIDOS.get(uf, {}): tentativas = [APELIDOS[uf][chave(nome)]] + tentativas
        for t in tentativas:
            for f, ex, gr in idx:
                for d, como in ((ex, 'exato'), (gr, 'grafia')):
                    k = chave(t) if d is ex else grafia(t)
                    if len(d.get(k, ())) == 1:
                        cod = next(iter(d[k]))
                        if f == 'hoje' and cod not in MALHAS[epoca][uf]:
                            como = f'{como} (nome de hoje; não está na malha de {epoca[2:]}: soma no polígono da época onde fica)'
                        elif f != epoca and f != 'hoje' and cod not in MALHAS[epoca][uf] and cod not in HOJE[uf]:
                            dest = na_epoca(cod, f, epoca, uf)
                            if dest:
                                como = f'{como} (malha de {f[2:]}: «{MALHAS[f][uf][cod]}»; não está na de {epoca[2:]}: somado em «{MALHAS[epoca][uf][dest]}»)'
                                cod = dest
                        elif f != epoca: como = f'{como} (malha de {f[2:]})' if f != 'hoje' else como
                        return cod, ('apelido → ' if t != nome and chave(nome) in APELIDOS.get(uf, {}) else '') + como
        import difflib
        for t in tentativas:
            for f, ex, gr in idx[:-1]:
                m = difflib.get_close_matches(grafia(t), [k for k, v in gr.items() if len(v) == 1], n=1, cutoff=0.86)
                if m: return next(iter(gr[m[0]])), f'parecido (malha de {f[2:]}: «{MALHAS[f][uf][next(iter(gr[m[0]]))]}»)'
        return None, 'não achado'
    return achar


def numero(v):
    if isinstance(v, bool) or v is None: return None
    if isinstance(v, (int, float)): return int(round(v))
    s = str(v).strip().replace('.', '')
    return int(s) if s.isdigit() else None


def cand(txt):
    """'Francisco Salles (PRM)' → (nome, partido); sem partido conhecido ('?'): o partido é o próprio nome (como em 1835)"""
    txt = re.sub(r'\s+', ' ', str(txt)).strip()
    m = re.match(r'(.*?)\s*\(([^)]*)\)?\s*\*?$', txt)
    nome, p = (m.group(1), m.group(2)) if m else (txt, '')
    nome = nome.rstrip('*').strip()
    p = p.replace('?', '').strip().rstrip('/').strip()
    if re.match(r'(?i)^(outros|diversos)', nome): return 'Outros', 'Outros'
    return nome, p or nome


def chave_id(nome): return '_' + chave(nome)


def cargo_do_rotulo(r, forcado):
    if forcado: return forcado
    r = sem_acento(r).lower()
    if 'vice' in r: return 'vice-governador'
    if 'senador' in r: return 'senador'
    return 'governador'


def ler_aba(ws):
    return [list(r) for r in ws.iter_rows(values_only=True)]


def fonte_e_obs(rows, ini):
    fontes, obs = [], []
    modo = None
    for r in rows[ini:]:
        c0 = str(r[0] or '').strip(); c1 = str(r[1] or '').strip() if len(r) > 1 else ''
        if re.match(r'(?i)^fonte', c0):
            modo = 'f'; txt = c1 or re.sub(r'(?i)^fontes?( utilizadas)?:?\s*', '', c0)
            if txt: fontes.append(txt)
        elif re.match(r'(?i)^obs', c0) or re.match(r'(?i)^(obs|nota)', c1):
            obs.append(re.sub(r'(?i)^obs:?\s*', '', c1 or c0)); modo = 'o'
        elif not c0 and c1:
            (obs if (modo == 'o' or re.match(r'(?i)^(em andamento|obs|provav|para ver|nota)', c1)) else fontes).append(c1)
        elif c0 and not re.match(r'(?i)^(total|parecer)', c0) and modo:
            obs.append(c0)
    return fontes, obs


def extrair(arq, aba, ano, uf, op):
    rows = ler_aba(openpyxl.load_workbook(os.path.join(PASTA, arq), data_only=True)[aba])
    h = next(i for i, r in enumerate(rows) if str(r[0] or '').strip() in ('Municipios', 'Distritos'))
    rot, nomes = rows[h], rows[h + 1]
    largura = max(len(r) for r in rows)
    rot = rot + [None] * (largura - len(rot)); nomes = nomes + [None] * (largura - len(nomes))
    inicios = [(c, str(v)) for c, v in enumerate(rot) if c > 0 and v and 'candidat' in sem_acento(str(v)).lower()]
    blocos = []
    for i, (c, r) in enumerate(inicios):
        fim = inicios[i + 1][0] if i + 1 < len(inicios) else largura
        cargo = cargo_do_rotulo(r, op.get('cargo'))
        cols, tot, inval = [], None, None
        for k in range(c, fim):
            v = nomes[k]
            if not v: continue
            s = str(v).strip()
            if re.match(r'(?i)^total', s):
                if tot is None: tot = k
                continue
            if re.match(r'(?i)^invalid', s): inval = k; continue
            if 'distrito' in s.lower(): continue
            cols.append((k, *cand(s)))
        blocos.append({'cargo': cargo, 'cols': cols, 'tot': tot, 'inval': inval})
    achar = achador(ano, uf)
    linhas, notas, casos = [], collections.defaultdict(list), []
    soma_mun = collections.defaultdict(collections.Counter)
    soma_tudo = collections.defaultdict(collections.Counter); sem_mun = collections.Counter()
    fim_dados = len(rows)
    total_planilha = {}
    for i in range(h + 2, len(rows)):
        r = rows[i] + [None] * (largura - len(rows[i]))
        nome = str(r[0] or '').strip()
        if re.match(r'(?i)^total', nome):
            for b in blocos:
                total_planilha[b['cargo']] = ({n: numero(r[k]) for k, n, _ in b['cols']}, numero(r[b['tot']]) if b['tot'] is not None else None)
            fim_dados = i; break
        if re.match(r'(?i)^(fonte|parecer)', nome): fim_dados = i; break
        if not nome or nome.startswith('#'): continue
        cod, como = achar(nome)
        casos.append((nome, cod, como))
        valores = [r[k] for b in blocos for k, _, _ in b['cols']]
        texto = next((str(v).strip().strip('"') for v in r[1:] if isinstance(v, str) and v.strip() and numero(v) is None), None)
        if all(numero(v) is None for v in valores):
            if cod: notas[cod].append(f'{nome}: {texto}' if texto else f'{nome}: sem números na fonte')
            continue
        for b in blocos:
            vs = collections.Counter()
            for k, n, p in b['cols']:
                x = numero(r[k])
                if x is None:
                    if cod and isinstance(r[k], str) and r[k].strip(): notas[cod].append(f'{nome}, {nome_cargo(b["cargo"])}: «{r[k].strip()}» na planilha (não entra)')
                    continue
                vs[(n, p)] += x
            for (n, p), x in vs.items(): soma_tudo[b['cargo']][n] += x
            if not cod:
                if vs: sem_mun[b['cargo']] += sum(vs.values())
                continue
            if not vs and not (b['inval'] is not None and numero(r[b['inval']])): continue
            for (n, p), x in vs.items():
                linhas.append((b['cargo'], 1, cod, chave_id(n), n, p, x))
                soma_mun[b['cargo']][n] += x
            iv = numero(r[b['inval']]) if b['inval'] is not None else None
            if iv: linhas.append((b['cargo'], 1, cod, '#nulos', '', '', iv))
            t = numero(r[b['tot']]) if b['tot'] is not None else None
            if t is not None and t != sum(vs.values()):
                notas[cod].append(f'{nome}, {nome_cargo(b["cargo"])}: os candidatos somam {sum(vs.values())}, o total da planilha diz {t}.')
    fontes, obs = fonte_e_obs(rows, fim_dados)
    return blocos, linhas, notas, casos, soma_mun, total_planilha, fontes, obs, soma_tudo, sem_mun


def nome_cargo(c):
    return {'governador': 'Governador', 'vice-governador': 'Vice', 'senador': 'Senador', 'presidente': 'Presidente', 'vice-presidente': 'Vice-Presidente'}[c]


def extrair_1902(arq, aba, ano, uf, cargo):
    """planilha "1902": Pernambuco por distrito eleitoral, uma linha por município ("Total do Distrito" no fim de cada um)"""
    rows = ler_aba(openpyxl.load_workbook(os.path.join(PASTA, arq), data_only=True)[aba])
    achar = achador(ano, uf)
    cab = None; linhas, notas, casos = [], collections.defaultdict(list), []
    soma = collections.Counter(); total = None
    for i, r in enumerate(rows):
        c0 = str(r[0] or '').strip()
        if c0.endswith('Distrito') or c0 == 'Total':
            cab = [(k, *cand(v)) for k, v in enumerate(r) if k > 0 and v and not re.match(r'(?i)^(total|.*%)', str(v).strip())]
            if c0 == 'Total':
                prox = rows[i + 1]
                total = {n: numero(prox[k]) for k, n, _ in cab}
                break
            continue
        if not cab or not c0 or c0.startswith('Total'): continue
        vs = {(n, p): numero(r[k]) for k, n, p in cab}
        if all(v is None for v in vs.values()): continue
        cod, como = achar(c0); casos.append((c0, cod, como))
        if not cod: continue
        for (n, p), x in vs.items():
            if x is None: continue
            linhas.append((cargo, 1, cod, chave_id(n), n, p, x)); soma[n] += x
    return linhas, notas, casos, soma, total


def ler_estaduais():
    """totais do estado na planilha "Eleições estaduais conhecidas" (para conferir a soma dos municípios)"""
    from importlib import util
    spec = util.spec_from_file_location('est', os.path.join(os.path.dirname(__file__), 'ryden-estaduais.py'))
    m = util.module_from_spec(spec); spec.loader.exec_module(m)
    global EST; EST = m
    return m.eleicoes()


def gravar(base, linhas, eleitos, fonte, notas, casos):
    with open(base + '.csv', 'w', newline='', encoding='utf8') as f:
        w = csv.writer(f, delimiter=';', lineterminator='\n')
        w.writerow(['cargo', 'turno', 'ibge', 'numero', 'nome', 'partido', 'votos', 'eleito'])
        for c, t, ib, n, nome, p, v in linhas:
            w.writerow([c, t, ib, n, nome, p, v, 'S' if (c, n) in eleitos else ''])
    open(base + '.fonte.txt', 'w', encoding='utf8').write(fonte + '\n')
    if notas:
        with open(base + '.notas.csv', 'w', newline='', encoding='utf8') as f:
            w = csv.writer(f, delimiter=';', lineterminator='\n'); w.writerow(['ibge', 'nota'])
            for k, ns in sorted(notas.items()): w.writerow([k, ' '.join(dict.fromkeys(ns))])
    elif os.path.exists(base + '.notas.csv'): os.remove(base + '.notas.csv')
    with open(base + '.nomes-antigos.csv', 'w', newline='', encoding='utf8') as f:
        w = csv.writer(f, delimiter=';', lineterminator='\n'); w.writerow(['nome_na_fonte', 'ibge', 'nome_na_malha_da_epoca', 'nome_hoje', 'como'])
        vistos = set()
        for nome, cod, como in casos:
            if (nome, cod) in vistos: continue
            vistos.add((nome, cod))
            if cod and como == 'exato': continue  # só o que não casou pelo nome igual
            uf_cod = CODIGO_UF.get((cod or '00')[:2], '')
            uf_cod = {'ms': 'mt', 'to': 'go'}.get(uf_cod, uf_cod)
            epoca = next((MALHAS[m][uf_cod].get(cod) for m in ('BR1900', 'BR1911', 'BR1920', 'BR1940') if cod and cod in MALHAS[m].get(uf_cod, {})), '')
            w.writerow([nome, cod or '', epoca or '', NOME_HOJE.get(cod, '') if cod else '', como])


def main():
    est = ler_estaduais()
    saidas = collections.defaultdict(lambda: {'linhas': [], 'notas': collections.defaultdict(list), 'casos': [], 'fontes': [], 'eleitos': set(), 'resumo': [], 'checagem': []})
    for arq, aba, ano, uf, op in ABAS:
        blocos, linhas, notas, casos, soma, tot_pl, fontes, obs, tudo, sem_mun = extrair(arq, aba, ano, uf, op)
        s = saidas[(ano, uf)]
        s['linhas'] += linhas; s['casos'] += casos
        for k, v in notas.items(): s['notas'][k] += v
        txt = f"{op['eleicao']}: {'; '.join(fontes) or 's/ fonte'}"
        if obs: txt += f" ({'; '.join(o.rstrip('.') for o in obs)})"
        if op.get('andamento') and not any('andamento' in o.lower() for o in obs): txt += ' (planilha em andamento)'
        s['fontes'].append(txt)
        for b in blocos:
            c = b['cargo']; vs = soma[c]
            if not vs: continue
            ordem = [n for n, _ in vs.most_common()]
            el = ELEITOS.get((ano, uf, c)) or ordem[:op.get('vices', 1) if c == 'vice-governador' else 1]
            for n in el: s['eleitos'].add((c, chave_id(n)))
            nmun = len({l[2] for l in linhas if l[0] == c})
            pl = tot_pl.get(c)
            conf = []
            if pl:
                cand_pl, t_pl = pl
                vt = tudo[c]
                dif = {n: (vt.get(n, 0), x) for n, x in cand_pl.items() if x is not None and vt.get(n, 0) != x}
                conf.append('soma das linhas = "Total:" da planilha' if not dif else
                            'soma das linhas ≠ "Total:" da planilha: ' + ', '.join(f'{n} {a} × {b}' for n, (a, b) in dif.items()))
            if sem_mun[c]: conf.append(f'{sem_mun[c]} votos em linhas sem município casado (ficam só no total)')
            e = est.get((ano, uf, c))
            if e:
                vt = tudo[c]
                igual = lambda n: n if n in vt else next((m for m in vt if EST.mesmo(m, n)), None)  # mesma pessoa, outra grafia
                dif = {n: (vt.get(igual(n), 0), x) for n, x in e['votos'].items() if igual(n) and x is not None and vt.get(igual(n), 0) != x}
                faltam = [n for n in e['votos'] if not igual(n) and not re.match(r'(?i)^(outros|diversos|invalid|branco)', n)]
                conf.append('soma das linhas = total do estado na planilha estadual' if not dif and not faltam else
                            'soma das linhas ≠ total do estado na planilha estadual (' + e['data'] + '): ' + ', '.join(f'{n} {a} × {b}' for n, (a, b) in dif.items())
                            + (f"; só no total: {', '.join(faltam)}" if faltam else ''))
            s['resumo'].append((c, nmun, ' · '.join(f'{n} {vs[n]}' for n in ordem[:3]), conf))
            s['checagem'].append((op['eleicao'], c, nmun, conf))
    for arq, aba, ano, uf, cargo in PLANILHA_1902:
        linhas, notas, casos, soma, total = extrair_1902(arq, aba, ano, uf, cargo)
        s = saidas[(ano, uf)]
        s['linhas'] += linhas; s['casos'] += casos
        if not any('Presidente da República' in f for f in s['fontes']):
            s['fontes'].append('Presidente e Vice da República, 1º de março de 1902: planilha "1902" (por distrito eleitoral e município)')
        el = ELEITOS[(ano, uf, cargo)]
        for n in el: s['eleitos'].add((cargo, chave_id(n)))
        dif = {n: (soma.get(n, 0), x) for n, x in (total or {}).items() if x is not None and soma.get(n, 0) != x}
        conf = ['soma dos municípios = linha "Total" da planilha' if not dif else 'soma dos municípios ≠ "Total" da planilha: ' + ', '.join(f'{n} {a} × {b}' for n, (a, b) in dif.items())]
        s['resumo'].append((cargo, len({l[2] for l in linhas}), ' · '.join(f'{n} {v}' for n, v in soma.most_common(3)), conf))
    checagem = []
    for (ano, uf), s in sorted(saidas.items()):
        os.makedirs(f'data/tre/{ano}', exist_ok=True)
        # checagem do estado inteiro: na linha da UF (o site só mostra nota de município; fica aqui e na pesquisa)
        for c, n, t, conf in s['resumo']:
            s['notas'][uf.upper()].append(f'{nome_cargo(c)} ({n} municípios): ' + '; '.join(conf) + '.')
            checagem.append({'ano': ano, 'uf': uf, 'cargo': c, 'municipios': n, 'mais_votados': t, 'checagem': conf})
        base = f'data/tre/{ano}/{uf}-ryden'
        fonte = f'Planilhas de Ryden_BR (Eleições estaduais conhecidas da República Velha, {CREDITO}), por município. ' + ' | '.join(s['fontes'])
        gravar(base, s['linhas'], s['eleitos'], fonte, s['notas'], s['casos'])
        nao = [n for n, c, _ in s['casos'] if not c]
        print(f'{ano} {uf.upper()}: ' + ' | '.join(f'{c} {n} mun. ({t}) [{"; ".join(conf)}]' for c, n, t, conf in s['resumo'])
              + (f' · NÃO CASADOS: {", ".join(dict.fromkeys(nao))}' if nao else ''))
    json.dump(checagem, open('data/pesquisa/ryden-checagem.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
