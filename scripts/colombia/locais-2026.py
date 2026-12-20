#!/usr/bin/env python3
"""
Colômbia (ADR 0060): 2º turno de 2026 por LOCAL DE VOTAÇÃO (puesto).

Fontes (ramo co-preconteo-fontes):
- sigoli-co-2026-2v-puestos.txt: pré-contagem da Registraduría, um arquivo /json/ACT/PR/{código}.json por puesto
  (nível 6 do portal resultadosprecpresidente2026-2v), lido do computador do Matheus;
  linha: 6|código|nome|município (Registraduría)|censo|votantes|brancos|nulos|não marcados|mesas|codcan:votos,...
- co-pts.json: coordenadas da DIVIPOLE 2026 (PDF «Divipole definitiva… GEO» da Registraduría; scripts/colombia/divipole-geo.py).
Puesto sem coordenadas fica fora do mapa de locais, mas continua no município.
Saída: public/data/co/locais/2026-2t/{departamento DANE}.json = {cands, lv, nomes, com, pts}.
Uso: python3 scripts/colombia/locais-2026.py PASTA (com os dois arquivos e sigoli-co-2026-2v.txt)
"""
import collections, importlib.util, json, os, sys

PASTA = sys.argv[1]
spec = importlib.util.spec_from_file_location('pc', os.path.join(os.path.dirname(__file__), 'preconteo-2026.py'))
pc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pc)

cands_fonte, linhas_mun = pc.ler(f'{PASTA}/sigoli-co-2026-2v.txt')
reg2dane = pc.departamentos(linhas_mun)
mun = {l[1]: pc.municipio_dane(l[1], l[2], reg2dane) for l in linhas_mun if l[0] == '3'}
arq = json.load(open('public/data/co/presidente/2026-2t.json'))
# candidatos na ordem do arquivo da eleição
ordem = []
for c in arq['cands']:
    sob = pc.norm(c['n'].split(' ', 1)[1])
    ordem.append(next(k for k, v in cands_fonte.items() if sob[:6] in pc.norm(v)))
pts = json.load(open(f'{PASTA}/co-pts.json'))
saida = collections.defaultdict(lambda: {'cands': [c['k'] for c in arq['cands']], 'lv': {}, 'nomes': {}, 'com': {}, 'pts': {}})
sem_ponto = votos_sem = votos = 0
for l in open(f'{PASTA}/sigoli-co-2026-2v-puestos.txt', encoding='utf8'):
    if not l.startswith('6|'):
        continue
    _, cod, nome, mreg, censo, vot, bl, nu, nm, _mesas, vs = l.rstrip('\n').split('|')
    m = mun.get(mreg)
    if not m:
        continue  # consulados
    vs = dict(x.split(':') for x in vs.split(',') if x)
    linha = [0, int(vot), int(bl), int(nu) + int(nm)] + [int(vs.get(k, 0)) for k in ordem]
    votos += linha[1]
    p = pts.get(cod[:9])
    if not p:
        sem_ponto += 1
        votos_sem += linha[1]
        continue
    d = saida[m[:2]]
    d['lv'][cod] = linha
    d['nomes'][cod] = nome.strip().title()
    d['com'][cod] = m
    d['pts'][cod] = p
os.makedirs('public/data/co/locais/2026-2t', exist_ok=True)
for dep, d in saida.items():
    json.dump(d, open(f'public/data/co/locais/2026-2t/{dep}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(saida), 'departamentos,', sum(len(d['lv']) for d in saida.values()), 'puestos no mapa;', sem_ponto,
      f'sem coordenadas ({votos_sem / votos * 100:.1f}% dos votantes)')
