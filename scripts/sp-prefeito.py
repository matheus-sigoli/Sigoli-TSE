"""
Prefeito (e Vice-Prefeito, quando eleito à parte) da cidade de São Paulo, 1953–1992 (ADR 0099).

Entrada: data/sp-prefeito/{aba}.json — as abas da planilha "São Paulo - Municipal" do acervo (Google Sheets
1TXi_eBzFHpkJ-rFLXglL6eSwjSSkKix2jW4VyXliw90, valores como vieram do get_values; créditos: Politicando o Brasil).

Saída (só arquivos novos, poucos, no Worker de dados):
  public/data/{ano}/{cargo}/{turno}/cidade/3550308.json  resultado por zona e/ou distrito da época
  public/data/1965/{cargo}/1/sp.json                     1965: só o total da cidade (mapa do estado)
  public/geo/{ano}/cidade/3550308.json                   como montar as áreas com as malhas que o site já tem
  public/geo/{ano}/malhas.json e public/data/{ano}/municipios.json (anos que ainda não existiam no site)
  data/sp-prefeito/conferencia.txt                       somas conferidas e o que não casou

Áreas (1985; 1953–1961 desde a ADR 0101 usam a malha da época, scripts/sp_populista_svg.py): os distritos/subdistritos da época são casados com os 96 distritos atuais do IBGE (Censo 2022, a malha de
bairros da cidade) pelo nome; sem o nome, pelo bairro dos locais de votação de 2024 com esse nome (o distrito com
mais eleitores), desde que caia na zona da época. Unidades que caem no mesmo distrito são somadas numa área só.
Zonas de 1953–1957: a união dos distritos dos seus subdistritos. Zonas de 1985–1992: a malha da época do acervo
("Malha SP (1985 a 1992).svg", Politicando o Brasil), georreferenciada (scripts/malha_svg.py, ADR 0100).

Uso: python3 scripts/sp-prefeito.py --svg ".../Acervo de Mapas - Governador/Resultado/PBR"  (zonas de 1985–1992, ADR 0100)
"""
import collections, json, os, re, shutil, sys, unicodedata
from shapely.geometry import Polygon
from shapely.ops import unary_union

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENTRADA = os.path.join(RAIZ, 'data', 'sp-prefeito')
SP = '3550308'
OSASCO = '3534401'
FONTE = 'Planilha "São Paulo - Municipal" do acervo Sigoli.TSE (créditos: Politicando o Brasil)'
conf = []  # linhas da conferência


def log(s=''):
    conf.append(s)
    print(s)


# ------------------------------------------------------------------ leitura
def num(s):
    s = (s or '').strip().replace('.', '')
    return int(s) if re.fullmatch(r'-?\d+', s) else None


def aba(nome):
    return json.load(open(os.path.join(ENTRADA, nome + '.json')))['values']


def limpa(s):
    # a planilha tem caracteres soltos (U+FFF3/U+FFF4) no meio de alguns nomes ("Indianó￳polis")
    return re.sub('[\ufff0-\uffff]', '', s or '').strip()


def bloco(header, inicio):
    i = inicio
    cands = []
    while header[i] != 'Brancos':
        if header[i].strip():
            cands.append(i)
        i += 1
    j = i
    while header[j] != 'Vencedor':
        j += 1
    return {'cands': cands, 'brancos': i, 'nulos': i + 1, 'uteis': i + 2, 'votantes': i + 3, 'fim': j}


def registro(row, b):
    g = lambda i: num(row[i]) if i < len(row) else None
    return {'c': [g(i) or 0 for i in b['cands']], 'brancos': g(b['brancos']), 'nulos': g(b['nulos']),
            'uteis': g(b['uteis']), 'votantes': g(b['votantes'])}


# ------------------------------------------------------------------ malhas
def norm(s):
    s = unicodedata.normalize('NFKD', limpa(s)).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9 ]+', ' ', s)).strip()


def feicoes(t, obj):
    tr = t.get('transform')
    arcs = []
    for a in t['arcs']:
        if tr:
            x = y = 0
            pts = []
            for dx, dy in a:
                x += dx; y += dy
                pts.append((x * tr['scale'][0] + tr['translate'][0], y * tr['scale'][1] + tr['translate'][1]))
        else:
            pts = [tuple(p) for p in a]
        arcs.append(pts)

    def anel(idxs):
        pts = []
        for i in idxs:
            s = arcs[i] if i >= 0 else arcs[~i][::-1]
            pts.extend(s if not pts else s[1:])
        return pts

    def geom(g):
        if g['type'] == 'Polygon':
            rs = [anel(r) for r in g['arcs']]
            return Polygon(rs[0], rs[1:]).buffer(0)
        return unary_union([Polygon(anel(p[0]), [anel(r) for r in p[1:]]).buffer(0) for p in g['arcs']])
    return {str(g['id']): (geom(g), g.get('properties') or {}) for g in t['objects'][obj]['geometries']}


_d = feicoes(json.load(open(os.path.join(RAIZ, 'public/geo/bairros/sp', SP + '.json'))), 'bairros')
DIST = {k: p['n'] for k, (_, p) in _d.items()}
GD = {k: g for k, (g, _) in _d.items()}
POR_NOME = {norm(n): k for k, n in DIST.items()}
Z94 = {k.split('-')[1]: g for k, (g, p) in feicoes(json.load(open(os.path.join(RAIZ, 'public/geo/1994/zonas-cidade/sp.json'))), 'zonas').items() if p.get('ibge') == SP}
# bairro dos locais de votação de 2024 → eleitores por distrito atual (o local já traz o distrito, ADR 0028)
TSE = collections.defaultdict(collections.Counter)
for r in json.load(open(os.path.join(RAIZ, 'public/geo/2024/locais/sp.json')))['l']:
    if str(r[1]) == SP and r[8]:
        TSE[norm(r[4] or '')][r[8]] += (r[7] or 1)

