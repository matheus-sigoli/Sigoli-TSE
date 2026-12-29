#!/usr/bin/env python3
"""
Votos de José Maria Marin (Senado 1986) e Guilherme Afif Domingos (Senado 1990) em São Paulo, por município (ADR 0118).
As planilhas do Seade não trazem os dois por município; o «Histórico Eleitoral» do Seade (produtos.seade.gov.br/produtos/
moveleitoral) traz o comparecimento, os brancos e os nulos de cada município e cargo. Como o próprio Seade explica, os
votos deles são o que sobra: comparecimento (×2 em 1986, quando cada eleitor votou em dois senadores) − brancos − nulos −
demais candidatos. Nos 6 municípios em que o Seade já traz Marin, vale o número dele. Conta em
data/seade-senado-sp-1986-1990.csv; soma de Marin = 2.256.142 (o total oficial).
Uso: python3 scripts/seade-afif-marin.py
"""
import csv, json, os, unicodedata, re
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTE = 'Fundação Seade (planilhas do acervo Sigoli.TSE e «Histórico Eleitoral» do Seade)'
norm = lambda s: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower())
ALIAS = {norm('Moji das Cruzes'): norm('Mogi das Cruzes'), norm('Moji-Guaçu'): norm('Mogi Guaçu'), norm('Moji-Mirim'): norm('Mogi Mirim'),
         norm('Brodósqui'): norm('Brodowski'), norm('Embu'): norm('Embu das Artes'), norm('Ipauçu'): norm('Ipaussu'),
         norm('Santa Rosa do Viterbo'): norm('Santa Rosa de Viterbo'), norm('Sud Menucci'): norm('Sud Mennucci')}

linhas = list(csv.DictReader(open(os.path.join(RAIZ, 'data/seade-senado-sp-1986-1990.csv'), encoding='utf8')))


def ibges(arq):
    m = json.load(open(os.path.join(RAIZ, arq), encoding='utf8'))
    lista = m if isinstance(m, list) else m.get('municipios', m)
    out = {}
    if isinstance(lista, dict):
        it = [(k, v if isinstance(v, str) else v.get('n') or v.get('nome')) for k, v in lista.items()]
    else:
        it = [(str(x.get('id') or x.get('ibge')), x.get('n') or x.get('nome')) for x in lista]
    for k, n in it:
        if str(k).startswith('35') and n:
            out[norm(n)] = str(k)
    return out


def aplicar(ano, col, nome, partido, numero=None):
    p = os.path.join(RAIZ, f'public/data/{ano}/senador/1/sp.json')
    d = json.load(open(p, encoding='utf8'))
    nomes = {}
    for a in (f'public/data/{ano}/municipios.json', 'public/data/2024/municipios.json'):
        if os.path.exists(os.path.join(RAIZ, a)):
            for k, v in ibges(a).items(): nomes.setdefault(k, v)
    i = next((j for j, c in enumerate(d['cands']) if c['nome'] == nome), None)
    if i is None:
        d['cands'].append({'nome': nome, 'partido': partido, **({'numero': numero} if numero else {})})
        i = len(d['cands']) - 1
        for r in d['mun'].values():
            if len(r['c']) == i: r['c'].append(0)
        d['total']['c'].append(0)
    falta, soma = [], 0
    for l in linhas:
        n = norm(l['municipio']); n = ALIAS.get(n, n)
        ib = nomes.get(n)
        r = d['mun'].get(ib) if ib else None
        if r is None:
            falta.append(l['municipio']); continue
        v = int(l[col])
        if ano == 1986 and ib == '3550308':
            continue  # capital: o site já tem o número do Seade
        r['c'][i] = v
        r['t'][3] = sum(r['c'])
        soma += v
    tot = sum(r['c'][i] for r in d['mun'].values())
    if ano == 1990:
        # total do estado: o que sobra dos válidos oficiais (a soma dos municípios dá 68 votos a mais)
        d['total']['c'][i] = d['total']['t'][3] - sum(v for j, v in enumerate(d['total']['c']) if j != i)
        br = lambda n: f'{n:,}'.replace(',', '.')
        d['nota'] = (f'Os votos de {nome} por município foram calculados como o Seade os calcula (comparecimento − brancos − nulos − '
                     f'demais candidatos), com o «Histórico Eleitoral» do Seade; a soma dos municípios ({br(tot)} votos) passa '
                     f'em {tot - d["total"]["c"][i]} votos o que sobra dos válidos oficiais do estado ({br(d["total"]["c"][i])}), que fica como total. '
                     'No mapa por zona eleitoral ele ainda não aparece.')
    d['fonte'] = (d.get('fonte') or '').split(' · Seade:')[0].replace('Os votos de José Maria Marin (PFL) só constam na capital; o total do estado é o oficial', 'Os votos de José Maria Marin (PFL) fora da capital: Seade (abaixo); o total do estado é o oficial') + f' · Seade: votos de {nome} por município, calculados como o Seade (comparecimento − brancos − nulos − demais candidatos), {FONTE}'
    json.dump(d, open(p, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(ano, nome, 'municípios', len(linhas) - len(falta), 'soma', tot, 'total do arquivo', d['total']['c'][i], 'sem par:', falta)


aplicar(1986, 'marin_1986', 'José Maria Marin', 'PFL')
aplicar(1990, 'afif_1990', 'Guilherme Afif Domingos', 'PL')
