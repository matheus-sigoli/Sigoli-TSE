#!/usr/bin/env python3
"""
Portugal: presidenciais (1976–2026) e legislativas (1975–2025) por círculo, concelho e freguesia (ADR 0034).

Fonte: planilhas do escrutínio provisório da Secretaria-Geral do MAI (Administração Eleitoral), baixadas pelo fluxo
.github/workflows/portugal-fontes.yml para o ramo portugal-fontes. Freguesias e concelhos na divisão da CAOP 2024
(3.092 freguesias, a das eleições de 2013 a 2025) e da CAOP 2024.1 (3.259, a das presidenciais de 2026). Nas eleições
anteriores a 2013 cada freguesia antiga vai para a freguesia (ou união de freguesias) atual que a contém, pelo nome.

Uso: python3 scripts/portugal/montar.py FONTES_DIR CAOP2024.json CAOP2024_1.json
Saída: public/data/pt/{pr,ar}/{slug}.json
"""
import io
import collections, difflib, json, os, re, sys, unicodedata
sys.path.insert(0, os.path.dirname(__file__))
from ler import ler

ELEICOES = [
    # slug, tipo, arquivo, data, caop
    ('2026-2v', 'pr', 'pr/PR_2026_2.xlsx', '08/02/2026', '2024_1'), ('2026', 'pr', 'pr/PR_2026_1.xlsx', '18/01/2026', '2024_1'),
    ('2021', 'pr', 'pr/PR_2021.xlsx', '24/01/2021', '2024'), ('2016', 'pr', 'pr/PR_2016.xls', '24/01/2016', '2024'),
    ('2011', 'pr', 'pr/PR_2011.xls', '23/01/2011', '2024'), ('2006', 'pr', 'pr/PR_2006.xlsx', '22/01/2006', '2024'),
    ('2001', 'pr', 'pr/PR_2001.xlsx', '14/01/2001', '2024'), ('1996', 'pr', 'pr/PR_1996.xlsx', '14/01/1996', '2024'),
    ('1991', 'pr', 'pr/PR_1991.xlsx', '13/01/1991', '2024'), ('1986-2v', 'pr', 'pr/PR_1986_2.xlsx', '16/02/1986', '2024'),
    ('1986', 'pr', 'pr/PR_1986_1.xlsx', '26/01/1986', '2024'), ('1980', 'pr', 'pr/PR_1980.xlsx', '07/12/1980', '2024'),
    ('1976', 'pr', 'pr/PR_1976.xlsx', '27/06/1976', '2024'),
    ('2025', 'ar', 'ar/AR_2025.xlsx', '18/05/2025', '2024'), ('2024', 'ar', 'ar/AR_2024.xlsx', '10/03/2024', '2024'),
    ('2022', 'ar', 'ar/AR_2022.xlsx', '30/01/2022', '2024'), ('2019', 'ar', 'ar/AR_2019.xlsx', '06/10/2019', '2024'),
    ('2015', 'ar', 'ar/AR_2015.xls', '04/10/2015', '2024'), ('2011', 'ar', 'ar/AR_2011.xls', '05/06/2011', '2024'),
    ('2009', 'ar', 'ar/AR_2009.xls', '27/09/2009', '2024'), ('2005', 'ar', 'ar/AR_2005.xls', '20/02/2005', '2024'),
    ('2002', 'ar', 'ar/AR_2002.xls', '17/03/2002', '2024'), ('1999', 'ar', 'ar/AR_1999.xls', '10/10/1999', '2024'),
    ('1995', 'ar', 'ar/AR_1995.xls', '01/10/1995', '2024'), ('1991', 'ar', 'ar/AR_1991.xls', '06/10/1991', '2024'),
    ('1987', 'ar', 'ar/AR_1987.xls', '19/07/1987', '2024'), ('1985', 'ar', 'ar/AR_1985.xls', '06/10/1985', '2024'),
    ('1983', 'ar', 'ar/AR_1983.xls', '25/04/1983', '2024'), ('1980', 'ar', 'ar/AR_1980.xls', '05/10/1980', '2024'),
    ('1979', 'ar', 'ar/AR_1979.xls', '02/12/1979', '2024'), ('1976', 'ar', 'ar/AR_1976.xls', '25/04/1976', '2024'),
    ('1975', 'ar', 'ar/AC_1975.xls', '25/04/1975', '2024'),
]
# concelhos criados depois de 1975: o antigo continha a área do novo
SUCESSORES = {'1107': ['1116'], '1314': ['1318'], '0308': ['0314'], '0304': ['0314'], '1305': ['0314'], '1110': ['1115']}
# códigos antigos das ilhas (distritos de Angra, Horta, Ponta Delgada e Funchal) -> círculos atuais
CIRC_ANTIGO = {'19': '40', '20': '40', '21': '40', '22': '30'}


