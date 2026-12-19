#!/usr/bin/env python3
"""
Bolívia, Paraguai e Costa Rica (ADR 0050): eleição presidencial por departamento/província, das tabelas dos artigos da
Wikipedia em espanhol (que citam o órgão eleitoral de cada país), no formato do explorador simples (n3 vazio: o mapa
fica só no nível 1). Malha: ADM1 do geoBoundaries.

Uso: python3 scripts/paises/wiki_simples.py PASTA_WIKI PASTA_GEOBOUNDARIES
  PASTA_WIKI: .html e .wiki baixados por scripts/paises/wiki-baixar.sh (ramo wiki-fontes)
  PASTA_GEOBOUNDARIES: {ISO}-ADM1.geojson (ramo geo-fontes)
Grava public/data/{pasta}/presidente/{eleicao}.json e /tmp/{pasta}-prep.json (para scripts/paises/malha-simples.mjs).
"""
import io, json, os, re, sys, unicodedata
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wiki_tabelas import tabelas  # noqa: E402

WIKI, GEO = sys.argv[1:3]
sa = lambda x: unicodedata.normalize('NFD', str(x)).encode('ascii', 'ignore').decode().lower().strip()

PAISES = {
    'bo': {
        'iso': 'BOL', 'artigo': 'Elecciones_generales_de_Bolivia_de_{ano}',
        'n1': {'01': 'Chuquisaca', '02': 'La Paz', '03': 'Cochabamba', '04': 'Oruro', '05': 'Potosí', '06': 'Tarija',
               '07': 'Santa Cruz', '08': 'Beni', '09': 'Pando'},
        'eleicoes': [
            ('2005', 2005, '18/12/2005', 'html', 11, [('Morales', 'Evo Morales', 'MAS-IPSP', '#143a83'), ('Quiroga', 'Jorge Quiroga', 'PODEMOS', '#e30613'),
                ('Doria', 'Samuel Doria Medina', 'UN', '#f39200'), ('Nagatani', 'Michiaki Nagatani', 'MNR', '#ec008c'), ('Quispe', 'Felipe Quispe', 'MIP', None),
                ('Angulo', 'Gildo Angulo', 'NFR', None), ('Rodríguez', 'Eliseo Rodríguez', 'FREPAB', None), ('García', 'Néstor García', 'USTB', None)]),
            ('2009', 2009, '06/12/2009', 'html', 12, [('Morales', 'Evo Morales', 'MAS-IPSP', '#143a83'), ('Reyes', 'Manfred Reyes Villa', 'PPB-CN', '#e30613'),
                ('Doria', 'Samuel Doria Medina', 'UN-CP', '#f39200'), ('Joaquino', 'René Joaquino', 'AS', None), ('Flores', 'Ana María Flores', 'MUSPA', None),
                ('Véliz', 'Alejo Véliz', 'PULSO', None), ('Loayza', 'Román Loayza', 'GENTE', None), ('Choquehuanca', 'Rime Choquehuanca', 'BSD', None)]),
            ('2014', 2014, '12/10/2014', 'html', 15, [('Morales', 'Evo Morales', 'MAS-IPSP', '#143a83'), ('Medina', 'Samuel Doria Medina', 'UD', '#f39200'),
                ('Quiroga', 'Jorge Quiroga', 'PDC', '#e30613'), ('del Granado', 'Juan del Granado', 'MSM', None), ('Vargas', 'Fernando Vargas', 'PVB', '#2e7d32')]),
            ('2020', 2020, '18/10/2020', 'wiki', 0, [('Arce', 'Luis Arce', 'MAS-IPSP', '#143a83'), ('Mesa', 'Carlos Mesa', 'Comunidad Ciudadana', '#fe8127'),
                ('Camacho', 'Luis Fernando Camacho', 'Creemos', '#d02d69'), ('Chi', 'Chi Hyun Chung', 'FPV', None), ('Mamani', 'Feliciano Mamani', 'PAN-BOL', None)]),
            ('2025', 2025, '17/08/2025', 'wiki', 0, [('Paz', 'Rodrigo Paz', 'PDC', '#1b8f3a'), ('Quiroga', 'Jorge Quiroga', 'Libre', '#e30613'),
                ('Samuel', 'Samuel Doria Medina', 'Unidad', '#f39200'), ('Rodríguez', 'Andrónico Rodríguez', 'Alianza Popular', '#6a1b9a'),
                ('Manfred', 'Manfred Reyes Villa', 'APB Súmate', '#00a3e0'), ('Del Castillo', 'Eduardo del Castillo', 'MAS-IPSP', '#143a83'),
                ('Aracena', 'Pavel Aracena', 'ADN', None), ('Fernández', 'Jhonny Fernández', 'Fuerza del Pueblo', None)]),
            ('2025-2t', 2025, '19/10/2025', 'wiki', 1, [('Paz', 'Rodrigo Paz', 'PDC', '#1b8f3a'), ('Quiroga', 'Jorge Quiroga', 'Libre', '#e30613')]),
        ],
    },
    'py': {
        'iso': 'PRY', 'artigo': 'Elecciones_generales_de_Paraguay_de_{ano}',
        'n1': {'00': 'Capital', '01': 'Concepción', '02': 'San Pedro', '03': 'Cordillera', '04': 'Guairá', '05': 'Caaguazú',
               '06': 'Caazapá', '07': 'Itapúa', '08': 'Misiones', '09': 'Paraguarí', '10': 'Alto Paraná', '11': 'Central',
               '12': 'Ñeembucú', '13': 'Amambay', '14': 'Canindeyú', '15': 'P. Hayes', '16': 'Boquerón', '17': 'Alto Paraguay'},
        'eleicoes': [
            ('2023', 2023, '30/04/2023', 'html', 41, [('Peña', 'Santiago Peña', 'ANR (Colorado)', '#d7141a'), ('Alegre', 'Efraín Alegre', 'Concertación', '#0052a5'),
                ('Cubas', 'Paraguayo Cubas', 'Cruzada Nacional', '#7b1fa2'), ('Acevedo', 'Euclides Acevedo', 'Nueva República', None),
                ('Chilavert', 'José Luis Chilavert', 'Partido de la Juventud', None), ('Otros', 'Outros', '', '#9e9e9e')]),
        ],
    },
    'cr': {
        'iso': 'CRI', 'artigo': 'Elecciones_generales_de_Costa_Rica_de_{ano}',
        'n1': {'01': 'San José', '02': 'Alajuela', '03': 'Cartago', '04': 'Heredia', '05': 'Guanacaste', '06': 'Puntarenas', '07': 'Limón'},
        'eleicoes': [
            # 1953–1982: tabelas por província dos artigos (ADR 0055)
            ('1953', 1953, '26/07/1953', 'html', 10, None), ('1958', 1958, '02/02/1958', 'html', 11, None),
            ('1962', 1962, '04/02/1962', 'html', 13, None), ('1966', 1966, '06/02/1966', 'html', 11, None),
            ('1970', 1970, '01/02/1970', 'html', 15, None), ('1974', 1974, '03/02/1974', 'html', 17, None),
            ('1978', 1978, '05/02/1978', 'html', 23, None), ('1982', 1982, '07/02/1982', 'html', 21, None),
            ('1986', 1986, '02/02/1986', 'html', 18, None), ('1990', 1990, '04/02/1990', 'html', 23, None),
            ('1994', 1994, '06/02/1994', 'html', 25, None), ('1998', 1998, '01/02/1998', 'html', 24, None),
            ('2002', 2002, '03/02/2002', 'html', 29, None), ('2002-2t', 2002, '07/04/2002', 'html', 39, None),
            ('2006', 2006, '05/02/2006', 'html', 23, None),
            ('2010', 2010, '07/02/2010', 'html', 29, [('Chinchilla', 'Laura Chinchilla', 'PLN', '#00843d'), ('Solís', 'Ottón Solís', 'PAC', '#f4c300'),
                ('Guevara', 'Otto Guevara', 'ML', '#c11f2f'), ('Fishman', 'Luis Fishman', 'PUSC', '#1f3a93'), ('López', 'Óscar López', 'PASE', None), ('Otros', 'Outros', '', '#9e9e9e')]),
            ('2014', 2014, '02/02/2014', 'html', 45, [('Solís', 'Luis Guillermo Solís', 'PAC', '#f4c300'), ('Araya', 'Johnny Araya', 'PLN', '#00843d'),
                ('Villalta', 'José María Villalta', 'Frente Amplio', '#b8860b'), ('Guevara', 'Otto Guevara', 'ML', '#c11f2f'), ('Piza', 'Rodolfo Piza', 'PUSC', '#1f3a93'),
                ('Corrales', 'José Miguel Corrales', 'Patria Nueva', None), ('Otros', 'Outros', '', '#9e9e9e')]),
            ('2014-2t', 2014, '06/04/2014', 'html', 56, [('Solís', 'Luis Guillermo Solís', 'PAC', '#f4c300'), ('Araya', 'Johnny Araya', 'PLN', '#00843d')]),
            ('2018', 2018, '04/02/2018', 'html', 39, [('F. Alvarado', 'Fabricio Alvarado', 'Restauración Nacional', '#1e88e5'), ('C. Alvarado', 'Carlos Alvarado', 'PAC', '#f4c300'),
                ('Álvarez', 'Antonio Álvarez Desanti', 'PLN', '#00843d'), ('Piza', 'Rodolfo Piza', 'PUSC', '#1f3a93'), ('Castro', 'Juan Diego Castro', 'PIN', None), ('Otros', 'Outros', '', '#9e9e9e')]),
            ('2018-2t', 2018, '01/04/2018', 'html', 50, [('C. Alvarado', 'Carlos Alvarado', 'PAC', '#f4c300'), ('F. Alvarado', 'Fabricio Alvarado', 'Restauración Nacional', '#1e88e5')]),
        ],
    },
}


