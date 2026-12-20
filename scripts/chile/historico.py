"""Chile 1938–1970: eleição presidencial por província (as 25 províncias de 1937–1974).

Fonte: tabelas "Resultados por provincia" da Wikipedia em espanhol (páginas guardadas no ramo wiki-fontes).
Uso: python3 scripts/chile/historico.py PASTA_DAS_PAGINAS
Grava public/data/cl/presidente/{ano}.json. Os departamentos de Santiago (Melipilla, San Antonio, San Bernardo,
Maipo, Talagante) que a tabela traz à parte até 1946 são somados à província de Santiago. Em 1938 e 1942 Osorno
ainda não aparece (votava com Llanquihue): a área de Osorno é pintada com Llanquihue (alias).
Em 1946 o total de emitidos de sete províncias não bate com os percentuais da própria tabela; ali brancos e nulos ficam 0.
"""
import io, json, re, sys
import pandas as pd

PROV = {  # código: nome
    'TA': 'Tarapacá', 'AN': 'Antofagasta', 'AT': 'Atacama', 'CO': 'Coquimbo', 'AC': 'Aconcagua', 'VA': 'Valparaíso',
    'SA': 'Santiago', 'OH': "O'Higgins", 'CG': 'Colchagua', 'CU': 'Curicó', 'TL': 'Talca', 'MA': 'Maule', 'LI': 'Linares',
    'NU': 'Ñuble', 'CC': 'Concepción', 'AR': 'Arauco', 'BB': 'Biobío', 'ML': 'Malleco', 'CA': 'Cautín', 'VL': 'Valdivia',
    'OS': 'Osorno', 'LL': 'Llanquihue', 'CH': 'Chiloé', 'AY': 'Aisén', 'MG': 'Magallanes',
}
COD = {v: k for k, v in PROV.items()}
DEPTOS_SANTIAGO = {'Melipilla', 'San Antonio', 'San Bernardo', 'Maipo', 'Talagante'}
IDX = {1938: 5, 1942: 8, 1946: 12, 1952: 25, 1958: 8, 1964: 13, 1970: 7}
DATA = {1938: '25/10/1938', 1942: '01/02/1942', 1946: '04/09/1946', 1952: '04/09/1952', 1958: '04/09/1958', 1964: '04/09/1964', 1970: '04/09/1970'}
# candidato: (partido ou coligação, cor)
PC = '#b71c1c'
CANDS = {
    'Pedro Aguirre Cerda': ('Frente Popular (PR)', '#e65100'), 'Gustavo Ross': ('Conservador-Liberal', '#000080'),
    'Carlos Ibáñez del Campo': ('Independiente', '#6d4c41'), 'Juan Antonio Ríos': ('Alianza Democrática (PR)', '#e65100'),
    'Gabriel González Videla': ('Alianza Democrática (PR)', '#e65100'), 'Eduardo Cruz-Coke': ('Partido Conservador', '#1a237e'),
    'Fernando Alessandri': ('Partido Liberal', '#1565c0'), 'Bernardo Ibáñez Águila': ('Partido Socialista', '#d50000'),
    'Arturo Matte': ('Partido Liberal / Conservador', '#1565c0'), 'Pedro Enrique Alfonso': ('Partido Radical', '#e65100'),
    'Salvador Allende': ('Frente del Pueblo / FRAP / Unidad Popular', '#d50000'), 'Jorge Alessandri': ('Independiente (Liberal-Conservador)', '#000080'),
    'Luis Bossay': ('Partido Radical', '#e65100'), 'Antonio Zamorano': ('Independiente', '#9e9e9e'),
    'Eduardo Frei Montalva': ('Partido Demócrata Cristiano', '#fea500'), 'Julio Durán': ('Partido Radical (Frente Democrático)', '#e65100'),
    'Radomiro Tomic': ('Partido Demócrata Cristiano', '#fea500'),
}
IBANEZ_1952 = ('Partido Agrario Laborista', '#6d4c41')


