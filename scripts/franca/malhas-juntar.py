"""Malhas da França por ano (ADR 0086): o departamento (ou pais.json) com as mesmas comunas em anos diferentes fica num
arquivo só, o do ano mais recente; src/lib/franca-malhas.json diz, para cada arquivo e ano, a pasta de onde ler.
Uso: python3 scripts/franca/malhas-juntar.py"""
import json, os

ANOS = ['2002', '2007', '2012', '2017', '2022']
raiz = 'public/geo/fr'
mapa = {}
apagados = 0
arquivos = sorted(set(f for a in ANOS for f in os.listdir(os.path.join(raiz, a))))
for f in arquivos:
    grupos = {}
    for a in ANOS:
        p = os.path.join(raiz, a, f)
        if not os.path.exists(p):
            continue
        t = json.load(open(p))
        ids = frozenset((k, g.get('id')) for k, o in t['objects'].items() for g in o['geometries'])
        grupos.setdefault(ids, []).append(a)
    for anos in grupos.values():
        fica = anos[-1]
        for a in anos[:-1]:
            os.remove(os.path.join(raiz, a, f))
            apagados += 1
            mapa.setdefault(f[:-5], {})[a] = fica
json.dump(mapa, open('src/lib/franca-malhas.json', 'w'), ensure_ascii=False, separators=(',', ':'), sort_keys=True)
open('src/lib/franca-malhas.json', 'a').write('\n')
print(apagados, 'arquivos apagados')
