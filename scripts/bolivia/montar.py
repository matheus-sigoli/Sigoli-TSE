"""Bolívia (ADR 0061): eleição presidencial 1979–2025 por departamento, província, município e recinto.

Fonte: datosbolivia/elecciones2025 (CC0), que reúne os dados do Órgano Electoral Plurinacional (OEP):
  resultados_historicos/{ano}/elecciones_generales_{ano}.parquet (1979–2020; exterior em *_exterior.parquet)
  resultados/datos/presidente e resultados/datos/segunda_vuelta/presidente (2025, por mesa)
  geo/2020/recintos.gpkg e geo/2025/recintos.gpkg (ponto de cada recinto, chave asiento.recinto)
O nível de detalhe muda com o ano: 1979–1980 por departamento, 1985–1993 por província, 1997–2002 por município,
2005–2009 por município e 2014–2025 também por recinto. Os códigos (DDPPSS) são os do INE/OEP, os mesmos da malha.

Uso: python3 scripts/bolivia/montar.py PASTA_DO_REPOSITORIO_ELECCIONES2025
"""
import json
import os
import sqlite3
import struct
import sys
from collections import defaultdict

import pandas as pd

R = sys.argv[1]
OUT = 'public/data/bo'
TOT = {'INSCRITOS', 'EMITIDOS', 'VALIDOS', 'BLANCOS', 'NULOS'}
MAS, MNR = '#143a83', '#ec008c'