def norm(s):
    s = unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().upper()
    s = re.sub(r'\(.*?\)', ' ', s)
    s = re.sub(r'[^A-Z0-9 ]+', ' ', s)
    rep = {'S': 'SAO', 'STA': 'SANTA', 'STO': 'SANTO', 'N': 'NOSSA', 'SRA': 'SENHORA', 'SR': 'SENHOR', 'STª': 'SANTA'}
    ts = [rep.get(t, t) for t in s.split() if t not in ('DE', 'DA', 'DO', 'DAS', 'DOS', 'E', 'A', 'O')]
    return ' '.join(ts)


def toks(s):
    s = unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().upper()
    s = re.sub(r'^UNIAO DAS FREGUESIAS D[EAO]S? ', '', s)
    rep = {'S': 'SAO', 'STA': 'SANTA', 'STO': 'SANTO', 'SRA': 'SENHORA', 'SR': 'SENHOR'}
    return [rep.get(t, t) for t in re.sub(r'[^A-Z0-9 ]+', ' ', s).split() if t not in ('DE', 'DA', 'DO', 'DAS', 'DOS', 'E', 'A', 'O', 'N')]


def partes_uniao(nome):
    """'União das freguesias de A, B e C' ou 'A, B e C' -> [nome inteiro, A, B, C]"""
    m = re.match(r'uni[aã]o das freguesias d[eao]s? (.*)', nome, re.I)
    corpo = m.group(1) if m else nome
    partes = [p.strip() for p in re.split(r',| e (?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ])', corpo) if p.strip()]
    return [corpo] + (partes if len(partes) > 1 else [])


def circ(cod2):
    c = int(cod2)
    if 31 <= c <= 32 or cod2 == '30': return '30'
    if 41 <= c <= 49 or cod2 == '40': return '40'
    return CIRC_ANTIGO.get(cod2, cod2)


# ---------------------------------------------------------------- partidos / candidatos
NOMES = {'PS': 'Partido Socialista', 'PSD': 'Partido Social Democrata', 'CDS': 'CDS – Partido Popular', 'CDU': 'CDU (PCP-PEV)',
         'BE': 'Bloco de Esquerda', 'CH': 'Chega', 'IL': 'Iniciativa Liberal', 'L': 'Livre', 'PAN': 'Pessoas–Animais–Natureza',
         'PRD': 'Partido Renovador Democrático', 'UDP': 'União Democrática Popular', 'MDP/CDE': 'MDP/CDE', 'PPM': 'Partido Popular Monárquico',
         'PCTP/MRPP': 'PCTP/MRPP', 'ADN': 'Alternativa Democrática Nacional', 'JPP': 'Juntos pelo Povo', 'R.I.R.': 'Reagir Incluir Reciclar',
         'MPT': 'Partido da Terra', 'NC': 'Nós, Cidadãos!', 'PNR': 'Partido Nacional Renovador', 'A': 'Aliança', 'VP': 'Volt Portugal',
         'E': 'Ergue-te', 'PSN': 'Partido de Solidariedade Nacional', 'POUS': 'POUS', 'PDA': 'Partido Democrático do Atlântico'}
CORES = [(r'^PS$', '#ff66ff'), (r'^PSD$', '#f08a00'), (r'^(AD|PAF)$', '#f08a00'), (r'^CDS$', '#018bd6'), (r'^CDU$', '#ff0000'),
         (r'^BE$', '#5c0a29'), (r'^CH$', '#2e2662'), (r'^IL$', '#00b0f0'), (r'^L$', '#8bc53f'), (r'^PAN$', '#008b8b'),
         (r'^PRD$', '#226c32'), (r'^UDP$', '#ffff1f'), (r'^MDP', '#c62828'), (r'^PPM$', '#2b5596'), (r'^FUP', '#7e32ca'),
         (r'^JPP$', '#2e7d32'), (r'^ADN$', '#6d4c41')]
