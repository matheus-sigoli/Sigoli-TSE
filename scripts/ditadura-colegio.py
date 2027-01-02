"""
Eleições indiretas de Presidente e Vice na ditadura (ADR 0150): os votos do Congresso (1964, 1966) e do Colégio
Eleitoral (1974, 1978, 1985) por estado, lidos dos dois vídeos de Nathan Fabrício («Como os estados votaram para
presidente na Ditadura Militar», partes 1 e 2), em data/ditadura-colegio.csv. Grava o resultado por estado
(/data/{ano}/{cargo}/{turno}/br.json e estados.json, como a República Velha). 1969 (Médici) não está nos vídeos.
Uso: python3 scripts/ditadura-colegio.py
"""
import csv, json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from importlib import import_module
vices = import_module('vices-chapas')
from collections import defaultdict

FONTE = ('Vídeos «Como os estados votaram para presidente na Ditadura Militar», partes 1 e 2, de Nathan Fabrício '
         '(YouTube): votos de cada bancada estadual (senadores, deputados federais e, a partir de 1974, delegados das '
         'assembleias); eleição indireta, sem voto popular')
# candidatos de cada eleição, na ordem das colunas votos1 e votos2 da planilha
ELEICOES = {
    ('1964', 'presidente', 1): [('Castelo Branco', 'SEM PARTIDO', True)],  # na cor da ARENA (CORES)
    ('1964', 'vice-presidente', 1): [('Auro de Moura Andrade', 'PSD', False), ('José Maria Alkmin', 'PSD', False)],
    ('1964', 'vice-presidente', 2): [('José Maria Alkmin', 'PSD', True)],
    ('1966', 'presidente', 1): [('Costa e Silva', 'ARENA', True)],
    ('1974', 'presidente', 1): [('Ulysses Guimarães', 'MDB', False), ('Ernesto Geisel', 'ARENA', True)],
    ('1978', 'presidente', 1): [('Euler Bentes Monteiro', 'MDB', False), ('João Figueiredo', 'ARENA', True)],
    ('1985', 'presidente', 1): [('Tancredo Neves', 'PMDB', True), ('Paulo Maluf', 'PDS', False)],
}
# partido dos votados avulsos (votos de protesto), pelo que eram na época; Sanchez Galdeano sem partido conhecido
AVULSOS = {'Juarez Távora': 'PDC', 'Eurico Dutra': 'PSD', 'Milton Campos': 'UDN', 'Ranieri Mazzilli': 'PSD',
           'Auro Moura de Andrade': 'PSD', 'Antônio Sanchez Galdeano': ''}
NOMES = {'Auro Moura de Andrade': 'Auro de Moura Andrade'}
CORES = {'Castelo Branco': 'ARENA'}
# candidato único: as abstenções entram como «candidato» para a % não ficar em 100% (o total de 1966 é o do Congresso,
# 471 membros, da Wikipedia / Folha de S.Paulo de 4/10/1966; o vídeo não dá as abstenções de 1966 por estado)
UNICO = {('1964', 'presidente', 1): None, ('1964', 'vice-presidente', 2): None, ('1966', 'presidente', 1): 471 - 294}
NOTA_UNICO = 'Candidato único: as abstenções aparecem como «Abstenções» para a porcentagem descontar quem não votou.'
NOTAS = {
    ('1964', 'vice-presidente', 1): 'Nenhum candidato teve maioria absoluta: houve 2º escrutínio.',
    ('1964', 'vice-presidente', 2): '2º escrutínio. Maranhão: o vídeo pinta Maranhão e Piauí juntos com um painel só (dado ao Piauí); o Maranhão é o total do vídeo menos os outros estados.',
    ('1966', 'presidente', 1): 'O MDB se absteve: 177 abstenções de 471 membros do Congresso (Wikipedia, Folha de S.Paulo de 4/10/1966); o vídeo não as dá por estado, então os estados ficam sem elas.',
    ('1974', 'presidente', 1): 'No vídeo, Maranhão e Piauí, e Ceará e Pernambuco, têm os mesmos números; a soma dos estados dá 3 votos a mais para Geisel que o total do vídeo (400).',
}
ID = lambda nome: '_' + ''.join(ch for ch in nome.upper() if ch.isalnum())

