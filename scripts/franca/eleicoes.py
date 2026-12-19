#!/usr/bin/env python3
"""
França (ADR 0054): legislativas e europeias por comuna e, em todas as eleições (presidenciais também), por bureau de vote.

Fonte: "Données des élections agrégées" (data.gouv.fr, Ministère de l'Intérieur), general_results.parquet e
candidats_results.parquet, por bureau. Grava:
- public/data/fr/legislativas/leg-{ano}[-2t].json e public/data/fr/europeias/eur-{ano}.json (formato de simples.ts:
  [inscritos, votantes, brancos, nulos, votos...] por comuna n3 e departamento n1). Legislativas: votos somados por
  nuance (cada circunscrição tem os seus candidatos); europeias: por lista nacional (1999, 2019, 2024) ou por nuance
  (2004–2014, listas por circunscrição regional);
- public/data/fr/locais/{eleicao}/{dep}.json (formato ArquivoLocais, só "bai"): o resultado de cada bureau de vote cujo
  código existe nos contornos do REU (Etalab), nas eleições em que isso cobre a maior parte dos votantes;
- /tmp/fr-bv.json: quais eleições têm bureaux e quanto se casou.
Uso: python3 scripts/franca/eleicoes.py GENERAL.parquet CANDIDATOS.parquet IDS_CONTORNOS.txt
"""
import collections, json, os, re, sys
import pandas as pd

