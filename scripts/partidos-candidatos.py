#!/usr/bin/env python3
"""
Partido dos candidatos que entraram sem ele (S/P, «-» ou vazio; em geral, arquivos do DataCross, que não traz o partido
nas eleições antigas), de data/partidos-candidatos.csv (ano, uf, cargo, nome, partido, coligacao opcional, fonte: a Wikipédia ou o próprio
site, quando o mesmo candidato tem o partido no arquivo do Brasil). Troca o partido nos arquivos do estado, do Brasil
(br.json, estados.json) e por zona do cargo. Rodar de novo depois de refazer esses arquivos.
Uso: python3 scripts/partidos-candidatos.py
"""
import csv, glob, json, os
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SEM = {'', 'S/P', '-', 'SP', 'N/I', 'NI'}
regras = {}
for r in csv.DictReader(open(os.path.join(RAIZ, 'data/partidos-candidatos.csv'), encoding='utf8')):
    regras[(r['ano'], r['uf'], r['cargo'], r['nome'])] = (r['partido'], r.get('coligacao') or '')
n = 0
for (ano, uf, cargo, nome), (partido, coligacao) in regras.items():
    for f in glob.glob(os.path.join(RAIZ, f'public/data/{ano}/{cargo}/*/{uf}.json')) + glob.glob(os.path.join(RAIZ, f'public/data/{ano}/{cargo}/*/zonas-cidade/{uf}.json')):
        a = json.load(open(f, encoding='utf8'))
        mudou = False
        for c in a.get('cands', []):
            if c.get('nome') == nome and (c.get('partido') or '').strip() in SEM:
                c['partido'] = partido; mudou = True
            if c.get('nome') == nome and coligacao and not c.get('col'):
                c['col'] = coligacao; mudou = True
        if mudou:
            json.dump(a, open(f, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); n += 1
    for f in glob.glob(os.path.join(RAIZ, f'public/data/{ano}/{cargo}/*/estados.json')) + glob.glob(os.path.join(RAIZ, f'public/data/{ano}/{cargo}/*/br.json')):
        a = json.load(open(f, encoding='utf8'))
        txt = json.dumps(a, ensure_ascii=False)
        mudou = False
        def troca(o):
            global mudou
            if isinstance(o, dict):
                if o.get('nome') == nome and (o.get('partido') or '').strip() in SEM and (o.get('uf') in (None, uf)):
                    o['partido'] = partido; mudou = True
                    if coligacao and not o.get('col'): o['col'] = coligacao
                for v in o.values(): troca(v)
            elif isinstance(o, list):
                for v in o: troca(v)
        if f.endswith('br.json') and a.get('resumo'):
            for e in a.get('eleitos', {}).get(uf, []):
                if e.get('nome') == nome and (e.get('partido') or '').strip() in SEM:
                    e['partido'] = partido; mudou = True
        else:
            troca(a)
        if mudou:
            json.dump(a, open(f, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); n += 1
print(n, 'arquivos')
