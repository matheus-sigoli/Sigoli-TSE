#!/usr/bin/env python3
"""
Argentina: eleições presidenciais (1º turno, segundo turno e PASO), 1922–2023, por departamento (ADR 0032).

Fonte dos resultados: os atlas do 257arg (Juan Cruz Rodríguez Paolini, dados CC BY 4.0), um dataset_*.json por
eleição em mapas/mapaXXXX/. Cada um traz as unidades da eleição (departamentos do censo mais próximo, circunscrições
da Capital, comunas desde 2011) com os votos por partido/lista, a família nacional (candidato) de cada partido e os
totais por província.

Duas fases, com a malha no meio (scripts/argentina/malha.mjs):
  python3 scripts/argentina/montar.py fase1 RAIZ_257ARG DBF_ADM2 SAIDA_TMP
      -> SAIDA_TMP/{slug}.json: unidades de cada eleição e a que elas correspondem (polígonos do censo da época,
         departamentos atuais pelo nome, a Capital inteira ou a província inteira)
  node scripts/argentina/malha.mjs ...   (agrupa os departamentos atuais do geoBoundaries por unidade histórica)
  python3 scripts/argentina/montar.py fase2 RAIZ_257ARG SAIDA_TMP public/data/ar
      -> public/data/ar/presidente/{slug}.json
"""
import collections, difflib, json, os, re, struct, sys, unicodedata

ELEICOES = [
    # slug, pasta/arquivo do 257arg, base de departamentos (censo), tipo, data
    ('1922', 'mapa1922/dataset_1922.json', '1914', 'presidente', '2 de abril de 1922'),
    ('1928', 'mapa1928/dataset_1928.json', '1914', 'presidente', '1º de abril de 1928'),
    ('1937', 'mapa1937/dataset_1937.json', '1914', 'presidente', '5 de setembro de 1937'),
    ('1946', 'mapa1946/dataset_1946.json', '1947_2026v2', 'presidente', '24 de fevereiro de 1946'),
    ('1958', 'mapa1958/dataset_1958.json', '1960_2026v2', 'presidente', '23 de fevereiro de 1958'),
    ('1963', 'mapa1963/dataset_1963.json', '1960_2026v2', 'presidente', '7 de julho de 1963'),
    ('1973-03', 'mapa1973/dataset_1973.json', '1970', 'presidente', '11 de março de 1973'),
    ('1973-09', 'mapa1973s/dataset_1973s.json', '1970', 'presidente', '23 de setembro de 1973'),
    ('1983', 'mapa1983/dataset_1983.json', '1980', 'presidente', '30 de outubro de 1983'),
    ('1989', 'mapa1989/dataset_1989.json', '1980', 'presidente', '14 de maio de 1989'),
    ('1995', 'mapa1995/dataset_1995.json', '1991', 'presidente', '14 de maio de 1995'),
    ('1999', 'mapa1999/dataset_1999.json', '1991', 'presidente', '24 de outubro de 1999'),
    ('2003', 'mapa2003pres/dataset_2003pres.json', '2001', 'presidente', '27 de abril de 2003'),
    ('2007', 'mapa2007pres/dataset_2007pres.json', '2001', 'presidente', '28 de outubro de 2007'),
    ('2011-paso', 'mapa2011paso/dataset_2011paso.json', '2010', 'paso', '14 de agosto de 2011'),
    ('2011', 'mapa2011pres/dataset_2011pres.json', '2010', 'presidente', '23 de outubro de 2011'),
    ('2015-paso', 'mapa2015paso/dataset_2015paso.json', '2010', 'paso', '9 de agosto de 2015'),
    ('2015', 'mapa2015pres/dataset_2015pres.json', '2010', 'presidente', '25 de outubro de 2015'),
    ('2015-2t', 'mapa2015bal/dataset_2015bal.json', '2010', 'segundo', '22 de novembro de 2015'),
    ('2019-paso', 'mapa2019paso/dataset_2019paso.json', '2010', 'paso', '11 de agosto de 2019'),
    ('2019', 'mapa2019pres/dataset_2019pres.json', '2010', 'presidente', '27 de outubro de 2019'),
    ('2023-paso', 'mapa2023paso/dataset_2023paso.json', '2010', 'paso', '13 de agosto de 2023'),
    ('2023', 'mapa2023pres/dataset_2023pres.json', '2010', 'presidente', '22 de outubro de 2023'),
    ('2023-2t', 'mapa2023bal/dataset_2023bal.json', '2010', 'segundo', '19 de novembro de 2023'),
]

