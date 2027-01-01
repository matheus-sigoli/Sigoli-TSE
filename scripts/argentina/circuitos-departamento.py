"""
Departamento de cada circuito (ADR 0148): grava a propriedade «d» (id INDEC do departamento) nos desenhos de
public/geo/ar/circ/{província}.json, pelo ponto interno do circuito dentro dos departamentos da malha de 2011–2023
(o que tiver mais área em comum, quando o ponto cai na borda). Com ela o site abre «os circuitos deste departamento»,
como os locais de votação de uma cidade no Brasil. Uso: python3 scripts/argentina/circuitos-departamento.py
"""
import json, os, subprocess
from shapely.geometry import shape
from shapely.strtree import STRtree

def geo(caminho, obj):
    # topojson → GeoJSON pelo topojson-client do projeto (o Python não tem leitor de topojson instalado)
    js = f"const t=require('./{caminho}');console.log(JSON.stringify(require('topojson-client').feature(t,t.objects['{obj}'])))"
    return json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout)['features']

deps = [(f['id'], f['properties']['p'], shape(f['geometry']).buffer(0)) for f in geo('public/geo/ar/eac8429d68.json', 'departamentos') if f['geometry']]
tot = borda = 0
for arq in sorted(os.listdir('public/geo/ar/circ')):
    if len(arq) != 7: continue  # só {província}.json
    pc, caminho = arq[:2], f'public/geo/ar/circ/{arq}'
    dp = [d for d in deps if d[1] == pc]
    arvore = STRtree([d[2] for d in dp])
    t = json.load(open(caminho))
    fs = geo(caminho, 'circuitos')
    for g, f in zip(t['objects']['circuitos']['geometries'], fs):
        if not f['geometry']: continue
        s = shape(f['geometry']).buffer(0)
        cand = [dp[i] for i in arvore.query(s)]
        p = s.representative_point()
        dentro = [d for d in cand if d[2].contains(p)]
        if len(dentro) != 1:
            borda += 1
            dentro = sorted(cand or dp, key=lambda d: -d[2].intersection(s).area)[:1]
        g['properties'] = {**(g.get('properties') or {}), 'd': dentro[0][0]}
        tot += 1
    json.dump(t, open(caminho, 'w'), separators=(',', ':'))
print(f'{tot} circuitos; {borda} pela maior área em comum')