# sigla na fonte -> (chave no site, candidato, sigla exibida, cor); quem não está aqui aparece só pela sigla
C = {
    1979: {'UDP': ('UDP', 'Hernán Siles Zuazo', 'UDP'), 'MNR(ALIANZA)': ('MNR', 'Víctor Paz Estenssoro', 'MNR-A', MNR),
           'ADN': ('ADN', 'Hugo Banzer', 'ADN'), 'PS-1': ('PS-1', 'Marcelo Quiroga Santa Cruz', 'PS-1'),
           'APIN': ('APIN', 'René Bernal Escalante', 'APIN'), 'MITKA': ('MITKA', 'Luciano Tapia Quisbert', 'MITKA'),
           'PUB': ('PUB', 'Walter Gonzáles Valda', 'PUB'), 'VO': ('VO', 'Ricardo Catoira', 'VO')},
    1980: {'UDP': ('UDP', 'Hernán Siles Zuazo', 'UDP'), 'MNR': ('MNR', 'Víctor Paz Estenssoro', 'MNR-A', MNR),
           'ADN': ('ADN', 'Hugo Banzer', 'ADN'), 'PS-1': ('PS-1', 'Marcelo Quiroga Santa Cruz', 'PS-1'),
           'FDR': ('FDR', 'Luis Adolfo Siles Salinas', 'FDR-NA'), 'PRA': ('PRA', 'Wálter Guevara', 'PRA'),
           'MNRU': ('MNRU', 'Guillermo Bedregal', 'MNRU-MIN'), 'FSB': ('FSB', 'Carlos Valverde', 'FSB'),
           'AFIN': ('AFIN', 'Roberto Jordán Pando', 'AFIN-MNR'), 'MITKA-1': ('MITKA-1', 'Constantino Lima', 'MITKA-1'),
           'PUB': ('PUB', 'Walter Gonzáles Valda', 'PUB'), 'MITKA': ('MITKA', 'Luciano Tapia Quisbert', 'MITKA'),
           'PRIN': ('PRIN', 'Juan Lechín Oquendo', 'PRIN')},
    1985: {'ADN': ('ADN', 'Hugo Banzer', 'ADN'), 'MNR': ('MNR', 'Víctor Paz Estenssoro', 'MNR', MNR),
           'MIR': ('MIR', 'Jaime Paz Zamora', 'MIR'), 'MNRI': ('MNRI', 'Roberto Jordán Pando', 'MNRI'),
           'MNRV': ('MNRV', 'Carlos Serrate', 'MNRV'), 'PS-1': ('PS-1', 'Ramiro Velasco Romero', 'PS-1'),
           'FPU': ('FPU', 'Antonio Araníbar Quiroga', 'FPU'), 'MRTKL': ('MRTKL', 'Jenaro Flores Santos', 'MRTKL'),
           'PDC': ('PDC', 'Luis Ossio', 'PDC'), 'FSB': ('FSB', 'David Añez Pedraza', 'FSB'),
           'POR': ('POR', 'Guillermo Lora', 'POR'), 'ACP': ('ACP', 'Raúl Catacora Cordova', 'ACP'),
           'MRTK': ('MRTK', 'Macabeo Chila Prieto', 'MRTK'), 'MNRI-1': ('MNRI-1', 'Francisco Figueroa', 'MNRI-1'),
           'IU': ('IU', 'Isaac Sandoval Rodríguez', 'IU'), 'FNP': ('FNP', 'Luis Fernando Mostajo', 'FNP'),
           'ARENA': ('ARENA', 'Humberto Cayoja Riart', 'ARENA')},
    1989: {'MNR': ('MNR', 'Gonzalo Sánchez de Lozada', 'MNR', MNR), 'ADN': ('ADN', 'Hugo Banzer', 'ADN'),
           'MIR': ('MIR', 'Jaime Paz Zamora', 'MIR'), 'CONDEPA': ('CONDEPA', 'Carlos Palenque', 'CONDEPA'),
           'IU': ('IU', 'Antonio Araníbar Quiroga', 'IU'), 'PS-1': ('PS-1', 'Roger Cortéz Hurtado', 'PS-1'),
           'MRTKL': ('MRTKL', 'Víctor Hugo Cárdenas', 'MRTKL'), 'FULKA': ('FULKA', 'Jenaro Flores Santos', 'FULKA'),
           'MIN': ('MIN', 'Luis Sandoval Morón', 'MIN')},
    1993: {'MNR-MRTKL': ('MNR', 'Gonzalo Sánchez de Lozada', 'MNR-MRTKL', MNR), 'AP': ('AP', 'Hugo Banzer', 'AP (ADN-MIR)'),
           'CONDEPA': ('CONDEPA', 'Carlos Palenque', 'CONDEPA'), 'UCS': ('UCS', 'Max Fernández', 'UCS'),
           'MBL': ('MBL', 'Antonio Araníbar Quiroga', 'MBL'), 'ARBOL': ('ARBOL', 'Casiano Ancalle Choque', 'ARBOL'),
           'ASD': ('ASD', 'Jerjes Justiniano Talavera', 'ASD'), 'VR-9': ('VR-9', 'Carlos Serrate', 'VR-9'),
           'FSB': ('FSB', 'José Mario Serrate Paz', 'FSB'), 'EJE': ('EJE', 'Félix Cárdenas Aguilar', 'EJE'),
           'IU': ('IU', 'Ramiro Velasco Romero', 'IU'), 'MKN': ('MKN', 'Fernando Untoja Choque', 'MKN'),
           'IND': ('IND', 'Oscar Bonifaz', 'IND'), 'MFD': ('MFD', 'Carlos Valverde', 'MFD')},
    1997: {'ADN': ('ADN', 'Hugo Banzer', 'ADN-PDC-NFR'), 'MNR': ('MNR', 'Juan Carlos Durán', 'MNR', MNR),
           'CONDEPA': ('CONDEPA', 'Remedios Loza', 'CONDEPA'), 'MIR': ('MIR', 'Jaime Paz Zamora', 'MIR-FRI'),
           'UCS': ('UCS', 'Ivo Kuljis', 'UCS'), 'IU': ('IU', 'Alejo Véliz', 'IU'), 'MBL': ('MBL', 'Miguel Urioste', 'MBL'),
           'VSB': ('VSB', 'Jerjes Justiniano Talavera', 'VSB'), 'EJE': ('EJE', 'Ramiro Barrenechea', 'EJE'),
           'PDB': ('PDB', 'Eudoro Galindo', 'PDB')},
    2002: {'MNR': ('MNR', 'Gonzalo Sánchez de Lozada', 'MNR-MBL', MNR), 'MAS-IPSP': ('MAS-IPSP', 'Evo Morales', 'MAS-IPSP', MAS),
           'NFR': ('NFR', 'Manfred Reyes Villa', 'NFR'), 'MIR-NM-FRI': ('MIR', 'Jaime Paz Zamora', 'MIR-NM-FRI'),
           'MIP': ('MIP', 'Felipe Quispe', 'MIP'), 'UCS-FSB': ('UCS', 'Jhonny Fernández', 'UCS-FSB'),
           'ADN': ('ADN', 'Ronald MacLean Abaroa', 'ADN'), 'LJ': ('LJ', 'Alberto Costa', 'LJ'),
           'PS': ('PS', 'Rolando Morales', 'PS'), 'MCC': ('MCC', 'René Blattmann', 'MCC'),
           'CONDEPA-MP': ('CONDEPA', 'Nicolás Valdivia', 'CONDEPA-MP')},
}
# 2005–2025: as chaves e os nomes que o site já usava (ADR 0050), para manter as cores escolhidas
ATUAL = {2005: {}, 2009: {'UN': 'UN-CP'}, 2014: {'PVB-IEP': 'PVB'}, 2020: {'CC': 'Comunidad Ciudadana', 'CREEMOS': 'Creemos'},
         '2025': {'LIBRE': 'Libre', 'UNIDAD': 'Unidad', 'AP': 'Alianza Popular', 'APB-SUMATE': 'APB Súmate',
                  'LYP-ADN': 'ADN', 'FP': 'Fuerza del Pueblo'}, '2025-2t': {'LIBRE': 'Libre'}}
