#!/usr/bin/env python3
"""
França, eleição presidencial 2002–2022 (ADR 0046) → public/data/fr/presidente/{ano}[-2t].json, no formato de
src/lib/simples.ts: nac/n1/n3 = [inscritos, votantes, brancos, nulos, votos de cada candidato...].

Fonte: "Données des élections agrégées" (data.gouv.fr, arquivos do Ministère de l'Intérieur), por bureau de vote,
somados por comuna (n3) e departamento (n1). Ids:
- departamento: o código de 2 caracteres do Ministério ("01"…"95", "2A", "2B"; ultramar "ZA" Guadeloupe … "ZZ" exterior);
- comuna: o código INSEE na metrópole ("2A004"); no ultramar, o departamento na frente ("ZA97101"), para o id da comuna
  começar pelo do departamento. Os brancos só são separados dos nulos desde 2017; antes, "blancs" traz os dois juntos.
Uso: python3 scripts/franca/montar.py PASTA_FR_FONTES
"""
import collections, csv, gzip, io, json, os, sys

FONTES = sys.argv[1]
SAIDA = 'public/data/fr/presidente'
os.makedirs(SAIDA, exist_ok=True)
DATAS = {2002: ('21/04/2002', '05/05/2002'), 2007: ('22/04/2007', '06/05/2007'), 2012: ('22/04/2012', '06/05/2012'),
         2017: ('23/04/2017', '07/05/2017'), 2022: ('10/04/2022', '24/04/2022')}
# partido de cada candidato (sigla da época) e cor
PARTIDO = {
    2022: {'MACRON': 'LREM', 'LE PEN': 'RN', 'MÉLENCHON': 'LFI', 'MELENCHON': 'LFI', 'ZEMMOUR': 'REC', 'PÉCRESSE': 'LR', 'PECRESSE': 'LR', 'JADOT': 'EELV',
           'LASSALLE': 'RES', 'ROUSSEL': 'PCF', 'DUPONT-AIGNAN': 'DLF', 'HIDALGO': 'PS', 'POUTOU': 'NPA', 'ARTHAUD': 'LO'},
    2017: {'MACRON': 'EM', 'LE PEN': 'FN', 'FILLON': 'LR', 'MÉLENCHON': 'LFI', 'MELENCHON': 'LFI', 'HAMON': 'PS', 'DUPONT-AIGNAN': 'DLF',
           'LASSALLE': 'RES', 'POUTOU': 'NPA', 'ASSELINEAU': 'UPR', 'ARTHAUD': 'LO', 'CHEMINADE': 'S&P'},
    2012: {'HOLLANDE': 'PS', 'SARKOZY': 'UMP', 'LE PEN': 'FN', 'MÉLENCHON': 'FG', 'MELENCHON': 'FG', 'BAYROU': 'MoDem', 'JOLY': 'EELV',
           'DUPONT-AIGNAN': 'DLR', 'POUTOU': 'NPA', 'ARTHAUD': 'LO', 'CHEMINADE': 'S&P'},
    2007: {'SARKOZY': 'UMP', 'ROYAL': 'PS', 'BAYROU': 'UDF', 'LE PEN': 'FN', 'BESANCENOT': 'LCR', 'DE VILLIERS': 'MPF', 'VILLIERS': 'MPF',
           'BUFFET': 'PCF', 'VOYNET': 'Verts', 'LAGUILLER': 'LO', 'BOVÉ': 'Alter', 'BOVE': 'Alter', 'NIHOUS': 'CPNT', 'SCHIVARDI': 'PT'},
    2002: {'CHIRAC': 'RPR', 'LE PEN': 'FN', 'JOSPIN': 'PS', 'BAYROU': 'UDF', 'LAGUILLER': 'LO', 'CHEVENEMENT': 'MDC', 'CHEVÈNEMENT': 'MDC',
           'MAMERE': 'Verts', 'MAMÈRE': 'Verts', 'BESANCENOT': 'LCR', 'SAINT-JOSSE': 'CPNT', 'MADELIN': 'DL', 'HUE': 'PCF', 'MEGRET': 'MNR',
           'MÉGRET': 'MNR', 'TAUBIRA': 'PRG', 'LEPAGE': 'Cap21', 'BOUTIN': 'FRS', 'GLUCKSTEIN': 'PT'},
}
COR = {'LREM': '#ffd600', 'EM': '#ffd600', 'RN': '#0d2c6b', 'FN': '#0d2c6b', 'LFI': '#c9462c', 'FG': '#c9462c', 'REC': '#3a3a3a',
       'LR': '#2b6fd1', 'UMP': '#2b6fd1', 'RPR': '#2b6fd1', 'EELV': '#3aa357', 'Verts': '#3aa357', 'RES': '#8d6e63', 'PCF': '#d10000',
       'DLF': '#5b8db8', 'DLR': '#5b8db8', 'PS': '#f06292', 'NPA': '#8b0000', 'LCR': '#8b0000', 'LO': '#7b1fa2', 'UPR': '#00838f',
       'S&P': '#9e9d24', 'MoDem': '#ff8f00', 'UDF': '#ff8f00', 'MPF': '#283593', 'Alter': '#558b2f', 'CPNT': '#6d4c41', 'PT': '#b71c1c',
       'MDC': '#ad1457', 'DL': '#1565c0', 'MNR': '#37474f', 'PRG': '#ec407a', 'Cap21': '#26a69a', 'FRS': '#5c6bc0'}
