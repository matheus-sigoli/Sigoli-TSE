#!/usr/bin/env python3
"""
Uruguai, eleição presidencial (ADR 0043) → public/data/uy/presidente/{eleição}.json, no formato de src/lib/simples.ts.

- 2014, 2019 e 2024 (1º turno e balotaje): dados abertos da Corte Electoral (catalogodatos.gub.uy), por Comissão Receptora
  de Votos (CRV, o "circuito"). Cada CRV recebe os eleitores de uma série → soma por série (nível 3) e por departamento.
  1º turno: votos de cada lema = votos às folhas (HOJA_EN) + votos só ao lema (VOTO_LEMA), do "desglose de votos";
  habilitados, emitidos, brancos e anulados dos "totales generales por CRV". Em 2019 e 2024 o voto só pelo "Sí" dos
  plebiscitos não vai a nenhum lema e é somado aos brancos.
- 1984, 1989, 1999, 2004 e 2009: tabelas por departamento da Wikipedia em espanhol (ramo uy-wiki). Em 1999, 2004 e 2009
  (1º turno) a tabela só traz os três primeiros (o % dela é sobre os votos emitidos, com brancos e anulados juntos, então
  não dá para separar os demais lemas): o site mostra só esses três.
Uso: python3 scripts/uruguai/montar.py PASTA_UY_FONTES PASTA_UY_WIKI
"""
import collections, csv, html as H, json, os, re, sys, unicodedata

FONTES, WIKI = sys.argv[1:3]
SAIDA = 'public/data/uy/presidente'
os.makedirs(SAIDA, exist_ok=True)
DEP = {'MO': 'Montevideo', 'CA': 'Canelones', 'MA': 'Maldonado', 'RO': 'Rocha', 'TT': 'Treinta y Tres', 'CL': 'Cerro Largo',
       'RV': 'Rivera', 'AR': 'Artigas', 'SA': 'Salto', 'PA': 'Paysandú', 'RN': 'Río Negro', 'SO': 'Soriano', 'CO': 'Colonia',
       'SJ': 'San José', 'FS': 'Flores', 'FD': 'Florida', 'LA': 'Lavalleja', 'DU': 'Durazno', 'TA': 'Tacuarembó'}
norm = lambda s: re.sub(r'[^a-z]', '', unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower())
COD = {norm(v): k for k, v in DEP.items()}
# candidato presidencial de cada lema (os lemas sem candidato conhecido aqui ficam com o nome do lema)
CAND = {
    2024: {'frenteamplio': 'Yamandú Orsi', 'nacional': 'Álvaro Delgado', 'colorado': 'Andrés Ojeda', 'cabildoabierto': 'Guido Manini Ríos',
           'identidadsoberana': 'Gustavo Salle', 'independiente': 'Pablo Mieres'},
    2019: {'frenteamplio': 'Daniel Martínez', 'nacional': 'Luis Lacalle Pou', 'colorado': 'Ernesto Talvi', 'cabildoabierto': 'Guido Manini Ríos',
           'delagente': 'Edgardo Novick', 'independiente': 'Pablo Mieres'},
    2014: {'frenteamplio': 'Tabaré Vázquez', 'nacional': 'Luis Lacalle Pou', 'colorado': 'Pedro Bordaberry', 'independiente': 'Pablo Mieres'},
}
COR = {'frenteamplio': '#2b3a8f', 'nacional': '#5bb6e8', 'colorado': '#d42a2a', 'cabildoabierto': '#e5b800', 'independiente': '#7b2d8f',
       'identidadsoberana': '#2e8b57', 'delagente': '#f28c28', 'nuevoespacio': '#3a9d5d', 'uniondelpueblo': '#c46a1d',
       'unioncivica': '#5d6d7e', 'encuentroprogresista': '#2b3a8f'}
def chave_lema(lema):
    n = norm(lema).replace('partido', '')
    for k in COR:
        if n.startswith(k) or k in n: return k
    return n[:24] or 'x'


