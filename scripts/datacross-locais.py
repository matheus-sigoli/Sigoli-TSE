#!/usr/bin/env python3
"""
Locais de votação e bairros de 1994 (e de 1996, quando o ano existir no site) a partir do DataCross — ADR 0110.

O DataCross (camada «loc») traz a votação por local de votação onde a seção pode ser ligada ao local: Grande São Paulo
(CEM/USP), Santa Catarina (TRE-SC) e, no Presidente de 1994, as zonas de 16 estados em que as seções continuaram as
mesmas até 1998. O local é o de 1998 (estimado: o arquivo de 1994 traz a seção, não o endereço).
- cada local do DataCross vai para o local de 1998 do site na mesma cidade e zona com o nome mais parecido (ou, sem nome
  parecido, o mais próximo, até 150 m); dois locais do DataCross no mesmo local de 1998 somam;
- local sem par em 1998: entra com o ponto do DataCross e o bairro do local de 1998 mais próximo na cidade;
- o resultado por bairro é a soma dos locais (como nos outros anos);
- as áreas dos locais saem depois do scripts/areas-ano.mjs --ano {ano} (Atlas 2026, como nos outros anos).
Saída: public/geo/{ano}/locais/{uf}.json, public/data/{ano}/{cargo}/{t}/locais/{uf}.json e .../bairros/{uf}.json e a
lista de cidades com locais em src/lib/zonas-datacross.json («locais»).
Uso: python3 scripts/datacross-locais.py 1994
"""
import importlib.util, json, os, re, sys, unicodedata
from collections import defaultdict
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from datacross_base import pacote, unidades, nomes, ELE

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
ANO = int(sys.argv[1]) if len(sys.argv) > 1 else 1994
ELEICOES = {1994: ['el_pres_1994_1', 'el_gov_1994_1', 'el_gov_1994_2', 'el_sen_1994_1'],
            1996: ['el_pref_1996_1', 'el_pref_1996_2']}[ANO]
CARGO = {**dz.CARGO, 'pref': 'prefeito'}
VAZIO = {'DE', 'DA', 'DO', 'DOS', 'DAS', 'E', 'ESCOLA', 'EE', 'EM', 'EMEF', 'EMEI', 'ESTADUAL', 'MUNICIPAL', 'PROF', 'PROFESSOR',
         'PROFESSORA', 'COLEGIO', 'GRUPO', 'ESC', 'EST', 'MUN', 'DR', 'DONA', 'D'}


def palavras(s):
    s = unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().upper()
    return set(re.sub(r'[^A-Z0-9 ]', ' ', s).split()) - VAZIO