ALIAS = {  # nomes antigos de distritos que existem hoje com outro nome
    'penha da franca': 'Penha', 'penha de franca': 'Penha', 'sao miguel paulista': 'São Miguel',
    'nossa senhora do o': 'Freguesia do Ó', 'freguesia de o': 'Freguesia do Ó', 'capela do socorro': 'Socorro',
    'itaim': 'Itaim Paulista',
}
PREFIXOS = ['vila ', 'bairro do ', 'bairro da ', 'cidade ', 'parque ']
PERTO = 0.03  # ~3 km em graus


def casar_parte(p, contexto):
    base = limpa(p).split(' - ')[0].strip()
    n = norm(base)
    if n == 'osasco':
        return OSASCO, 'o município de Osasco (subdistrito da capital até 1962)'
    if n in ALIAS:
        return POR_NOME[norm(ALIAS[n])], f'nome atual ({ALIAS[n]})'
    if n in POR_NOME:
        return POR_NOME[n], 'mesmo nome'
    for pre in PREFIXOS:
        if n.startswith(pre) and n[len(pre):] in POR_NOME:
            return POR_NOME[n[len(pre):]], f'nome sem "{pre.strip()}"'
    c = TSE.get(n)
    if c:
        tot = sum(c.values())
        for d, v in c.most_common():
            if contexto is not None and GD[d].intersection(contexto).area < 0.05 * GD[d].area:
                continue
            if v < 0.25 * tot:
                break
            return d, f'bairro dos locais de votação de 2024 ({round(100 * v / tot)}% dos eleitores desse bairro)'
    return None, None


def casar(nome, contexto=None):
    ids, como = [], []
    for p in nome.split('/'):
        d, c = casar_parte(p, contexto)
        if d:
            ids.append(d)
            como.append(f'{limpa(p)} → {"Osasco" if d == OSASCO else DIST[d]} ({c})')
    return ids, como


def perto_de(ids):
    gs = [GD[i] for i in ids if i in GD]
    return unary_union(gs).buffer(PERTO) if gs else None


def bonito(nome):
    return ' '.join(w.lower() if w.lower() in ('da', 'de', 'do', 'das', 'dos', 'e') else w.capitalize() for w in nome.split())


def slug(s):
    return norm(s).replace(' ', '-')


# ------------------------------------------------------------------ candidatos (ordem das colunas da planilha)
def cand(ano, nome, partido, comp=None, col=None, vice=None, obs=None):
    c = {'id': f'sp{ano}-{slug(nome)}', 'n': '', 'nome': nome.upper(), 'partido': partido, 'eleito': False, 'situacao': 'Não eleito'}
    if col:
        c['col'] = col
    if comp:
        c['comp'] = comp
    if vice:
        c['vices'] = [{'tipo': 'v', 'nome': vice[0].upper(), 'partido': vice[1]}]
    if obs:
        c['obs'] = obs
    return c


def comp(s):
    return None if s == 'Sem coligação' else ' / '.join(s.split('-'))