def plano(t):
    cols = [' / '.join(dict.fromkeys(str(x) for x in c if 'Unnamed' not in str(x))) if isinstance(c, tuple) else str(c) for c in t.columns]
    return cols


def num(v):
    s = str(v).strip()
    if not s or s == 'nan' or '%' in s:
        return None
    d = re.sub(r'[^\d]', '', s.split('.0')[0] if re.fullmatch(r'\d+\.0', s) else s)
    return int(d) if d else None


def extrair(cfg, ano, fonte, idx):
    base = f"{WIKI}/{cfg['artigo'].format(ano=ano)}"
    nomes = list(cfg['n1'].values())
    if fonte == 'wiki':
        return tabelas(open(base + '.wiki', encoding='utf-8').read(), nomes)[idx]['dados']
    h = re.sub(r'(rowspan|colspan)="(\d+)[^"]*"', r'\1="\2"', open(base + '.html', encoding='utf-8').read())
    # números como texto da página ('10.690' é dez mil e seiscentos e noventa, não 10,69): marca as células só de dígitos
    # para o pandas não converter, e num() fica só com os dígitos
    h = re.sub(r'>(\s*[\d][\d .,\u00a0\u202f]*)<', lambda m: '>#' + m.group(1) + '<', h)
    t = pd.read_html(io.StringIO(h))[idx]
    cols = plano(t)
    out = {}
    por = {sa(n): n for n in nomes}
    for _, r in t.iterrows():
        k = por.get(sa(r.iloc[0]))
        if not k:
            continue
        d = {}
        for j, c in enumerate(cols[1:], start=1):
            ult = c.split(' / ')[-1]
            if '%' in ult or 'orcentaje' in ult or c in d:
                continue
            n = num(r.iloc[j])
            if n is not None:
                d[c] = n
        out[k] = d
    return out


