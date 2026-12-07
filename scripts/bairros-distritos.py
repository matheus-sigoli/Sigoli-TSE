#!/usr/bin/env python3
"""
Sigoli.TSE — refaz os "bairros" das cidades sem bairros do IBGE com os distritos/subdistritos do IBGE (ADR 0028), em
todos os anos com locais de votação, sem baixar nada do TSE: como no app do Atlas (app.py, "malhas adicionais"), cada
local de votação vai para a divisão que contém o seu ponto (ou a mais próxima), e o resultado da divisão é a soma dos
resultados dos locais dela.

Para cada ano e UF:
  - cadastro dos locais (public/geo/{ano}/locais/{uf}.json; 2026: public/geo/locais/{uf}.json): idBairro novo;
  - cadastro dos bairros (public/data/{ano}/bairros/{uf}.json): as divisões da cidade no lugar dos bairros do TSE;
  - resultados por bairro (public/data/{ano}/{cargo}/{turno}/bairros/{uf}.json) = soma de .../locais/{uf}.json;
    eleição municipal: dentro do arquivo da cidade (.../cidade/{ibge}.json).
Entrada das divisões: a saída do scripts/divisoes-gpkg.py (anéis sem simplificar).
Uso: python3 scripts/bairros-distritos.py PASTA_DIVISOES
"""
import collections, glob, json, os, sys

DIV = sys.argv[1]
ANOS = [2002, 2006, 2010, 2014, 2018, 2022, 2024, 2026]


def dentro(x, y, anel):
    c = False; n = len(anel) // 2
    for i in range(n):
        x0, y0 = anel[2 * i], anel[2 * i + 1]; x1, y1 = anel[2 * ((i + 1) % n)], anel[2 * ((i + 1) % n) + 1]
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0: c = not c
    return c


def dist2(x, y, anel):
    return min((anel[i] - x) ** 2 + (anel[i + 1] - y) ** 2 for i in range(0, len(anel), 2))


def soma(a, b):
    if len(a) < len(b): a += [0] * (len(b) - len(a))
    for i, v in enumerate(b): a[i] += v
    return a


divs = {}
for arq in glob.glob(os.path.join(DIV, '*.json')):
    uf = os.path.basename(arq)[:2]
    divs[uf] = json.load(open(arq))