CANDIDATOS = [(r'EANES', '#226c32'), (r'OTELO', '#7e32ca'), (r'PINHEIRO DE AZEVEDO', '#1565c0'), (r'PATO', '#ff0000'),
              (r'SOARES CARNEIRO', '#0135ad'), (r'FREITAS DO AMARAL', '#018bd6'), (r'MARIO SOARES', '#ff66ff'),
              (r'SALGADO ZENHA', '#7b1fa2'), (r'PINTASILGO', '#00897b'), (r'BASILIO HORTA', '#018bd6'), (r'CARVALHAS', '#ff0000'),
              (r'CAVACO', '#f08a00'), (r'JORGE SAMPAIO', '#ff66ff'), (r'FERREIRA DO AMARAL', '#f08a00'), (r'FERNANDO ROSAS', '#5c0a29'),
              (r'ANTONIO ABREU', '#ff0000'), (r'GARCIA PEREIRA', '#a52a2a'), (r'MANUEL ALEGRE', '#c2185b'), (r'JERONIMO', '#ff0000'),
              (r'LOUCA', '#5c0a29'), (r'FRANCISCO LOPES', '#ff0000'), (r'FERNANDO NOBRE', '#6a1b9a'), (r'MARCELO', '#f08a00'),
              (r'SAMPAIO DA NOVOA', '#ff66ff'), (r'MARISA', '#5c0a29'), (r'EDGAR SILVA', '#ff0000'), (r'MARIA DE BELEM', '#ce93d8'),
              (r'ANA GOMES', '#ff66ff'), (r'VENTURA', '#2e2662'), (r'JOAO FERREIRA', '#ff0000'), (r'MAYAN', '#00b0f0'),
              (r'SEGURO', '#ff66ff'), (r'GOUVEIA E MELO', '#546e7a'), (r'MARQUES MENDES', '#f08a00'), (r'COTRIM', '#00b0f0'),
              (r'CATARINA MARTINS', '#5c0a29'), (r'ANTONIO FILIPE', '#ff0000'), (r'JORGE PINTO', '#8bc53f'),
              (r'GALVAO MELO', '#6d4c41'), (r'PIRES VELOSO', '#1565c0'), (r'AIRES RODRIGUES', '#b71c1c'), (r'CARLOS MARQUES', '#8b0000'),
              (r'JOSE COELHO', '#2e7d32'), (r'DEFENSOR MOURA', '#00897b'), (r'VITORINO SILVA', '#795548'), (r'PAULO MORAIS', '#3949ab'),
              (r'HENRIQUE NETO', '#607d8b'), (r'JORGE SEQUEIRA', '#9e9d24'), (r'CANDIDO FERREIRA', '#5d4037'),
              (r'MANUEL JOAO VIEIRA', '#9e9d24')]


def familia(sig, ano, todas):
    s = sig.upper().replace(' ', '')
    coligacao_psd = any(('PSD' in x.upper() or 'PPD' in x.upper()) and ('.' in x or '/CDS' in x.upper()) for x in todas) or 'AD' in todas
    if s == 'AD' or 'PPD' in s or 'PSD' in s:
        if coligacao_psd: return 'PAF' if ano == 2015 else 'AD'
        return 'PSD'
    if s.startswith('B.E') or s == 'BE': return 'BE'
    if s in ('PCP', 'APU', 'CDU', 'FEPU') or s.startswith('PCP-PEV') or s.startswith('PCP'): return 'CDU'
    if s in ('PS', 'FRS'): return 'PS'
    if s.startswith('CDS'): return 'CDS'
    if s in ('L', 'LIVRE', 'L/TDA'): return 'L'
    if s in ('PAN', 'PPV/CDC') and s == 'PAN': return 'PAN'
    return sig


def rotulo(f, ano, siglas):
    if f == 'AD': return ('AD', 'Aliança Democrática')
    if f == 'PAF': return ('PàF', 'Portugal à Frente (PSD/CDS-PP)')
    if f == 'CDU': return ('PCP', 'Partido Comunista Português') if ano <= 1976 else ('APU', 'Aliança Povo Unido') if ano <= 1985 else ('CDU', 'CDU (PCP-PEV)')
    if f == 'PS' and 'FRS' in siglas: return ('FRS', 'Frente Republicana e Socialista (PS)')
    if f == 'PSD': return ('PPD' if ano <= 1976 else 'PSD', 'Partido Social Democrata' if ano > 1976 else 'Partido Popular Democrático')
    if f == 'CDS': return ('CDS-PP' if ano >= 1993 else 'CDS', NOMES['CDS'] if ano >= 1993 else 'Centro Democrático Social')
    return (siglas[0] if len(siglas) == 1 else f, NOMES.get(f, NOMES.get(siglas[0], siglas[0])))