# códigos do INDEC
PROV = {'02': 'Capital Federal', '06': 'Buenos Aires', '10': 'Catamarca', '14': 'Córdoba', '18': 'Corrientes', '22': 'Chaco',
        '26': 'Chubut', '30': 'Entre Ríos', '34': 'Formosa', '38': 'Jujuy', '42': 'La Pampa', '46': 'La Rioja', '50': 'Mendoza',
        '54': 'Misiones', '58': 'Neuquén', '62': 'Río Negro', '66': 'Salta', '70': 'San Juan', '74': 'San Luis', '78': 'Santa Cruz',
        '82': 'Santa Fe', '86': 'Santiago del Estero', '90': 'Tucumán', '94': 'Tierra del Fuego'}
COD = {v: k for k, v in PROV.items()}
COD.update({'Ciudad Autónoma de Buenos Aires': '02', 'Ciudad de Buenos Aires': '02'})

# nome da unidade na eleição -> nome do polígono no censo da época, quando a grafia ou o nome mudou
ALIAS = {
    '1914': {('Buenos Aires', 'Mar Chiquita'): 'Coronel Vidal', ('Buenos Aires', 'Tordillo'): 'General Conesa',
             ('Catamarca', 'Fray Mamerto Esquiú'): 'Piedra Blanca', ('La Rioja', 'Gobernador Gordillo'): 'Juarez Celman',
             ('Salta', 'General Martín Miguel de Güemes'): 'Campo Santo', ('San Juan', 'Angaco'): 'Angaco Norte',
             ('San Juan', 'San Martín'): 'Angaco Sud', ('San Juan', 'Rawson'): 'Trinidad', ('San Juan', 'Ullún'): 'Ullum',
             ('San Luis', 'San Martín'): 'Libertador Gral.Sn Martín'},
    '1947_2026v2': {('Buenos Aires', 'C. de M. Leonardo Rosales'): 'Crnel de marina Leonardo Rosales', ('Buenos Aires', 'González Chaves'): 'Adolfo Gonzáles Chaves', ('Buenos Aires', 'Tigre'): 'Las Conchas',
                    ('La Rioja', 'Rivadavia'): 'Gnral.Juan F.Quiroga', ('La Rioja', 'San Blas de los Sauces'): 'Pelagio Luna',
                    ('Salta', 'Los Andes'): 'San Antonio de los Cobres', ('San Juan', 'Ullún'): 'Ullum',
                    ('San Luis', 'San Martín'): 'Libertador Gral.Sn Martín', ('Santiago del Estero', 'Matará'): 'Juan F.Ibarra'},
    '1960_2026v2': {('Buenos Aires', 'C. de M. Leonardo Rosales'): 'Crnel de marina Leonardo Rosales', ('Buenos Aires', 'González Chaves'): 'Adolfo Gonzáles Chaves', ('Buenos Aires', 'Caseros'): 'Daireaux',
                    ('Buenos Aires', 'Tordillo'): 'General Conesa', ('Chaco', "Cap. General O'Higgins"): 'O´Higgins',
                    ('La Rioja', 'Rivadavia'): 'Gnral.Juan F.Quiroga', ('San Juan', 'Ullún'): 'Ullum',
                    ('San Luis', 'San Martín'): 'Libertador Gral.Sn Martín', ('Santiago del Estero', 'Matará'): 'Juan F.Ibarra'},
    '1970': {('Buenos Aires', 'Gonzalez Chaves'): 'Adolfo Gonzales Chaves', ('Buenos Aires', 'Daireaux'): 'Caseros',
             ('Córdoba', 'Ischilin'): 'lschllin', ('Formosa', 'Capital'): 'Formosa', ('La Rioja', 'Facundo Quiroga'): 'General Juan F. Quiroga',
             ('Misiones', 'L Gran San Martin'): 'Libertador General San Martin', ('San Juan', 'Ullum'): 'Ullun',
             ('La Rioja', 'Felipe Varela'): 'General Lavalle'},
    '1980': {('Córdoba', 'Ischilín'): 'lschllin', ('San Juan', 'Ullum'): 'Ullun'},
}
# unidades que só existem com outro nome na malha atual (geoBoundaries, 2020)
ALIAS_ADM2 = {('Tierra del Fuego', 'Tolhuin'): ['Río Grande'], ('Tierra del Fuego', 'Antártida Argentina'): ['Ushuaia'],
              ('Tucumán', 'Tafí'): ['Tafí del Valle', 'Tafí Viejo']}