COR_SIGLA = {'PLN': '#00843d', 'PUSC': '#1f3a93', 'PAC': '#f4c300', 'ML': '#c11f2f', 'FA': '#b8860b', 'PIN': '#6a1b9a',
             'FD': '#ff6f00', 'PRN': '#1e88e5', 'PUN': '#455a64', 'CU': '#1f3a93', 'PD': '#8d6e63', 'PU': '#c62828'}


def candidatos_do_artigo(dados, wikitexto):
    """Candidatos pelos rótulos "Sobrenome (SIGLA) / Votos" da tabela; o nome completo vem do primeiro link do
    artigo que contém o sobrenome (ex.: [[Óscar Arias Sánchez|Óscar Arias]])."""
    rot = []
    for d in dados.values():
        for k in d:
            r = k.split(' / ')[0]
            if r not in rot and not sa(r).startswith(('total', 'votos', 'electores', 'abstenc', 'nulos', 'blancos', 'emitidos', 'validos', 'registrad', 'diferencia', 'participac', 'distrito', 'provincia')):
                rot.append(r)
        break
    out = []
    for r in rot:
        m = re.match(r'(.+?)\s*\(([^)]+)\)', r)
        sob, sig = (m.group(1).strip(), m.group(2).strip()) if m else (r, '')
        if sa(sob) == 'otros':
            out.append((r, 'Outros', '', '#9e9e9e'))
            continue
        nome = sob
        for lk in re.findall(r'\[\[([^\]|#]+)(?:\|([^\]]+))?\]\]', wikitexto):
            alvo = (lk[1] or lk[0]).strip()
            if re.search(r'\b' + re.escape(sob) + r'\b', alvo) and len(alvo.split()) >= 2 and not re.search(r'[Ee]lecci|[Pp]artido|[Uu]nidad|[Aa]lianza|[Ff]uerza', alvo):
                nome = re.sub(r'\s*\(.*\)$', '', alvo)
                break
        out.append((r, nome, sig, COR_SIGLA.get(sig)))
    return out


