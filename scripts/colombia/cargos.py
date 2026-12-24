#!/usr/bin/env python3
"""
Colômbia (ADR 0078): Senado, Câmara, governador, prefeito, assembleia e concejo (vereadores) por departamento e município
→ public/data/co/{cargo}/{eleicao}.json (formato do explorador simples, src/lib/simples.ts).

Fonte: CEDAE, «Datos para la democracia» da Registraduría Nacional del Estado Civil, no espelho da Datasketch
(https://cedae.datasketch.co/datos-democracia/resultados-electorales/descarga-los-datos/), baixado por
.github/workflows/co-cedae-cargos.yml para o ramo co-cedae-fontes (CSV comprimidos).

Os votos são somados por partido (código da Registraduría): nas listas, voto só na legenda + votos preferenciais; nos
cargos de um só eleito (governador e prefeito), os votos do candidato vão para o partido ou coalizão dele. Uma coalizão
sem nome na fonte leva o nome do candidato mais votado dela («Coalizão de Fulano»). Senado: só a circunscrição nacional
(a indígena é outra cédula); Câmara: só a departamental. Partidos que não vencem em lugar nenhum e têm menos de 0,5%
vão para «Outros», que nunca conta como vencedor (`ag`: a soma de vários pequenos não passa na frente do vencedor).
Uso: python3 scripts/colombia/cargos.py PASTA_CO_CEDAE_FONTES [col_admin_boundaries.gdb]
"""
import collections, csv, glob, gzip, json, os, re, sys

FONTES = sys.argv[1]
NOME_DANE = {}
if len(sys.argv) > 2:
    import pyogrio
    NOME_DANE = {r.adm2_srcid[2:]: r.adm2_name for r in pyogrio.read_dataframe(sys.argv[2], layer='col_admin2', read_geometry=False).itertuples()}
sys.path.insert(0, os.path.dirname(__file__))
from montar_util import bonito  # noqa: E402