CANDS = {
    ('1953', 'prefeito'): [('Jânio Quadros', 'PDC', 'PDC-PSB'), ('Francisco Cardoso', 'PSP', 'PSP-PR-PSD-PRP-PRT-UDN'), ('André Nunes Jr.', 'PST', 'Sem coligação'), ('Ortiz Monteiro', 'PTN', 'Sem coligação')],
    ('1953', 'vice-prefeito'): [('Porfírio da Paz', 'PDC', 'PDC-PSB'), ('Nobre Filho', 'PSP', 'PSP-PR-PSD-PRP-PRT-UDN'), ('Nélson Rustici', 'PST', 'Sem coligação'), ('Gouveia Júnior', 'PTN', 'Sem coligação')],
    # Rogê Ferreira: a planilha não põe o partido ao lado do nome; a coligação dele é "PSB-PRT" (o partido do titular vem
    # primeiro em todas as outras: PSP-PTB-PST de Lino, PRT-PSB do vice Cunha Ferraz)
    ('1955', 'prefeito'): [('Lino de Mattos', 'PSP', 'PSP-PTB-PST'), ('Homero Silva', 'UDN', 'Sem coligação'), ('Emílio Carlos', 'PTN', 'Sem coligação'), ('Rogê Ferreira', 'PSB', 'PSB-PRT'), ('José Loureiro Jr.', 'PRP', 'Sem coligação'), ('Queiroz Filho', 'PDC', 'Sem coligação')],
    ('1955', 'vice-prefeito'): [('Wladimir Piza', 'PTB', 'PTB-PSP-PST'), ('Nicolau Tuma', 'UDN', 'Sem coligação'), ('Scalamandré Jr.', 'PTN', 'Sem coligação'), ('Cunha Ferraz', 'PRT', 'PRT-PSB'), ('João Fairbanks', 'PRP', 'Sem coligação')],
    ('1957', 'prefeito'): [('Adhemar de Barros', 'PSP', 'Sem coligação'), ('Prestes Maia', 'PL', 'PL-UDN-PDC-PTN-PSB-PR'), ('Oscar Horta', 'PRT', 'Sem coligação')],
    ('1957', 'vice-prefeito'): [('Cantídio Nogueira', 'PSP', 'PSP-PRP'), ('André Nunes Jr.', 'PL', 'PL-PTB'), ('Pedro Geraldo Costa', 'PDC', 'Sem coligação'), ('Hélio Mota', 'UDN', 'Sem coligação'), ('William Salém', 'PRT', 'Sem coligação'), ('Ermano Marchetti', 'PR', 'Sem coligação')],
    ('1961', 'prefeito'): [('Prestes Maia', 'UDN', 'UDN-PTB-PDC'), ('Emílio Carlos', 'PTN', 'PTN-PR-PRT'), ('Cantídio Sampaio', 'PSP', 'Sem coligação'), ('Farabulini Júnior', 'PL', 'Sem coligação'), ('Ruy Novaes', 'PSB', 'Sem coligação')],
    ('1961', 'vice-prefeito'): [('Freitas Nobre', 'PSB', 'Sem coligação'), ('Rio Branco Paranhos', 'PTB', 'Sem coligação'), ('Cap. Joaquim Leite', 'PRT', 'Sem coligação'), ('Pedro Fanganiello', 'PSP', 'Sem coligação'), ('Scalamandré Sobrinho', 'UDN', 'Sem coligação'), ('Glycério de Freitas', 'PR', 'Sem coligação'), ('Emílio Meneghini', 'PDC', 'Sem coligação')],
    ('1965', 'prefeito'): [('Faria Lima', 'MTR', 'MTR-PR'), ('Laudo Natel', 'PL', 'Sem coligação'), ('Auro Moura Andrade', 'PSD', 'PSD-PSP'), ('Pedro Geraldo Costa', 'PST', 'Sem coligação'), ('Paulo Egydio Martins', 'UDN', 'Sem coligação'), ('Franco Montoro', 'PDC', 'PDC-PSB'), ('Lino de Mattos', 'PTB', 'PTB-PTN'), ('Januário Mantelli', 'PRT', 'Sem coligação')],
    ('1965', 'vice-prefeito'): [('Leôncio Ferraz Jr.', 'PR', 'PR-MTR'), ('Mário Telles', 'PL', 'Sem coligação'), ('Figueiredo Ferraz', 'PSP', 'PSP-PSD-PST'), ('David José Lerer', 'PSB', 'Sem coligação'), ('Renato Ferrari', 'PDC', 'Sem coligação'), ('Mário Osassa', 'PRT', 'Sem coligação'), ('José Ferreira Cyrillo', 'PRP', 'Sem coligação')],
}
# 1985–1992: titular e vice na mesma chapa (coligação: nome, quando a planilha dá)
CHAPAS = {
    '1985': [('Jânio Quadros', 'PTB', 'Artur Alves Pinto', 'PFL', None, 'PTB-PFL'), ('Fernando Henrique', 'PMDB', 'Pompeu de Toledo', 'PMDB', None, None),
             ('Eduardo Suplicy', 'PT', 'Luiza Erundina', 'PT', None, None), ('Francisco Rossi', 'PCN', 'Rogério Monteiro', 'PCN', None, None),
             ('Ana Rosa Tenente', 'PH', 'Afonso Henrique', 'PH', None, None), ('Pedro Geraldo Costa', 'PPB', 'Dorival Zito', 'PPB', None, None),
             ('Antônio Fernandes', 'PMC', 'José Ribamar', 'PMC', None, None), ('Ruy Côdo', 'PL', 'Renato Baruffaldi', 'PL', None, None),
             ('José Maria Eymael', 'PDC', 'Celso Kassab', 'PDC', None, None), ('Armando Corrêa', 'PMB', 'Carlos Yamashita', 'PMB', None, None),
             ('Rivailde Ovídio', 'PSC', 'Sérgio Bueno', 'PSC', None, None)],
    '1988': [('Luiza Erundina', 'PT', 'Luiz Eduardo Greenhalgh', 'PT', 'Partidos do Povo', None), ('Paulo Maluf', 'PDS', 'Arnaldo Faria de Sá', 'PJ', 'Coligação Participação', None),
             ('João Leiva', 'PMDB', 'Celso Matsuda', 'PFL', 'Unidade Popular', None), ('José Serra', 'PSDB', 'Guiomar de Mello', 'PSDB', 'Tucano - Seriedade e Democracia', None),
             ('João Mellão Neto', 'PL', 'Terou Tanabe', 'PL', None, None), ('Marco Mastrobuono', 'PTB', 'Campos Machado', 'PTB', None, None),
             ('José Maria Eymael', 'PDC', 'Joaquim Lourenço', 'PDC', None, None), ('Marco Antônio Caldas', 'PH', 'Dervile Guaranha', 'PH', None, None),
             ('Luiz Pacces Filho', 'PSD', 'Walter Arenas', 'PSD', None, None), ('Luiz Paulino', 'PHN', 'Marilídia Mendonça', 'PHN', None, None),
             ('Armando Corrêa', 'PMB', 'José Vieira', 'PMB', None, None), ('José Galico', 'PNAB', 'Walter Taverna', 'PNAB', None, None),
             ('Airton Soares', 'PDT', 'Marco Lacava', 'PDT', None, None), ('Walter Zigrossi', 'PSP', 'Pedro Buogermino', 'PSP', None, None)],
    '1992': [('Paulo Maluf', 'PDS', 'Sólon Borges', 'PTB', 'Boa Sorte, São Paulo', None), ('Eduardo Suplicy', 'PT', 'Gumercino Milhomem', 'PT', 'Partidos do Povo', None),
             ('Aloysio Nunes', 'PMDB', 'Airton Soares', 'PDT', 'São Paulo Melhor', None), ('Fábio Feldmann', 'PSDB', 'Walter Feldman', 'PSDB', 'Tudo por São Paulo', None),
             ('José Maria Eymael', 'PDC', 'José de Oliveira', 'PDC', None, None), ('Valmor Bolan', 'PRN', 'Sérgio Bueno', 'PSC', 'Viva São Paulo', None),
             ('Marcilio Duarte', 'PST', 'José Fernandes', 'PTC', 'Coligação Trabalhista Social', None), ('Antônio Belini', 'PCDN', 'Celso Skrabe', 'PCDN', None, None),
             ('José Vieira', 'PMR', 'José Santiago', 'PMR', None, None)],
}
OBS = {  # avisos da planilha sobre candidatos
    ('1961', 'Ruy Novaes'): 'Renunciou às vésperas do pleito para favorecer Prestes Maia; o nome ficou na cédula e os votos contaram como válidos.',
    ('1988', 'Airton Soares'): 'Renunciou uma semana antes do pleito para favorecer Luiza Erundina; o nome ficou na cédula e os votos contaram como válidos.',
}


