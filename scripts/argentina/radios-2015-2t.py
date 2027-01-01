"""
2º turno de 2015 por circuito nas províncias que o mapa do acervo não tem (ADR 0149), a partir da planilha
«Argentina 2V 2015 por circuitos» (votos por radio censal, estimados a partir dos circuitos; a planilha diz quais
circuitos usou em cada radio). Cada radio devolve os votos aos circuitos que usou (por igual, quando são vários — 99% usa
um só), o que refaz o resultado do circuito. Só entra onde public/data/ar/circ/2015-2t/{província}.json não existe.
Uso: python3 scripts/argentina/radios-2015-2t.py PLANILHA.xlsx  (o Excel dela tem «showZeroes», que o openpyxl não lê:
o script corrige numa cópia)
"""
import collections, json, os, re, shutil, sys, tempfile, zipfile
import pandas as pd
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEST = os.path.join(RAIZ, 'public/data/ar/circ/2015-2t')
FONTE = ('Planilha «Argentina 2V 2015 por circuitos» do acervo Sigoli.TSE (votos por radio censal estimados a partir dos '
         'circuitos), somada de volta por circuito. Circuitos 2021: tartagalensis/circuitos_electorales_AR (CC BY 4.0).')

tmp = tempfile.mktemp(suffix='.xlsx')
with zipfile.ZipFile(sys.argv[1]) as a, zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as b:
    for i in a.infolist():
        d = a.read(i.filename)
        b.writestr(i, d.replace(b'showZeroes=', b'showZeros=') if i.filename.endswith('.xml') else d)
df = pd.read_excel(tmp, dtype={f'Circuito {k} considerado': str for k in range(1, 6)})
os.remove(tmp)

site = json.load(open(os.path.join(RAIZ, 'public/data/ar/presidente/2015-2t.json')))
nomes = [c['n'] for c in site['cands']]
I_MACRI, I_SCIOLI = nomes.index('Mauricio Macri'), nomes.index('Daniel Scioli')
MALHA = {}
def id_site(pc, c):  # o mesmo casamento de circuitos-html.py (circuito com letra sem desenho → circuito-mãe)
    if pc not in MALHA:
        g = json.load(open(os.path.join(RAIZ, f'public/geo/ar/circ/{pc}.json')))
        MALHA[pc] = {x['id'] for x in list(g['objects'].values())[0]['geometries']}
    base = (re.match(r'\d+', c) or [c])[0]
    for cand in ((pc + c.zfill(5), pc + base.zfill(5)) if pc != '82' else (f'82S{base.zfill(4)}',)):
        if cand in MALHA[pc]: return cand
    return None

por = collections.defaultdict(lambda: collections.defaultdict(lambda: [0.0] * 6))
dep = {}; fora = 0
for r in df.itertuples(index=False):
    pc = f'{int(r[16]):02d}'
    if os.path.exists(os.path.join(DEST, f'{pc}.json')): continue
    cs = [c for c in r[11:16] if isinstance(c, str) and c.strip()]
    ids = [id_site(pc, c.strip()) for c in cs]
    if not cs or not all(ids): fora += 1; continue
    for cid in ids:
        a = por[pc][cid]; k = 1 / len(ids)
        for j, x in enumerate((r[8], sum(y for y in (r[2], r[3], r[4]) if y == y), r[3], r[4], r[6], r[7])): a[j] += (x if x == x else 0) * k  # NaN = vazio
        dep[cid] = str(r[19]).upper()
for pc, cs in por.items():
    uni, nm = {}, {}
    for cid, a in cs.items():
        el, vot, bl, nu, sci, mac = (round(x) for x in a)
        uni[cid] = [el, vot, bl, nu] + [x for par in sorted([(I_MACRI, mac), (I_SCIOLI, sci)]) for x in par]
        nm[cid] = f'Circuito {cid[2:].lstrip("0")}'
    json.dump({'uni': uni, 'nomes': nm, 'p': {c: dep[c] for c in uni}, 'fonte': FONTE}, open(os.path.join(DEST, f'{pc}.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(pc, len(uni), 'circuitos')
print('radios sem circuito no desenho:', fora)
