#!/usr/bin/env python3
"""
Aplica as cores definidas pelo Matheus na planilha "Cores dos partidos e candidatos — outros países" (config/cores-outros-paises.json:
coluna "Nova cor" por partido/força e "Partido para associar" por candidato) nos arquivos de public/data dos outros países.
Roda depois de qualquer montar.py/mjs de Argentina, Chile, Peru, México e Portugal.
Uso: python3 scripts/paises/aplicar-cores.py
"""
import glob, json
cfg = json.load(open('config/cores-outros-paises.json'))
PASTA = {'Argentina': 'ar/presidente', 'Chile': 'cl/presidente', 'Peru': 'pe/presidente', 'México': 'mx/presidente'}
# cor de cada sigla de Portugal (legislativas), para os candidatos presidenciais associados a um partido
cor_pt = {}
for f in sorted(glob.glob('public/data/pt/ar/*.json')):
    for p in json.load(open(f))['partidos']:
        if p.get('cor'): cor_pt[p['s'].upper()] = p['cor']
cor_pt.update({'PRD': '#226c32', 'UDP': '#ffff1f', 'CDS': '#018bd6', 'PS': '#ff66ff', 'PSD': '#f08a00', 'PCP': '#ff0000'})
n = 0
for pais, sub in PASTA.items():
    novas = cfg['partidos'].get(pais, {})
    if not novas: continue
    for f in glob.glob(f'public/data/{sub}/*.json'):
        d = json.load(open(f)); mud = False
        ag = {g['k']: g for g in d.get('agrup') or []}
        for g in ag.values():
            if g['n'] in novas and g.get('cor') != novas[g['n']]: g['cor'] = novas[g['n']]; mud = True
        for c in d['cands']:
            nome = ag[c['ag']]['n'] if c.get('ag') in ag else c.get('s')
            cor = novas.get(nome) or novas.get(c.get('s'))
            if cor and c.get('cor') != cor: c['cor'] = cor; mud = True
        if mud: json.dump(d, open(f, 'w'), ensure_ascii=False, separators=(',', ':')); n += 1
for x in cfg['candidatos']:
    if x['pais'] != 'Portugal': continue
    ano = x['eleicao'].split()[-1]
    f = f'public/data/pt/pr/{ano}.json'
    d = json.load(open(f))
    for p in d['partidos']:
        if p['n'] == x['candidato']:
            cor = x['cor'] or cor_pt.get((x['partido'] or '').upper())
            if cor and p.get('cor') != cor: p['cor'] = cor; p['partido'] = x['partido']; json.dump(d, open(f, 'w'), ensure_ascii=False, separators=(',', ':')); n += 1
print(n, 'arquivos atualizados')