stats = collections.Counter()
for ano in ANOS:
    for uf, cidades in sorted(divs.items()):
        p_loc = f'public/geo/locais/{uf}.json' if ano == 2026 else f'public/geo/{ano}/locais/{uf}.json'
        p_bai = f'public/data/{ano}/bairros/{uf}.json'
        if not os.path.exists(p_loc) or not os.path.exists(p_bai): continue
        cad = json.load(open(p_loc, encoding='utf8')); ci = {n: i for i, n in enumerate(cad['campos'])}
        # local → divisão
        novo = {}; porDiv = collections.defaultdict(list)
        for l in cad['l']:
            ib = str(l[ci['ibge']])
            fs = cidades.get(ib)
            if not fs: continue
            x, y = l[ci['lon']], l[ci['lat']]
            alvo = None
            if x is not None and y is not None:
                for f in fs:
                    if sum(dentro(x, y, r) for r in f['rings']) % 2: alvo = f; break
                if not alvo:
                    alvo = min(fs, key=lambda f: min(dist2(x, y, r) for r in f['rings'])); stats['perto'] += 1
            else:
                stats['sem ponto'] += 1
                continue
            novo[l[ci['id']]] = alvo['id']
            l[ci['idBairro']] = alvo['id']
            porDiv[(ib, alvo['id'])].append(l)
        if not novo: continue
        json.dump(cad, open(p_loc, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
        afetadas = set(cidades) & {str(l[ci['ibge']]) for l in cad['l']}
        # cadastro dos bairros: sai o que havia nessas cidades, entram as divisões com locais
        bc = json.load(open(p_bai, encoding='utf8')); bi = {n: i for i, n in enumerate(bc['campos'])}
        velhos = {b[bi['id']] for b in bc['b'] if str(b[bi['ibge']]) in afetadas}
        # locais sem ponto continuam no bairro antigo (do TSE): esse bairro fica
        resto = collections.Counter(l[ci['idBairro']] for l in cad['l'] if str(l[ci['ibge']]) in afetadas and l[ci['id']] not in novo)
        velhos -= set(resto)
        nomes = {f['id']: f['props']['n'] for fs in cidades.values() for f in fs}
        bc['b'] = [b for b in bc['b'] if b[bi['id']] not in velhos]
        for (ib, did), ls in sorted(porDiv.items()):
            el = sum(l[ci['eleitorado']] or 0 for l in ls) or len(ls)
            lon = sum(l[ci['lon']] * ((l[ci['eleitorado']] or 0) or 1) for l in ls) / sum((l[ci['eleitorado']] or 0) or 1 for l in ls)
            lat = sum(l[ci['lat']] * ((l[ci['eleitorado']] or 0) or 1) for l in ls) / sum((l[ci['eleitorado']] or 0) or 1 for l in ls)
            linha = [None] * len(bc['campos'])
            for k, v in {'id': did, 'ibge': ib, 'nome': nomes[did], 'origem': 'i', 'lon': round(lon, 5), 'lat': round(lat, 5),
                         'eleitorado': sum(l[ci['eleitorado']] or 0 for l in ls), 'locais': len(ls)}.items():
                if k in bi: linha[bi[k]] = v
            bc['b'].append(linha)
        json.dump(bc, open(p_bai, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
        stats[f'{ano} cidades'] += len({ib for ib, _ in porDiv})
        # resultados
        def refazer(arq_res, mun_loc):
            d = json.load(open(arq_res, encoding='utf8'))
            for k in [k for k in d['mun'] if k in velhos]: d['mun'].pop(k)
            novos = {}; esparso = d.get('tipo') == 'prop'  # proporcional: c = [índice, votos, …] (os mais votados)
            pares = collections.defaultdict(collections.Counter); kmax = collections.Counter()
            for lid, did in novo.items():
                r = mun_loc.get(lid)
                if not r: continue
                acc = novos.setdefault(did, {'t': [0] * len(r['t'])})
                acc['t'] = soma(acc['t'], r['t'])
                if 'p' in r: acc['p'] = soma(acc.get('p', []), r['p'])
                if 'c' in r:
                    if esparso:
                        for i in range(0, len(r['c']) - 1, 2): pares[did][r['c'][i]] += r['c'][i + 1]
                        kmax[did] = max(kmax[did], len(r['c']) // 2)
                    else: acc['c'] = soma(acc.get('c', []), r['c'])
            for did, cnt in pares.items():
                novos[did]['c'] = [v for i, n in cnt.most_common(kmax[did]) if n for v in (i, n)]
            for did, acc in novos.items():
                if esparso and 'c' not in acc: acc['c'] = []
            d['mun'].update(novos)
            d.pop('pintam', None)
            json.dump(d, open(arq_res, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
            return len(novos)
        for arq_b in glob.glob(f'public/data/{ano}/*/[12]/bairros/{uf}.json'):
            arq_l = arq_b.replace('/bairros/', '/locais/')
            if os.path.exists(arq_l):
                refazer(arq_b, json.load(open(arq_l, encoding='utf8'))['mun']); stats['arquivos'] += 1
        for ib in afetadas:  # eleição municipal: o arquivo da cidade tem locais, bairros e zonas
            for arq_c in glob.glob(f'public/data/{ano}/*/[12]/cidade/{ib}.json'):
                d = json.load(open(arq_c, encoding='utf8'))
                refazer(arq_c, d['mun']); stats['arquivos'] += 1
    print(ano, dict((k, v) for k, v in stats.items() if k.startswith(str(ano))), flush=True)
print(dict(stats))