def lista_cands(ano, cargo):
    if (ano, cargo) in CANDS:
        return [cand(ano, n, p, comp(c)) for n, p, c in CANDS[(ano, cargo)]]
    out = []
    chapas = CHAPAS[ano[:4]][:2] if ano == '1992-2' else CHAPAS[ano[:4]]  # 2º turno: Maluf e Suplicy
    for n, p, vn, vp, col, cp in chapas:
        out.append(cand(ano[:4], n, p, comp=comp(cp) if cp else None, col=col, vice=(vn, vp)))
    return out


# ------------------------------------------------------------------ registros
def totais(r, eleitorado=None):
    validos = sum(r['c'])
    br, nu = r['brancos'] or 0, r['nulos'] or 0
    vot = r['votantes'] if r['votantes'] is not None else validos + br + nu
    el = eleitorado or 0
    return [el, vot, max(el - vot, 0) if el else 0, validos, br, nu]


def somar(regs):
    if not regs:
        return None
    n = len(regs[0]['c'])
    s = {'c': [sum(r['c'][i] for r in regs) for i in range(n)]}
    for k in ('brancos', 'nulos', 'uteis', 'votantes'):
        vs = [r[k] for r in regs]
        s[k] = None if any(v is None for v in vs) else sum(vs)
    return s


def confere(rotulo, soma, alvo, cands):
    nomes = [c['nome'].title() for c in cands]
    dif = [f'{nomes[i]} {soma["c"][i] - alvo["c"][i]:+d}' for i in range(len(nomes)) if soma['c'][i] != alvo['c'][i]]
    for k in ('brancos', 'nulos', 'votantes'):
        if soma.get(k) is not None and alvo.get(k) is not None and soma[k] != alvo[k]:
            dif.append(f'{k} {soma[k] - alvo[k]:+d}')
    log(f'  {rotulo}: {"confere" if not dif else "difere: " + ", ".join(dif)}')
    return not dif


# ------------------------------------------------------------------ anos
ANOS = {
    # aba: (linha do cabeçalho, coluna do nome do distrito, coluna da zona, cargos, níveis)
    '1953': dict(h=12, col=1, zcol=0, cargos=['prefeito', 'vice-prefeito']),
    '1955': dict(h=14, col=1, zcol=0, cargos=['prefeito', 'vice-prefeito']),
    '1957': dict(h=14, col=1, zcol=0, cargos=['prefeito', 'vice-prefeito']),
    '1961': dict(h=16, col=0, zcol=None, cargos=['prefeito', 'vice-prefeito']),
    '1985': dict(h=22, col=1, zcol=0, cargos=['prefeito']),
    '1988': dict(h=24, col=None, zcol=0, cargos=['prefeito']),
    '1992-1': dict(h=19, col=None, zcol=0, cargos=['prefeito']),
    '1992-2': dict(h=10, col=None, zcol=0, cargos=['prefeito']),
}


def ler_ano(chave):
    cfg = ANOS[chave]
    v = aba(chave)
    h = v[cfg['h']]
    blocos = [bloco(h, 3)]
    if 'vice-prefeito' in cfg['cargos']:
        blocos.append(bloco(h, blocos[0]['fim'] + 2))
    el_col = h.index('Eleitorado') if 'Eleitorado' in h else None
    unidades, zonas, parcial, final = [], [], None, None
    fase = 'dist' if cfg['col'] is not None else 'zona'
    for row in v[cfg['h'] + 1:]:
        if not row or not any(x.strip() for x in row):
            continue
        a = limpa(row[0])
        if a.startswith('TOTAL'):
            regs = [registro(row, b) for b in blocos]
            el = num(row[el_col]) if el_col is not None and el_col < len(row) else None
            if 'Final' in a or fase == 'zona-fim' or (fase == 'zona' and cfg['col'] is None):
                final = (regs, el)
            elif parcial is None:  # 1985: o 2º "TOTAL" (depois das zonas) tem outro eleitorado; fica o dos distritos
                parcial = (regs, el)
            fase = 'zona' if fase == 'dist' else 'zona-fim'
            continue
        if a in ('', '-') and fase != 'zona':
            continue
        if fase == 'dist':
            el = num(row[el_col]) if el_col is not None and el_col < len(row) else None
            unidades.append({'nome': limpa(row[cfg['col']]), 'zona': limpa(row[cfg['zcol']]) if cfg['zcol'] is not None else None,
                             'regs': [registro(row, b) for b in blocos], 'el': el})
        elif fase == 'zona' and re.match(r'^\d+ª$', a):
            el = num(row[el_col]) if el_col is not None and el_col < len(row) else None
            zonas.append({'n': a[:-1], 'nome': limpa(row[1]), 'regs': [registro(row, b) for b in blocos], 'el': el})
    if final is None and parcial is not None and chave == '1985':
        final = parcial
    return cfg, unidades, zonas, parcial, final


def eleito(cands, total_c, segundo_turno=False):
    i = max(range(len(cands)), key=lambda k: total_c[k])
    for k, c in enumerate(cands):
        if segundo_turno:
            c['eleito'] = False
            c['situacao'] = '2º turno' if k in sorted(range(len(cands)), key=lambda j: -total_c[j])[:2] else 'Não eleito'
        elif k == i:
            c['eleito'] = True
            c['situacao'] = 'Eleito'