GERAL, CANDS, IDS = sys.argv[1:4]
ULTRAMAR = {'971': 'ZA', '972': 'ZB', '973': 'ZC', '974': 'ZD', '976': 'ZM', '988': 'ZN', '987': 'ZP', '975': 'ZS', '986': 'ZW', '977': 'ZX', '978': 'ZX'}
DATAS = {
    '2002_pres_t1': '21/04/2002', '2002_pres_t2': '05/05/2002', '2007_pres_t1': '22/04/2007', '2007_pres_t2': '06/05/2007',
    '2012_pres_t1': '22/04/2012', '2012_pres_t2': '06/05/2012', '2017_pres_t1': '23/04/2017', '2017_pres_t2': '07/05/2017',
    '2022_pres_t1': '10/04/2022', '2022_pres_t2': '24/04/2022',
    '2002_legi_t1': '09/06/2002', '2002_legi_t2': '16/06/2002', '2007_legi_t1': '10/06/2007', '2007_legi_t2': '17/06/2007',
    '2012_legi_t1': '10/06/2012', '2012_legi_t2': '17/06/2012', '2017_legi_t1': '11/06/2017', '2017_legi_t2': '18/06/2017',
    '2022_legi_t1': '12/06/2022', '2022_legi_t2': '19/06/2022', '2024_legi_t1': '30/06/2024', '2024_legi_t2': '07/07/2024',
    '1999_euro_t1': '13/06/1999', '2004_euro_t1': '13/06/2004', '2009_euro_t1': '07/06/2009', '2014_euro_t1': '25/05/2014',
    '2019_euro_t1': '26/05/2019', '2024_euro_t1': '09/06/2024',
}
# nuances do Ministério (legislativas e listas das europeias): nome e cor
N = {
    'EXG': ('Extrema esquerda', '#8b0000'), 'LEXG': ('Extrema esquerda', '#8b0000'), 'LO': ('Lutte ouvrière', '#7b1fa2'),
    'FI': ('La France insoumise', '#c9462c'), 'LFI': ('La France insoumise', '#c9462c'), 'FG': ('Front de gauche', '#c9462c'),
    'LFG': ('Front de gauche', '#c9462c'), 'COM': ('PCF', '#d10000'), 'LCOM': ('PCF', '#d10000'), 'PC': ('PCF', '#d10000'),
    'SOC': ('Parti socialiste', '#f06292'), 'LSOC': ('Parti socialiste', '#f06292'), 'PS': ('Parti socialiste', '#f06292'),
    'UG': ('Union de la gauche', '#e4475b'), 'LUG': ('Union de la gauche', '#e4475b'), 'NUP': ('NUPES', '#e4475b'), 'LUGE': ('Union de la gauche', '#e4475b'),
    'RDG': ('Parti radical de gauche', '#ec407a'), 'PRG': ('Parti radical de gauche', '#ec407a'), 'GEN': ('Génération.s', '#ad1457'),
    'VEC': ('Écologistes', '#3aa357'), 'LVEC': ('Écologistes', '#3aa357'), 'VER': ('Verts', '#3aa357'), 'LVE': ('Europe Écologie', '#3aa357'),
    'ECO': ('Écologistes (outros)', '#7cb342'), 'LECO': ('Écologistes (outros)', '#7cb342'),
    'DVG': ('Divers gauche', '#f48fb1'), 'LDVG': ('Divers gauche', '#f48fb1'), 'REG': ('Regionalistas', '#8d6e63'), 'LREG': ('Regionalistas', '#8d6e63'),
    'DIV': ('Divers', '#9e9e9e'), 'LDIV': ('Divers', '#9e9e9e'), 'AUT': ('Outros', '#9e9e9e'),
    'REN': ('Renaissance', '#ffd600'), 'ENS': ('Ensemble', '#ffd600'), 'LENS': ('Ensemble', '#ffd600'), 'REM': ('La République en marche', '#ffd600'),
    'LREM': ('La République en marche', '#ffd600'), 'LMAJ': ('Majorité présidentielle', '#ffd600'), 'MAJ': ('Majorité présidentielle', '#ffd600'),
    'MDM': ('MoDem', '#ff8f00'), 'MODM': ('MoDem', '#ff8f00'), 'LMDM': ('MoDem', '#ff8f00'), 'UDF': ('UDF', '#ff8f00'), 'LUDF': ('UDF', '#ff8f00'),
    'CEN': ('Centro', '#ffb74d'), 'LCMD': ('Centro', '#ffb74d'), 'NCE': ('Nouveau Centre', '#ffb74d'), 'HOR': ('Horizons', '#26c6da'),
    'UDI': ('UDI', '#4fc3f7'), 'LUDI': ('UDI', '#4fc3f7'), 'DVC': ('Divers centre', '#ffcc80'), 'LDVC': ('Divers centre', '#ffcc80'),
    'ALLI': ('Alliance centriste', '#ffcc80'), 'PRV': ('Parti radical', '#ffcc80'),
    'LR': ('Les Républicains', '#2b6fd1'), 'LLR': ('Les Républicains', '#2b6fd1'), 'UMP': ('UMP', '#2b6fd1'), 'LUMP': ('UMP', '#2b6fd1'),
    'RPR': ('RPR', '#2b6fd1'), 'LRPR': ('RPR', '#2b6fd1'), 'UDC': ('Union des démocrates et du centre', '#5c8fd6'), 'LUD': ('Union de la droite', '#2b6fd1'),
    'DVD': ('Divers droite', '#90caf9'), 'LDVD': ('Divers droite', '#90caf9'), 'DSV': ('Droite souverainiste', '#5b8db8'), 'DLF': ('Debout la France', '#5b8db8'),
    'LDLF': ('Debout la France', '#5b8db8'), 'MPF': ('MPF', '#283593'), 'LMPF': ('MPF', '#283593'), 'CPNT': ('CPNT', '#6d4c41'), 'LCPNT': ('CPNT', '#6d4c41'),
    'RN': ('Rassemblement national', '#0d2c6b'), 'LRN': ('Rassemblement national', '#0d2c6b'), 'FN': ('Front national', '#0d2c6b'), 'LFN': ('Front national', '#0d2c6b'),
    'UXD': ('Union de l\'extrême droite', '#1a237e'), 'UDR': ('Union des droites pour la République', '#1a237e'), 'REC': ('Reconquête', '#3a3a3a'),
    'LREC': ('Reconquête', '#3a3a3a'), 'EXD': ('Extrema direita', '#37474f'), 'LEXD': ('Extrema direita', '#37474f'), 'MNR': ('MNR', '#37474f'),
}
N.update({
    'UDFD': ('UDF-MoDem', '#ff8f00'), 'PREP': ('Pôle républicain', '#ad1457'), 'DXG': ('Divers extrême gauche', '#b71c1c'),
    'LCR': ('LCR', '#8b0000'), 'DL': ('Démocratie libérale', '#1565c0'), 'RPF': ('RPF', '#283593'), 'LPS': ('Parti socialiste', '#f06292'),
    'LDD': ('Divers droite', '#90caf9'), 'LPC': ('PCF', '#d10000'), 'LDV': ('Divers', '#9e9e9e'), 'LXG': ('Extrema esquerda', '#8b0000'),
    'LCP': ('CPNT', '#6d4c41'), 'LDG': ('Divers gauche', '#f48fb1'), 'LEC': ('Écologistes (outros)', '#7cb342'), 'LXD': ('Extrema direita', '#37474f'),
    'LCOP': ('Front de gauche (PCF-PG)', '#c9462c'), 'LAUT': ('Outras listas', '#9e9e9e'), 'LUC': ('UDI-MoDem', '#ffb74d'),
})
# europeias: listas de cada ano (nome com quem a encabeçou, cor)
LISTAS = {
    1999: {'GAU': ('PS-PRG-MDC (Hollande)', '#f06292'), 'DVD': ('RPF (Pasqua-Villiers)', '#283593'), 'DTE': ('RPR-DL (Sarkozy)', '#2b6fd1'),
           'VEC': ('Les Verts (Cohn-Bendit)', '#3aa357'), 'UDF': ('UDF (Bayrou)', '#ff8f00'), 'CPNT': ('CPNT (Saint-Josse)', '#6d4c41'),
           'COM': ('PCF (Hue)', '#d10000'), 'FRN': ('Front national (Le Pen)', '#0d2c6b'), 'EXG': ('LO-LCR (Laguiller-Krivine)', '#8b0000'),
           'MNA': ('MNR (Mégret)', '#37474f')},
    2009: {'LMAJ': ('UMP-Nouveau Centre', '#2b6fd1'), 'LCMD': ('MoDem', '#ff8f00'), 'LVEC': ('Europe Écologie', '#3aa357')},
    2014: {'LUG': ('PS-PRG', '#f06292')},
    2019: {'PRENEZ LE POUVOIR': ('Rassemblement national (Bardella)', '#0d2c6b'), 'RENAISSANCE': ('Renaissance (Loiseau)', '#ffd600'),
           'EUROPE ÉCOLOGIE': ('EELV (Jadot)', '#3aa357'), 'UNION DROITE-CENTRE': ('LR (Bellamy)', '#2b6fd1'),
           'LA FRANCE INSOUMISE': ('La France insoumise (Aubry)', '#c9462c'), "ENVIE D'EUROPE": ('PS-Place publique (Glucksmann)', '#f06292'),
           'DEBOUT LA FRANCE': ('Debout la France (Dupont-Aignan)', '#5b8db8'), 'LISTE CITOYENNE': ('Génération.s (Hamon)', '#ad1457'),
           'LES EUROPÉENS': ('UDI (Lagarde)', '#4fc3f7'), "POUR L'EUROPE DES GENS": ('PCF (Brossat)', '#d10000'),
           'PARTI ANIMALISTE': ('Parti animaliste', '#8bc34a'), 'URGENCE ÉCOLOGIE': ('Urgence écologie', '#7cb342'),
           'ENSEMBLE POUR LE FREXIT': ('UPR (Asselineau)', '#00838f'), 'LUTTE OUVRIÈRE': ('Lutte ouvrière (Arthaud)', '#7b1fa2'),
           'ENSEMBLE PATRIOTES': ('Les Patriotes (Philippot)', '#37474f'), 'ALLIANCE JAUNE': ('Alliance jaune', '#fbc02d')},
    2024: {'LA FRANCE REVIENT': ('Rassemblement national (Bardella)', '#0d2c6b'), "BESOIN D'EUROPE": ('Ensemble (Hayer)', '#ffd600'),
           'REVEIL EUR': ('PS-Place publique (Glucksmann)', '#f06292'), 'LFI - UP': ('La France insoumise (Aubry)', '#c9462c'),
           'LA DROITE POUR FAIRE ENTENDRE LA VOIX DE LA FRANCE EN EUROPE': ('LR (Bellamy)', '#2b6fd1'),
           'EUROPE ÉCOLOGIE': ('Les Écologistes (Toussaint)', '#3aa357'),
           'LA FRANCE FIERE, MENEE PAR MARION MARECHAL ET SOUTENUE PAR ÉRIC ZEMMOUR': ('Reconquête (Maréchal)', '#3a3a3a'),
           'GAUCHE UNIE': ('PCF (Deffontaines)', '#d10000'), 'AR': ('Alliance rurale (Lassalle)', '#8d6e63'),
           'PARTI ANIMALISTE': ('Parti animaliste', '#8bc34a'), 'EAC': ('Écologie au centre', '#7cb342'),
           'LISTE ASSELINEAU-FREXIT': ('UPR (Asselineau)', '#00838f'), "L'EUROPE CA SUFFIT !": ('Les Patriotes (Philippot)', '#37474f'),
           'LUTTE OUVRIERE': ('Lutte ouvrière (Arthaud)', '#7b1fa2'), 'ECOLOGIE POSITIVE': ('Écologie positive', '#9ccc65')},
}
ELEICOES = sorted(DATAS)