def cor_de(f, tipo, nome, ano=None):
    # a Aliança Democrática de 1979–1980 (Sá Carneiro) fica azul-escuro; as coligações PSD/CDS depois (PàF, AD 2024) no laranja do PSD
    if tipo != 'pr' and f == 'AD' and ano in (1979, 1980): return '#0135ad'
    if tipo == 'pr':
        n = norm(nome)
        return next((c for r, c in CANDIDATOS if re.search(r if r.startswith('^') else norm(r), n)), None)
    return next((c for r, c in CORES if re.match(r, f)), None)


def titulo_nome(n):
    if not n.isupper(): return n
    ps = n.split()
    return ' '.join(w.lower() if i and w in ('DE', 'DA', 'DO', 'DOS', 'DAS', 'E') else w.capitalize() for i, w in enumerate(ps))


# ---------------------------------------------------------------- correspondência com a CAOP
def preparar_caop(path):
    feats = json.load(open(path))
    freg = {f['id']: f for f in feats}
    conc = {}
    for f in feats: conc.setdefault(f['id'][:4], f['m'])
    por_conc = collections.defaultdict(list)  # concelho -> [(nome normalizado da parte, id)]
    for f in feats:
        for p in partes_uniao(f['n']): por_conc[f['id'][:4]].append((norm(p), f['id']))
    return freg, conc, por_conc


def mapear_concelhos(linhas, conc):
    """código antigo DDCC -> código CAOP (as ilhas tinham outros códigos de distrito)"""
    m = {}
    por_nome = collections.defaultdict(list)
    for c, n in conc.items(): por_nome[norm(n)].append(c)
    for l in linhas:
        if l['nivel'] != 'C': continue
        c = l['cod']
        if c in conc: m[c] = c
        else:
            k = norm(l['nome'])
            alvo = [x for x in por_nome.get(k, []) if x[:2] in ('31', '32', '41', '42', '43', '44', '45', '46', '47', '48', '49')] or por_nome.get(k, [])
            if not alvo:
                mm = difflib.get_close_matches(k, list(por_nome), n=1, cutoff=0.85)
                alvo = por_nome[mm[0]] if mm else []
            if alvo: m[c] = alvo[0]
    return m


def ler_ine(path):
    """tabela do INE de correspondência das freguesias antes e depois da reorganização de 2013:
    {código antigo: (nome antigo normalizado, código novo)} só onde a freguesia antiga foi inteira para uma só nova,
    e {(concelho, nome antigo normalizado): código novo}"""
    if not path or not os.path.exists(path): return {}, {}
    import openpyxl
    with open(path, 'rb') as fh: wb = openpyxl.load_workbook(io.BytesIO(fh.read()), read_only=True)
    rs = [tuple(str(x).strip() if x is not None else '' for x in r[:4]) for r in wb.worksheets[0].iter_rows(values_only=True)][1:]
    destinos = collections.defaultdict(set)
    for cod, nome, _, novo in rs:
        if cod and novo: destinos[cod].add(novo)
    por_cod, por_nome = {}, collections.defaultdict(list)
    for cod, nome, _, novo in rs:
        if not cod or len(destinos[cod]) != 1 or '(parte)' in nome: continue
        por_cod[cod] = (norm(nome), norm_inteiro(nome), novo)
        por_nome[novo[:4]].append((norm(nome), norm_inteiro(nome), novo))
    return por_cod, por_nome


def norm_inteiro(s):
    """norm sem tirar o que está entre parênteses: 'Torres Vedras (São Pedro e Santiago)'"""
    return norm(str(s or '').replace('(', ' ').replace(')', ' '))


def palavras_contidas(k, inteiro):
    """as palavras do nome da planilha (sem as abreviaturas de 1–3 letras) estão no nome do INE: 'TV S PEDRO E S TIAGO'"""
    ws = [w for w in k.split() if len(w) >= 4]
    return all(w in inteiro for w in ws), bool(ws)


def nomes_compativeis(a, b):
    return bool(a and b) and (a == b or a[:10] == b[:10] or difflib.SequenceMatcher(None, a, b).ratio() >= 0.8)


