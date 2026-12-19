#!/usr/bin/env python3
"""
França: a fonte dos resultados troca as letras acentuadas por "?" no nome de ~20% das comunas ("Cl?Menciat").
Corrige os nomes em public/data/fr/{presidente,legislativas,europeias}/*.json:
1. pelo código, com o nome das comunas e comunas delegadas de 2024 (Etalab);
2. sem o código (comuna que deixou de existir): pelo nome de 2024 do mesmo departamento que bate com o nome quebrado,
   lendo cada "?" como uma letra qualquer;
3. palavras comuns (nomes de regiões do exterior, "Département").
Também põe os acentos que faltam em alguns candidatos.
Uso: python3 scripts/franca/corrigir-nomes.py COMUNAS.geojson.gz DELEGADAS.geojson.gz
"""
import glob, gzip, json, re, sys, unicodedata

nm = {}
for f in sys.argv[1:3]:
    for ft in json.load(gzip.open(f))['features']:
        nm[ft['properties']['code']] = ft['properties']['nom']
por_dep = {}
for c, n in nm.items():
    por_dep.setdefault(c[:3] if c[:2] in ('97', '98') else c[:2], set()).add(n)
PALAVRAS = {'Am?Rique': 'Amérique', 'P?Ninsule': 'Péninsule', 'Ib?Rique': 'Ibérique', 'Isra?L': 'Israël', 'D?Partement': 'Département',
            'Cor?E': 'Corée', 'Su?De': 'Suède', '?Gypte': 'Égypte', '?Thiopie': 'Éthiopie', '?Tats-Unis': 'États-Unis', 'Oc?Anie': 'Océanie'}
# grafias sem ambiguidade no francês (o "?" seguido de maiúscula vem do title() sobre a letra perdida)
REGRAS = [(r'\?Res\b', 'ères'), (r'\?Re\b', 'ère'), (r'\?Ne\b', 'ène'), (r'\bPr\?S\b', 'Près'), (r'\bL\?S\b', 'lès'),
          (r'Ch\?T', 'Chât'), (r'Fert\?', 'Ferté')]


def chave(s):
    return unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode().lower()


def corrigir(k, v):
    c = k[2:] if k[:1] == 'Z' else k
    if c in nm:
        return nm[c]
    dep = c[:3] if c[:2] in ('97', '98') else c[:2]
    rx = re.compile('^' + ''.join('.{1,2}' if ch == '?' else re.escape(ch.lower()) for ch in v) + '$')
    cands = [n for n in por_dep.get(dep, ()) if rx.match(n.lower())]
    if len(cands) == 1:
        return cands[0]
    for a, b in PALAVRAS.items():
        v = v.replace(a, b)
    for a, b in REGRAS:
        v = re.sub(a, b, v)
    return v


# candidatos que a fonte de 2002/2012 escreve sem acento
CAND = {'Francois Bayrou': 'François Bayrou', 'Bruno Megret': 'Bruno Mégret', 'Jean-Luc Melenchon': 'Jean-Luc Mélenchon',
        'Jean-Pierre Chevenement': 'Jean-Pierre Chevènement', 'Noel Mamere': 'Noël Mamère'}
resto = set()
for f in sorted(glob.glob('public/data/fr/presidente/*.json') + glob.glob('public/data/fr/legislativas/*.json') + glob.glob('public/data/fr/europeias/*.json')):
    d = json.load(open(f))
    for c in d['cands']:
        c['n'] = CAND.get(c['n'], c['n'])
    for k, v in d['nomes'].items():
        if '?' in v:
            d['nomes'][k] = corrigir(k, v)
            if '?' in d['nomes'][k]:
                resto.add((k, d['nomes'][k]))
    json.dump(d, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(resto), 'nomes ainda com "?":', sorted(resto))
