#!/usr/bin/env python3
"""
1996, Prefeito: a visão da cidade (zonas, bairros e locais de votação) onde o DataCross tem os dados — ADR 0111.
Grande São Paulo (CEM/USP), Santa Catarina (TRE-SC, nas cidades em que a seção continuou no mesmo lugar até 1998) e
Natal (seções do TSE). O local é o de 1998 (estimado: a fonte de 1996 traz a seção, não o endereço).
- cada local do DataCross vai para o local de 1998 do site na mesma cidade e zona (nome mais parecido, ou o mais
  próximo até 150 m); sem par, entra com o ponto do DataCross e o bairro do local de 1998 mais próximo;
- zonas: as do DataCross (camada z1996); só entra a cidade cujas zonas somam o resultado do município (1%);
- bairros: a soma dos locais;
- só entra a cidade cujos locais somam ao menos metade dos votos válidos (senão ela fica só com as zonas).
Grava public/data/1996/prefeito/{t}/cidade/{ibge}.json, public/geo/1996/locais/{uf}.json,
public/geo/1996/zonas-cidade/{uf}.json (das zonas de 1994/1998, ou do DataCross), public/data/1996/bairros/{uf}.json
e a lista de cidades em src/lib/zonas-datacross.json («cidades» e «locais» de 1996). Depois:
node scripts/areas-ano.mjs --ano 1996.
"""
import importlib.util, json, os, re, sys, unicodedata
from collections import defaultdict
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from datacross_base import pacote, unidades
from malha_svg import feicoes, topologia

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('dz', os.path.join(RAIZ, 'scripts/datacross-zonas.py'))
dz = importlib.util.module_from_spec(spec); spec.loader.exec_module(dz)
spec = importlib.util.spec_from_file_location('dl', os.path.join(RAIZ, 'scripts/datacross-locais.py'))
dl = importlib.util.module_from_spec(spec); sys.argv = sys.argv[:1] + ['1996']; spec.loader.exec_module(dl)
FONTE = ('DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz): zonas e locais de votação de 1996 (CEM/USP na '
         'Grande São Paulo, TRE-SC, seções do TSE em Natal); local de votação de 1998 (estimado: a fonte de 1996 traz a seção, não o endereço)')


def soma(a, b):
    return {'t': [x + y for x, y in zip(a['t'], b['t'])], 'c': [x + y for x, y in zip(a['c'], b['c'])]}