SEM_VOTO = {('Tierra del Fuego', 'Islas Malvinas')}

AB = {'gral': 'general', 'gnral': 'general', 'gen': 'general', 'cnel': 'coronel', 'crnel': 'coronel', 'pte': 'presidente', 'pdte': 'presidente',
      'dr': 'doctor', 'tte': 'teniente', 'sgto': 'sargento', 'cmte': 'comandante', 'ing': 'ingeniero', 'gob': 'gobernador', 'gdor': 'gobernador',
      'sta': 'santa', 'sto': 'santo', 'brig': 'brigadier', 'fco': 'francisco', 'nueve': '9', 'veinticinco': '25', 'primero': '1', '1o': '1',
      '1ro': '1', '1ero': '1', 'tres': '3', 'sn': 'san'}
STOP = {'de', 'del', 'la', 'las', 'los', 'el', 'y', 'departamento', 'partido', 'depto'}


def toks(s):
    s = unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().lower()
    return [AB.get(t, t) for t in re.sub(r'[^a-z0-9]+', ' ', s).split() if t not in STOP]


def chave(s):
    return ' '.join(toks(s))


def dbf(path):
    b = open(path, 'rb').read()
    n = struct.unpack('<I', b[4:8])[0]
    hl, rl = struct.unpack('<HH', b[8:12])
    flds, o = [], 32
    while b[o] != 0x0d:
        flds.append((b[o:o + 11].split(b'\0')[0].decode(), b[o + 16])); o += 32
    out = []
    for i in range(n):
        r = b[hl + i * rl + 1:hl + (i + 1) * rl]; p = 0; d = {}
        for nm, ln in flds:
            raw = r[p:p + ln].replace(b'\0', b''); p += ln
            try: d[nm] = raw.decode('utf8').strip()
            except UnicodeDecodeError: d[nm] = raw.decode('latin1').strip()
        out.append(d)
    return out


def prov_adm2(r):
    nome, adm1 = r['shapeName'], r.get('ADM1_NAME') or ''
    if re.match(r'Comuna \d+$', nome): return '02'
    if adm1.startswith('Ciudad'): return '06'  # o geoBoundaries põe partidos do Gran Buenos Aires na Capital
    return COD[adm1]


# ------------------------------------------------------------------ famílias (candidato nacional) de cada partido
def familias(d):
    """P_código -> família (candidato) pela cor do atlas; empate ou cor sem família: pelo vencedor das unidades."""
    C = d['candidates']
    fam = {k: v for k, v in C.items() if not k.startswith('P_') and k not in ('OPO', 'BLA')}
    m = d['modes'][0]
    voto = collections.defaultdict(collections.Counter)
    for u in m['units'] + list(m['prov'].values()):
        if not u or not u.get('lines') or not u.get('w'): continue
        top = max((l for l in u['lines'] if l[0] not in ('P_BLA', 'P_NUL', 'P_OTR')), key=lambda l: l[1], default=None)
        if top and top[0].startswith('P_'): voto[top[0]][u['w']] += 1
    out = {}
    for k, v in C.items():
        if not k.startswith('P_') or k in ('P_BLA', 'P_NUL', 'P_OTR'): continue
        cor = [f for f, fv in fam.items() if fv['base'].lower() == v['base'].lower()]
        if len(cor) == 1: out[k] = cor[0]; continue
        if voto[k]:
            f, _ = voto[k].most_common(1)[0]
            if f in fam and (not cor or f in cor): out[k] = f; continue
        out[k] = cor[0] if cor else None
    return out, fam


