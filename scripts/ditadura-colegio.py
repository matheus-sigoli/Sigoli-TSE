"""
Eleições indiretas de Presidente e Vice na ditadura (ADR 0150): os votos do Congresso (1964, 1966) e do Colégio
Eleitoral (1974, 1978, 1985) por estado, lidos dos dois vídeos de Nathan Fabrício («Como os estados votaram para
presidente na Ditadura Militar», partes 1 e 2), em data/ditadura-colegio.csv. Grava o resultado por estado
(/data/{ano}/{cargo}/{turno}/br.json e estados.json, como a República Velha). 1969 (Médici) não está nos vídeos.
Uso: python3 scripts/ditadura-colegio.py
"""
import csv, json, os
from collections import defaultdict

FONTE = ('Vídeos «Como os estados votaram para presidente na Ditadura Militar», partes 1 e 2, de Nathan Fabrício '
         '(YouTube): votos de cada bancada estadual (senadores, deputados federais e, a partir de 1974, delegados das '
         'assembleias); eleição indireta, sem voto popular')
# candidatos de cada eleição, na ordem das colunas votos1 e votos2 da planilha
ELEICOES = {
    ('1964', 'presidente', 1): [('Castelo Branco', 'SEM PARTIDO', True)],
    ('1964', 'vice-presidente', 1): [('Auro de Moura Andrade', 'PSD', False), ('José Maria Alkmin', 'PSD', False)],
    ('1964', 'vice-presidente', 2): [('José Maria Alkmin', 'PSD', True)],
    ('1966', 'presidente', 1): [('Costa e Silva', 'ARENA', True)],
    ('1974', 'presidente', 1): [('Ulysses Guimarães', 'MDB', False), ('Ernesto Geisel', 'ARENA', True)],
    ('1978', 'presidente', 1): [('Euler Bentes Monteiro', 'MDB', False), ('João Figueiredo', 'ARENA', True)],
    ('1985', 'presidente', 1): [('Tancredo Neves', 'PMDB', True), ('Paulo Maluf', 'PDS', False)],
}
NOTAS = {
    ('1964', 'vice-presidente', 1): 'Nenhum candidato teve maioria absoluta: houve 2º escrutínio.',
    ('1964', 'vice-presidente', 2): '2º escrutínio. Maranhão: o vídeo pinta Maranhão e Piauí juntos com um painel só (dado ao Piauí); o Maranhão é o total do vídeo menos os outros estados.',
    ('1966', 'presidente', 1): 'O MDB se absteve; o vídeo não dá as abstenções por estado.',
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
    temOutros = any(r['outros'] for r in rs)
    lista = [{'id': ID(n), 'n': '', 'nome': n, 'partido': p, 'eleito': e, 'situacao': 'Eleito' if e else 'Não eleito'} for n, p, e in cands]
    if temOutros:
        lista.append({'id': '_OUTROS', 'n': '', 'nome': 'Outros', 'partido': 'Outros', 'eleito': False, 'situacao': 'Não eleito'})
    mun, outrosNomes = {}, defaultdict(int)
    for r in rs:
        c = [int(r['votos1'])] + ([int(r['votos2'])] if len(cands) == 2 else [])
        outros = 0
        for par in filter(None, r['outros'].split(',')):
            nome, v = par.split('='); outros += int(v); outrosNomes[nome.strip()] += int(v)
        if temOutros: c.append(outros)
        validos = sum(c); ab = int(r['abstencoes']) if r['abstencoes'] else None
        # [eleitorado (membros), comparecimento, abstenção, válidos, brancos, nulos]; sem a abstenção no vídeo, o eleitorado fica 0
        mun[r['uf']] = {'t': [validos + ab if ab is not None else 0, validos, ab or 0, validos, 0, 0], 'c': c, 'p': []}
    soma = [sum(m['c'][i] for m in mun.values()) for i in range(len(lista))]
    t = [sum(m['t'][i] for m in mun.values()) for i in range(6)]
    nota = NOTAS.get(chave, '')
    outrosTxt = ('Outros: ' + ', '.join(f'{n} {v}' for n, v in sorted(outrosNomes.items(), key=lambda x: -x[1])) + '.') if outrosNomes else ''
    arq = {'v': 1, 'cargo': cargo, 'turno': turno, 'abr': 'br', 'tipo': 'maj', 'vagas': 1, 'atualizado': '', 'cands': lista, 'partidos': [],
           'total': {'t': t, 'c': soma, 'p': []}, 'mun': mun,
           'fonte': ' '.join(x for x in [FONTE + '.', outrosTxt, nota] if x).rstrip('.'), 'soEstados': True,
           'pintam': {'c': [i for i in range(len(cands))], 'p': []}}
    pasta = f'public/data/{ano}/{cargo}/{turno}'
    os.makedirs(pasta, exist_ok=True)
    for nome in ('br.json', 'estados.json'):
        json.dump(arq, open(f'{pasta}/{nome}', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(ano, cargo, turno, len(mun), 'estados', soma)