CARGOS = {  # pasta do CEDAE → (pasta no site, prefixo do slug, circunscrição principal)
    'senado': ('senado', 'sen', ('Nacional', 'Departamental', '1')),
    'camara': ('camara', 'cam', ('Departamental',)),
    'gobernacion': ('governador', 'gob', None),
    'alcaldia': ('prefeito', 'alc', None),
    'asamblea': ('assembleia', 'asa', None),
    'concejo': ('concejo', 'con', None),
}
DEPTOS = set('05 08 11 13 15 17 18 19 20 23 25 27 41 44 47 50 52 54 63 66 68 70 73 76 81 85 86 88 91 94 95 97 99'.split())
MESES = dict(zip('enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(), range(1, 13)))
BRANCO = re.compile(r'^VOTOS EN BLANCO')
NULO = re.compile(r'^(VOTOS NULOS|TARJETAS NO +MARCADAS|LISTAS NO INSCRITAS)')

# partido → (sigla, cor); os outros ficam com o nome da fonte e a cor automática do site
PARTIDO = {
    '18480001': ('Liberal', '#e10600'), '18490002': ('Conservador', '#1f4fa3'), '20050002': ('La U', '#f39200'),
    '20030001': ('Cambio Radical', '#c2185b'), '19980002': ('Cambio Radical', '#c2185b'), '20130001': ('Centro Democrático', '#3a75c4'),
    '20090002': ('Alianza Verde', '#3aa935'), '20070001': ('Partido Verde', '#5cb85c'), '20050001': ('Polo', '#f9d000'),
    '20020002': ('Polo Democrático Independiente', '#f9d000'), '20000036': ('MIRA', '#2a6fdb'), '19910006': ('ASI', '#00897b'),
    '19910002': ('ASI', '#00897b'), '19970002': ('Convergencia Ciudadana', '#6d4c41'), '20090001': ('Opción Ciudadana', '#7cb342'),
    '19910001': ('AICO', '#a1887f'), '19980010': ('Equipo Colombia', '#26a69a'), '20050004': ('Alas Equipo Colombia', '#26a69a'),
    '19610001': ('ANAPO', '#8d6e63'), '19790001': ('Nuevo Liberalismo', '#ff7a7a'), '20130002': ('MAIS', '#8bc34a'),
    '20060002': ('Colombia Democrática', '#5c6bc0'), '19970004': ('PIN', '#9e9d24'), '20100071': ('PIN', '#9e9d24'),
    '20170001': ('Colombia Justa Libres', '#00acc1'), '19900001': ('MSN', '#5c7cc4'), '19900007': ('AD M-19', '#f4a300'),
    '19850001': ('UP', '#2e7d32'), '20110221': ('Progresistas', '#8c00a0'), '20180003': ('Colombia Humana', '#8c00a0'),
    '20170003': ('FARC', '#b71c1c'), '19720001': ('UNO', '#ad1457'), '20180046': ('Colombia Renaciente', '#ef6c00'),
    '20180005': ('Somos', '#4db6ac'), '20030254': ('Colombia Viva', '#7e57c2'),
}
GENERICO = re.compile(r'^(COALICION|OTROS? PARTIDOS? O MOVIMIENTOS|PARTIDO DESCONOCIDO)$')
OUTRO = re.compile(r'^(OTROS? PARTIDOS? O MOVIMIENTOS|PARTIDO DESCONOCIDO)$')
# datas que faltam na fonte, ou que ela troca pela da eleição presidencial do mesmo ano
DATA_FALTA = {1968: '17/03/1968', 1972: '16/04/1972', 1974: '21/04/1974', 1978: '26/02/1978', 1980: '09/03/1980'}
DATA_CERTA = {('senado', 1990): '11/03/1990', ('camara', 1990): '11/03/1990', ('senado', 2010): '14/03/2010',
              ('camara', 2010): '14/03/2010', ('senado', 2014): '09/03/2014', ('camara', 2014): '09/03/2014',
              ('concejo', 2003): '26/10/2003'}


def ler(f):
    with gzip.open(f, 'rt', encoding='utf-8', errors='replace') as h:
        yield from csv.DictReader(h)


# nome de cada código de partido, das linhas de lista (sem sobrenome) de todos os arquivos
NOMES = collections.defaultdict(collections.Counter)
ARQS = sorted(glob.glob(f'{FONTES}/*.csv.gz'))
for f in ARQS:
    for x in ler(f):
        c = x['codigo_partido'].strip()
        if c and not x['primer_apellido'].strip() and x['nombres'].strip():
            NOMES[c][re.sub(r'\s+', ' ', x['nombres'].strip())] += 1 + int(float(x['votos'] or 0))


ABREV = {m[:3]: i for m, i in MESES.items()}


def quando(t, ano):
    """«Marzo 11» ou «mar-17» → dd/mm/aaaa (sem dia legível: só o ano)"""
    m = re.match(r'^\s*([A-Za-zé]+)[\s-]+(\d{1,2})\s*$', t or '')
    if not m:
        return str(ano)
    mes = MESES.get(m.group(1).lower()) or ABREV.get(m.group(1).lower()[:3])
    return f'{int(m.group(2)):02d}/{mes:02d}/{ano}' if mes else str(ano)


def limpar(n):
    n = re.sub(r'^(GSC|GRUPO SIGNIFICATIVO DE CIUDADANOS)\s+', '', n)
    n = re.sub(r"[\s'\".,;-]+$", '', n)
    return bonito(n.replace('  ', ' '))


def montar(f):
    base = os.path.basename(f)
    m = re.match(r'(\w+)-(\d{4})_', base)
    fonte, ano = m.group(1), int(m.group(2))
    pasta, pre, circs = CARGOS[fonte]
    slug = f'{pre}-{ano}'
    r = (x for x in ler(f) if not circs or x['circunscripcion'] in circs)
    data = None
    votos = collections.defaultdict(collections.Counter)
    sem_mun = collections.defaultdict(collections.Counter)
    exterior, sem_dep = collections.Counter(), collections.Counter()
    nomes, cand_da = {}, collections.defaultdict(collections.Counter)
    nome_arq = collections.defaultdict(collections.Counter)  # o nome do partido nesta eleição (o geral pode ser de outro ano)
    for x in r:
        if data is None:
            data = quando(x['fecha_eleccion'], ano)
        v = int(float(x['votos'] or 0))
        ap = x['primer_apellido'].strip().upper()
        nm = x['nombres'].strip().upper()
        c = x['codigo_partido'].strip()
        if BRANCO.match(ap) or BRANCO.match(nm):
            k = '_b'
        elif NULO.match(ap) or NULO.match(nm):
            k = '_n'
        elif not c or OUTRO.match(NOMES[c].most_common(1)[0][0] if NOMES[c] else ''):
            k = '_o'  # «resto de votación», «otros partidos» e similares
        else:
            k = c
            if not ap and nm:
                nome_arq[c][re.sub(r'\s+', ' ', nm)] += 1 + v
            if ap:
                cand_da[c][f"{x['nombres']} {x['primer_apellido']}"] += v
        d = x['coddpto'].strip()
        if d == '9':
            exterior[k] += v
            continue
        if not x['codmpio'].strip():
            (sem_mun[f'{int(d):02d}'] if d else sem_dep)[k] += v
            continue
        mun = f"{int(x['codmpio']):05d}"
        votos[mun][k] += v
        nomes[mun] = bonito(x['municipio'])
    data = DATA_CERTA.get((fonte, ano)) or (data if data and data != str(ano) else DATA_FALTA.get(ano, str(ano)))
    total = collections.Counter()
    for cc in list(votos.values()) + list(sem_mun.values()) + [exterior, sem_dep]:
        total.update(cc)
    ks = [k for k in total if not k.startswith('_')]
    soma = sum(total[k] for k in ks) or 1
    # quem vence em algum município ou departamento fica; o resto pequeno vai para «Outros»
    vence = set()
    dep = collections.defaultdict(collections.Counter)
    for mun, cc in votos.items():
        dep[mun[:2]].update(cc)
    for cc in list(votos.values()) + list(dep.values()):
        top = max((k for k in cc if not k.startswith('_')), key=lambda k: cc[k], default=None)
        if top:
            vence.add(top)
    vitorias = collections.Counter()
    for cc in votos.values():
        top = max((k for k in cc if not k.startswith('_')), key=lambda k: cc[k], default=None)
        if top:
            vitorias[top] += 1
    local = set()  # (ADR 0078) quem vence em algum lugar nunca é juntado: senão a soma esconderia o vencedor
    fica = sorted((k for k in ks if k not in local and (k in vence or total[k] / soma >= 0.005)), key=lambda k: -total[k])
    outros = [k for k in ks if k not in fica and k not in local]
    junta = lambda cc: collections.Counter({**{k: cc[k] for k in fica}, '_o': cc['_o'], '_x': sum(cc[k] for k in outros),
                                            '_l': sum(cc[k] for k in local), '_b': cc['_b'], '_n': cc['_n']})
    cands, rot = [], set()
    for k in fica:
        nome = (nome_arq[k] or NOMES[k]).most_common(1)[0][0] if (nome_arq[k] or NOMES[k]) else ''
        sig, cor = PARTIDO.get(k, ('', None))
        if not nome or GENERICO.match(nome):
            # coalizão (ou código genérico) sem nome: pelo candidato mais votado dela, nos cargos de um só eleito
            # só quando o código é de um candidato só (um código genérico junta coalizões de vários lugares)
            com_voto = [c for c, v in cand_da[k].items() if v > 0]
            if not nome and len(com_voto) == 1 and pasta in ('governador', 'prefeito'):
                nome = f'Coalizão de {bonito(com_voto[0])}'
            elif not nome or nome.startswith('COALICION'):
                nome = 'Coalizões' if len(com_voto) != 1 else 'Coalizão'
            else:
                nome = 'Outros partidos'
        else:
            nome = limpar(nome)
        rotulo = sig or nome
        while rotulo in rot:
            rotulo += ' '
        rot.add(rotulo)
        cands.append({'k': rotulo, 'n': nome, 's': sig or nome, **({'cor': cor} if cor else {})})
    cols = list(fica)
    if local:
        cands.append({'k': 'Coalizões locais', 'n': 'Coalizões e grupos locais', 's': 'Coalizões e grupos locais', 'cor': '#78909c'})
        cols.append('_l')
    # «outros movimentos» e «resto de votación» como a fonte os junta: podem vencer (um movimento cívico, por exemplo)
    if total['_o'] > 0:
        cands.append({'k': 'Outros movimentos', 'n': 'Outros movimentos (como a fonte os junta)', 's': 'Outros movimentos', 'cor': '#9e9e9e'})
        cols.append('_o')
    if sum(total[k] for k in outros) > 0:
        cands.append({'k': 'Outros', 'n': 'Outros (partidos pequenos somados)', 's': 'Outros', 'cor': '#bdbdbd', 'ag': 1})
        cols.append('_x')
    linha = lambda cc: (lambda j: [0, sum(j.values()), j['_b'], j['_n']] + [j[k] for k in cols])(junta(cc))
    n3 = {mm: linha(cc) for mm, cc in votos.items() if mm[:2] in DEPTOS}
    n1 = collections.defaultdict(lambda: [0] * (4 + len(cols)))
    for mm, l in list(n3.items()) + [(d, linha(cc)) for d, cc in sem_mun.items()]:
        if mm[:2] in DEPTOS:
            n1[mm[:2]] = [a + b for a, b in zip(n1[mm[:2]], l)]
    ext = linha(exterior)
    resto = linha(sem_dep)
    nac = [sum(c) for c in zip(*n1.values(), ext, resto)]
    arq = {'eleicao': slug, 'data': data, 'cands': cands, 'nac': nac, 'n1': dict(n1), 'n3': n3,
           'nomes': {k: NOME_DANE.get(k) or nomes.get(k) or k for k in n3}}
    if sum(ext[1:]):
        arq['ext'] = ext
    os.makedirs(f'public/data/co/{pasta}', exist_ok=True)
    json.dump(arq, open(f'public/data/co/{pasta}/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    tv = sum(nac[4:]) or 1
    print(slug, data, len(n3), 'mun.', len(cands), 'partidos |', '; '.join(f"{c['k'].strip()} {v * 100 / tv:.1f}%" for c, v in zip(cands, nac[4:]) if v * 100 / tv >= 4))
    return slug, data, ano


feitas = [montar(f) for f in ARQS]
json.dump(sorted(feitas, key=lambda x: (x[0][:3], -x[2])), open('/tmp/co-cargos.json', 'w'))