def gravar(caminho, obj):
    caminho = os.path.join(RAIZ, caminho)
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    with open(caminho, 'w') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
    novos.append(caminho)


novos = []


def processar(chave):
    ano = chave[:4]
    turno = 2 if chave.endswith('-2') else 1
    cfg, unidades, zonas, parcial, final = ler_ano(chave)
    log(f'===== {chave} — {len(unidades)} distritos/subdistritos, {len(zonas)} zonas')
    # zona por nome (1985: "Bela Vista" → 1)
    num_zona = {z['nome']: z['n'] for z in zonas}
    zonas_antigas = ano in ('1953', '1955', '1957')  # 6 zonas que eram grupos de subdistritos

    # --- casamento dos distritos
    grupos = []  # cada grupo: set de áreas (distritos atuais ou Osasco) e unidades
    pop = populista() if ano in POPULISTA else None
    geo_d = geo_z = None
    if unidades and pop:
        # 1953–1961: a malha da época do acervo (ADR 0101), um polígono por distrito/subdistrito da planilha
        svg, sobra = pop.distritos(ano, [u['nome'] for u in unidades])
        if sobra:
            log(f'  rótulos do desenho sem distrito na planilha: {sobra}')
        for u in unidades:
            gid = f'{SP}-d-{slug(u["nome"])}'
            grupos.append({'id': gid, 'areas': ['svg'] if u['nome'] in svg else [], 'unidades': [u]})
        sem = [u['nome'] for u in unidades if u['nome'] not in svg]
        log(f'  malha {BASE_POP[ano]}: IoU do desenho com São Paulo + Osasco {pop.iou:.3f}; distritos da planilha sem desenho: {sem or "nenhum"}')
        geo_d, rel = pop.geo({g['id']: svg[g['unidades'][0]['nome']] for g in grupos if g['areas']})
        if zonas:
            zn = {z['nome']: z['n'] for z in zonas}
            geo_z, _ = pop.geo({f'{SP}-{zn[r]}': g for r, _, g in pop.zonas})
            membros = {chave_pop(r): gr for r, gr, _ in pop.zonas_base}
            for u in unidades:
                k = chave_pop(u['nome'])
                gr = next((v for kk, v in membros.items() if kk == k or (kk, k) in (('GUAIANAZES', 'GUAIANASES'), ('VIALBELA', 'VILABELA'), ('IBERAPUERA', 'IBIRAPUERA'), ('ACLIIMACAO', 'ACLIMACAO'), ('TUCURUVI', 'TUCURUVITREMEMBE'))), None)
                if gr and gr != u['zona']:
                    log(f'  {u["nome"]}: zona {u["zona"]} na planilha, desenhado na zona {gr}')
    elif unidades:
        # 1ª passada (sem contexto): só os casamentos diretos, para servir de contexto aos demais
        diretos = collections.defaultdict(list)
        for u in unidades:
            for p in u['nome'].split('/'):
                d, como = casar_parte(p, None)
                if d and d != OSASCO and not como.startswith('bairro'):
                    diretos[u['zona']].append(d)
        for u in unidades:
            if ano == '1985':
                ctx = Z94.get(num_zona.get(u['zona']))
            elif zonas_antigas:
                ctx = perto_de(diretos[u['zona']])
            else:  # 1961: sem zonas; "Moinho Velho - N. Sa. Ó": perto do distrito de Nossa Senhora do Ó
                pai = u['nome'].split(' - ')[1] if ' - ' in u['nome'] else None
                if pai and 'Sa. Ó' in pai:
                    pai = 'Nossa Senhora do Ó'
                ctx = perto_de([casar_parte(pai, None)[0]]) if pai else None
            u['areas'], u['como'] = casar(u['nome'], ctx)
        # une as unidades que caem no mesmo distrito
        pai = list(range(len(unidades)))

        def raiz(i):
            while pai[i] != i:
                pai[i] = pai[pai[i]]
                i = pai[i]
            return i
        dono = {}
        for i, u in enumerate(unidades):
            for a in u['areas']:
                if a in dono:
                    pai[raiz(i)] = raiz(dono[a])
                else:
                    dono[a] = i
        por = collections.defaultdict(list)
        for i in range(len(unidades)):
            por[raiz(i)].append(unidades[i])
        for us in por.values():
            areas = sorted({a for u in us for a in u['areas']})
            if areas:
                gid = f'{SP}-d-{"osasco" if areas == [OSASCO] else min(a for a in areas if a != OSASCO)}'
            else:
                gid = f'{SP}-d-x-{slug(us[0]["nome"])}'
            grupos.append({'id': gid, 'areas': areas, 'unidades': us})
        sem = [u['nome'] for g in grupos if not g['areas'] for u in g['unidades']]
        log(f'  distritos da época sem distrito atual (entram na soma, sem área no mapa): {len(sem)}' + (f' — {", ".join(sem)}' if sem else ''))
        juntos = [g for g in grupos if len(g['unidades']) > 1]
        for g in juntos:
            log(f'  somados numa área ({", ".join(DIST.get(a, "Osasco") for a in g["areas"])}): {", ".join(u["nome"] for u in g["unidades"])}')
        for u in unidades:
            for c in u['como']:
                if 'bairro dos locais' in c or 'nome atual' in c or 'sem "' in c or 'Osasco' in c:
                    log(f'    {c}')

    # --- arquivos por cargo
    desc = {}
    for k, cargo in enumerate(cfg['cargos']):
        cands = lista_cands(chave, cargo)
        for c in cands:
            o = OBS.get((ano, c['nome'].title())) or next((t for (a, n), t in OBS.items() if a == ano and n.upper() == c['nome']), None)
            if o:
                c['situacao'] += f' ({o})'
        nc = len(cands)
        mun, nomes, notas = {}, {}, {}
        log(f'  -- {cargo}, {turno}º turno')
        # distritos
        if grupos:
            for g in grupos:
                regs = [u['regs'][k] for u in g['unidades']]
                s = somar(regs)
                el = sum(u['el'] for u in g['unidades']) if all(u['el'] for u in g['unidades']) else None
                mun[g['id']] = {'t': totais(s, el), 'c': s['c']}
                nomes[g['id']] = ' + '.join(u['nome'] for u in g['unidades'])
                partes = []
                if len(g['unidades']) > 1:
                    partes.append(f'Soma de {len(g["unidades"])} distritos/subdistritos de {ano}: {", ".join(u["nome"] for u in g["unidades"])}.')
                if pop and g['areas']:
                    partes.append(f'Área no mapa: o distrito/subdistrito como desenhado na malha {BASE_POP[ano]} do acervo (Politicando o Brasil), ajustada ao contorno de São Paulo e Osasco.')
                elif pop:
                    partes.append('Sem área no desenho da época: entra na soma da cidade, mas não aparece no mapa.')
                elif g['areas']:
                    partes.append('Área no mapa: ' + ', '.join('o município de Osasco (era subdistrito da capital até 1962)' if a == OSASCO else f'distrito {DIST[a]} (limites de 2022)' for a in g['areas']) + '.')
                else:
                    partes.append(f'Sem distrito atual correspondente: entra na soma da cidade, mas não tem área no mapa.')
                notas[g['id']] = ' '.join(partes)
                for u in g['unidades']:
                    if sum(u['regs'][k]['c']) != (u['regs'][k]['uteis'] if u['regs'][k]['uteis'] is not None else sum(u['regs'][k]['c'])):
                        log(f'    {u["nome"]}: soma dos candidatos {sum(u["regs"][k]["c"])} ≠ úteis {u["regs"][k]["uteis"]}')
            soma_d = somar([u['regs'][k] for u in unidades])
            if parcial:
                confere('soma dos distritos = TOTAL (Parcial)', soma_d, parcial[0][k], cands)
            if final:
                confere('soma dos distritos = total final' + (' do TRE' if ano < '1980' else ''), soma_d, final[0][k], cands)
        # zonas
        if zonas:
            for z in zonas:
                zid = f'{SP}-{z["n"]}'
                el = z['el'] if ano != '1985' else None  # 1985: a coluna Eleitorado das zonas está deslocada na planilha
                mun[zid] = {'t': totais(z['regs'][k], el), 'c': z['regs'][k]['c']}
                if zonas_antigas:
                    nomes[zid] = f'{z["n"]}ª Zona ({z["nome"]})'
                    subs = [u['nome'] for u in unidades if u['zona'] == z['nome']]
                    notas[zid] = f'Zona eleitoral de {ano}, com {len(subs)} distritos/subdistritos: {", ".join(subs)}. ' + (
                        'Área no mapa: a zona como desenhada nas zonas de 1953 do acervo (áreas juntas, Politicando o Brasil e Sigoli.TSE); o desenho põe alguns subdistritos em outra zona (ver a conferência).' if pop else 'Área no mapa: a união dos distritos atuais deles.')
                    confere(f'{z["n"]}ª zona = soma dos seus distritos', somar([u['regs'][k] for u in unidades if u['zona'] == z['nome']]), z['regs'][k], cands)
                else:
                    nomes[zid] = f'Zona {z["n"]} ({z["nome"]})'
                    notas[zid] = f'{z["n"]}ª Zona Eleitoral ({z["nome"]}). Área no mapa: a zona {z["n"]} como desenhada na malha das zonas de 1985 a 1992 do acervo (Politicando o Brasil), ajustada ao contorno do município.'
                    if ano == '1985':
                        confere(f'zona {z["n"]} = soma dos seus distritos', somar([u['regs'][k] for u in unidades if num_zona.get(u['zona']) == z['n']]), z['regs'][k], cands)
            soma_z = somar([z['regs'][k] for z in zonas])
            if parcial and zonas_antigas:
                confere('soma das zonas = TOTAL (Parcial)', soma_z, parcial[0][k], cands)
            if final:
                confere('soma das zonas = total' + (' final do TRE' if ano < '1980' else ''), soma_z, final[0][k], cands)
        tot = final or parcial
        total = {'t': totais(tot[0][k], tot[1]), 'c': tot[0][k]['c'], 'p': []}
        eleito(cands, total['c'], segundo_turno=(chave == '1992-1'))
        log(f'  total da cidade ({"final do TRE" if final and ano < "1980" else "planilha"}): {", ".join(f"{c["nome"].title()} {v}" for c, v in zip(cands, total["c"]))}; t={total["t"]}')
        arq = {
            'v': 1, 'cargo': cargo, 'turno': turno, 'abr': SP, 'uf': 'sp', 'tipo': 'maj', 'municipal': True, 'vagas': 1,
            'atualizado': '', 'fonte': FONTE, 'cands': cands, 'partidos': [], 'total': total, 'mun': mun,
            'nomes': nomes, 'notas': notas, 'malha': MALHA[ano], 'detalhe': DETALHE[ano],
        }
        # a soma das áreas (o que o painel mostra) não fecha com o total final: o aviso dá o final
        somas = [somar([u['regs'][k] for u in unidades])] if unidades else []
        somas += [somar([z['regs'][k] for z in zonas])] if zonas else []
        if any(sm['c'] != total['c'] for sm in somas):
            fmt = lambda x: f'{x:,}'.replace(',', '.')
            arq['aviso'] = (f'Resultado final{" do TRE" if ano < "1980" else ""}: ' + ', '.join(f'{bonito(c["nome"])} {fmt(v)}' for c, v in zip(cands, total['c']))
                            + f'. A soma {"das zonas e dos distritos" if zonas and unidades else "das zonas" if zonas else "dos distritos"} (votação por distrito do livro "Voto é Memória"), que o mapa e o painel usam, difere um pouco desse total.')
        gravar(f'public/data/{ano}/{cargo}/{turno}/cidade/{SP}.json', arq)

    # --- como desenhar as áreas (malhas que o site já tem)
    if turno == 1 and pop:
        from malha_svg import topologia
        desc['bairros'] = {'base': 'propria', 'a': {k: k for k in geo_d},
                           'topo': topologia([(k, g, {'id': k, 'ibge': SP}) for k, g in geo_d.items()], 'zonas')}
        if geo_z:
            desc['zonas'] = {'base': 'propria', 'a': {k: k for k in geo_z},
                             'topo': topologia([(k, g, {'id': k, 'ibge': SP, 'zona': k.split('-')[1]}) for k, g in sorted(geo_z.items())], 'zonas')}
        desc['malha'] = MALHA[ano]
        gravar(f'public/geo/{ano}/cidade/{SP}.json', desc)
    elif turno == 1:
        if grupos:
            a, fora = {}, {}
            for g in grupos:
                for x in g['areas']:
                    (fora if x == OSASCO else a)[x] = g['id']
            desc['bairros'] = {'base': 'distritos', 'a': a, **({'fora': fora} if fora else {})}
        if zonas:
            if zonas_antigas:
                # cada distrito atual vai para a zona com mais votos nas unidades que caem nele
                votos = collections.defaultdict(collections.Counter)
                zona_n = {z['nome']: z['n'] for z in zonas}
                for g in grupos:
                    for u in g['unidades']:
                        for x in g['areas']:
                            votos[x][zona_n[u['zona']]] += sum(u['regs'][0]['c'])
                a, fora = {}, {}
                for x, c in votos.items():
                    zn = c.most_common(1)[0][0]
                    if len(c) > 1:
                        log(f'  área {DIST.get(x, "Osasco")} tem subdistritos de zonas diferentes ({dict(c)}): fica na {zn}ª')
                    (fora if x == OSASCO else a)[x] = f'{SP}-{zn}'
                desc['zonas'] = {'base': 'distritos', 'a': a, **({'fora': fora} if fora else {})}
            else:
                # zonas de 1985–1992: a malha da época do acervo (SVG, ADR 0100)
                topo, ids = zonas_svg()
                desc['zonas'] = {'base': 'propria', 'topo': topo, 'a': {i: i for i in ids}}
                faltam = [z['n'] for z in zonas if f'{SP}-{z["n"]}' not in ids]
                log(f'  zonas sem desenho na malha de 1985–1992: {faltam or "nenhuma"}')
        desc['malha'] = MALHA[ano]
        gravar(f'public/geo/{ano}/cidade/{SP}.json', desc)


