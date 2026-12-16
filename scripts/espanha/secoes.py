#!/usr/bin/env python3
"""
Espanha por seção censal (ADR 0042): resultado do Congreso por mesa (infoelectoral, processo 02AAAAMM_MESA, ficheiros
03, 09 e 10) somado por seção censal (CUSEC = província + município + distrito + seção) →
public/data/es/secoes/{eleição}/{província}.json = {uni: {CUSEC: [censo, votantes, brancos, nulos, i, votos, ...]}}, com os
mesmos índices de partido de public/data/es/congreso/{eleição}.json. O voto do exterior (CERA) não tem seção e fica de fora.
Uso: python3 scripts/espanha/secoes.py PASTA_OU_ZIP_MESA ELEICAO
"""
import collections, json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from partidos import familia, norm
from infoelectoral import ler, campo, num

RAIZ = pathlib.Path(__file__).resolve().parents[2]
origem, slug = sys.argv[1:3]
ano = int(slug[:4])
a = ler(origem)
linhas = lambda k: [l for l in a.get(k, '').splitlines() if l.strip()]
cong = json.loads((RAIZ / f'public/data/es/congreso/{slug}.json').read_text())
idx = {}
for i, p in enumerate(cong['partidos']):
    for s in [p['s']] + p.get('inclui', []):
        f = familia(s, ano)
        idx.setdefault(f, i)
    if p.get('k'): idx[p['k']] = i
fam = {}
for l in linhas('03'):
    fam[campo(l, 9, 6)] = familia(campo(l, 15, 50).strip(), ano)
def secao(l):
    # seção: 4 posições (19–22). Até 1993 são 4 dígitos ("0048" = seção 048); depois, 3 dígitos e a subseção ("001A", "001 ")
    x = campo(l, 19, 4)
    return x[1:] if x.isdigit() else x[:3]
sec = collections.defaultdict(lambda: [0, 0, 0, 0, collections.Counter()])
for l in linhas('09'):
    mun = campo(l, 14, 3)
    if mun == '999': continue
    k = campo(l, 12, 2) + mun + campo(l, 17, 2) + secao(l)
    x = sec[k]
    x[0] += num(l, 31, 7); bl, nu, ca = num(l, 66, 7), num(l, 73, 7), num(l, 80, 7)
    x[1] += bl + nu + ca; x[2] += bl; x[3] += nu
perdidos = collections.Counter()
for l in linhas('10'):
    mun = campo(l, 14, 3)
    if mun == '999': continue
    k = campo(l, 12, 2) + mun + campo(l, 17, 2) + secao(l)
    c, v = campo(l, 24, 6), num(l, 30, 7)
    i = idx.get(fam.get(c))
    if i is None: perdidos[fam.get(c)] += v; continue
    sec[k][4][i] += v
por_prov = collections.defaultdict(dict)
for k, (ce, vo, bl, nu, c) in sorted(sec.items()):
    lin = [ce, vo, bl, nu]
    for i in sorted(c):
        if c[i]: lin += [i, c[i]]
    por_prov[k[:2]][k] = lin
out = RAIZ / f'public/data/es/secoes/{slug}'
out.mkdir(parents=True, exist_ok=True)
for p, u in por_prov.items():
    (out / f'{p}.json').write_text(json.dumps({'uni': u}, separators=(',', ':')))
# o país inteiro (visão "Seções" com Espanha em "Onde")
(out / 'es.json').write_text(json.dumps({'uni': {k: v for u in por_prov.values() for k, v in u.items()}}, separators=(',', ':')))
print(slug, len(sec), 'seções;', 'votos sem partido no site:', sum(perdidos.values()), perdidos.most_common(3))