# ultramar: código INSEE (3 dígitos) → departamento do Ministério
ULTRAMAR = {'971': 'ZA', '972': 'ZB', '973': 'ZC', '974': 'ZD', '976': 'ZM', '988': 'ZN', '987': 'ZP', '975': 'ZS', '986': 'ZW', '977': 'ZX', '978': 'ZX'}


def uid(dep, com):
    return com if dep[:1] != 'Z' else dep + com


def ler(nome):
    with gzip.open(os.path.join(FONTES, nome), 'rt', encoding='utf-8') as f:
        yield from csv.DictReader(f, delimiter=';')


num = lambda x: int(float(x or 0))
geral = collections.defaultdict(lambda: collections.defaultdict(lambda: [0, 0, 0, 0]))
nomes, nomes_dep = {}, {}
for r in ler('pres-geral.csv.gz'):
    e = r['id_election']; d = r['code_departement']
    k = uid(d, r['code_commune'])
    x = geral[e][k]
    x[0] += num(r['inscrits']); x[1] += num(r['votants']); x[2] += num(r['blancs']); x[3] += num(r['nuls'])
    nomes[k] = r['libelle_commune']; nomes_dep[d] = r['libelle_departement']
votos = collections.defaultdict(lambda: collections.defaultdict(collections.Counter))
cands = collections.defaultdict(dict)
for r in ler('pres-candidatos.csv.gz'):
    e = r['id_election']
    c = (r['nom'].strip(), r['prenom'].strip())
    votos[e][uid(r['code_departement'], r['code_commune'])][c] += num(r['voix'])
    cands[e][c] = 1
for e in sorted(geral):
    ano = int(e[:4]); t2 = e.endswith('t2')
    tot = collections.Counter()
    for u in votos[e].values(): tot.update(u)
    ordem = [c for c, _ in tot.most_common()]
    lista = []
    for nom, pre in ordem:
        sobren = nom.title().replace('Le Pen', 'Le Pen').replace('De Villiers', 'de Villiers')
        p = next((v for k, v in PARTIDO[ano].items() if nom.upper() == k or nom.upper().endswith(' ' + k)), '')
        lista.append({'k': p or sobren, 'n': f'{pre.title()} {sobren}'.strip(), 's': p, **({'cor': COR[p]} if p in COR else {})})
    n3 = {}
    n1 = collections.defaultdict(lambda: [0] * (4 + len(ordem)))
    for k, g in geral[e].items():
        lin = list(g) + [votos[e][k].get(c, 0) for c in ordem]
        n3[k] = lin
        d = k[:2]
        for i, x in enumerate(lin): n1[d][i] += x
    nac = [sum(l[i] for l in n1.values()) for i in range(4 + len(ordem))]
    slug = f'{ano}-2t' if t2 else str(ano)
    out = {'eleicao': slug, 'data': DATAS[ano][1 if t2 else 0], 'cands': lista, 'nac': nac, 'n1': dict(n1), 'n3': n3,
           'nomes': {k: nomes[k] for k in n3}}
    json.dump(out, open(f'{SAIDA}/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    val = sum(nac[4:])
    print(slug, len(n3), 'comunas;', ', '.join(f"{c['n']} {nac[4 + i] / val:.2%}" for i, c in enumerate(lista[:4])))
json.dump(nomes_dep, open('/tmp/fr-deps.json', 'w'), ensure_ascii=False)