DETALHE = {
    '1953': 'Por zona eleitoral e distrito/subdistrito de 1953', '1955': 'Por zona eleitoral e distrito/subdistrito de 1955',
    '1957': 'Por zona eleitoral e distrito/subdistrito de 1957', '1961': 'Por distrito/subdistrito de 1961',
    '1985': 'Por zona eleitoral e distrito/subdistrito de 1985', '1988': 'Por zona eleitoral', '1992': 'Por zona eleitoral',
}
MALHA = {
    '1953': 'distritos/subdistritos de 1953 e zonas de 1953 da malha da época do acervo (Politicando o Brasil), ajustada ao contorno de São Paulo e Osasco (IBGE)',
    '1955': 'distritos/subdistritos da malha de 1957 do acervo (Politicando o Brasil; os subdistritos criados depois de 1955 voltam ao distrito de origem) e zonas de 1953, ajustadas ao contorno de São Paulo e Osasco (IBGE)',
    '1957': 'distritos/subdistritos de 1957 da malha da época do acervo (Politicando o Brasil) e zonas de 1953, ajustadas ao contorno de São Paulo e Osasco (IBGE)',
    '1961': 'distritos/subdistritos de 1961 da malha da época do acervo (Politicando o Brasil), ajustada ao contorno de São Paulo e Osasco (IBGE)',
    '1985': 'distritos do IBGE (Censo 2022) casados com os distritos/subdistritos de 1985 pelo nome; zonas eleitorais de 1985 a 1992 da malha da época do acervo (Politicando o Brasil), ajustada ao contorno do município (IBGE)',
    '1988': 'zonas eleitorais de 1985 a 1992 da malha da época do acervo (Politicando o Brasil), ajustada ao contorno do município (IBGE)',
    '1992': 'zonas eleitorais de 1985 a 1992 da malha da época do acervo (Politicando o Brasil), ajustada ao contorno do município (IBGE)',
}