def num(x):
    if not isinstance(x, str) or '#' not in x:
        return None
    s = re.sub(r'[^\d]', '', x.split('#', 1)[1])
    return int(s) if s else None


def ler(pasta, ano):
    h = open(f'{pasta}/Elección_presidencial_de_Chile_de_{ano}.html', encoding='utf8').read()
    h = re.sub(r'(rowspan|colspan)="(\d+)[^"]*"', r'\1="\2"', h)
    h = re.sub(r'<sup.*?</sup>', '', h, flags=re.S)
    h = re.sub(r'>(\s*[\d][\d .,\u00a0\u202f]*)<', lambda m: '>#' + m.group(1) + '<', h)
    t = pd.read_html(io.StringIO(h))[IDX[ano]]
    rows = [[str(c) for c in t.columns]] + [[str(c) for c in r] for r in t.values.tolist()]
    res, provs = {}, []
    for r in rows:
        if r[0].startswith('Candidato'):
            provs = [(j, re.sub(r'\.\d+$', '', r[j])) for j in range(2, len(r), 2)
                     if r[j] != 'nan' and not r[j].startswith(('Unnamed', 'Candidato'))]
            continue
        for j, p in provs:
            v = num(r[j]) if j < len(r) else None
            if v is not None:
                res.setdefault(p, {})[r[1]] = v
    return res


def montar(pasta, ano):
    bruto = ler(pasta, ano)
    nomes = [n for p in bruto.values() for n in p if n in CANDS]
    ordem = list(dict.fromkeys(nomes))
    n1 = {}
    for p, d in bruto.items():
        cod = COD['Santiago'] if p in DEPTOS_SANTIAGO else COD[p]
        votos = [d.get(c, 0) for c in ordem]
        val = sum(votos)
        emit = d.get('Total de sufragios emitidos') or val + d.get('Votos nulos y en blanco', 0)
        if emit - val > 0.03 * val:  # 1946: alguns "emitidos" da tabela não batem com os % (que somam 100% nos válidos)
            emit = val
        bn = max(emit - val, 0)
        linha = [0, emit, bn, 0] + votos
        n1[cod] = [a + b for a, b in zip(n1[cod], linha)] if cod in n1 else linha
    nac = [sum(col) for col in zip(*n1.values())]
    idx = sorted(range(len(ordem)), key=lambda i: -nac[4 + i])
    perm = lambda l: l[:4] + [l[4 + i] for i in idx]
    cands = []
    for i in idx:
        c = ordem[i]
        s, cor = IBANEZ_1952 if (c == 'Carlos Ibáñez del Campo' and ano == 1952) else CANDS[c]
        if c == 'Salvador Allende':
            s = {1952: 'Frente del Pueblo', 1958: 'FRAP', 1964: 'FRAP', 1970: 'Unidad Popular'}[ano]
        if c == 'Carlos Ibáñez del Campo' and ano == 1942:
            s = 'Independiente (apoio Conservador-Liberal)'
        cands.append({'k': re.sub(r'[^a-z]', '', c.lower().encode('ascii', 'ignore').decode()), 'n': c, 's': s, 'cor': cor})
    out = {'eleicao': f'Presidencial {ano}', 'data': DATA[ano], 'cands': cands, 'nac': perm(nac),
           'n1': {k: perm(v) for k, v in n1.items()}, 'n3': {}, 'nomes': {k: PROV[k] for k in n1}}
    if 'OS' not in n1:
        out['alias'] = {'OS': 'LL'}
    return out


if __name__ == '__main__':
    pasta = sys.argv[1]
    for ano in IDX:
        o = montar(pasta, ano)
        json.dump(o, open(f'public/data/cl/presidente/{ano}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
        print(ano, len(o['n1']), o['nac'][:4], [(c['n'], v) for c, v in zip(o['cands'], o['nac'][4:])])