def mapear_freguesias(linhas, freg, por_conc, mapa_conc, ine=({}, {})):
    m, falhas = {}, []
    ine_cod, ine_nome = ine
    for l in linhas:
        if l['nivel'] != 'F': continue
        c_novo = mapa_conc.get(l['cod'][:4])
        if not c_novo: falhas.append(l); continue
        k = norm(l['nome'])
        f = freg.get(l['cod'])
        if f and f['id'][:4] == c_novo and (not k or any(k == p or k[:12] == p[:12] for p, _ in [(norm(x), 0) for x in partes_uniao(f['n'])]) or norm(f['n']) == k):
            m[l['cod']] = l['cod']; continue
        # correspondência oficial do INE (2013): pelo código, se o nome confere, ou pelo nome no mesmo concelho
        ccs = [c_novo] + SUCESSORES.get(c_novo, [])
        ki = norm_inteiro(l['nome'])
        x = ine_cod.get(l['cod'])
        if x and x[2] in freg and x[2][:4] in ccs and (nomes_compativeis(k, x[0]) or nomes_compativeis(ki, x[1]) or palavras_contidas(ki, x[1])[0]):
            m[l['cod']] = x[2]; continue
        ops = [e for cc in ccs for e in ine_nome.get(cc, [])]
        alvo = {e[2] for e in ops if k and (k == e[0] or ki == e[1])}
        if not alvo:
            alvo = {e[2] for e in ops if all(palavras_contidas(ki, e[1]))}
        if len(alvo) == 1 and next(iter(alvo)) in freg:
            m[l['cod']] = next(iter(alvo)); continue
        cands = [(p, i) for cc in [c_novo] + SUCESSORES.get(c_novo, []) for p, i in por_conc.get(cc, [])]
        hit = [i for p, i in cands if p == k]
        if not hit and len(k) >= 10: hit = [i for p, i in cands if p.startswith(k) or k.startswith(p)]
        if not hit:
            mm = difflib.get_close_matches(k, [p for p, _ in cands], n=1, cutoff=0.82)
            hit = [i for p, i in cands if mm and p == mm[0]]
        if not hit:  # cada palavra do nome antigo é começo de uma palavra do nome atual (FEIRA, I. S. SALVADOR…)
            tk = toks(l['nome'])
            if tk:
                ids = {i for cc in [c_novo] + SUCESSORES.get(c_novo, []) for _, i in por_conc.get(cc, [])}
                ok = [i for i in ids if all(any(w.startswith(t) for w in toks(freg[i]['n'])) for t in tk)]
                if len(ok) == 1: hit = ok
                elif len(ok) > 1:  # o de nome mais curto (menos palavras sobrando)
                    hit = [min(ok, key=lambda i: len(toks(freg[i]['n'])))]
        if not hit and f and f['id'][:4] == c_novo: hit = [l['cod']]  # mesmo código, nome reescrito
        if hit: m[l['cod']] = hit[0]
        else: falhas.append(l)
    return m, falhas


