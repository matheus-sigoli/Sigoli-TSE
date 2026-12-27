#!/usr/bin/env python3
"""Distrito Federal 1994 por zona eleitoral (12 zonas) — tabelas 7.1.3.7 a 7.1.3.10 do anuário estatístico do DF (fonte
TRE-DF), em fotos do acervo («DF 1994 PRESIDENTE», «DF 1994 SENADO», «DF 1994 GOVERNO 1T» e «2T»), transcritas em
data/pesquisa/df-1994-zonas.py. As zonas somam exatamente o total impresso de cada tabela, e no 1º turno do governador e no
2º turno cada zona fecha com o seu total.
- Presidente e Governador: votos por partido/coligação, ligados ao candidato do arquivo do TSE do DF pelo partido.
  1º turno do governador: só votos válidos (sem brancos e nulos); 2º turno: com brancos e nulos.
- Senador: votos por coligação (dois votos por eleitor), sem nomes por candidato; cada coligação leva o nome dos seus
  candidatos no arquivo do TSE.
Zonas: as 14 zonas do desenho de 1998, com a 13ª juntada à 4ª e a 14ª à 1ª (zonas criadas depois de 1994; a 12ª, Ceilândia
Sul, já existia e saiu da 8ª) — traçado estimado.
Uso: python3 scripts/extrair/acervo-df-1994-zonas.py"""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from malha_svg import feicoes, topologia
from shapely.ops import unary_union

D = {}
exec(open('data/pesquisa/df-1994-zonas.py', encoding='utf8').read(), D)
IB = '5300108'
JUNTA = {13: 4, 14: 1}

# malha
t = json.load(open('public/geo/1998/zonas-cidade/df.json', encoding='utf8'))
grupos = {}
for _, (g, p) in feicoes(t, 'zonas').items():
    z = int(p['zona']); grupos.setdefault(JUNTA.get(z, z), []).append(g)
feats = [(f'{IB}-{z}', unary_union(gs).buffer(0), {'id': f'{IB}-{z}', 'ibge': IB, 'zona': str(z)}) for z, gs in sorted(grupos.items())]
assert len(feats) == 12
os.makedirs('public/geo/1994/zonas-cidade', exist_ok=True)
json.dump(topologia(feats, 'zonas', tol=0.0003), open('public/geo/1994/zonas-cidade/df.json', 'w', encoding='utf8'), separators=(',', ':'))

FONTE = 'Acervo Sigoli.TSE — anuário estatístico do DF, tabelas 7.1.3.7 a 7.1.3.10 (TRE-DF), votos por zona eleitoral'
ZONAS = 'Zonas: as de 1998 (EleData-BR, traçado estimado), com a 13ª na 4ª e a 14ª na 1ª'


def gravar(cargo, turno, cands, linhas, extra, nota, base=None):
    """linhas: {zona: [votos na ordem de cands]}; extra(zona) → [eleitorado, comparecimento, abstenção, brancos, nulos]"""
    mun = {}
    for z, c in sorted(linhas.items()):
        e = extra(z)
        mun[f'{IB}-{z}'] = {'t': [e[0], e[1], e[2], sum(c), e[3], e[4]], 'c': c}
    tot_c = [sum(v['c'][i] for v in mun.values()) for i in range(len(cands))]
    tot_t = [sum(v['t'][i] for v in mun.values()) for i in range(6)]
    arq = {'v': 1, 'cargo': cargo, 'turno': turno, 'tipo': 'maj', 'vagas': 2 if cargo == 'senador' else 1,
           'atualizado': '', 'cands': cands, 'partidos': [], 'abr': 'df', 'fonte': f'{FONTE} ({nota}). {ZONAS}',
           'total': {'t': tot_t, 'c': tot_c, 'p': []}, 'mun': mun}
    d = f'public/data/1994/{cargo}/{turno}/zonas-cidade'
    os.makedirs(d, exist_ok=True)
    json.dump(arq, open(f'{d}/df.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(cargo, turno, tot_c)


def por_partido(cargo, turno, cols, linhas):
    base = json.load(open(f'public/data/1994/{cargo}/{turno}/df.json' if cargo != 'presidente'
                          else 'public/data/1994/presidente/1/zonas-cidade/se.json', encoding='utf8'))
    cands = base['cands']
    idx = [next(i for i, c in enumerate(cands) if c['partido'] == p) for p in cols]
    out = {}
    for z, r in linhas.items():
        c = [0] * len(cands)
        for i, v in zip(idx, r):
            c[i] = v
        out[z] = c
    return cands, out


zero = lambda z: [0, 0, 0, 0, 0]
cands, l = por_partido('presidente', 1, ['PSDB', 'PT', 'PRONA', 'PPR', 'PDT', 'PMDB', 'PSC', 'PRN'], D['PRES'])
gravar('presidente', 1, cands, l, zero, 'tab. 7.1.3.8, votos por partido; sem brancos e nulos')
cands, l = por_partido('governador', 1, ['PT', 'PTB', 'PSC', 'PSDB', 'PRONA', 'PDT'], {z: r[1:] for z, r in D['G1'].items()})
gravar('governador', 1, cands, l, zero, 'tab. 7.1.3.9, votos por coligação; sem brancos e nulos')
cands, l = por_partido('governador', 2, ['PT', 'PTB'], {z: r[1:3] for z, r in D['G2'].items()})
gravar('governador', 2, cands, l, lambda z: [0, D['G2'][z][0], 0, D['G2'][z][3], D['G2'][z][4]], 'tab. 7.1.3.10')

# Senador: uma «candidatura» por coligação, com os nomes dos candidatos dela (arquivo do TSE)
SEN = [('FBP', 'Lauro Campos e Carlos Alberto Torres', 'PT', True), ('FP', 'José Roberto Arruda e Márcia Kubitschek', 'PP', True),
       ('BMD', 'Sigmaringa Seixas e Joaquim Vaz', 'PSDB', False), ('PDT', 'Mauro Dantas e Camillo Calazans', 'PDT', False),
       ('PRONA', 'Rui Nogueira', 'PRONA', False), ('FA', 'Laelio Ladeira', 'PSD', False)]
cands = [{'id': '_' + k, 'n': '', 'nome': n, 'partido': p, 'eleito': e, 'situacao': 'Eleito' if e else 'Não eleito'} for k, n, p, e in SEN]
col = {k: i for i, k in enumerate(D['S_COLS'])}
l = {z: [r[col[k]] for k, *_ in SEN] for z, r in D['SEN'].items()}
gravar('senador', 1, cands, l, zero, 'tab. 7.1.3.7, votos por coligação, dois por eleitor; sem brancos e nulos')
