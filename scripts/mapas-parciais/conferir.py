"""Confere os vencedores tirados do SVG com o que o site já tem (mesmo município): % de acerto por cor/partido e por estado."""
import json, sys, collections
venc = {k: v.split(':')[0] for k, v in json.load(open(sys.argv[1])).items()}; arq = json.load(open(sys.argv[2]))
def vencedor(r):
    if arq.get('resumo'): return arq['partidos'][r[0]]
    c = r['c']; i = max(range(len(c)), key=lambda k: c[k]); return arq['cands'][i]['partido'] if c[i] > 0 else None
porp = collections.defaultdict(lambda: [0, 0]); poru = collections.defaultdict(lambda: [0, 0])
for i, r in arq['mun'].items():
    if i in venc and not (isinstance(r, dict) and r.get('q')):
        ok = vencedor(r) == venc[i]; porp[venc[i]][ok] += 1; poru[i[:2]][ok] += 1
tot = [sum(x[0] for x in porp.values()), sum(x[1] for x in porp.values())]
print('por partido do SVG:', {k: f'{v[1]}/{sum(v)}' for k, v in porp.items()})
print('por estado:', ' '.join(f'{k}:{v[1]}/{sum(v)}' for k, v in sorted(poru.items())))
print(f'acerto {tot[1]}/{sum(tot)}; novos {len(set(venc) - set(arq["mun"]))}')