def uid_com(dep, com):
    return dep + com if dep[:1] == 'Z' else com


def uid_contorno(code_commune):
    return (ULTRAMAR.get(code_commune[:3], '') + code_commune) if code_commune[:2] in ('97', '98') else code_commune


def slug_de(e):
    ano, tipo, t = e.split('_')
    if tipo == 'pres': return ano + ('-2t' if t == 't2' else '')
    if tipo == 'legi': return f'leg-{ano}' + ('-2t' if t == 't2' else '')
    return f'eur-{ano}'


ids_contorno = set(l.strip() for l in open(IDS) if l.strip())
print('contornos:', len(ids_contorno), flush=True)
g = pd.read_parquet(GERAL, columns=['id_election', 'code_departement', 'code_commune', 'libelle_commune', 'code_bv', 'inscrits', 'votants', 'blancs', 'nuls'])
g = g[g.id_election.isin(ELEICOES)]
c = pd.read_parquet(CANDS, columns=['id_election', 'code_departement', 'code_commune', 'code_bv', 'voix', 'nuance', 'nom', 'prenom', 'libelle_abrege_liste'])
c = c[c.id_election.isin(ELEICOES)]
for df in (g, c):
    df['code_departement'] = df['code_departement'].astype(str)
    df['code_commune'] = df['code_commune'].astype(str)
    df['code_bv'] = df['code_bv'].astype(str).str.zfill(4)
    df['com'] = [uid_com(d, x) for d, x in zip(df.code_departement, df.code_commune)]
    df['bv'] = df['com'] + '_' + df['code_bv']