POPULISTA = ('1953', '1955', '1957', '1961')
BASE_POP = {'1953': 'de 1953', '1955': 'de 1957', '1957': 'de 1957', '1961': 'de 1961'}
_pop = None


def populista():
    """malha de 1953–1961 do acervo (PBR/SP), se a pasta foi passada em --svg (ADR 0101)"""
    global _pop
    if _pop is None and SVG_SP and os.path.isdir(os.path.join(SVG_SP, 'SP', 'Distritos Rep Populista')):
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        from sp_populista_svg import Malha
        _pop = Malha(os.path.join(SVG_SP, 'SP'))
    return _pop


def chave_pop(s):
    from sp_populista_svg import chave
    return chave(s)


SVG_SP = None  # pasta dos SVG do acervo (--svg)
_zonas_svg = None


def zonas_svg():
    """zonas de 1985–1992 da "Malha SP (1985 a 1992).svg" (acervo, Politicando o Brasil), georreferenciadas (ADR 0100).
    O SVG (vetorizado de uma imagem) não tem ids nem números: cada polígono fica com o número da zona de 1994 (mesma
    numeração; 371 a 376 ainda não existiam) com que mais se sobrepõe, numa atribuição um a um (húngaro)."""
    global _zonas_svg
    if _zonas_svg:
        return _zonas_svg
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from malha_svg import contorno_municipio, georreferenciar, ler_svg, topologia
    from scipy.optimize import linear_sum_assignment
    if not SVG_SP:
        sys.exit('faltou --svg (pasta com "Malha SP (1985 a 1992).svg")')
    ps = [g for _, _, cor, g in ler_svg(os.path.join(SVG_SP, 'Malha SP (1985 a 1992).svg')) if cor != '#fefefe' and not g.is_empty]
    geo, rel = georreferenciar({f'p{i}': g for i, g in enumerate(ps)}, contorno_municipio('sp', SP))
    numeros = sorted({z for z in Z94 if not 371 <= int(z) <= 376}, key=int)
    ks = list(geo)
    custo = [[-geo[k].intersection(Z94[n]).area for n in numeros] for k in ks]
    li, co = linear_sum_assignment(custo)
    out = {}
    log(f'===== malha das zonas de 1985–1992 ("Malha SP (1985 a 1992).svg"): {len(ks)} polígonos, {len(numeros)} zonas;'
        f' IoU do desenho ajustado com o contorno {rel["iou"]:.3f} (pela caixa {rel["iou_caixa"]:.3f}); frestas repartidas {100 * rel["fresta"]:.1f}% da área')
    for i, j in zip(li, co):
        k, n = ks[i], numeros[j]
        g = geo[k]
        f = g.intersection(Z94[n]).area / g.area
        if f < 0.5:
            log(f'  zona {n}: só {round(100 * f)}% do desenho cai na zona {n} de 1994')
        out[f'{SP}-{n}'] = g
    sobra = [ks[i] for i in range(len(ks)) if i not in set(li)]
    if sobra:
        log(f'  polígonos sem zona: {sobra}')
    medias = sorted(geo[ks[i]].intersection(Z94[numeros[j]]).area / geo[ks[i]].area for i, j in zip(li, co))
    log(f'  parte de cada desenho que cai na zona de mesmo número de 1994: mínimo {round(100 * medias[0])}%, mediana {round(100 * medias[len(medias) // 2])}%')
    topo = topologia([(k, g, {'id': k, 'ibge': SP, 'zona': k.split('-')[1]}) for k, g in sorted(out.items(), key=lambda x: int(x[0].split('-')[1]))], 'zonas')
    _zonas_svg = (topo, set(out))
    return _zonas_svg


