"""
Aplica o casamento por sobreposição (svg-sobreposicao.py, ADR 0152) no site: a cor de cada município vira o vencedor.
Onde o site tem votos (o degradê), fica o que tem; o mapa parcial (q = 'v') é refeito pelo SVG; o que faltava entra.
Cores fora da lista (cinza «sem dado», territórios) não mexem em nada.

Uso: python3 aplicar-cores.py CASADOS.json ANO
"""
import glob, json, os, sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# cor do SVG → nome do candidato no arquivo do site (as cores foram conferidas com os municípios que têm votos)
CORES = {
    1902: {'#575757': 'Rodrigues Alves', '#008ac7': 'Quintino Bocaíuva'},
    1906: {'#a60000': 'Afonso Pena'},
    1910: {**{c: 'Hermes da Fonseca' for c in ('#004fa4', '#00438c', '#003772', '#002b5a', '#002042', '#001429', '#101c51')},
           **{c: 'Ruy Barbosa' for c in ('#575757', '#4a4a4a', '#3d3d3d', '#303030', '#232323', '#161616')}},
    1918: {'#575757': 'Rodrigues Alves'},
    1922: {'#a60000': 'Artur Bernardes', '#008ac7': 'Nilo Peçanha'},
    1926: {'#575757': 'Washington Luís'},
    1930: {'#575757': 'Júlio Prestes', '#ffba00': 'Getúlio Vargas'},
    1945: {'#0fc0e6': 'Eurico Gaspar Dutra', '#182b77': 'Eduardo Gomes', '#f20000': 'Yedo Fiúza'},
}
# a forma do SVG caiu noutro município da malha do ano: 1945, a faixa da costa pintada para o PCB é Santos (o Matheus)
TROCA = {1945: {'3518701': '3548500'}}
MARCA = ' · Mapa parcial: acervo Sigoli.TSE (mapa do vencedor por município, de Matheus Sigoli)'

casados, ano = json.load(open(sys.argv[1])), int(sys.argv[2])
venc = {}
troca = TROCA.get(ano, {})
for ibge, v in casados.items():
    nome = CORES[ano].get(v['cor'])
    if nome and ibge not in troca.values(): venc[troca.get(ibge, ibge)] = nome
cont = {}
for f in sorted(glob.glob(os.path.join(RAIZ, f'public/data/{ano}/presidente/1/*.json'))):
    if os.path.basename(f) == 'estados.json': continue
    d = json.load(open(f, encoding='utf8'))
    if d.get('resumo') or d.get('tipo') != 'maj' or not isinstance(d.get('mun'), dict): continue
    idx = {c['nome']: i for i, c in enumerate(d['cands'])}
    n = 0
    for ibge, nome in venc.items():
        uf = os.path.basename(f)[:-5]
        if uf != 'br' and ibge not in d['mun'] and not any(k[:2] == ibge[:2] for k in d['mun']): continue
        r = d['mun'].get(ibge)
        if r is not None and not (isinstance(r, dict) and r.get('q')): continue  # tem votos: fica o degradê
        if nome not in idx: continue
        if r is not None and max(range(len(r['c'])), key=lambda k: r['c'][k]) == idx[nome]: continue  # mesmo vencedor: fica (com a faixa)
        cc = [0] * len(d['cands']); cc[idx[nome]] = 1
        d['mun'][ibge] = {'t': [0, 0, 0, 1, 0, 0], 'c': cc, 'q': 'v'}; n += 1
    if n:
        if MARCA.strip(' ·') not in (d.get('fonte') or ''): d['fonte'] = ((d.get('fonte') or '') + MARCA).lstrip(' ·')
        json.dump(d, open(f, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
        cont[os.path.relpath(f, RAIZ)] = n
for k, n in cont.items(): print(f'{k}: {n} municípios novos ou refeitos (só o vencedor)')
