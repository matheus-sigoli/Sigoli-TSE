#!/usr/bin/env python3
"""
Israel, eleições para o Knesset 16ª–25ª (2003–2022) → public/data/il/knesset/{eleição}.json (formato de src/lib/simples.ts).
Fonte: Comissão Central de Eleições, resultados oficiais (data.gov.il, conjunto votes-knesset: por localidade 19ª–25ª, por
urna 16ª–18ª, somadas aqui por localidade). Níveis: distrito (n1) e autoridade local (n3: cidade, conselho local ou conselho
regional), pelo dicionário de localidades do governo (data.gov.il). Os "envelopes duplos" (soldados, diplomatas, presos…)
não têm lugar: vão em `ext`. Nomes das listas: anexo do memorando oficial de resultados de cada eleição
(data/israel/listas.json, conferido pela soma nacional de votos de cada letra).
Uso: python3 scripts/israel/montar.py PASTA_IL_FONTES
"""
import collections, gzip, json, os, sys

F = sys.argv[1]
SAIDA = 'public/data/il/knesset'
os.makedirs(SAIDA, exist_ok=True)
ld = lambda p: json.load(gzip.open(os.path.join(F, p)))
DIST = {'ירושלים': 'JM', 'הצפון': 'N', 'חיפה': 'H', 'המרכז': 'C', 'תל אביב': 'TA', 'הדרום': 'S', 'יהודה והשומרון': 'JS'}
D = {int(x['Code']): x for x in ld('dic/data-dictionary-person-9b17a3f4.json.gz')['linhas']}
A = ld('dic/municipal-authorities-c4916937.json.gz')['linhas']
cod_aut = {a['LocalAuthorityName'].strip(): str(a['LocalAuthorityCode']) for a in A}
def aut_de(x):
    m = x['מעמד מוניציפלי']
    if m in ('עירייה', 'מועצה מקומית'): return cod_aut.get(x['Name_Hebrew'].strip())
    return cod_aut.get((m or '').strip())
BASE = {'_id', 'סמל ועדה', 'שם ישוב', 'סמל ישוב', 'בזב', "בז''ב", 'בוחרים', 'מצביעים', 'פסולים', 'כשרים', 'סמל קלפי', 'מספר קלפי', 'ת. עדכון', 'כתובת', 'ברזל', 'קלפי', 'ריכוז', 'שופט'}
ANOS = {16: (2003, '28/01/2003'), 17: (2006, '28/03/2006'), 18: (2009, '10/02/2009'), 19: (2013, '22/01/2013'), 20: (2015, '17/03/2015'),
        21: (2019, '09/04/2019'), 22: (2019, '17/09/2019'), 23: (2020, '02/03/2020'), 24: (2021, '23/03/2021'), 25: (2022, '01/11/2022')}
SLUG = {21: '2019-04', 22: '2019-09'}
LISTAS = json.load(open('data/israel/listas.json', encoding='utf8'))
def num(v):
    try: return int(float(v))
    except (TypeError, ValueError): return 0
# nome → código (a 17ª não traz o código da localidade)
nome_cod = {}
for k in range(18, 26):
    arq = f'votos/{k}-ishuv.json.gz' if os.path.exists(os.path.join(F, f'votos/{k}-ishuv.json.gz')) else f'votos/{k}-kalpi.json.gz'
    for x in ld(arq)['linhas']:
        if x.get('סמל ישוב') not in (None, ''): nome_cod.setdefault((x['שם ישוב'] or '').strip(), num(x['סמל ישוב']))
for x in D.values(): nome_cod.setdefault(x['Name_Hebrew'].strip(), int(x['Code']))
problemas = []
semlugar = collections.Counter()
for k, (ano, data) in ANOS.items():
    d = ld(f'votos/{k}-kalpi.json.gz')  # por urna: o arquivo por localidade da 19ª não traz os envelopes duplos
    letras = [c for c in d['campos'] if c not in BASE]
    por = collections.defaultdict(lambda: collections.Counter())
    for x in d['linhas']:
        nome = (x['שם ישוב'] or '').strip()
        cod = num(x['סמל ישוב']) if str(x.get('סמל ישוב') or '').strip().replace('.', '').isdigit() else nome_cod.get(nome)
        if 'מעטפות' in nome or cod in (0, 9999, 99999): cod = 0
        if cod is None: problemas.append(f'{k}: sem código {x["שם ישוב"]}'); cod = -1
        c = por[cod]
        c['_insc'] += num(x.get('בזב') or x.get("בז''ב") or x.get('בוחרים'))
        c['_vot'] += num(x.get('מצביעים')); c['_nul'] += num(x.get('פסולים')); c['_val'] += num(x.get('כשרים'))
        for l in letras: c[l] += num(x.get(l))
    lst = LISTAS[str(k)]
    tot = collections.Counter()
    for c in por.values(): tot.update({l: c[l] for l in letras})
    # letras com voto que não estão no memorando: falha (não inventar)
    falta = [l for l in letras if tot[l] and l not in lst]
    if falta: sys.exit(f'{k}: letras sem nome {falta}')
    cands = [l for l in sorted(lst, key=lambda l: -tot[l]) if tot[l] > 0]
    def linha(c):
        nul = c['_nul'] if c['_nul'] else max(c['_vot'] - c['_val'], 0)
        return [c['_insc'], c['_vot'], 0, nul] + [c[l] for l in cands]
    n1, n3, nomes, ext = collections.defaultdict(collections.Counter), collections.defaultdict(collections.Counter), {}, collections.Counter()
    for cod, c in por.items():
        x = D.get(cod)
        if cod == 0:
            ext.update(c); continue  # envelopes duplos/externos: soldados, diplomatas, presos, hospitalizados…
        if x is None:
            semlugar[k] += sum(c[l] for l in cands); problemas.append(f'{k}: localidade {cod} fora do dicionário ({sum(c[l] for l in cands)} votos)')
            continue
        n1[DIST[x['District']]].update(c)
        a = aut_de(x)
        if a: n3[a].update(c)
    nac = collections.Counter()
    for c in por.values(): nac.update(c)
    for a in A: nomes[str(a['LocalAuthorityCode'])] = a['LocalAuthorityName'].strip()
    out = {'eleicao': SLUG.get(k, str(ano)), 'data': data,
           'cands': [{'k': lst[l]['k'], 'n': lst[l]['n'], 's': l, **({'cor': lst[l]['cor']} if lst[l].get('cor') else {})} for l in cands],
           'nac': linha(nac), 'n1': {i: linha(c) for i, c in n1.items()}, 'n3': {i: linha(c) for i, c in n3.items()},
           'nomes': {i: nomes[i] for i in n3}, 'ext': linha(ext)}
    json.dump(out, open(f'{SAIDA}/{out["eleicao"]}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    v = sum(out['nac'][4:])
    print(k, out['eleicao'], len(n3), 'autoridades;', ', '.join(f"{lst[l]['n']} {tot[l] / v:.2%}" for l in cands[:4]), '| envelopes', sum(ext[l] for l in cands))
print('sem localidade no dicionário (só no total do país):', dict(semlugar))
print('\n'.join(problemas[:15]) or 'sem problemas')
