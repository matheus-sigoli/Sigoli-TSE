#!/usr/bin/env python3
"""
Distrito Federal, 1990: Governador e Senador por zona eleitoral (as 11 zonas da época) — ADR 0102.

Votos por zona: data/pesquisa/df-1989-1990-zonas.csv (Anuário Estatístico do DF 1991-1992, tab. 3.6.13, dados do
TRE-DF; planilha do acervo, scripts/extrair/acervo-df-1990.py). Desenho das zonas: o mapa que o Matheus mandou
(data/malhas-zonas/df-1990-eledata.svg, EleData-BR: "Malha: IBGE, zonas da época reconstituídas (traçado estimado)"),
com os caminhos u53001080001…u53001080011 = zonas 1…11 (as porcentagens do Roriz no desenho batem com o anuário em todas
as zonas). O SVG não tem coordenadas: é casado com o contorno do DF do site (scripts/malha_svg.py, ADR 0100).

Saída: public/data/1990/{governador,senador}/1/zonas-cidade/df.json e public/geo/1990/zonas-cidade/df.json.
Uso: python3 scripts/df-zonas-1990.py
"""
import csv, collections, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from malha_svg import ler_svg, contorno_municipio, georreferenciar, topologia

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DF = '5300108'
svg = [(i, g) for i, _, _, g in ler_svg(os.path.join(RAIZ, 'data/malhas-zonas/df-1990-eledata.svg')) if i and i.startswith('u' + DF)]
geo, rel = georreferenciar({f'{DF}-{int(i[-2:])}': g for i, g in svg}, contorno_municipio('df', DF))
print(f'{len(geo)} zonas; IoU do desenho com o contorno do DF {rel["iou"]:.4f}; frestas {100 * rel["fresta"]:.2f}%')
topo = topologia([(k, g, {'id': k, 'ibge': DF, 'zona': k.split('-')[1]}) for k, g in sorted(geo.items(), key=lambda x: int(x[0].split('-')[1]))], 'zonas')
json.dump(topo, open(os.path.join(RAIZ, 'public/geo/1990/zonas-cidade/df.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))

votos = collections.defaultdict(dict)  # (cargo, zona) → {partido: votos}
el = {}
for r in csv.DictReader(open(os.path.join(RAIZ, 'data/pesquisa/df-1989-1990-zonas.csv'), encoding='utf8'), delimiter=';'):
    if r['ano'] != '1990':
        continue
    z = int(r['zona'])
    if r['partido'].startswith('#'):
        el.setdefault(z, {})[r['partido']] = int(r['votos'])
    else:
        votos[(r['cargo'], z)][r['partido']] = int(r['votos'])
for cargo in ('governador', 'senador'):
    base = json.load(open(os.path.join(RAIZ, f'public/data/1990/{cargo}/1/df.json'), encoding='utf8'))
    mun = {}
    soma = [0] * len(base['cands'])
    for z in sorted(el):
        v = votos[(cargo, z)]
        c = [v[cd['id'][1:]] for cd in base['cands']]
        e, comp = el[z]['#eleitorado'], el[z]['#comparecimento']
        mun[f'{DF}-{z}'] = {'t': [e, comp, e - comp, sum(c), 0, 0], 'c': c}
        soma = [a + b for a, b in zip(soma, c)]
    assert soma == base['total']['c'], (cargo, soma, base['total']['c'])
    arq = {k: base[k] for k in ('v', 'cargo', 'turno', 'tipo', 'vagas', 'atualizado', 'cands', 'partidos')}
    arq.update({'abr': 'df', 'fonte': base['fonte'] + '. Zonas: desenho de EleData-BR (zonas da época reconstituídas sobre a malha do IBGE, traçado estimado)',
                'total': base['total'], 'mun': mun})
    d = os.path.join(RAIZ, f'public/data/1990/{cargo}/1/zonas-cidade')
    os.makedirs(d, exist_ok=True)
    json.dump(arq, open(os.path.join(d, 'df.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(f'{cargo}: 11 zonas, soma = total do DF')