def main():
    ul, uz = unidades('loc'), unidades('z1996')
    base_t = {t: {} for t in (1, 2)}
    por_uf_loc = defaultdict(set)
    pac = {}
    for t in (1, 2):
        nl, cl = pacote(f'v/el_pref_1996_{t}.loc.bin')
        nz, cz = pacote(f'v/el_pref_1996_{t}.z1996.bin')
        pac[t] = (cl, cz)
        for i in range(nl):
            if any(not np.isnan(cl[c][i]) and cl[c][i] > 0 for c in cl if c.startswith('v') and c[1:].isdigit()):
                por_uf_loc[dz.UFS[str(ul['mun'][i])[:2]]].add(i)
    zonas_uf = defaultdict(lambda: defaultdict(dict))  # uf -> ib -> zona -> f
    cidades_ok, locais_ok, por_turno = defaultdict(set), defaultdict(set), defaultdict(set)
    log = []
    for uf in sorted(set(por_uf_loc) | {'sp', 'sc', 'rn'}):
        g98 = json.load(open(os.path.join(RAIZ, f'public/geo/1998/locais/{uf}.json')))
        C = g98['campos']; I = {k: C.index(k) for k in C}
        por_cz, por_cid = defaultdict(list), defaultdict(list)
        for r in g98['l']:
            por_cz[(r[I['ibge']], int(r[I['zona']]))].append(r); por_cid[r[I['ibge']]].append(r)
        prefixo = {ib: rs[0][0].split('-')[0] for ib, rs in por_cid.items()}
        destino, linhas = {}, {}
        for i in sorted(por_uf_loc.get(uf, ())):
            ib, z, x, y = str(ul['mun'][i]), int(ul['zona'][i] or 0), ul['x'][i], ul['y'][i]
            cands = por_cz.get((ib, z)) or por_cid.get(ib) or []
            melhor = None
            if cands:
                pa = dl.palavras(ul['nome'][i])
                dist = lambda r: 9e9 if r[I['lon']] is None or x is None else ((r[I['lon']] - x) ** 2 + (r[I['lat']] - y) ** 2) ** .5 * 111000
                nota = lambda r: len(pa & dl.palavras(r[I['nome']])) / max(1, len(pa | dl.palavras(r[I['nome']])))
                comp = sorted(cands, key=lambda r: (-round(nota(r), 2), dist(r)))
                if nota(comp[0]) >= 0.5 and dist(comp[0]) < 3000:
                    melhor = comp[0]
                elif dist(min(cands, key=dist)) < 150:
                    melhor = min(cands, key=dist)
            if melhor is not None:
                destino[i] = melhor[0]; linhas.setdefault(melhor[0], list(melhor)); continue
            if ib not in prefixo or x is None:
                continue
            viz = min(por_cid[ib], key=lambda r: 9e9 if r[I['lon']] is None else (r[I['lon']] - x) ** 2 + (r[I['lat']] - y) ** 2)
            lid = f'{prefixo[ib]}-{z}-9{i % 10000:04d}'
            row = [None] * len(C)
            row[I['id']], row[I['ibge']], row[I['zona']], row[I['nome']] = lid, ib, z, ul['nome'][i]
            row[I['bairro']], row[I['lon']], row[I['lat']], row[I['eleitorado']] = viz[I['bairro']], x, y, 0
            row[I['idBairro']], row[I['aprox']] = viz[I['idBairro']], 1
            linhas[lid] = row; destino[i] = lid
        usados = set()
        for t in (1, 2):
            arq = os.path.join(RAIZ, f'public/data/1996/prefeito/{t}/{uf}.json')
            if not os.path.exists(arq):
                continue
            base = json.load(open(arq, encoding='utf8'))
            cl, cz = pac[t]
            g = lambda cols, k, i: 0 if k not in cols or np.isnan(cols[k][i]) else int(cols[k][i])
            # por cidade: zonas e locais
            zon, loc = defaultdict(dict), defaultdict(dict)
            for i in range(len(uz['id'])):
                ib = str(uz['mun'][i])
                if dz.UFS.get(ib[:2]) != uf:
                    continue
                v = {c[1:]: int(cz[c][i]) for c in cz if c.startswith('v') and c[1:].isdigit() and not np.isnan(cz[c][i]) and cz[c][i] > 0}
                if v:
                    zon[ib][str(uz['zona'][i])] = (v, [g(cz, 'aptos', i), g(cz, 'comp', i) or sum(v.values()) + g(cz, 'brancos', i) + g(cz, 'nulos', i), 0, sum(v.values()), g(cz, 'brancos', i), g(cz, 'nulos', i)], uz['f'][i])
            for i, lid in destino.items():
                v = {c[1:]: int(cl[c][i]) for c in cl if c.startswith('v') and c[1:].isdigit() and not np.isnan(cl[c][i]) and cl[c][i] > 0}
                if v:
                    tt = [0, sum(v.values()) + g(cl, 'brancos', i) + g(cl, 'nulos', i), 0, sum(v.values()), g(cl, 'brancos', i), g(cl, 'nulos', i)]
                    ant_v, ant_t = loc[str(ul['mun'][i])].get(lid, ({}, [0] * 6))
                    novo = dict(ant_v)
                    for k, n in v.items():
                        novo[k] = novo.get(k, 0) + n
                    loc[str(ul['mun'][i])][lid] = (novo, [a + b for a, b in zip(ant_t, tt)])
            for ib in sorted(set(zon) | set(loc)):
                if ib not in base['mun'] or not base['mun'][ib]['c']:
                    continue
                if len(zon.get(ib, {})) < 2 and not loc.get(ib):
                    continue
                meus = [k for k, c in enumerate(base['cands']) if c.get('mun') == ib]
                pos = {base['cands'][k]['n']: j for j, k in enumerate(meus)}
                reg = base['mun'][ib]; par = reg['c']
                tot_c = [0] * len(meus)
                for a in range(0, len(par), 2):
                    tot_c[meus.index(par[a])] = par[a + 1]
                valid = sum(tot_c)
                fora = set()
                def vetor(v):
                    # candidato que o TSE não conta entre os válidos (registro negado: votos nulos, como no total do TSE)
                    c = [0] * len(meus)
                    for k, n in v.items():
                        if k in pos:
                            c[pos[k]] += n
                        else:
                            fora.add(k)
                    return c
                mun = {}
                zs = zon.get(ib, {})
                if len(zs) >= 2:
                    vs = {z: vetor(v) for z, (v, _, _) in zs.items()}
                    if None not in vs.values():
                        sz = [sum(x[j] for x in vs.values()) for j in range(len(meus))]
                        if all(abs(a - b) <= max(2, 0.01 * max(a, b)) for a, b in zip(sz, tot_c) if max(a, b) > 0.01 * valid):
                            for z, (v, tt, f) in zs.items():
                                mun[f'{ib}-{z}'] = {'t': tt, 'c': vs[z]}
                                zonas_uf[uf][ib][z] = f
                ls = loc.get(ib, {})
                lv = {lid: (vetor(v), tt) for lid, (v, tt) in ls.items()}
                if ls and all(x[0] is not None for x in lv.values()):
                    sl = sum(sum(c) for c, _ in lv.values())
                    if 0.5 <= sl / max(1, valid) <= 1.02:
                        bai = {}
                        for lid, (c, tt) in lv.items():
                            mun[lid] = {'t': tt, 'c': c}; usados.add(lid)
                            b = linhas[lid][I['idBairro']]
                            if b:
                                bai[b] = soma(bai[b], mun[lid]) if b in bai else {'t': list(tt), 'c': list(c)}
                        mun.update(bai)
                        locais_ok[uf].add(ib)
                if not mun:
                    continue
                if not any(k.count('-') == 1 and not k.split('-')[1].startswith('t') for k in mun):
                    mun[f'{ib}-0'] = {'t': reg['t'], 'c': tot_c}  # sem zonas: a cidade inteira como zona única
                cands = [base['cands'][k] for k in meus]
                sgs = []
                for c in cands:
                    if c['partido'] not in sgs:
                        sgs.append(c['partido'])
                arq_c = {'v': 1, 'cargo': 'prefeito', 'turno': t, 'abr': ib, 'uf': uf, 'tipo': 'maj', 'municipal': True,
                         'vagas': 1, 'atualizado': '', 'fonte': (base.get('fonte') or 'TSE') + '; ' + FONTE, 'cands': cands,
                         'partidos': [{'sg': s, 'n': ''} for s in sgs], 'total': {'t': reg['t'], 'c': tot_c, 'p': [sum(tot_c[j] for j, c in enumerate(cands) if c['partido'] == s) for s in sgs]},
                         'mun': mun}
                pasta = os.path.join(RAIZ, f'public/data/1996/prefeito/{t}/cidade')
                os.makedirs(pasta, exist_ok=True)
                json.dump(arq_c, open(f'{pasta}/{ib}.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
                cidades_ok[uf].add(ib)
                por_turno[t].add(ib)
                log.append(f'{t}º turno {uf} {ib}: {sum(1 for k in mun if k.count("-") == 1)} zonas, {sum(1 for k in mun if k.count("-") == 2)} locais')
        if usados:
            os.makedirs(os.path.join(RAIZ, 'public/geo/1996/locais'), exist_ok=True)
            json.dump({'campos': C, 'l': sorted((linhas[l] for l in usados), key=lambda r: r[0])},
                      open(os.path.join(RAIZ, f'public/geo/1996/locais/{uf}.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
            b98 = {r[0]: r for r in json.load(open(os.path.join(RAIZ, f'public/data/1998/bairros/{uf}.json')))['b']}
            bl = {}
            for l in usados:
                b = linhas[l][I['idBairro']]
                if b in b98:
                    x = bl.setdefault(b, list(b98[b][:6]) + [0, 0]); x[7] += 1
            os.makedirs(os.path.join(RAIZ, 'public/data/1996/bairros'), exist_ok=True)
            json.dump({'b': sorted(bl.values(), key=lambda x: x[0])}, open(os.path.join(RAIZ, f'public/data/1996/bairros/{uf}.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    # desenho das zonas (todas as cidades da UF; cidade sem zonas desenhada inteira)
    for uf, cidades in zonas_uf.items():
        malha = feicoes(json.load(open(dz.arquivo_malha(1996, uf))), 'municipios')
        feats = []
        for ib, (g0, _) in malha.items():
            if ib in cidades:
                for z, f in cidades[ib].items():
                    feats.append((f'{ib}-{z}', dz.zona_geo(f).buffer(0).intersection(g0.buffer(0)), {'id': f'{ib}-{z}', 'ibge': ib, 'zona': z}))
            else:
                feats.append((f'{ib}-0', g0, {'id': f'{ib}-0', 'ibge': ib, 'zona': '0'}))
        feats = [x for x in feats if not x[1].is_empty]
        feats.sort(key=lambda x: x[0])
        os.makedirs(os.path.join(RAIZ, 'public/geo/1996/zonas-cidade'), exist_ok=True)
        json.dump(topologia(feats, 'zonas', tol=0.0006), open(os.path.join(RAIZ, f'public/geo/1996/zonas-cidade/{uf}.json'), 'w'), separators=(',', ':'))
    caminho = os.path.join(RAIZ, 'src/lib/zonas-datacross.json')
    d = json.load(open(caminho))
    d['1996'] = [{'cargos': ['prefeito'], 'ufs': sorted(cidades_ok)}]
    d.setdefault('cidades', {})['1996'] = {'prefeito': sorted(por_turno[1]), 'prefeito-2': sorted(por_turno[2])}
    d.setdefault('locais', {})['1996'] = {'prefeito': {uf: sorted(s) for uf, s in sorted(locais_ok.items())}}
    json.dump(d, open(caminho, 'w'), ensure_ascii=False, indent=1)
    print('\n'.join(log[-15:]), f'\n{sum(len(s) for s in cidades_ok.values())} cidades', {u: len(s) for u, s in cidades_ok.items()})


if __name__ == '__main__':
    main()
