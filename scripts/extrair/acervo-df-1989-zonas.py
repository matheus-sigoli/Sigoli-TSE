#!/usr/bin/env python3
"""Distrito Federal 1989, Presidente por zona eleitoral (11 zonas), nos dois turnos — planilha do acervo «Eleições 1989 e 1990
no Distrito Federal» (abas «1989 - 1T» e «1989 - 2T», tiradas do anuário do DF / TRE-DF), copiada em
data/pesquisa/df-1989-presidente-zonas.csv. Só votos dos candidatos (sem brancos e nulos).
Colunas da planilha ligadas aos candidatos do arquivo nacional pelo partido; três rótulos da planilha não são partidos com
candidato em 1989 e são lidos pelo total do DF no TSE: «PSB» = PSP (Marronzinho, 1.722), «PDL» = PDT (Brizola) e «PDC» =
PDCdoB (Manoel Horta, 371). A coluna «PMB» (2 votos na 1ª zona) não tem candidato no arquivo e fica de fora.
Zonas: as 11 do desenho de 1990 (EleData-BR, traçado estimado, ADR 0102).
Uso: python3 scripts/extrair/acervo-df-1989-zonas.py"""
import csv, json, os, shutil

IB = '5300108'
LER = {'PSB': 'PSP', 'PDL': 'PDT', 'PDC': 'PDCdoB'}
FONTE = ('Acervo Sigoli.TSE — planilha «Eleições 1989 e 1990 no Distrito Federal» (anuário do DF, dados do TRE-DF), votos '
         'dos candidatos por zona eleitoral (sem brancos e nulos)')
rows = list(csv.reader(open('data/pesquisa/df-1989-presidente-zonas.csv', encoding='utf8'), delimiter=';'))
hd = rows[0]
for turno in (1, 2):
    base = json.load(open(f'public/data/1989/presidente/{turno}/br.json', encoding='utf8'))
    cands = base['cands']
    pos = {c['partido']: i for i, c in enumerate(cands)}
    if turno == 2:
        pos = {'Lula': pos['PT'], 'Collor': pos['PRN']}
    mun = {}
    for r in rows[1:]:
        if int(r[0]) != turno:
            continue
        c = [0] * len(cands)
        nomes = hd[2:] if turno == 1 else ['Lula', 'Collor']
        for k, v in zip(nomes, r[2:]):
            k = LER.get(k, k)
            if k in pos:
                c[pos[k]] += int(v)
        mun[f'{IB}-{int(r[1])}'] = {'t': [0, 0, 0, sum(c), 0, 0], 'c': c}
    tot = {'t': [sum(v['t'][i] for v in mun.values()) for i in range(6)],
           'c': [sum(v['c'][i] for v in mun.values()) for i in range(len(cands))], 'p': []}
    arq = {k: base[k] for k in ('v', 'cargo', 'turno', 'tipo', 'vagas', 'atualizado', 'cands', 'partidos')}
    arq.update({'abr': 'df', 'fonte': FONTE, 'total': tot, 'mun': mun})
    d = f'public/data/1989/presidente/{turno}/zonas-cidade'
    os.makedirs(d, exist_ok=True)
    json.dump(arq, open(f'{d}/df.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(turno, len(mun), [(cands[i]['nome'], v) for i, v in enumerate(tot['c']) if v][:6], 'DF no TSE:', base['mun'][IB]['c'][:6])
os.makedirs('public/geo/1989/zonas-cidade', exist_ok=True)
shutil.copy('public/geo/1990/zonas-cidade/df.json', 'public/geo/1989/zonas-cidade/df.json')
