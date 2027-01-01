"""Estado de origem das fotos nacionais (ADR 0144): a foto de Presidente/Vice-Presidente só vale numa eleição estadual
se a pessoa com esse nome só aparece como candidata (governador, vice, senador) em UM estado nos nossos dados — Milton
Campos (MG) sim; Alvaro Dias (PR) não vale no RN, onde há outro Álvaro Dias. Grava «casa» em public/fotos/fotos.json."""
import json, glob, re, unicodedata, os
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def norm(s): return re.sub(r'[^A-Z0-9]+', ' ', unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().upper()).strip()
PARADA = {'DA', 'DE', 'DO', 'DAS', 'DOS', 'E'}
def toks(s): return [t for t in norm(s).split() if t not in PARADA and not t.isdigit()]
ufs_por_nome = {}
for f in glob.glob(os.path.join(RAIZ, 'public/data/[0-9]*/*/[12]/*.json')):
    p = f.split(os.sep); cargo, uf = p[-3], p[-1][:-5]
    if cargo.split('-suplementar')[0] not in ('governador', 'vice-governador', 'senador') or len(uf) != 2 or uf == 'br': continue
    try: d = json.load(open(f))
    except Exception: continue
    for c in d.get('cands', []) if isinstance(d, dict) else []:
        for n in [c.get('nome', '')] + [v.get('nome', '') for v in c.get('vices') or [] if v.get('tipo') == 'v']:
            t = tuple(toks(n))
            if t: ufs_por_nome.setdefault(t, set()).add(uf)
arq = os.path.join(RAIZ, 'public/fotos/fotos.json')
ind = json.load(open(arq)); n = 0
for f in ind['fotos']:
    f.pop('casa', None)
    if f.get('uf'): continue
    ft = toks(re.sub(r'\b(1[89]\d\d|20\d\d)\b', '', f['arquivo']))
    if len(ft) < 2: continue
    ufs = set()
    for t, u in ufs_por_nome.items():
        if t and t[0] == ft[0] and all(x in t for x in ft): ufs |= u
    if len(ufs) == 1: f['casa'] = ufs.pop(); n += 1
json.dump(ind, open(arq, 'w'), ensure_ascii=False, indent=1)
print(f'{n} fotos nacionais com estado de origem')
