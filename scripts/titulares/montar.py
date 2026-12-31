"""Junta as fontes baixadas pelo workflow «Titulares do Wikidata» (ramo titulares-fontes) em data/titulares/mandatos.json:
{governador: {uf: [mandatos]}, presidente: [mandatos], senador: [mandatos], mortes: {qid: data}}. Uso:
  git archive origin/titulares-fontes | tar x -C /tmp/tf && python3 scripts/titulares/montar.py /tmp/tf"""
import json, os, sys, glob
sys.path.insert(0, os.path.dirname(__file__))
from listas_en import ler
F = sys.argv[1]
def wd(nome):
    try: return json.load(open(os.path.join(F, f'{nome}.json')))
    except FileNotFoundError: return []
def m(r, fonte):
    return {k: v for k, v in dict(ini=(r.get('ini') or '')[:10] or None, fim=(r.get('fim') or '')[:10] or None, nome=r.get('nomePt') or r.get('nomeEn') or '',
            partido=r.get('sigla') or '', causa=r.get('causaNome') or '', qid=(r.get('pessoa') or '').split('/')[-1], depois=(r.get('depois') or '').split('/')[-1], fonte=fonte).items() if v}
out = {'governador': {}, 'presidente': [], 'senador': [], 'mortes': {}}
LINGUA = {'en': 'inglês', 'de': 'alemão', 'es': 'espanhol', 'fr': 'francês', 'it': 'italiano'}
for f in sorted(glob.glob(os.path.join(F, '*-??.html')), key=lambda f: os.path.basename(f)[:2] != 'en'):
    lang, uf = os.path.basename(f)[:2], os.path.basename(f)[3:5]
    if uf in out['governador']: continue  # a lista em inglês, quando boa, já vale
    L = [dict(x, fonte=f'Wikipédia ({lang})') for x in ler(open(f).read()) if x['ini'] >= '1889']
    for x in L: x.pop('linha', None)
    # só listas em que quase todas as linhas têm início e fim (as outras costumam ter colunas trocadas)
    if len(L) >= 8 and sum(1 for x in L if x['fim']) >= 0.85 * (len(L) - 1): out['governador'][uf] = [x for x in L if x['fim'] or x is L[-1]]
# Wikidata: completa os estados sem lista boa e acrescenta os mandatos que faltam (com datas)
for r in wd('governador') + wd('governador-p6'):
    uf = r['uf'][3:].lower()
    x = m(r, 'Wikidata')
    if not x.get('ini') or x['ini'] < '1889': continue
    if x.get('fim') and int(x['fim'][:4]) - int(x['ini'][:4]) > 16: continue  # data errada (1990 por 1900)
    # 1º de janeiro costuma ser data só com o ano; vale só quando é posse de verdade (ano seguinte a eleição, desde 1995)
    y = int(x['ini'][:4])
    if x['ini'][5:] == '01-01' and not (y >= 1995 and (y - 1) % 4 == 2): continue
    L = out['governador'].setdefault(uf, [])
    if not any(y['ini'] == x['ini'] for y in L): L.append(x)
for uf in out['governador']: out['governador'][uf].sort(key=lambda x: x['ini'])
vistos = set()
for r in wd('presidente'):
    x = m(r, 'Wikidata')
    if x.get('ini') and (x['ini'], x['nome']) not in vistos: vistos.add((x['ini'], x['nome'])); out['presidente'].append(x)
out['presidente'].sort(key=lambda x: x['ini'])
nomes = {}
for r in wd('senador'):
    x = m(r, 'Wikidata'); nomes[x.get('qid')] = x.get('nome')
    if x.get('ini'): out['senador'].append(x)
for x in out['senador']:
    if x.get('depois'): x['depoisNome'] = nomes.get(x['depois'], '')
out['mortes'] = {r['pessoa']: r['morte'][:10] for r in wd('mortes')}
os.makedirs('data/titulares', exist_ok=True)
json.dump(out, open('data/titulares/mandatos.json', 'w'), ensure_ascii=False, indent=0)
print({uf: len(v) for uf, v in sorted(out['governador'].items())}, len(out['presidente']), len(out['senador']), len(out['mortes']))
