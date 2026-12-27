#!/usr/bin/env python3
"""
1996, Prefeito, 2º turno: o arquivo do TSE de 1996 não traz o 2º turno; os votos vêm do DataCross (el_pref_1996_2,
camada mun), com os candidatos do 1º turno da mesma cidade (pelo número) — ADR 0111.
Grava public/data/1996/prefeito/2/{uf}.json, o resumo br.json e public/data/1996/segundo-turno.json.
Uso: python3 scripts/datacross-1996-segundo-turno.py
"""
import json, os, sys
from collections import defaultdict
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from datacross_base import pacote, unidades, nomes

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UFS = {v: k for k, v in json.load(open(os.path.join(RAIZ, 'scripts/ufs-codigo.json'))).items()}
u = unidades('mun')
n, cols = pacote('v/el_pref_1996_2.mun.bin')
nm = nomes('el_pref_1996_2')
g = lambda k, i: 0 if k not in cols or np.isnan(cols[k][i]) else int(cols[k][i])
por_uf = defaultdict(dict)
for i in range(n):
    votos = {c[1:]: int(cols[c][i]) for c in cols if c.startswith('v') and c[1:].isdigit() and not np.isnan(cols[c][i]) and cols[c][i] > 0}
    if votos:
        por_uf[UFS[str(u['id'][i])[:2]]][str(u['id'][i])] = (votos, i)
FONTE = 'DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz): 2º turno de 1996, que o arquivo do TSE não traz'
pasta = os.path.join(RAIZ, 'public/data/1996/prefeito/2')
os.makedirs(pasta, exist_ok=True)
resumo = {'v': 1, 'cargo': 'prefeito', 'turno': 2, 'abr': 'br', 'tipo': 'prop', 'resumo': True, 'municipal': True,
          'partidos': [], 'total': {'t': [0] * 6}, 'eleitos': {}, 'bancadas': [], 'mun': {}}
bancadas, segundo = defaultdict(int), {}
for uf, cidades in sorted(por_uf.items()):
    t1 = json.load(open(os.path.join(RAIZ, f'public/data/1996/prefeito/1/{uf}.json'), encoding='utf8'))
    cands, mun, sgs = [], {}, []
    for ib, (votos, i) in sorted(cidades.items()):
        doT1 = {c['n']: c for c in t1['cands'] if c.get('mun') == ib}
        dc = nm.get(ib, {})
        if any(num not in doT1 for num in votos):
            print(f'{uf} {ib}: candidato do 2º turno sem par no 1º ({sorted(votos)})'); continue
        reg = {'t': [g('aptos', i), g('comp', i), max(0, g('aptos', i) - g('comp', i)), sum(votos.values()), g('brancos', i), g('nulos', i)], 'c': []}
        for num, v in sorted(votos.items(), key=lambda x: -x[1]):
            c = dict(doT1[num]); el = bool((dc.get(num) or [None, None, 0])[2])
            c.update({'eleito': el, 'situacao': 'Eleito' if el else 'Não eleito', 'votos': v})
            cands.append(c); reg['c'].append((len(cands) - 1, v))
            if c['partido'] not in sgs:
                sgs.append(c['partido'])
            if el:
                bancadas[c['partido']] += 1
        mun[ib] = reg
    if not mun:
        continue
    ordem = sorted(range(len(cands)), key=lambda k: -cands[k]['votos'])
    novo = {k: j for j, k in enumerate(ordem)}
    psg = {s: j for j, s in enumerate(sgs)}
    tot_c, tot_p, tot_t = [cands[k]['votos'] for k in ordem], [0] * len(sgs), [0] * 6
    for ib, reg in mun.items():
        p = [0] * len(sgs)
        for k, v in reg['c']:
            p[psg[cands[k]['partido']]] += v
        reg['c'] = [x for k, v in reg['c'] for x in (novo[k], v)]
        reg['p'] = p
        tot_p = [a + b for a, b in zip(tot_p, p)]
        tot_t = [a + b for a, b in zip(tot_t, reg['t'])]
        j = max(range(len(p)), key=lambda x: p[x])
        if sgs[j] not in resumo['partidos']:
            resumo['partidos'].append(sgs[j])
        nome = next((cands[k]['nome'] for k in ordem if cands[k].get('mun') == ib and cands[k]['partido'] == sgs[j]), '')
        resumo['mun'][ib] = [resumo['partidos'].index(sgs[j]), round(1000 * p[j] / max(1, reg['t'][3])), nome]
    lista = [{k: v for k, v in cands[k].items() if k != 'votos'} for k in ordem]
    arq = {'v': 1, 'cargo': 'prefeito', 'turno': 2, 'abr': uf, 'tipo': 'prop', 'vagas': sum(1 for c in lista if c['eleito']),
           'atualizado': '', 'fonte': FONTE, 'cands': lista, 'partidos': [{'sg': s, 'n': ''} for s in sgs],
           'total': {'t': tot_t, 'c': tot_c, 'p': tot_p}, 'mun': mun, 'municipal': True}
    json.dump(arq, open(f'{pasta}/{uf}.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    resumo['total']['t'] = [a + b for a, b in zip(resumo['total']['t'], tot_t)]
    segundo[uf] = sorted(mun)
    print(f'{uf}: {len(mun)} cidades no 2º turno')
resumo['bancadas'] = sorted(bancadas.items(), key=lambda x: -x[1])
json.dump(resumo, open(f'{pasta}/br.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
for destino in ('public/data/1996/segundo-turno.json', 'src/lib/segundo-turno-prefeito-1996.json'):
    json.dump(segundo, open(os.path.join(RAIZ, destino), 'w'), ensure_ascii=False, separators=(',', ':'))
