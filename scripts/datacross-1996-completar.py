#!/usr/bin/env python3
"""
1996, Prefeito: as cidades a que o TSE não dá os votos dos candidatos (votacao_candidato_munzona_1996 sem eles e sem o
voto por seção, entre elas São Paulo e o Rio no 1º turno) recebem os votos do DataCross (camada mun, el_pref_1996_{t}),
pelo número do candidato na cidade — ADR 0111. Os totais (eleitorado, comparecimento, brancos e nulos) ficam os do TSE.
Atualiza public/data/1996/prefeito/{t}/{uf}.json e o resumo br.json.
Uso: python3 scripts/datacross-1996-completar.py
"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from datacross_base import pacote, unidades

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
u = unidades('mun')
pos = {str(i): k for k, i in enumerate(u['id'])}
for t in (1, 2):
    n, cols = pacote(f'v/el_pref_1996_{t}.mun.bin')
    br_p = os.path.join(RAIZ, f'public/data/1996/prefeito/{t}/br.json')
    br = json.load(open(br_p, encoding='utf8')) if os.path.exists(br_p) else None
    for f in sorted(os.listdir(os.path.join(RAIZ, f'public/data/1996/prefeito/{t}'))):
        if len(f) != 7 or f == 'br.json':
            continue
        p = os.path.join(RAIZ, f'public/data/1996/prefeito/{t}/{f}')
        a = json.load(open(p, encoding='utf8'))
        psg = {x['sg']: i for i, x in enumerate(a['partidos'])}
        feitos = []
        for ib, reg in a['mun'].items():
            if reg['c'] or ib not in pos:
                continue
            k = pos[ib]
            meus = {c['n']: i for i, c in enumerate(a['cands']) if c.get('mun') == ib}
            votos = {}
            for col, arr in cols.items():
                if col.startswith('v') and col[1:].isdigit() and not np.isnan(arr[k]) and arr[k] > 0:
                    votos[col[1:]] = int(arr[k])
            if not votos and not meus:
                continue  # cidade sem eleição registrada (nem no TSE nem no DataCross)
            if not votos or any(num not in meus for num in votos):
                print(f'  {f[:2]} {ib}: candidatos do DataCross sem par ({sorted(votos)} x {sorted(meus)})')
                continue
            soma = sum(votos.values())
            if reg['t'][3] and abs(soma - reg['t'][3]) > max(2, 0.005 * reg['t'][3]):
                print(f'  {f[:2]} {ib}: soma {soma} ≠ válidos do TSE {reg["t"][3]} — fica sem')
                continue
            pares = sorted(((meus[num], v) for num, v in votos.items()), key=lambda x: -x[1])
            reg['c'] = [x for par in pares for x in par]
            for idx, v in pares:
                a['total']['c'][idx] += v
                j = psg.get(a['cands'][idx]['partido'])
                if j is not None:
                    reg['p'][j] += v
                    a['total']['p'][j] += v
            j = max(range(len(reg['p'])), key=lambda x: reg['p'][x])
            sg = a['partidos'][j]['sg']
            if br is not None:
                if sg not in br['partidos']:
                    br['partidos'].append(sg)
                nome = next((c['nome'] for c in a['cands'] if c.get('mun') == ib and c['partido'] == sg), '')
                br['mun'][ib] = [br['partidos'].index(sg), round(1000 * reg['p'][j] / max(1, reg['t'][3] or soma)), nome]
            feitos.append(ib)
        if feitos:
            a['fonte'] = (a.get('fonte') or 'TSE') + f'; votos dos candidatos em {len(feitos)} cidade(s) sem eles no TSE: DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz)'
            json.dump(a, open(p, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
            print(f'{t}º turno {f[:2]}: {len(feitos)} cidades completadas')
    if br is not None:
        json.dump(br, open(br_p, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
