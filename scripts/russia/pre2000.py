"""1996 (dois turnos) por súdito federal: tabelas «results by federal subject» da Wikipedia em inglês."""
import re, json, collections, os
import pandas as pd
from montar import candidato, OUT
a1 = pd.read_parquet('a1.parquet', columns=['n1', 'shapeName'])
NOME_N1 = {n.lower(): k for n, k in zip(a1.shapeName, a1.n1)}
AL = {'adygea': 'AD', 'altai republic': 'AL', 'kaliningrad oblast': 'KGD', 'leningrad oblast': 'LEN', 'north ossetia-alania': 'SE', 'north ossetia–alania': 'SE',
      'khanty-mansi autonomous okrug': 'KHM', 'chita oblast': 'ZAB', 'agin-buryat autonomous okrug': 'ZAB', 'aga buryat autonomous okrug': 'ZAB',
      'perm oblast': 'PER', 'komi-permyak autonomous okrug': 'PER', 'kamchatka oblast': 'KAM', 'koryak autonomous okrug': 'KAM',
      'taymyr autonomous okrug': 'KYA', 'taymyr (dolgano-nenets) autonomous okrug': 'KYA', 'evenk autonomous okrug': 'KYA', 'evenki autonomous okrug': 'KYA',
      'ust-orda buryat autonomous okrug': 'IRK', 'chechen republic': 'CE', 'ingush republic': 'IN', 'sakha (yakutia) republic': 'SA', 'yakutia': 'SA',
      'saint petersburg': 'SPE', 'karelia': 'KR', 'mordovia': 'MO', 'moscow': 'MOW', 'chuvash republic': 'CU', 'chuvashia': 'CU', 'mari el republic': 'ME', 'tuva republic': 'TY', 'khakassia': 'KK',
      'kemerovo oblast': 'KEM', 'khanty-mansi autonomous okrug – yugra': 'KHM', 'yamalo-nenets autonomous okrug': 'YAN', 'jewish autonomous oblast': 'YEV',
      'perm krai': 'PER', 'kamchatka krai': 'KAM', 'zabaykalsky krai': 'ZAB'}
def n1de(nome):
    k = nome.lower().strip()
    return AL.get(k) or NOME_N1.get(k) or next((v for n, v in NOME_N1.items() if n.split()[0] == k.split()[0] and len(k.split()[0]) > 4), None)
def num(x): return int(re.sub(r'[^\d]', '', x)) if re.sub(r'[^\d]', '', x) else 0
def tabela(wiki, ini):
    t = wiki[ini:]; t = t[:t.index('\n|}')]
    cab = re.findall(r'colspan="2"\|\s*(.+)', t.split('! align=center')[0])
    cands = [re.sub(r"<br\s*/>.*$|''", '', re.sub(r'<br\s*/>', ' ', c, count=1)).strip() for c in cab if 'Registered' not in c]
    linhas = []
    for row in t.split('\n|-')[1:]:
        cel = [c for l in row.split('\n') if l.startswith('|') for c in re.split(r'\|\|', l[1:])]
        if not cel: continue
        cel = [re.sub(r'^\s*(align=\w+|style="[^"]*")\s*\|', '', c).strip() for c in cel]
        cel = [c for c in cel if c and not c.startswith('style=') and not c.startswith('align=right')]
        if not cel or '[[' not in cel[0] and not re.search(r'[A-Za-z]', cel[0]): continue
        nome = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r'\1', cel[0]).replace("'''", '').strip()
        nums = [num(c) for c in cel[1:] if '%' not in c]
        linhas.append((nome, nums))
    return cands, linhas
w = open('/home/claude/wikif/1996_Russian_presidential_election.wiki').read()
for turno, marca, slug, data in [(1, 'First round results by federal subject', '1996', '16/06/1996'), (2, 'Second round results by federal subject', '1996-2t', '03/07/1996')]:
    i = w.index('===' + marca); i = w.index('List of federal subjects by results', i)
    cands, linhas = tabela(w, i)
    nc = len(cands)  # inclui «Against all»
    n1 = {}; nac = None; ext = None; faltou = []
    for nome, ns in linhas:
        if len(ns) < nc + 3: continue
        v = ns[:nc]; tot, inv, reg = ns[nc], ns[nc + 1], ns[nc + 2]
        contra = v[-1]; cs = v[:-1]
        l = [reg, tot + inv, contra, inv] + cs
        if re.search(r'^total|russian federation|^russia$', nome, re.I): continue
        nac = [a + b for a, b in zip(nac, l)] if nac else l
        k = n1de(nome)
        if re.search(r'abroad|baikonur|outside', nome, re.I): ext = [a + b for a, b in zip(ext, l)] if ext else l; continue
        if not k: faltou.append(nome); continue
        n1[k] = [a + b for a, b in zip(n1[k], l)] if k in n1 else l
    RU = {'Boris Yeltsin': 'ЕЛЬЦИН', 'Gennady Zyuganov': 'ЗЮГАНОВ', 'Grigory Yavlinsky': 'ЯВЛИНСКИЙ', 'Vladimir Zhirinovsky': 'ЖИРИНОВСКИЙ', 'Aman Tuleyev': 'ТУЛЕЕВ'}
    PT = {'Alexander Lebed': ('Aleksandr Lebed', 'KRO', '#795548'), 'Vladimir Bryntsalov': ('Vladimir Bryntsalov', 'RSP', None), 'Svyatoslav Fyodorov': ('Sviatoslav Fiodorov', 'PST', None),
          'Mikhail Gorbachev': ('Mikhail Gorbatchov', 'Independente', '#9e9e9e'), 'Martin Shakkum': ('Martin Shakkum', 'Independente', None), 'Yury Vlasov': ('Iuri Vlasov', 'Independente', None)}
    meta = []
    for c in cands[:-1]:
        c = next((k for k in list(RU) + list(PT) if c.startswith(k)), c)
        if c in RU: meta.append(candidato(RU[c], 1996))
        else: n, s_, cor = PT.get(c, (c, 'Independente', None)); meta.append({'k': n, 'n': n, 's': s_, **({'cor': cor} if cor else {})})
    arq = {'eleicao': slug, 'data': data, 'cands': meta, 'nac': nac, 'n1': n1, 'n3': {}, 'nomes': {}}
    if ext: arq['ext'] = ext
    os.makedirs(f'{OUT}/presidente', exist_ok=True)
    json.dump(arq, open(f'{OUT}/presidente/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    tv = sum(nac[4:])
    print(slug, len(n1), 'n1; faltou', faltou, '|', '; '.join(f"{m['k']} {x*100/tv:.1f}%" for m, x in zip(meta, nac[4:]) if x * 100 / tv > 2), 'insc', nac[0])
