#!/usr/bin/env python3
"""
Presidente 1945 na cidade de São Paulo, por subdistrito — ADR 0104.

Entrada: data/sp-presidente-1945/presidente-1945-em-sao-paulo-por-zonas-eleitorais.csv (pasta RESULTADOS do acervo):
37 subdistritos da capital (códigos 35503080001…041, faltam 010, 017, 028 e 029), votos válidos e votos de cada candidato,
sem eleitorado, brancos e nulos. Desenho: os distritos/subdistritos de 1953 da malha do acervo (PBR/SP, Politicando o
Brasil, ADR 0101), casados pelo nome; as unidades de 1945 que juntam dois subdistritos de 1953 usam os dois.

Saída: public/data/1945/presidente/1/cidade/3550308.json e public/geo/1945/cidade/3550308.json.
Uso: python3 scripts/sp-presidente-1945.py --svg ".../Acervo de Mapas - Governador/Resultado/PBR"
"""
import csv, json, os, re, sys, unicodedata
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shapely.ops import unary_union
from sp_populista_svg import Malha, chave, APELIDOS
from malha_svg import topologia

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SP = '3550308'
SVG = sys.argv[sys.argv.index('--svg') + 1]
CSV = os.path.join(RAIZ, 'data/sp-presidente-1945/presidente-1945-em-sao-paulo-por-zonas-eleitorais.csv')
# nome de 1945 → subdistritos de 1953 (chave do desenho)
PARTES = {'BAQUIRIVUSAOMIGUEL': ['SAOMIGUELPAULISTA'], 'JARDIMPAULISTAECERQUEIRACESAR': ['JARDIMPAULISTA', 'CERQUEIRACESAR'],
          'LIBERDADEEACLIMACAO': ['LIBERDADE', 'ACLIMACAO']}


def slug(s):
    s = ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn').lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


m = Malha(os.path.join(SVG, 'SP'))
d53 = {}
for r, _, g in m.dist['1953']:
    k = chave(r)
    d53.setdefault(APELIDOS.get(k, k), []).append(g)
rows = list(csv.DictReader(open(CSV, encoding='utf-8-sig'), delimiter=';'))
cols = list(rows[0])[10:]
cands_info = [('Eurico Gaspar Dutra', 'PSD'), ('Eduardo Gomes', 'UDN'), ('Yedo Fiúza', 'PCB'), ('Mário Rolim Teles', 'PAN')]
br = json.load(open(os.path.join(RAIZ, 'public/data/1945/presidente/1/br.json'), encoding='utf8'))
ids_br = {c['nome'].split()[0] + c['partido']: c for c in br['cands']}
cands = []
for col, (nome, p) in zip(cols, cands_info):
    assert col.endswith(p), (col, p)
    c = ids_br[nome.split()[0] + p]
    cands.append({k: c[k] for k in ('id', 'n', 'nome', 'partido', 'eleito', 'situacao') if k in c})
mun, nomes, notas, svg, usados = {}, {}, {}, {}, set()
soma = [0] * len(cols)
for r in rows:
    k = chave(r['local'])
    partes = PARTES.get(k, [k])
    falta = [x for x in partes if x not in d53]
    assert not falta, (r['local'], falta)
    gid = f'{SP}-d-{slug(r["local"])}'
    c = [int(r[x]) for x in cols]
    validos = int(r['votos_validos'])
    assert sum(c) == validos, (r['local'], sum(c), validos)
    mun[gid] = {'t': [0, 0, 0, validos, 0, 0], 'c': c}
    soma = [a + b for a, b in zip(soma, c)]
    nomes[gid] = r['local']
    notas[gid] = ('Subdistrito de 1945. Área no mapa: ' + (' + '.join(partes) if len(partes) > 1 else 'o subdistrito')
                  + ' como desenhado na malha de 1953 do acervo (Politicando o Brasil).').replace('JARDIMPAULISTA + CERQUEIRACESAR', 'Jardim Paulista e Cerqueira César').replace('LIBERDADE + ACLIMACAO', 'Liberdade e Aclimação')
    svg[gid] = unary_union([g for x in partes for g in d53[x]]).buffer(0)
    usados.update(partes)
sem = sorted(k for k in d53 if k not in usados)
print(f'{len(rows)} subdistritos; soma dos válidos {sum(soma)}; subdistritos de 1953 sem dado de 1945 (ficam sem cor): {sem}')
# os subdistritos de 1953 sem dado de 1945 entram no desenho sem resultado (cinza), para as frestas não irem para os vizinhos
for k in sem:
    svg[f'{SP}-d-sem-{k.lower()}'] = unary_union(d53[k]).buffer(0)
geo, rel = m.geo(svg)
# os subdistritos de 1953 sem dado também precisam de lugar no desenho (cinza), sem resultado
FONTE = 'Acervo Sigoli.TSE — planilha «Presidente 1945 em São Paulo por zonas eleitorais» (votos por subdistrito da capital)'
arq = {'v': 1, 'cargo': 'presidente', 'turno': 1, 'abr': SP, 'uf': 'sp', 'tipo': 'maj', 'vagas': 1, 'atualizado': '', 'fonte': FONTE,
       'cands': cands, 'partidos': [], 'total': {'t': [0, 0, 0, sum(soma), 0, 0], 'c': soma, 'p': []}, 'mun': mun, 'nomes': nomes, 'notas': notas,
       'malha': 'subdistritos de 1953 da malha da época do acervo (Politicando o Brasil), ajustada ao contorno de São Paulo e Osasco (IBGE)',
       'detalhe': 'Por subdistrito (37 da capital)',
       'aviso': 'A planilha traz 37 subdistritos da capital, com ' + f'{sum(soma):,}'.replace(',', '.') + ' votos válidos (sem brancos, nulos e eleitorado); outros subdistritos de 1953 ficam sem cor. O total de São Paulo no mapa do Brasil é o do estado.'}
os.makedirs(os.path.join(RAIZ, 'public/data/1945/presidente/1/cidade'), exist_ok=True)
json.dump(arq, open(os.path.join(RAIZ, f'public/data/1945/presidente/1/cidade/{SP}.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
desc = {'bairros': {'base': 'propria', 'a': {k: k for k in geo}, 'topo': topologia([(k, g, {'id': k, 'ibge': SP}) for k, g in geo.items()], 'zonas')},
        'malha': arq['malha']}
os.makedirs(os.path.join(RAIZ, 'public/geo/1945/cidade'), exist_ok=True)
json.dump(desc, open(os.path.join(RAIZ, f'public/geo/1945/cidade/{SP}.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print('gravado; IoU', round(rel['iou'], 3))
