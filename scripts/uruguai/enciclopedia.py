#!/usr/bin/env python3
"""
Uruguai, 1922–2004 por departamento a partir da «Enciclopedia Electoral Uruguaya 1900-2010» (Instituto Factum), acervo
Sigoli.TSE (pasta Resultado). ADR 0043.

Lê o texto do PDF (pdftotext -layout) e acha cada tabela pela data da eleição e pelo título. Votos por lema (válidos);
a enciclopédia não traz brancos e anulados nessas tabelas, então inscritos/emitidos/brancos/anulados ficam 0 (sem dado).
- Presidente: 1922, 1926, 1930, 1938, 1942, 1946, 1950, 1966, 1971, 1994; 1999 e 2004 (1º turno, todos os lemas).
- 1926: a tabela por departamento é a do Consejo Nacional de Administración, com os mesmos totais por lema da presidencial
  (escrutínio da Corte Electoral).
- 1954, 1958 e 1962: Consejo Nacional de Gobierno (o Executivo colegiado, sem presidente) → public/data/uy/consejo/.
Confere: soma dos departamentos = linha TOTALES e soma dos lemas = coluna Totales.
Uso: pdftotext -layout ENCICLOPEDIA.pdf uy.txt && python3 scripts/uruguai/enciclopedia.py uy.txt
"""
import json, os, re, sys, unicodedata

L = open(sys.argv[1], encoding='utf-8').read().split('\n')
SAIDA = 'public/data/uy/presidente'
DEP = {'MO': 'Montevideo', 'CA': 'Canelones', 'MA': 'Maldonado', 'RO': 'Rocha', 'TT': 'Treinta y Tres', 'CL': 'Cerro Largo',
       'RV': 'Rivera', 'AR': 'Artigas', 'SA': 'Salto', 'PA': 'Paysandú', 'RN': 'Río Negro', 'SO': 'Soriano', 'CO': 'Colonia',
       'SJ': 'San José', 'FS': 'Flores', 'FD': 'Florida', 'LA': 'Lavalleja', 'DU': 'Durazno', 'TA': 'Tacuarembó'}
norm = lambda s: re.sub(r'[^a-z]', '', unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower())
COD = {norm(v): k for k, v in DEP.items()}
COD['minas'] = 'LA'  # nome antigo de Lavalleja
COR = {'colorado': '#d42a2a', 'nacional': '#5bb6e8', 'frenteamplio': '#2b3a8f', 'nacionalindependiente': '#1f6fa8',
       'unioncivica': '#5d6d7e', 'comunista': '#8b1a1a', 'socialista': '#e06666', 'nuevoespacio': '#3a9d5d',
       'democratacristiano': '#6aa84f', 'fidel': '#a61c3c', 'unionpopular': '#c46a1d', 'independiente': '#7b2d8f'}
problemas = []


def tabela(data, titulo, cols):
    """linhas {dep: [n por coluna]} da tabela com essa data e título; a última coluna é o total"""
    for i, l in enumerate(L):
        if re.search(r'Elecci[oó]n(es)? del? ' + data, l) and '....' not in l and any(titulo in L[j] and '....' not in L[j] for j in range(i + 1, i + 7)):
            break
    else:
        sys.exit(f'tabela não achada: {data} {titulo}')
    out = {}
    for l in L[i + 2:i + 60]:
        m = re.match(r'\s*([^\d]+?)\s{2,}(\d[\d\s,]*)$', l)
        if not m: continue
        nome = norm(m.group(1))
        nums = []
        for t in m.group(2).split():
            if ',' in t: break  # porcentagens (1922)
            nums.append(int(t))
        if nome == 'totales':
            out['BR'] = nums[:cols]
            return out
        if nome in COD:
            out[COD[nome]] = nums[:cols]
    sys.exit(f'sem TOTALES: {data} {titulo}')


# erro de digitação da enciclopédia desfeito por outra fonte que fecha a soma da coluna
# a enciclopédia data 1954 de 24 e de 26/11 (sexta-feira); a eleição foi no domingo, 28/11/1954
DATA = {'1954': '28/11/1954'}
CORRIGE = {('1999', 'RV', 'Partido Nacional'): 24418}  # enc. 20425; Wikipedia 24418 (com ele, departamentos = TOTALES 478.980)