# o arquivo do exterior usa outra sigla para alguns partidos
EXT = {'PPB-APB': 'PPB-CN', 'UN-CP': 'UN', 'PVB': 'PVB-IEP'}
DATAS = {1979: '01/07/1979', 1980: '29/06/1980', 1985: '14/07/1985', 1989: '07/05/1989', 1993: '06/06/1993',
         1997: '01/06/1997', 2002: '30/06/2002'}


def cands_atuais(slug):
    a = json.load(open(f'{OUT}/presidente/{slug}.json'))
    return {c['k']: c for c in a['cands']}, a['data']


def ponto(b):
    """ponto de um blob GeoPackage (cabeçalho GP + WKB)"""
    env = [0, 32, 48, 48, 64][(b[3] >> 1) & 7]
    w = b[8 + env:]
    e = '<' if w[0] == 1 else '>'
    x, y = struct.unpack(e + 'dd', w[5:21])
    return [round(x, 5), round(y, 5)]


def recintos(ano):
    c = sqlite3.connect(f'{R}/geo/{ano}/recintos.gpkg')
    return {f'{a}.{r}': ponto(g) for a, r, g in c.execute('select asiento, recinto, geom from recintos')}


PTS = {2020: recintos(2020), 2025: recintos(2025)}
ADM = pd.read_csv(f'{R}/resultados/datos/presidente/admin.csv')
BO = ADM[ADM.CodigoPais == 32]
NOMES = {}
for r in BO.drop_duplicates(['CodigoDepartamento', 'CodigoProvincia']).itertuples():
    NOMES[f'{r.CodigoDepartamento:02d}{r.CodigoProvincia:02d}'] = r.NombreProvincia.strip()
for r in BO.drop_duplicates(['CodigoDepartamento', 'CodigoProvincia', 'CodigoSeccion']).itertuples():
    NOMES[f'{r.CodigoDepartamento:02d}{r.CodigoProvincia:02d}{r.CodigoSeccion:02d}'] = r.NombreMunicipio.strip()


def linha(g, ks):
    """g: dict opcao -> votos; linha [inscritos, emitidos, brancos, nulos, cand...]"""
    return [int(g.get('INSCRITOS', 0)), int(g.get('EMITIDOS', 0)), int(g.get('BLANCOS', 0)), int(g.get('NULOS', 0))] + [int(g.get(k, 0)) for k in ks]