def col(d, *chaves):
    for k, v in d.items():
        if any(sa(k).startswith(sa(c)) or sa(k).endswith(sa(c)) for c in chaves):
            return v
    return 0


for pasta, cfg in PAISES.items():
    ids = {v: k for k, v in cfg['n1'].items()}
    os.makedirs(f'public/data/{pasta}/presidente', exist_ok=True)
    for slug, ano, data, fonte, idx, cands in cfg['eleicoes']:
        dados = extrair(cfg, ano, fonte, idx)
        if cands is None:
            cands = candidatos_do_artigo(dados, open(f"{WIKI}/{cfg['artigo'].format(ano=ano)}.wiki", encoding='utf-8').read())
        assert len(dados) == len(cfg['n1']), (pasta, slug, len(dados), set(cfg['n1'].values()) - set(dados))
        n1 = {}
        for nome, d in dados.items():
            vs = []
            for pre, *_ in cands:
                v = next((x for k, x in d.items() if sa(k).startswith(sa(pre)) and '/ %' not in k), None)
                assert v is not None, (slug, nome, pre, list(d))
                vs.append(v)
            b = col(d, 'en blanco', 'blancos', 'total de votos / blancos')
            nu = col(d, 'nulos', 'total de votos / nulos')
            emit = col(d, 'emitidos', 'participacion') or (sum(vs) + b + nu)
            insc = col(d, 'electores', 'inscritos')
            n1[ids[nome]] = [insc, emit, b, nu] + vs
        nac = [sum(c) for c in zip(*n1.values())]
        arq = {'eleicao': slug, 'data': data, 'cands': [{'k': s or n, 'n': n, 's': s, **({'cor': c} if c else {})} for _, n, s, c in cands],
               'nac': nac, 'n1': n1, 'n3': {}, 'nomes': {}}
        json.dump(arq, open(f'public/data/{pasta}/presidente/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
        tot = sum(nac[4:]) or 1
        print(pasta, slug, '|', '; '.join(f"{c[1]} {v:,} ({v * 100 / tot:.2f}%)" for c, v in zip(cands, nac[4:]) if v * 100 / tot > 2), '| emitidos', f'{nac[1]:,}', 'inscritos', f'{nac[0]:,}')
    # malha: ADM1 do geoBoundaries, casada pelo nome
    g = json.load(open(f"{GEO}/{cfg['iso']}-ADM1.geojson"))
    alias = {'asuncion': 'Capital', 'presidente hayes': 'P. Hayes'}
    n1g = []
    for f in g['features']:
        nm = sa(f['properties']['shapeName']).replace('provincia ', '')
        k = alias.get(nm) or next((v for v in cfg['n1'].values() if sa(v) == nm), None)
        assert k, (pasta, nm)
        n1g.append({'id': ids[k], 'g': f['geometry']})
    json.dump({'n1': n1g, 'n3': []}, open(f'/tmp/{pasta}-prep.json', 'w'))