def principal(fontes, caop24, caop241):
    caops = {'2024': preparar_caop(caop24), '2024_1': preparar_caop(caop241)}
    ine = ler_ine(os.path.join(fontes, 'ine', 'correspondencia_2013.bin'))
    resumo = []
    for slug, tipo, arq, data, versao in ELEICOES:
        ano = int(slug[:4])
        linhas = ler(os.path.join(fontes, arq))
        freg, conc, por_conc = caops[versao]
        mapa_conc = mapear_concelhos(linhas, conc)
        mapa_freg, falhas = mapear_freguesias(linhas, freg, por_conc, mapa_conc, ine if versao == '2024' else ({}, {}))
        siglas = sorted({s for l in linhas for s in l['v']})
        fam = {s: familia(s, ano, siglas) for s in siglas} if tipo == 'ar' else {s: s for s in siglas}
        ordem_f = collections.Counter()
        for l in linhas:
            if l['nivel'] in ('T', 'G'):
                for s, x in l['v'].items(): ordem_f[fam[s]] += x
                break
        if not ordem_f:
            for l in linhas:
                if l['nivel'] == 'C':
                    for s, x in l['v'].items(): ordem_f[fam[s]] += x
        fams = [f for f, _ in ordem_f.most_common()]
        for s in siglas:
            if fam[s] not in fams: fams.append(fam[s])
        idx = {f: i for i, f in enumerate(fams)}
        n = len(fams)

        def vetor(l):
            v = [0] * n
            for s, x in l['v'].items(): v[idx[fam[s]]] += x
            return v

        def compacto(ins, vot, bra, nul, v):
            return [ins, vot, bra, nul] + [y for i, x in enumerate(v) if x for y in (i, x)]

        fr = collections.defaultdict(lambda: [0, 0, 0, 0, [0] * n])
        co = collections.defaultdict(lambda: [0, 0, 0, 0, [0] * n])
        for l in linhas:
            if l['nivel'] != 'F': continue
            alvo = mapa_freg.get(l['cod'])
            c_novo = alvo[:4] if alvo else mapa_conc.get(l['cod'][:4])
            v = vetor(l)
            for d, k in ((fr, alvo), (co, c_novo)):
                if not k: continue
                t = d[k]; t[0] += l['ins']; t[1] += l['vot']; t[2] += l['bra']; t[3] += l['nul']
                t[4] = [a + b for a, b in zip(t[4], v)]
        circs = {}
        for l in linhas:
            if l['nivel'] != 'D': continue
            c = circ(l['cod']) if l['cod'].isdigit() and int(l['cod']) < 80 else None
            if not c: continue
            t = circs.setdefault(c, {'ins': 0, 'vot': 0, 'bra': 0, 'nul': 0, 'v': [0] * n, 'm': [0] * n})
            t['ins'] += l['ins']; t['vot'] += l['vot']; t['bra'] += l['bra']; t['nul'] += l['nul']
            t['v'] = [a + b for a, b in zip(t['v'], vetor(l))]
            for s, x in l['m'].items(): t['m'][idx[fam[s]]] += x
        nac_l = next((l for l in linhas if l['nivel'] == 'G'), None) or next((l for l in linhas if l['nivel'] == 'T'), None)
        terr = next((l for l in linhas if l['nivel'] == 'T'), None)
        nac = {'ins': nac_l['ins'], 'vot': nac_l['vot'], 'bra': nac_l['bra'], 'nul': nac_l['nul'], 'v': vetor(nac_l),
               'com_estrangeiro': nac_l['nivel'] == 'G'}
        if tipo == 'ar':
            m = [0] * n
            for s, x in nac_l['m'].items(): m[idx[fam[s]]] += x
            if not any(m):
                for t in circs.values(): m = [a + b for a, b in zip(m, t['m'])]
            nac['m'] = m
        partidos = []
        for f in fams:
            sigs = [s for s in siglas if fam[s] == f]
            if tipo == 'ar':
                s_, nome = rotulo(f, ano, sigs)
                item = {'k': f, 's': s_, 'n': nome}
                if len(sigs) > 1 or sigs[0] != s_: item['inclui'] = sigs
            else:
                item = {'k': f, 's': titulo_nome(f), 'n': titulo_nome(f)}
            c = cor_de(f, tipo, f, ano)
            if c: item['cor'] = c
            partidos.append(item)
        out = {
            'eleicao': slug, 'tipo': tipo, 'data': data, 'caop': versao, 'partidos': partidos, 'nac': nac,
            'terr': {'ins': terr['ins'], 'vot': terr['vot']} if terr else None,
            'circ': {c: t for c, t in sorted(circs.items())},
            'conc': {k: compacto(*t[:4], t[4]) for k, t in sorted(co.items())},
            'freg': {k: compacto(*t[:4], t[4]) for k, t in sorted(fr.items())},
        }
        os.makedirs(f'public/data/pt/{tipo}', exist_ok=True)
        json.dump(out, open(f'public/data/pt/{tipo}/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
        tf = sum(l['vot'] for l in linhas if l['nivel'] == 'F')
        perdidos = sum(l['vot'] for l in falhas)
        val = sum(nac['v']) or 1
        print(f"{tipo} {slug}: {len(fr)} freg ({len(falhas)} sem par, {100 * perdidos / max(tf, 1):.2f}% dos votos) | {len(co)} conc | "
              + ' | '.join(f"{p['s']} {100 * nac['v'][i] / val:.1f}%{(' ' + str(nac['m'][i])) if tipo == 'ar' and nac['m'][i] else ''}" for i, p in enumerate(partidos[:4]))
              + (f" | falhas: {[(l['cod'], l['nome']) for l in falhas[:6]]}" if falhas else ''))


if __name__ == '__main__':
    principal(*sys.argv[1:])