linhas = defaultdict(list)
with open('data/ditadura-colegio.csv', encoding='utf-8') as f:
    for r in csv.DictReader(f):
        linhas[(r['ano'], r['cargo'], int(r['turno']))].append(r)

for chave, cands in ELEICOES.items():
    ano, cargo, turno = chave
    rs = linhas[chave]
    assert rs, chave
    avulsos = []
    for r in rs:
        for par in filter(None, r['outros'].split(',')):
            nome = par.split('=')[0].strip()
            if nome not in avulsos: avulsos.append(nome)
    unico = chave in UNICO
    lista = [{'id': ID(n), 'n': '', 'nome': n, 'partido': p, 'eleito': e, 'situacao': 'Eleito' if e else 'Não eleito', **({'cor': CORES[n]} if n in CORES else {})} for n, p, e in cands]
    lista += [{'id': ID(NOMES.get(n, n)), 'n': '', 'nome': NOMES.get(n, n), 'partido': AVULSOS[n], 'eleito': False, 'situacao': 'Não eleito'} for n in avulsos]
    if unico: lista.append({'id': '_ABSTENCOES', 'n': '', 'nome': 'Abstenções', 'partido': 'Abstenção', 'eleito': False, 'situacao': 'Não votou'})
    mun = {}
    for r in rs:
        c = [int(r['votos1'])] + ([int(r['votos2'])] if len(cands) == 2 else []) + [0] * len(avulsos)
        for par in filter(None, r['outros'].split(',')):
            nome, v = par.split('='); c[len(cands) + avulsos.index(nome.strip())] += int(v)
        ab = int(r['abstencoes']) if r['abstencoes'] else None
        if unico: c.append(ab or 0)
        validos = sum(c) - (ab or 0 if unico else 0)
        # [eleitorado (membros), comparecimento, abstenção, válidos, brancos, nulos]; sem a abstenção no vídeo, o eleitorado fica 0
        # candidato único: a base da porcentagem (t[3]) inclui as abstenções
        mun[r['uf']] = {'t': [validos + ab if ab is not None else 0, validos, ab or 0, sum(c), 0, 0], 'c': c, 'p': []}
    soma = [sum(m['c'][i] for m in mun.values()) for i in range(len(lista))]
    t = [sum(m['t'][i] for m in mun.values()) for i in range(6)]
    if unico and UNICO[chave] is not None:  # 1966: só o total nacional das abstenções
        soma[-1] = UNICO[chave]; t[0] = t[1] + UNICO[chave]; t[2] = UNICO[chave]; t[3] = t[1] + UNICO[chave]
    nota = NOTAS.get(chave, '')
    arq = {'v': 1, 'cargo': cargo, 'turno': turno, 'abr': 'br', 'tipo': 'maj', 'vagas': 1, 'atualizado': '', 'cands': lista, 'partidos': [],
           'total': {'t': t, 'c': soma, 'p': []}, 'mun': mun,
           'fonte': ' '.join(x for x in [FONTE + '.', NOTA_UNICO if unico else '', nota] if x).rstrip('.'), 'soEstados': True,
           'pintam': {'c': sorted({max(range(len(m['c'])), key=lambda i: m['c'][i]) for m in mun.values() if sum(m['c'])}), 'p': []}}
    if cargo == 'presidente': vices.aplicar(int(ano), arq)  # vice da chapa (ADR 0152)
    pasta = f'public/data/{ano}/{cargo}/{turno}'
    os.makedirs(pasta, exist_ok=True)
    for nome in ('br.json', 'estados.json'):
        json.dump(arq, open(f'{pasta}/{nome}', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(ano, cargo, turno, len(mun), 'estados', soma)