def main():
    u = unidades('loc')
    FUS = fusoes(ANO)
    u['mun'] = [int(FUS.get(str(m), str(m))) for m in u['mun']]
    n_u = len(u['id'])
    # 1. que locais do DataCross têm dado em algum cargo do ano
    pacotes = {}
    usados = np.zeros(n_u, bool)
    for eid in ELEICOES:
        n, cols = pacote(f'v/{eid}.loc.bin')
        vcols = [c for c in cols if c.startswith('v') and c[1:].isdigit()]
        tem = np.zeros(n, bool)
        for c in vcols:
            tem |= ~np.isnan(cols[c]) & (np.nan_to_num(cols[c]) > 0)
        pacotes[eid] = (cols, vcols, tem)
        usados |= tem
    por_uf = defaultdict(list)
    for i in np.where(usados)[0]:
        por_uf[dz.UFS.get(str(u['mun'][i])[:2])].append(int(i))
    regras = defaultdict(lambda: defaultdict(set))  # cargo -> uf -> {ibge}
    log = []
    for uf, idx in sorted(por_uf.items(), key=lambda x: str(x[0])):
        g98 = json.load(open(os.path.join(RAIZ, f'public/geo/1998/locais/{uf}.json')))
        C = g98['campos']
        I = {k: C.index(k) for k in C}
        por_cz, por_cid = defaultdict(list), defaultdict(list)
        for r in g98['l']:
            ib98 = FUS.get(r[I['ibge']], r[I['ibge']])
            por_cz[(ib98, int(r[I['zona']]))].append(r)
            por_cid[ib98].append(r)
        prefixo = {ib: rs[0][0].split('-')[0] for ib, rs in por_cid.items()}
        # 2. par de cada local do DataCross
        destino, linhas, extra = {}, {}, 0
        for i in idx:
            ib, z = str(u['mun'][i]), int(u['zona'][i] or 0)
            x, y = u['x'][i], u['y'][i]
            cands = por_cz.get((ib, z)) or por_cid.get(ib) or []
            melhor = None
            if cands:
                pa = palavras(u['nome'][i])
                def dist(r):
                    return 9e9 if r[I['lon']] is None or x is None else ((r[I['lon']] - x) ** 2 + (r[I['lat']] - y) ** 2) ** .5 * 111000
                def nota(r):
                    pb = palavras(r[I['nome']])
                    return len(pa & pb) / max(1, len(pa | pb))
                comp = sorted(cands, key=lambda r: (-round(nota(r), 2), dist(r)))
                if nota(comp[0]) >= 0.5 and dist(comp[0]) < 3000:
                    melhor = comp[0]
                else:
                    perto = min(cands, key=dist)
                    if dist(perto) < 150:
                        melhor = perto
            if melhor is not None:
                destino[i] = melhor[0]
                if melhor[0] not in linhas:
                    linhas[melhor[0]] = list(melhor)
                    linhas[melhor[0]][I['ibge']] = ib  # município de origem, se o de 1998 foi criado depois
                continue
            if ib not in prefixo or x is None:
                continue  # cidade sem locais em 1998 ou local sem ponto: fica de fora
            viz = min(por_cid[ib], key=lambda r: 9e9 if r[I['lon']] is None else (r[I['lon']] - x) ** 2 + (r[I['lat']] - y) ** 2)
            lid = f'{prefixo[ib]}-{z}-9{i % 10000:04d}'
            while lid in linhas and linhas[lid][I['nome']] != u['nome'][i]:
                lid += 'x'
            row = [None] * len(C)
            row[I['id']], row[I['ibge']], row[I['zona']], row[I['nome']] = lid, ib, z, u['nome'][i]
            row[I['bairro']], row[I['lon']], row[I['lat']], row[I['eleitorado']] = viz[I['bairro']], x, y, 0
            row[I['idBairro']], row[I['aprox']] = viz[I['idBairro']], 1
            linhas[lid] = row
            destino[i] = lid
            extra += 1
        # 3. resultados por cargo
        eleitorado = defaultdict(int)
        for eid in ELEICOES:
            e = ELE[eid]
            cargo, t = CARGO[e['cargo']], e['turno']
            cols, vcols, tem = pacotes[eid]
            arq = os.path.join(RAIZ, f'public/data/{ANO}/{cargo}/{t}/{uf}.json')
            arq_br = os.path.join(RAIZ, f'public/data/{ANO}/{cargo}/{t}/br.json')
            if not os.path.exists(arq) and not os.path.exists(arq_br):
                continue
            base = json.load(open(arq if os.path.exists(arq) else arq_br, encoding='utf8'))
            if 'cands' not in base:
                continue
            cuf = str(u['mun'][idx[0]])[:2]
            nm = nomes(eid)
            mapa = dz.casar(base['cands'], {k: v for k, v in (nm.get(cuf) or nm.get('0') or {}).items() if f'v{k}' in cols})
            res, falta, total = {}, 0, 0
            for i in idx:
                if not tem[i] or i not in destino:
                    continue
                c = [0] * len(base['cands'])
                for col in vcols:
                    v = cols[col][i]
                    if np.isnan(v) or v <= 0:
                        continue
                    j = mapa.get(col[1:])
                    if j is None:
                        falta += int(v)
                    else:
                        c[j] += int(v)
                total += sum(c)
                g = lambda k: 0 if k not in cols or np.isnan(cols[k][i]) else int(cols[k][i])
                # a fonte não traz eleitorado nem comparecimento por local: o comparecimento é a soma dos votos
                comp = g('comp') or sum(c) + g('brancos') + g('nulos')
                tt = [g('aptos'), comp, max(0, g('aptos') - comp) if g('aptos') else 0, sum(c), g('brancos'), g('nulos')]
                lid = destino[i]
                if lid in res:
                    res[lid] = {'t': [a + b for a, b in zip(res[lid]['t'], tt)], 'c': [a + b for a, b in zip(res[lid]['c'], c)]}
                else:
                    res[lid] = {'t': tt, 'c': c}
            if not res or falta > 0.005 * (total + falta):
                if res:
                    log.append(f'{eid} {uf}: {falta} votos sem par no site — UF pulada')
                continue
            # só a cidade em que os locais somam entre metade e 102% dos votos válidos do município no site
            soma = defaultdict(int)
            for lid, v in res.items():
                soma[linhas[lid][I['ibge']]] += sum(v['c'])
            mun_base = base.get('mun') or {}
            fora = {ib for ib, sv in soma.items() if not (0.5 <= sv / max(1, sum(mun_base.get(ib, {'c': [0]})['c'])) <= 1.02)}
            if fora:
                log.append(f'{eid} {uf}: {len(fora)} cidade(s) com locais incompletos ou acima do município — fora')
                if os.environ.get('DEP'): log.append(str(sorted((round(soma[ib] / max(1, sum(mun_base.get(ib, {'c': [0]})['c'])), 2), ib) for ib in fora)))
                res = {lid: v for lid, v in res.items() if linhas[lid][I['ibge']] not in fora}
            for lid, v in res.items():
                eleitorado[lid] = max(eleitorado[lid], v['t'][0])
            cab = {k: base[k] for k in ('v', 'cargo', 'turno', 'tipo', 'vagas', 'atualizado', 'cands', 'partidos') if k in base}
            fonte = f"DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz), a partir de {e.get('fn', {}).get('loc', 'TSE')}; local de votação de 1998 (estimado: a fonte de {ANO} traz a seção, não o endereço)"
            for nivel, dados in (('locais', res), ('bairros', None)):
                if nivel == 'bairros':
                    dados = {}
                    for lid, v in res.items():
                        b = linhas[lid][I['idBairro']]
                        if not b:
                            continue
                        if b in dados:
                            dados[b] = {'t': [a + x for a, x in zip(dados[b]['t'], v['t'])], 'c': [a + x for a, x in zip(dados[b]['c'], v['c'])]}
                        else:
                            dados[b] = {'t': list(v['t']), 'c': list(v['c'])}
                saida = {**cab, 'abr': uf, 'nivel': nivel, 'porPartido': 'False', 'fonte': fonte,
                         'total': base.get('total'), 'mun': dados}
                pasta = os.path.join(RAIZ, f'public/data/{ANO}/{cargo}/{t}/{nivel}')
                os.makedirs(pasta, exist_ok=True)
                json.dump(saida, open(f'{pasta}/{uf}.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
            cidades = {linhas[l][I['ibge']] for l in res}
            regras[cargo][uf] |= cidades
            log.append(f'{eid} {uf}: {len(res)} locais em {len(cidades)} cidades')
        # 4. pontos do ano
        for lid, row in linhas.items():
            if eleitorado.get(lid):
                row[I['eleitorado']] = eleitorado[lid]
        linhas = {lid: r for lid, r in linhas.items() if lid in eleitorado}
        # lista de bairros do ano (o site a lê em /data/{ano}/bairros/{uf}.json): a de 1998, com a cidade de então
        b98 = {r[0]: r for r in json.load(open(os.path.join(RAIZ, f'public/data/1998/bairros/{uf}.json')))['b']}
        bl = {}
        for r in linhas.values():
            b = r[I['idBairro']]
            if not b or b not in b98:
                continue
            x = bl.setdefault(b, list(b98[b][:6]) + [0, 0])
            x[1] = r[I['ibge']]
            x[6] += r[I['eleitorado']] or 0
            x[7] += 1
        os.makedirs(os.path.join(RAIZ, f'public/data/{ANO}/bairros'), exist_ok=True)
        json.dump({'b': sorted(bl.values(), key=lambda x: x[0])}, open(os.path.join(RAIZ, f'public/data/{ANO}/bairros/{uf}.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
        os.makedirs(os.path.join(RAIZ, f'public/geo/{ANO}/locais'), exist_ok=True)
        json.dump({'campos': C, 'l': sorted(linhas.values(), key=lambda r: r[0])},
                  open(os.path.join(RAIZ, f'public/geo/{ANO}/locais/{uf}.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
        log.append(f'{uf}: {len(linhas)} locais ({extra} sem par em 1998)')
    caminho = os.path.join(RAIZ, 'src/lib/zonas-datacross.json')
    d = json.load(open(caminho))
    loc = d.setdefault('locais', {})
    loc[str(ANO)] = {c: {uf: sorted(ibs) for uf, ibs in sorted(us.items())} for c, us in sorted(regras.items())}
    json.dump(d, open(caminho, 'w'), ensure_ascii=False, indent=1)
    print('\n'.join(log))


if __name__ == '__main__':
    main()