def num(s):
    return int(re.sub(r'[^\d]', '', s)) if s and re.search(r'\d', s) else 0


def metrica(u, *rotulos):
    for r, v in u.get('metrics') or []:
        if any(r.startswith(x) for x in rotulos): return num(v)
    return 0


def candidatos(d, tipo):
    """Lista de candidatos [{k, n, s, cor, ag?}] e função linha -> índice do candidato (ou None = outros)."""
    C = d['candidates']
    if tipo == 'paso':
        ags = {k: v for k, v in C.items() if re.match(r'B\d+$', k)}
        por_nome = {chave(v['n']): k for k, v in ags.items()}
        cands, idx = [], {}
        for k, v in C.items():
            if not k.startswith('P_') or k in ('P_BLA', 'P_NUL', 'P_OTR'): continue
            nome, _, ag = v['n'].partition(' – ')
            b = por_nome.get(chave(ag))
            if not b: raise SystemExit(f'PASO: lista sem agrupação: {k} {v["n"]}')
            idx[k] = len(cands)
            cands.append({'k': k[2:], 'n': nome.strip(), 's': ags[b]['n'], 'ag': b})
        agrup = [{'k': b, 'n': v['n'], 'cor': v['base']} for b, v in ags.items()]
        return cands, (lambda code: idx.get(code)), agrup
    mp, fam = familias(d)
    cands = [{'k': k, 'n': v['n'], 's': v.get('sub') or '', 'cor': v['base']} for k, v in fam.items()]
    pos = {c['k']: i for i, c in enumerate(cands)}
    return cands, (lambda code: pos.get(code if code in fam else mp.get(code))), None


def total_de(u, idx, n):
    """[eleitores, votantes, brancos, nulos, v0..v(n-1), outros]"""
    v = [0] * (n + 1)
    bla = nul = 0
    for code, x, *_ in u['lines']:
        if code == 'P_BLA': bla += x
        elif code == 'P_NUL': nul += x
        else:
            i = idx(code)
            v[n if i is None else i] += x
    ins = metrica(u, 'Inscriptos', 'Electores')
    vot = metrica(u, 'Votantes') or (sum(v) + bla + nul)
    return [ins, vot, bla, nul] + v