def ano_1965():
    v = aba('1965')
    log('===== 1965 — só o total da cidade (votantes por zona, sem votos por candidato)')
    for k, cargo in enumerate(['prefeito', 'vice-prefeito']):
        c0 = 1 if k == 0 else 7
        votos = [num(r[c0 + 4]) for r in v[5:13] if len(r) > c0 + 4 and num(r[c0 + 4]) is not None]
        nominais, brancos, nulos = num(v[13][c0 + 4]), num(v[14][c0 + 4]), num(v[15][c0 + 4])
        votantes, eleitorado = num(v[16][11]), num(v[17][11])
        cands = lista_cands('1965', cargo)
        assert len(votos) == len(cands), (cargo, votos)
        log(f'  {cargo}: soma dos candidatos {sum(votos)} {"=" if sum(votos) == nominais else "≠"} votos nominais {nominais}; '
            f'nominais + brancos + nulos = {nominais + brancos + nulos} {"=" if nominais + brancos + nulos == votantes else "≠"} votantes {votantes}')
        eleito(cands, votos)
        for c in cands:
            c['mun'] = SP
        partidos = []
        for c in cands:
            if c['partido'] not in [p['sg'] for p in partidos]:
                partidos.append({'sg': c['partido'], 'n': ''})
        idx = {p['sg']: i for i, p in enumerate(partidos)}
        pv = [0] * len(partidos)
        for c, x in zip(cands, votos):
            pv[idx[c['partido']]] += x
        t = [eleitorado, votantes, eleitorado - votantes, nominais, brancos, nulos]
        pares = [x for i, vv in enumerate(votos) for x in (i, vv)]
        arq = {'v': 1, 'cargo': cargo, 'turno': 1, 'abr': 'sp', 'tipo': 'prop', 'municipal': True, 'vagas': 1, 'atualizado': '',
               'fonte': FONTE + ', só o total da cidade de São Paulo (TRE-SP)', 'cands': cands, 'partidos': partidos,
               'total': {'t': t, 'c': votos, 'p': pv}, 'mun': {SP: {'t': t, 'c': pares, 'p': pv}},
               'notas': {SP: 'Em 1965 só há o total da cidade (resultado final do TRE-SP); a planilha não traz os votos por zona ou distrito.'}}
        gravar(f'public/data/1965/{cargo}/1/sp.json', arq)


if __name__ == '__main__':
    if '--svg' in sys.argv:
        SVG_SP = sys.argv[sys.argv.index('--svg') + 1]
    for chave in ANOS:
        processar(chave)
    ano_1965()
    # anos que o site ainda não tinha: malha municipal atual e a lista de municípios do ano mais próximo
    for ano, de in {'1953': '1954', '1957': '1958', '1961': '1960', '1985': '1986', '1992': '1993'}.items():
        gravar(f'public/geo/{ano}/malhas.json', [])
        dst = os.path.join(RAIZ, f'public/data/{ano}/municipios.json')
        shutil.copy(os.path.join(RAIZ, f'public/data/{de}/municipios.json'), dst)
        novos.append(dst)
    log(f'\n{len(novos)} arquivos gravados.')
    open(os.path.join(ENTRADA, 'conferencia.txt'), 'w').write('\n'.join(conf) + '\n')