def eleicao(slug, data, partes, nomes, cands={}):
    """partes: [(título, nº de colunas)]; a última parte termina na coluna Totales"""
    tabs = [tabela(data, t, n) for t, n in partes]
    linhas = {k: sum((t[k] for t in tabs), []) for k in tabs[0]}
    for (s, k, lema), v in CORRIGE.items():
        if s == slug: linhas[k][nomes.index(lema)] = v
    assert len(linhas) == 20, (slug, sorted(linhas))
    n = len(nomes)
    for k, v in linhas.items():
        assert len(v) == n + 1, (slug, k, v)
        if sum(v[:n]) != v[n]: problemas.append(f'{slug} {k}: soma dos lemas {sum(v[:n])} ≠ total {v[n]}')
    for j in range(n + 1):
        s = sum(linhas[k][j] for k in DEP)
        if s != linhas['BR'][j]: problemas.append(f'{slug} col {nomes[j] if j < n else "Totales"}: departamentos {s} ≠ TOTALES {linhas["BR"][j]}')
    cs = []
    for lema in nomes:
        k = norm(lema).replace('partido', '') or 'x'
        c = {'k': k, 'n': cands.get(k, lema), 's': lema if k in cands else ''}
        if k in COR: c['cor'] = COR[k]
        cs.append(c)
    ordem = sorted(range(n), key=lambda i: -linhas['BR'][i])
    lin = lambda v: [0, 0, 0, 0] + [v[i] for i in ordem]
    out = {'eleicao': slug, 'data': DATA.get(slug) or data_br(data), 'cands': [cs[i] for i in ordem], 'nac': lin(linhas['BR']),
           'n1': {k: lin(linhas[k]) for k in DEP}, 'n3': {}, 'nomes': {}}
    pasta = 'public/data/uy/consejo' if titulo_cng(partes) else SAIDA
    os.makedirs(pasta, exist_ok=True)
    json.dump(out, open(f'{pasta}/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    val = sum(out['nac'][4:])
    print(slug, ', '.join(f"{c['n']} {out['nac'][4 + i] / val:.2%}" for i, c in enumerate(out['cands'][:3])), f'({val} válidos)')


titulo_cng = lambda partes: partes[0][0].startswith('CONSEJO NACIONAL DE GOBIERNO')


MES = {'enero': 1, 'febrero': 2, 'marzo': 3, 'abril': 4, 'mayo': 5, 'junio': 6, 'julio': 7, 'agosto': 8, 'septiembre': 9,
       'octubre': 10, 'noviembre': 11, 'diciembre': 12}
def data_br(d):
    dia, mes, ano = re.match(r'(\d+) de (\w+) de (\d+)', d).groups()
    return f'{int(dia):02d}/{MES[mes]:02d}/{ano}'


PR = 'PRESIDENTE DE LA REPÚBLICA - Resultado en cifras'
CNG = 'CONSEJO NACIONAL DE GOBIERNO - Resultado en cifras'
C, N, FA = 'Partido Colorado', 'Partido Nacional', 'Frente Amplio'
NI, UC, PC, PS = 'Partido Nacional Independiente', 'Unión Cívica', 'Partido Comunista', 'Partido Socialista'
eleicao('1922', '26 de noviembre de 1922', [(PR + ' y porcentajes', 4)], [C, N, PC])
eleicao('1926', '28 de noviembre de 1926', [('CONSEJO NACIONAL DE ADMINISTRACIÓN - Resultado en cifras', 5)], [C, N, 'Partido Blanco', PC])
eleicao('1930', '30 de noviembre de 1930', [(PR, 4)], [C, N, PC])
eleicao('1938', '27 de marzo de 1938', [('PRESIDENTE DE LA REPÚBLICA - Resultado por cifras', 5)],
        [C, N, 'Por las Libertades Políticas', 'Concentración Cándida Díaz de Saravia'])
eleicao('1942', '29 de noviembre de 1942', [(PR, 8)], [C, N, NI, UC, PC, PS, 'Por la Concordancia'])
eleicao('1946', '24 de noviembre de 1946', [(PR, 6)], [C, N, NI, UC, PC])
eleicao('1950', '26 de noviembre de 1950', [(PR + ' (1/2)', 6), (PR + ' (2/2)', 6)],
        [C, N, NI, UC, PC, PS, 'Partido Demócrata', 'La Concordancia', 'Partido Liberal', 'Partido del Pueblo', 'Defensa Derechos Ciudadanos'])
eleicao('1954', '26 de noviembre de 1954', [(CNG, 9)], [C, N, NI, UC, PS, PC, 'Frente Anticolegialista del Pueblo', 'Partido Obrero'])
eleicao('1958', '30 de noviembre de 1958', [(CNG + ' (1/2)', 6), (CNG + ' (2/2)', 6)],
        [N, C, UC, PS, PC, 'Unión Demócrata Reformista', 'Movimiento Renovador', 'Partido Obrero Revolucionario',
         'Clases Pasivas y Seguridad Social', 'Partido Laborista', 'Frente Obrero Sindical'])
eleicao('1962', '25 de noviembre de 1962', [(CNG + ' (1/2)', 6), (CNG + ' (2/2)', 7)],
        [N, C, 'FIdeL', 'Partido Demócrata Cristiano', 'Unión Popular', 'Movimiento Progresista', 'Partido Obrero Revolucionario',
         'Por el Departamento de Solís', 'Partido Federal', 'Partido de los Trabajadores', 'Partido Liberal', 'Movimiento Revolucionario Oriental'])
eleicao('1966', '27 de noviembre de 1966', [(PR + ' (1/2)', 6), (PR + ' (2/2)', 6)],
        [C, N, 'FIdeL', 'Partido Demócrata Cristiano', PS, 'Movimiento Cívico Cristiano', 'Unión Popular', 'Partido Agrario y del Trabajo',
         'Por el Departamento de Solís', 'Partido Federal', 'Partido Liberal'])
eleicao('1971', '28 de noviembre de 1971', [(PR, 8)],
        [C, N, FA, 'Unión Radical Cristiana', 'Partido de Jubilados y Pensionistas', 'Movimiento Justiciero', 'Partido Juventud por el Desarrollo Oriental'])
P94 = 'PRESIDENCIA DE LA REPÚBLICA - Resultado en cifras'
eleicao('1994', '27 de noviembre de 1994', [(P94 + ' (1/2)', 8), (P94 + ' (2/2)', 8)],
        [C, N, FA, 'Nuevo Espacio', 'Partido Verde', 'Partido del Sol', 'Partido Azul', UC, 'Por la Seguridad Social', 'Partido Alianza Oriental',
         'Partido de los Trabajadores', 'Movimiento Justiciero', 'Partido Demócrata Liberal', 'Partido Republicano', 'Movimiento Progresista'])
EP = 'Encuentro Progresista-Frente Amplio'
eleicao('1999', '31 de octubre de 1999', [('PRESIDENTE DE LA REPÚBLICA - Resultados en cifras', 6)], [EP, C, N, 'Nuevo Espacio', UC],
        {'encuentroprogresistafrenteamplio': 'Tabaré Vázquez', 'colorado': 'Jorge Batlle', 'nacional': 'Luis Alberto Lacalle'})
eleicao('2004', '31 de octubre de 2004', [('PRESIDENTE DE LA REPÚBLICA - Resultado final el cifras', 9)],
        ['Encuentro Progresista-Frente Amplio-Nueva Mayoría', N, C, 'Partido Independiente', 'Partido Intransigente', UC, 'Partido Liberal',
         'Partido de los Trabajadores'],
        {'encuentroprogresistafrenteamplionuevamayoria': 'Tabaré Vázquez', 'nacional': 'Jorge Larrañaga', 'colorado': 'Guillermo Stirling'})
print('\n'.join(problemas) or 'tudo confere')