# ------------------------------------------------------------------ fase 1: unidades e correspondências
def fase1(raiz, dbf_adm2, saida):
    os.makedirs(saida, exist_ok=True)
    adm2 = dbf(dbf_adm2)
    # províncias erradas no geoBoundaries, corrigidas pela base de 2010 (malha.mjs grava adm2_corrigido.json)
    arq_corr = os.path.join(saida, 'adm2_corrigido.json')
    corr = {int(k): v for k, v in json.load(open(arq_corr)).items()} if os.path.exists(arq_corr) else {}
    prov_de = [corr.get(i) or prov_adm2(r) for i, r in enumerate(adm2)]
    adm2_por_prov = collections.defaultdict(list)
    for i, r in enumerate(adm2): adm2_por_prov[prov_de[i]].append((chave(r['shapeName']), i))
    json.dump([{'n': r['shapeName'], 'p': prov_adm2(r)} for r in adm2], open(os.path.join(saida, 'adm2.json'), 'w'), ensure_ascii=False)
    bases = {}
    secc = {}
    src = open(os.path.join(raiz, 'mapas/mapa1963/build_1963.py'), encoding='utf8').read()
    m = re.search(r'PBA_SECCIONES = (\{.*?\n\})', src, re.S)
    if m: secc = eval(m.group(1), {})  # literal de dicionário do próprio 257arg
    for slug, arq, base, tipo, data in ELEICOES:
        d = json.load(open(os.path.join(raiz, 'mapas', arq), encoding='utf8'))
        if base not in bases:
            bases[base] = dbf(os.path.join(raiz, 'geometria/Base deptos 1869-2022', f'Departamentos_{base}.dbf'))
        recs = collections.defaultdict(list)
        for i, r in enumerate(bases[base]):
            nome = re.sub(r'\s+II$', '', r['DEPTO'])  # "X II": segundo pedaço do mesmo departamento no censo de 1914
            recs[PROV.get(r['PROV_COD'])].append((chave(nome), i, r['DEPTO']))
        solid = set(d.get('solid') or [])
        T, unidades, avisos = d['territories'], [], []
        usados = set()
        for j, t in enumerate(T):
            p, n = t['p'], t['n']
            u = {'p': COD[p], 'n': n}
            if (p, n) in SEM_VOTO: u['nada'] = True
            elif p in solid: u['provincia'] = True
            elif p == 'Capital Federal':
                mc = re.match(r'Comuna (\d+)$', n)
                u['adm2'] = [i for k, i in adm2_por_prov['02'] if k == f'comuna {mc.group(1)}'] if mc else []
                if not mc: u['capital'] = True
            elif p == 'Buenos Aires' and re.match(r'\d\.ª Sección Electoral', n):
                nomes = set(secc[int(n[0])])
                u['recs'] = [i for _, i, nm in recs[p] if nm in nomes]
                if len(u['recs']) != len(nomes): avisos.append(f'seção {n}: {len(u["recs"])}/{len(nomes)} partidos')
            else:
                alvo = chave(ALIAS.get(base, {}).get((p, n), n))
                cand = recs[p]
                hit = [i for k, i, _ in cand if k == alvo] or [i for k, i, _ in cand if set(k.split()) == set(alvo.split())]
                if not hit:
                    a = set(alvo.split())
                    h = {k for k, i, _ in cand if a and (a <= set(k.split()) or set(k.split()) <= a)}
                    if len(h) == 1: hit = [i for k, i, _ in cand if k in h]
                if not hit:  # grafia parecida (Ischillín/lschllin, Conhello/Conhelo…)
                    mm = difflib.get_close_matches(alvo, [k for k, _, _ in cand], n=1, cutoff=0.8)
                    if mm: hit = [i for k, i, _ in cand if k == mm[0]]
                if hit:
                    u['recs'] = hit
                    # bases recentes: o departamento atual de mesmo nome entra direto (as bordas das duas malhas não
                    # coincidem, e um departamento pequeno pode cair na maior parte no vizinho)
                    if base in ('1980', '1991', '2001', '2010'):
                        mesmo = [i for k, i in adm2_por_prov[COD[p]] if k == chave(n)]
                        if len(mesmo) == 1: u['adm2'] = mesmo
                if not hit or (p, n) in ALIAS_ADM2:
                    nomes = ALIAS_ADM2.get((p, n), [n])
                    alvos = {chave(x) for x in nomes}
                    u['adm2'] = [i for k, i in adm2_por_prov[COD[p]] if k in alvos]
                    if not u['adm2'] and (p, n) not in ALIAS_ADM2:
                        mm = difflib.get_close_matches(chave(n), [k for k, _ in adm2_por_prov[COD[p]]], n=1, cutoff=0.8)
                        if mm: u['adm2'] = [i for k, i in adm2_por_prov[COD[p]] if k == mm[0]]
                    if not u['adm2']: avisos.append(f'sem correspondência: {p} / {n}')
            unidades.append(u)
        json.dump({'slug': slug, 'base': base, 'unidades': unidades}, open(os.path.join(saida, f'{slug}.json'), 'w'), ensure_ascii=False)
        print(slug, base, len(T), 'unidades', *(f'\n   {a}' for a in avisos))