def gravar(slug, data, cands, grupos, ext, locais=None, rot=None):
    """grupos: {'n1'|'n2'|'n3': {id: {chave: votos}}}; chaves já traduzidas para as do site"""
    ks = [c['k'] for c in cands]
    arq = {'eleicao': slug, 'data': data, 'cands': cands}
    tot = defaultdict(int)
    for g in grupos['n1'].values():
        for k, v in g.items():
            tot[k] += v
    if ext:
        for k, v in ext.items():
            tot[k] += v
    arq['nac'] = linha(tot, ks)
    for n in ('n1', 'n2', 'n3'):
        arq[n] = {i: linha(g, ks) for i, g in sorted(grupos.get(n, {}).items())}
    arq['nomes'] = {i: NOMES.get(i) or rot.get(i, i) for n in ('n2', 'n3') for i in arq[n]}
    if ext:
        arq['ext'] = linha(ext, ks)
    if not arq['n2']:
        del arq['n2']
    os.makedirs(f'{OUT}/presidente', exist_ok=True)
    json.dump(arq, open(f'{OUT}/presidente/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    if locais:
        d = f'{OUT}/locais/{slug}'
        os.makedirs(d, exist_ok=True)
        for f in os.listdir(d):
            os.remove(f'{d}/{f}')
        com_pt = sem_pt = 0
        for n1, lv in sorted(locais.items()):
            l = {'cands': ks, 'lv': {}, 'nomes': {}, 'com': {}, 'pts': {}}
            for i, (nome, mun, g, pt) in sorted(lv.items()):
                l['lv'][i] = linha(g, ks)
                l['nomes'][i] = nome
                l['com'][i] = mun
                if pt:
                    l['pts'][i] = pt
                    com_pt += l['lv'][i][1]
                else:
                    sem_pt += l['lv'][i][1]
            json.dump(l, open(f'{d}/{n1}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
        print(f'  locais: {sum(len(v) for v in locais.values())}, votos com ponto {com_pt / (com_pt + sem_pt):.1%}')
    v = sum(arq['nac'][4:])
    print(slug, 'emitidos', arq['nac'][1], 'válidos', v, ' '.join(f"{c['s']} {x / v:.2%}" for c, x in zip(cands, arq['nac'][4:])))


def historico(ano):
    d = pd.read_parquet(f'{R}/resultados_historicos/{ano}/elecciones_generales_{ano}.parquet')
    d = d[d.conteo > 0] if ano == 2020 else d
    tot = d.groupby('opcion').conteo.sum()
    partidos = [o for o in tot.sort_values(ascending=False).index if o not in TOT and tot[o] > 0]
    if ano in C:
        m = C[ano]
        trad = {o: m.get(o, (o, o, o))[0] for o in partidos}
        cands = [dict(k=m.get(o, (o,))[0], n=m.get(o, (o, o))[1], s=m.get(o, (o, o, o))[2], **({'cor': m[o][3]} if o in m and len(m[o]) > 3 else {})) for o in partidos]
        data = DATAS[ano]
    else:
        atuais, data = cands_atuais(str(ano))
        trad = {o: ATUAL[ano].get(o, o) for o in partidos}
        falta = [o for o in partidos if trad[o] not in atuais]
        if falta:
            raise SystemExit(f'{ano}: sem candidato para {falta}')
        cands = [atuais[trad[o]] for o in partidos]
    d = d[d.opcion.isin(partidos) | d.opcion.isin(TOT)].copy()
    d['k'] = d.opcion.map(lambda o: trad.get(o, o))
    d['n1'] = d.departamento.map(lambda x: f'{int(x):02d}')
    grupos = {}
    niveis = [('n1', 'n1')]
    if 'provincia' in d:
        d['n2'] = d.provincia.map(lambda x: f'{int(x):04d}')
        niveis.append(('n2', 'n2'))
    if 'municipio' in d:
        d['n3'] = d.municipio.map(lambda x: f'{int(x):06d}')
        niveis.append(('n3', 'n3'))
    rot = {}
    if 'municipio_nombre' in d:
        rot = dict(zip(d.n3, d.municipio_nombre.str.title()))
    for n, col in niveis:
        g = d.groupby([col, 'k']).conteo.sum()
        grupos[n] = defaultdict(dict)
        for (i, k), v in g.items():
            grupos[n][i][k] = int(v)
    ext = None
    fe = f'{R}/resultados_historicos/{ano}/elecciones_generales_{ano}_exterior.parquet'
    if os.path.exists(fe):
        e = pd.read_parquet(fe)
        e['k'] = e.opcion.map(lambda o: trad.get(EXT.get(o, o), EXT.get(o, o)))
        ext = {k: int(v) for k, v in e.groupby('k').conteo.sum().items()}
    locais = None
    if ano in (2014, 2020):
        locais = defaultdict(dict)
        g = d.groupby(['n1', 'n3', 'recinto', 'recinto_nombre', 'k']).conteo.sum()
        acc = defaultdict(dict)
        for (n1, n3, rec, nome, k), v in g.items():
            acc[(n1, n3, int(rec), nome)][k] = int(v)
        for (n1, n3, rec, nome), gg in acc.items():
            chave = f'{rec // 100000}.{rec % 100000}'
            locais[n1][str(rec)] = (nome.strip().title(), n3, gg, PTS[2020].get(chave) or PTS[2025].get(chave))
    gravar(str(ano), data, cands, grupos, ext, locais, rot)


def atual(slug, pasta):
    p = pd.read_csv(f'{R}/resultados/datos/{pasta}/participacion.csv')
    v = pd.read_csv(f'{R}/resultados/datos/{pasta}/validos.csv')
    a = pd.read_csv(f'{R}/resultados/datos/{pasta}/admin.csv')
    atuais, data = cands_atuais(slug)
    tot = v.groupby('opcion').conteo.sum().sort_values(ascending=False)
    trad = {o: ATUAL[slug].get(o, o) for o in tot.index}
    falta = [o for o in tot.index if trad[o] not in atuais]
    if falta:
        raise SystemExit(f'{slug}: sem candidato para {falta}')
    cands = [atuais[trad[o]] for o in tot.index]
    a = a.set_index('CodigoMesa')
    vw = v.pivot_table(index='CodigoMesa', columns='opcion', values='conteo', aggfunc='sum').fillna(0).rename(columns=trad)
    m = p.set_index('CodigoMesa')[['InscritosHabilitados', 'VotoEmitido', 'VotoBlanco', 'TotalVotoNulo']].rename(
        columns={'InscritosHabilitados': 'INSCRITOS', 'VotoEmitido': 'EMITIDOS', 'VotoBlanco': 'BLANCOS', 'TotalVotoNulo': 'NULOS'})
    m = m.join(vw).join(a)
    ks = [c['k'] for c in cands]
    cols = ['INSCRITOS', 'EMITIDOS', 'BLANCOS', 'NULOS'] + ks
    ext = m[m.CodigoPais != 32][cols].sum().astype(int).to_dict()
    b = m[m.CodigoPais == 32].copy()
    b['n1'] = b.CodigoDepartamento.map(lambda x: f'{x:02d}')
    b['n2'] = b.n1 + b.CodigoProvincia.map(lambda x: f'{x:02d}')
    b['n3'] = b.n2 + b.CodigoSeccion.map(lambda x: f'{x:02d}')
    grupos = {n: {i: {k: int(x) for k, x in r.items()} for i, r in b.groupby(n)[cols].sum().iterrows()} for n in ('n1', 'n2', 'n3')}
    locais = defaultdict(dict)
    b['rec'] = b.CodigoLocalidad.astype(str) + '.' + b.CodigoRecinto.astype(str)
    nomes = b.groupby('rec').NombreRecinto.first()
    for (n1, n3, rec), r in b.groupby(['n1', 'n3', 'rec'])[cols].sum().iterrows():
        locais[n1][rec.replace('.', '-')] = (str(nomes[rec]).strip(), n3, {k: int(x) for k, x in r.items()}, PTS[2025].get(rec) or PTS[2020].get(rec))
    gravar(slug, data, cands, grupos, ext, locais)


for ano in (1979, 1980, 1985, 1989, 1993, 1997, 2002, 2005, 2009, 2014, 2020):
    historico(ano)
atual('2025', 'presidente')
atual('2025-2t', 'segunda_vuelta/presidente')