pres = {e: json.load(open(f'public/data/fr/presidente/{slug_de(e)}.json')) for e in ELEICOES if '_pres_' in e}
resumo = {}
for e in ELEICOES:
    ge = g[g.id_election == e]; ce = c[c.id_election == e]
    tipo = e.split('_')[1]; slug = slug_de(e)
    num = lambda s: pd.to_numeric(s, errors='coerce').fillna(0).astype('int64')
    ge = ge.assign(inscrits=num(ge.inscrits), votants=num(ge.votants), blancs=num(ge.blancs), nuls=num(ge.nuls))
    if tipo == 'pres':
        # candidatos e ordem iguais aos do arquivo por comuna que o site já tem
        arq = pres[e]
        nomes_c = [x['n'] for x in arq['cands']]
        ce = ce.assign(chave=(ce.prenom.fillna('').str.title() + ' ' + ce.nom.fillna('').str.title()).str.strip())
        tot = ce.groupby('chave').voix.sum().sort_values(ascending=False)
        # a ordem do arquivo por comuna é a dos votos nacionais: casa um a um
        mapa = dict(zip(tot.index, [x['k'] for x in arq['cands']]))
        ce['k'] = ce.chave.map(mapa)
        lista = arq['cands']
    else:
        lista_nomes = ce.libelle_abrege_liste.dropna().unique()
        por_lista = tipo == 'euro' and 0 < len(lista_nomes) <= 60
        if por_lista:
            ce = ce.assign(k=ce.libelle_abrege_liste.fillna('?').str.strip())
            nuance_de = ce.groupby('k').nuance.agg(lambda s: s.dropna().mode().iat[0] if s.notna().any() else '').to_dict()
        else:
            ce = ce.assign(k=ce.nuance.fillna('DIV').str.strip().str.upper())
        tot = ce.groupby('k').voix.sum().sort_values(ascending=False)
        val = tot.sum()
        fica = [k for k, v in tot.items() if v / val >= 0.003][:20]
        ce['k'] = ce.k.where(ce.k.isin(fica), 'AUTRES')
        ordem = fica + (['AUTRES'] if (ce.k == 'AUTRES').any() else [])
        lista = []
        for k in ordem:
            if k == 'AUTRES': lista.append({'k': 'AUTRES', 'n': 'Outras listas' if por_lista else 'Outros', 's': '', 'cor': '#9e9e9e'}); continue
            nu = (nuance_de.get(k, '') if por_lista else k) or ''
            nome, cor = N.get(nu.upper(), (nu or k, None))
            ano = int(e[:4])
            if tipo == 'euro' and k.upper() in LISTAS.get(ano, {}):
                nome, cor = LISTAS[ano][k.upper()]
                ent = {'k': k, 'n': nome, 's': nu or k}
            else:
                ent = {'k': k, 'n': k.title() if por_lista else nome, 's': nu if por_lista else k}
            if cor: ent['cor'] = cor
            lista.append(ent)
    ks = [x['k'] for x in lista]
    # votos por bureau e candidato
    pv = ce.pivot_table(index='bv', columns='k', values='voix', aggfunc='sum', fill_value=0).reindex(columns=ks, fill_value=0)
    gb = ge.groupby('bv').agg(com=('com', 'first'), dep=('code_departement', 'first'), nome=('libelle_commune', 'first'),
                             inscrits=('inscrits', 'sum'), votants=('votants', 'sum'), blancs=('blancs', 'sum'), nuls=('nuls', 'sum'))
    t = gb.join(pv, how='left').fillna(0)
    cols = ['inscrits', 'votants', 'blancs', 'nuls'] + ks
    t[cols] = t[cols].astype('int64')
    if tipo != 'pres':
        n3 = t.groupby('com')[cols].sum()
        n1 = t.groupby('dep')[cols].sum()
        nac = n1.sum()
        nomes = t.groupby('com').nome.first().to_dict()
        pasta = 'legislativas' if tipo == 'legi' else 'europeias'
        os.makedirs(f'public/data/fr/{pasta}', exist_ok=True)
        out = {'eleicao': slug, 'data': DATAS[e], 'cands': lista, 'nac': [int(x) for x in nac.tolist()],
               'n1': {k: [int(x) for x in v] for k, v in zip(n1.index, n1.values.tolist())},
               'n3': {k: [int(x) for x in v] for k, v in zip(n3.index, n3.values.tolist())}, 'nomes': nomes}
        json.dump(out, open(f'public/data/fr/{pasta}/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
        v = nac[ks].sum()
        print(slug, len(n3), 'comunas;', ', '.join(f"{x['n']} {nac[x['k']] / v:.1%}" for x in lista[:5]), flush=True)
    # bureaux que existem nos contornos
    casa = t.index.isin(list(ids_contorno))
    frac = float(t.votants[casa].sum() / max(1, t.votants.sum()))
    resumo[slug] = {'bureaux': int(len(t)), 'casados': int(casa.sum()), 'votantes': round(frac, 4)}
    print(slug, 'bureaux', resumo[slug], flush=True)
    if frac >= 0.8:
        tb = t[casa]
        for dep, x in tb.groupby('dep'):
            os.makedirs(f'public/data/fr/locais/{slug}', exist_ok=True)
            json.dump({'cands': ks, 'lv': {}, 'nomes': {}, 'com': {}, 'pts': {},
                       'bai': {k: [int(y) for y in v] for k, v in zip(x.index, x[cols].values.tolist())}},
                      open(f'public/data/fr/locais/{slug}/{dep}.json', 'w'), separators=(',', ':'))
json.dump(resumo, open('/tmp/fr-bv.json', 'w'), indent=1)
# eleições com bureaux no site (src/lib/franca.ts)
json.dump(sorted(k for k, v in resumo.items() if v['votantes'] >= 0.8), open('src/lib/franca-bureaux.json', 'w'))