# ------------------------------------------------------------------ fase 2: votos por área do mapa
def fase2(raiz, tmp, saida):
    os.makedirs(os.path.join(saida, 'presidente'), exist_ok=True)
    for slug, arq, base, tipo, data in ELEICOES:
        d = json.load(open(os.path.join(raiz, 'mapas', arq), encoding='utf8'))
        g = json.load(open(os.path.join(tmp, f'{slug}.grupos.json')))
        cands, idx, agrup = candidatos(d, tipo)
        n = len(cands)
        m = d['modes'][0]
        uni = {}
        nomes = {}
        solid = set(d.get('solid') or [])
        for gr in g['grupos']:
            tot = None
            vistos = set()
            for j in gr['unidades']:
                u = m['units'][j]
                t = d['territories'][j]
                if not u or not u.get('lines'): continue
                if t['p'] in solid:  # província sem dado por departamento: o atlas repete o total em cada um
                    if t['p'] in vistos: continue
                    vistos.add(t['p'])
                x = total_de(u, idx, n)
                tot = x if tot is None else [a + b for a, b in zip(tot, x)]
            ns = [d['territories'][j]['n'] for j in gr['unidades']]
            if any(d['territories'][j]['p'] in solid for j in gr['unidades']):
                nomes[gr['id']] = d['territories'][gr['unidades'][0]]['p']
            elif gr['capital']:
                nomes[gr['id']] = 'Capital Federal'
            else:
                nomes[gr['id']] = ' + '.join(dict.fromkeys(ns)) if ns else gr.get('nome', '')
            if tot:
                # compacto: [eleitores, votantes, brancos, nulos, i, votos, i, votos, ...] (n = outros)
                uni[gr['id']] = tot[:4] + [y for i, x in enumerate(tot[4:]) if x for y in (i, x)]
        prov = {}
        for p, u in m['prov'].items():
            if u and u.get('lines'):
                x = total_de(u, idx, n)
                prov[COD[p]] = {'censo': x[0], 'votantes': x[1], 'blancos': x[2], 'nulos': x[3], 'v': x[4:]}
        nac = {'censo': 0, 'votantes': 0, 'blancos': 0, 'nulos': 0, 'v': [0] * (n + 1)}
        for t in prov.values():
            for k in ('censo', 'votantes', 'blancos', 'nulos'): nac[k] += t[k]
            nac['v'] = [a + b for a, b in zip(nac['v'], t['v'])]
        # total nacional: a tabela oficial (via Wikipedia, no atlas) para os candidatos que ela traz; o resto, soma das
        # províncias. Nas eleições antigas o atlas não tem dado por província para todas (1937, por exemplo).
        nat_of = {c['code']: c['votes'] for c in m['national'].get('cands') or []}
        if tipo != 'paso' and nat_of:
            pos = {c['k']: i for i, c in enumerate(cands)}
            for k, v in nat_of.items():
                if k in pos: nac['v'][pos[k]] = v
            mt = dict((r, num(v)) for r, v in m['national'].get('metrics') or [])
            nac['censo'] = mt.get('Inscriptos') or nac['censo']
            nac['votantes'] = mt.get('Votantes') or nac['votantes']
            if 'En blanco' in mt: nac['blancos'] = mt['En blanco']
            if 'Anulados' in mt: nac['nulos'] = mt['Anulados']
            pv = mt.get('Votos positivos') or mt.get('Votos afirmativos')
            if pv:  # outros = positivos menos os candidatos da tabela
                nac['v'][n] = max(0, pv - sum(nac['v'][:n]))
        # ordem: mais votados primeiro (os índices das áreas seguem a nova ordem)
        ordem = sorted(range(n), key=lambda i: -nac['v'][i])
        novo = {o: i for i, o in enumerate(ordem)}
        novo[n] = n
        cands = [cands[o] for o in ordem]
        reord = lambda v: [v[o] for o in ordem] + [v[n]]
        for t in list(prov.values()) + [nac]: t['v'] = reord(t['v'])
        for k, lin in uni.items():
            uni[k] = lin[:4] + [y for a in range(4, len(lin), 2) for y in (novo[lin[a]], lin[a + 1])]
        set1 = d['sets']['1']
        nota = re.sub(r'\s+', ' ', m.get('note') or '').strip()
        saida_el = {
            'eleicao': slug, 'tipo': tipo, 'data': data, 'malha': g['malha'],
            'fonte': set1.get('subtitle') if 'deptos' in (set1.get('subtitle') or '') else '', 'nota': nota,
            'cands': cands, **({'agrup': agrup} if agrup else {}),
            'nac': nac, 'prov': prov, 'uni': uni, 'nomes': nomes,
        }
        json.dump(saida_el, open(os.path.join(saida, 'presidente', f'{slug}.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
        tv = sum(nac['v'])
        print(slug, f"{len(uni)} áreas", ' | '.join(f"{c['n'].split()[-1]} {100 * nac['v'][i] / (tv or 1):.1f}%" for i, c in enumerate(cands[:4])))


if __name__ == '__main__':
    fase, *args = sys.argv[1:]
    {'fase1': fase1, 'fase2': fase2}[fase](*args)
