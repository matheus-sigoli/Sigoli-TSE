#!/usr/bin/env python3
"""
1994 por zona eleitoral, todos os cargos majoritários, a partir do DataCross — ADR 0110.

O DataCross tem a votação por zona de 1994 (camada z1994): Presidente em quase todo o país (seções do TSE, CEM/USP na
Grande São Paulo, TRE-SC) e Governador e Senador na Grande São Paulo, em Santa Catarina e nos municípios de zona única.
- UF que já tem o desenho das zonas de 1994 (public/geo/1994/zonas-cidade/{uf}.json, das seções do TSE): mantém o
  desenho; a zona do DataCross que não existe nele, numa cidade de zona única, passa para o número do desenho.
- UF sem desenho: as zonas do DataCross (g/zonas.fgb, traçado das zonas de 1998 desfeitas as criadas depois) e, nas
  cidades sem zona no DataCross, o município da malha de 1994.
- cidade sem resultado por zona no cargo: entra inteira («ibge-0», o resultado por município do site); o site tira o
  desenho das zonas dela (completarZonas).
- a soma das zonas tem de conferir com o município do site (1% por candidato); senão a cidade entra inteira.
Não mexe nos resultados por zona que o site já tem (Presidente nas 17 UFs das seções do TSE; DF).
Saída: public/data/1994/{cargo}/{t}/zonas-cidade/{uf}.json, public/geo/1994/zonas-cidade/{uf}.json (UFs novas) e as
regras de 1994 em src/lib/zonas-datacross.json.
Uso: python3 scripts/datacross-1994-zonas.py
"""
import importlib.util, json, os, re, sys
from collections import defaultdict
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from datacross_base import pacote, unidades, nomes, ELE
from malha_svg import feicoes, topologia

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def fusoes(ano):
    """municípios criados depois da eleição -> o de origem (scripts/lib/fusoes.mjs, ADR 0015), seguindo a cadeia"""
    import subprocess
    js = ("import('./scripts/lib/fusoes.mjs').then(m=>console.log(JSON.stringify(m.FUSOES.filter("
          f"x=>x.ateAno>={ano}&&(!x.desdeAno||x.desdeAno<={ano})).map(x=>[x.novo,x.origem]))))")
    par = dict(json.loads(subprocess.check_output(['node', '-e', js], cwd=RAIZ)))
    def raiz(ib):
        vistos = set()
        while ib in par and ib not in vistos:
            vistos.add(ib); ib = par[ib]
        return ib
    return {k: raiz(k) for k in par}
spec = importlib.util.spec_from_file_location('dz', os.path.join(RAIZ, 'scripts/datacross-zonas.py'))
dz = importlib.util.module_from_spec(spec); spec.loader.exec_module(dz)
ELEICOES = ['el_pres_1994_1', 'el_gov_1994_1', 'el_gov_1994_2', 'el_sen_1994_1']
CRED = dz.CRED


def topo_ids(uf):
    p = os.path.join(RAIZ, f'public/geo/1994/zonas-cidade/{uf}.json')
    if not os.path.exists(p):
        return None
    t = json.load(open(p))
    return {g['id'] for g in t['objects']['zonas']['geometries']}