def gravar(slug, ano, data, cands, nac, n1, n3=None, nomes=None):
    ordem = sorted(range(len(cands)), key=lambda i: -nac[4 + i])
    re_ = lambda l: l[:4] + [l[4 + i] for i in ordem]
    out = {'eleicao': slug, 'data': data, 'cands': [cands[i] for i in ordem], 'nac': re_(nac),
           'n1': {k: re_(v) for k, v in n1.items()}, 'n3': {k: re_(v) for k, v in (n3 or {}).items()}, 'nomes': nomes or {}}
    json.dump(out, open(f'{SAIDA}/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    val = sum(out['nac'][4:])
    print(slug, len(out['n3']), 'séries;', ', '.join(f"{c['n']} {out['nac'][4 + i] / val:.2%}" for i, c in enumerate(out['cands'][:4])))


def cand(ano, lema, nome=None):
    k = chave_lema(lema)
    titulo = re.sub(r'\s+', ' ', lema).strip()
    n = nome or CAND.get(ano, {}).get(k)
    c = {'k': k, 'n': n or titulo, 's': titulo if n else ''}
    if k in COR: c['cor'] = COR[k]
    return c


def ler(p):
    with open(p, encoding='utf-8-sig') as f: return list(csv.DictReader(f))


def num(x):
    x = (x or '').strip()
    return int(float(x)) if x else 0


# ------------------------------------------------------------------ Corte Electoral: 2014, 2019, 2024
def totais_crv(arq):
    """(depto, série) → [habilitados, emitidos, brancos, anulados] por CRV somados"""
    t = collections.defaultdict(lambda: [0, 0, 0, 0])
    for r in ler(arq):
        k = (r['Departamento'], r['Serie'])
        g = {norm(a): b for a, b in r.items()}
        x = t[k]
        # nas CRVs das séries "?ZZ" de 2024 o campo de emitidos vem zerado: usa observados + não observados
        x[0] += num(g['totalhabilitados']); x[1] += max(num(g['totalvotosemitidos']), num(g['totalvotosnoobservados']) + num(g['totalvotosobservados']))
        x[2] += num(g['totalenblanco']) + num(g.get('totalsolosi'))
        x[3] += num(g['totalanulados'])
    return t


def primeiro_turno(ano, pasta, data):
    tot = totais_crv(next(os.path.join(pasta, f) for f in os.listdir(pasta) if f.startswith('totales') and f.endswith('.csv')))
    votos = collections.defaultdict(collections.Counter)
    lemas = collections.Counter()
    serie_de = {}
    for r in ler(os.path.join(pasta, 'desglose-de-votos.csv')):
        k = (r['Departamento'], r['Series'])
        v = num(r['CantidadVotos'])
        votos[k][r['Lema']] += v; lemas[r['Lema']] += v
    ls = [l for l, _ in lemas.most_common()]
    cands = [cand(ano, l) for l in ls]
    return montar_series(f'{ano}', ano, data, cands, ls, tot, votos)


def balotaje(ano, arq, data, formulas):
    tot, votos = {}, collections.defaultdict(collections.Counter)
    rows = ler(arq)
    cols = [c for c in rows[0] if norm(c).startswith('total') and norm(c) not in
            ('totalhabilitados', 'totalvotosemitidos', 'totalvotosnoobservados', 'totalvotosobservados', 'totalanulados', 'totalenblanco')]
    t = collections.defaultdict(lambda: [0, 0, 0, 0])
    for r in rows:
        k = (r['Departamento'], r['Serie'])
        g = {norm(a): b for a, b in r.items()}
        x = t[k]
        x[0] += num(g['totalhabilitados']); x[1] += max(num(g['totalvotosemitidos']), num(g['totalvotosnoobservados']) + num(g['totalvotosobservados']))
        x[2] += num(g['totalenblanco']); x[3] += num(g['totalanulados'])
        for c in cols: votos[k][c] += num(r[c])
    cands = [cand(ano, lema, nome) for nome, lema in formulas]
    return montar_series(f'{ano}-2v', ano, data, cands, cols, t, votos)


def montar_series(slug, ano, data, cands, chaves, tot, votos):
    n = len(cands)
    n1 = collections.defaultdict(lambda: [0] * (4 + n)); n3 = {}
    nomes = {}
    for k in set(tot) | set(votos):
        d, s = k
        lin = list(tot.get(k, [0, 0, 0, 0])) + [votos[k].get(c, 0) for c in chaves]
        n3[d + s] = lin; nomes[d + s] = f'Série {s}'
        for i, x in enumerate(lin): n1[d][i] += x
    nac = [sum(l[i] for l in n1.values()) for i in range(4 + n)]
    gravar(slug, ano, data, cands, nac, dict(n1), n3, nomes)


F = lambda p: os.path.join(FONTES, p)
primeiro_turno(2024, F('corte-electoral-elecciones-nacionales-2024'), '27/10/2024')
primeiro_turno(2019, F('corte-electoral-elecciones-nacionales-2019'), '27/10/2019')
primeiro_turno(2014, F('corte-electoral-elecciones_nacionales_2014'), '26/10/2014')
balotaje(2024, F('corte-electoral-balotaje_2024/balotaje-2024.csv'), '24/11/2024', [('Yamandú Orsi', 'Frente Amplio'), ('Álvaro Delgado', 'Partido Nacional')])
balotaje(2019, F('corte-electoral-balotaje_2019/balotaje-2019.csv'), '24/11/2019', [('Daniel Martínez', 'Frente Amplio'), ('Luis Lacalle Pou', 'Partido Nacional')])
balotaje(2014, F('corte-electoral-balotaje_2014/balotaje-2014.csv'), '30/11/2014', [('Tabaré Vázquez', 'Frente Amplio'), ('Luis Lacalle Pou', 'Partido Nacional')])


# ------------------------------------------------------------------ Wikipedia: 1984–2009, por departamento
def linhas_tab(arq, idx):
    t = open(os.path.join(WIKI, arq)).read().split('<table')[idx]
    out = []
    for tr in re.findall(r'<tr.*?</tr>', t, re.S):
        out.append([re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', '', c))).strip() for c in re.findall(r'<t[hd][^>]*>(.*?)</t[hd]>', tr, re.S)])
    return out


def inteiro(s):
    s = s.replace('\xa0', '').replace(' ', '')
    if not s or s in ('—', '-'): return 0
    if s.endswith('%'): s = s[:-1]  # 1984, Colonia: "1,055%" é 1.055 votos
    return int(re.sub(r'[.,]', '', s))


def pctf(s):
    return float(s.replace('%', '').replace(',', '.').strip() or 0) / 100


def wiki(slug, ano, data, arq, idx, cands, extras=False, demais=False):
    """tabela: departamento, (votos, %) de cada candidato; com extras: válidos, brancos, anulados, total"""
    n = len(cands) + (1 if demais else 0)
    n1 = {}
    nac = None
    for r in linhas_tab(arq, idx):
        if not r or not r[0]: continue
        nome = norm(r[0])
        if nome not in COD and not nome.startswith('total'): continue
        vs = [inteiro(r[1 + 2 * i]) for i in range(len(cands))]
        if extras:
            base = 1 + 2 * len(cands)
            validos, bl, nu = inteiro(r[base]), inteiro(r[base + 1]), inteiro(r[base + 2])
            lin = [0, validos + bl + nu, bl, nu] + vs
        else:
            lin = [0, 0, 0, 0] + vs
            if demais:
                # válidos = votos do 1º ÷ % do 1º (o % da tabela é sobre os válidos)
                validos = round(vs[0] / pctf(r[2])) if pctf(r[2]) else sum(vs)
                lin.append(max(validos - sum(vs), 0))
        if nome.startswith('total'): nac = lin
        else: n1[COD[nome]] = lin
    if nac is None: nac = [sum(l[i] for l in n1.values()) for i in range(4 + n)]
    cs = list(cands) + ([{'k': 'demais', 'n': 'Demais lemas', 's': 'sem detalhe por departamento na fonte', 'cor': '#9e9e9e'}] if demais else [])
    gravar(slug, ano, data, cs, nac, n1)


C = lambda nome, lema: cand(0, lema, nome)
L = lambda lema: cand(0, lema)
wiki('2009-2v', 2009, '29/11/2009', '2009-0.html', 12, [C('José Mujica', 'Frente Amplio'), C('Luis Alberto Lacalle', 'Partido Nacional')])
wiki('2009', 2009, '25/10/2009', '2009-0.html', 10, [C('José Mujica', 'Frente Amplio'), C('Luis Alberto Lacalle', 'Partido Nacional'), C('Pedro Bordaberry', 'Partido Colorado')])
# 1º turno completo (todos os lemas) vem de scripts/uruguai/enciclopedia.py
# wiki('2004', 2004, '31/10/2004', '2004-0.html', 6, [C('Tabaré Vázquez', 'Encuentro Progresista-Frente Amplio'), C('Jorge Larrañaga', 'Partido Nacional'), C('Guillermo Stirling', 'Partido Colorado')])
wiki('1999-2v', 1999, '28/11/1999', '1999-0.html', 9, [C('Jorge Batlle', 'Partido Colorado'), C('Tabaré Vázquez', 'Encuentro Progresista-Frente Amplio')])
# 1º turno completo (todos os lemas) vem de scripts/uruguai/enciclopedia.py
# wiki('1999', 1999, '31/10/1999', '1999-0.html', 7, [C('Tabaré Vázquez', 'Encuentro Progresista-Frente Amplio'), C('Jorge Batlle', 'Partido Colorado'), C('Luis Alberto Lacalle', 'Partido Nacional')])
wiki('1989', 1989, '26/11/1989', '1989-0.html', 6, [L('Partido Nacional'), L('Partido Colorado'), L('Frente Amplio'), L('Nuevo Espacio'), L('Partido Verde Eto-Ecologista'),
                                                      L('Movimiento Justiciero'), L('Partido de los Trabajadores'), L('Convergencia Socialista')], extras=True)
wiki('1984', 1984, '25/11/1984', '1984-0.html', 6, [L('Partido Colorado'), L('Partido Nacional'), L('Frente Amplio'), L('Unión Cívica'), L('Partido de los Trabajadores'),
                                                      L('Partido de la Unión del Pueblo'), L('Convergencia')], extras=True)