def main():
    u = unidades('z1994')
    FUS = fusoes(1994)
    u['mun'] = [int(FUS.get(str(m), str(m))) for m in u['mun']]
    log, regras, novas = [], defaultdict(set), defaultdict(dict)  # novas[uf][ibge] = {zona: f}
    for eid in ELEICOES:
        e = ELE[eid]
        cargo, t = dz.CARGO[e['cargo']], e['turno']
        n, cols = pacote(f'v/{eid}.z1994.bin')
        nm = nomes(eid)
        vcols = [c for c in cols if c.startswith('v') and c[1:].isdigit()]
        tem = np.zeros(n, bool)
        for c in vcols:
            tem |= ~np.isnan(cols[c])
        por_uf = defaultdict(list)
        for i in range(n):
            if tem[i]:
                por_uf[dz.UFS.get(str(u['mun'][i])[:2])].append(i)
        for uf, idx in sorted(por_uf.items(), key=lambda x: str(x[0])):
            dest = os.path.join(RAIZ, f'public/data/1994/{cargo}/{t}/zonas-cidade/{uf}.json')
            if os.path.exists(dest) and CRED not in (json.load(open(dest, encoding='utf8')).get('fonte') or ''):
                continue  # já tem zonas de outra fonte (seções do TSE; DF)
            arq = os.path.join(RAIZ, f'public/data/1994/{cargo}/{t}/{uf}.json')
            cuf = str(u['mun'][idx[0]])[:2]
            arq_br = os.path.join(RAIZ, f'public/data/1994/{cargo}/{t}/br.json')
            if not uf or not (os.path.exists(arq) or os.path.exists(arq_br)):
                continue
            if os.path.exists(arq):
                base = json.load(open(arq, encoding='utf8'))
            else:  # Presidente: só o arquivo do Brasil
                base = json.load(open(arq_br, encoding='utf8'))
                base['mun'] = {k: v for k, v in (base.get('mun') or {}).items() if k.startswith(cuf)}
            cands = base['cands']
            mapa = dz.casar(cands, {k: v for k, v in (nm.get(cuf) or nm.get('0') or {}).items() if f'v{k}' in cols})
            ids = topo_ids(uf)
            zonas, falta = defaultdict(dict), 0
            for i in idx:
                c = [0] * len(cands)
                for col in vcols:
                    v = cols[col][i]
                    if np.isnan(v) or v <= 0:
                        continue
                    j = mapa.get(col[1:])
                    if j is None:
                        falta += int(v)
                    else:
                        c[j] += int(v)
                g = lambda k: 0 if k not in cols or np.isnan(cols[k][i]) else int(cols[k][i])
                tt = [g('aptos'), g('comp'), max(0, g('aptos') - g('comp')), sum(c), g('brancos'), g('nulos')]
                ib, z = str(u['mun'][i]), str(u['zona'][i])
                if z in zonas[ib]:  # município criado depois de 1994, na mesma zona da origem: soma
                    c0, t0, f0 = zonas[ib][z]
                    zonas[ib][z] = ([a + b for a, b in zip(c0, c)], [a + b for a, b in zip(t0, tt)], f0)
                else:
                    zonas[ib][z] = (c, tt, u['f'][i])
            validos = sum(sum(c) for zs in zonas.values() for c, _, _ in zs.values())
            if falta > 0.005 * (validos + falta):
                log.append(f'{eid} {uf}: {falta} votos de candidatos sem par no site — UF pulada')
                continue
            mun, inteiras, divididas, cand_novas = {}, 0, 0, {}
            for ib, zs in zonas.items():
                nosso = base.get('mun', {}).get(ib)
                soma = [sum(c[j] for c, _, _ in zs.values()) for j in range(len(cands))]
                if nosso and any(nosso['c']):
                    tv = sum(nosso['c'])
                    if not all(abs(a - b) <= max(2, 0.01 * max(a, b)) for a, b in zip(soma, nosso['c']) if max(a, b) > 0.01 * tv):
                        log.append(f'{eid} {uf} {ib}: soma das zonas ≠ município do site — cidade inteira')
                        continue
                if ids is not None:
                    desenho = sorted(k for k in ids if k.startswith(ib + '-'))
                    if len(zs) == 1 and len(desenho) == 1 and f'{ib}-{next(iter(zs))}' not in ids:
                        zs = {desenho[0].split('-')[1]: next(iter(zs.values()))}
                    if any(f'{ib}-{z}' not in ids for z in zs):
                        log.append(f'{eid} {uf} {ib}: zonas {sorted(zs)} fora do desenho {desenho} — cidade inteira')
                        continue
                else:
                    cand_novas[ib] = {z: f for z, (_, _, f) in zs.items()}
                for z, (c, tt, _) in zs.items():
                    mun[f'{ib}-{z}'] = {'t': tt, 'c': c}
                divididas += len(zs) > 1
            if not divididas:  # sem cidade dividida, a visão por zonas repetiria a por município
                continue
            for ib, zs in cand_novas.items():
                novas[uf].setdefault(ib, {}).update(zs)
            ja = {k.split('-')[0] for k in mun}
            for ib, v in base.get('mun', {}).items():
                if ib not in ja and any(v['c']):
                    mun[f'{ib}-0'] = v
                    inteiras += 1
            saida = {k: base[k] for k in base if k not in ('mun', 'fonte', 'abr')}
            saida.update({'abr': uf, 'fonte': (base.get('fonte') or '') + '. ' + CRED, 'mun': mun})
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            json.dump(saida, open(dest, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
            regras[cargo].add(uf)
            log.append(f'{eid} {uf}: {len(mun) - inteiras} zonas ({divididas} cidades divididas), {inteiras} cidades inteiras')
    # desenho das UFs sem malha de zonas de 1994
    for uf, cidades in novas.items():
        malha = feicoes(json.load(open(dz.arquivo_malha(1994, uf))), 'municipios')
        feats = []
        for ib, (g, _) in malha.items():
            if ib in cidades:
                for z, f in cidades[ib].items():
                    feats.append((f'{ib}-{z}', dz.zona_geo(f).buffer(0), {'id': f'{ib}-{z}', 'ibge': ib, 'zona': z}))
            else:
                feats.append((f'{ib}-0', g, {'id': f'{ib}-0', 'ibge': ib, 'zona': '0'}))
        feats.sort(key=lambda x: x[0])
        json.dump(topologia(feats, 'zonas', tol=0.0006), open(os.path.join(RAIZ, f'public/geo/1994/zonas-cidade/{uf}.json'), 'w'), separators=(',', ':'))
        log.append(f'desenho novo: {uf} ({sum(len(z) for z in cidades.values())} zonas)')
    caminho = os.path.join(RAIZ, 'src/lib/zonas-datacross.json')
    d = json.load(open(caminho))
    d['1994'] = [{'cargos': [c], 'ufs': sorted(u_)} for c, u_ in sorted(regras.items())]
    json.dump(dict(sorted(d.items())), open(caminho, 'w'), ensure_ascii=False, indent=1)
    print('\n'.join(log))


if __name__ == '__main__':
    main()
