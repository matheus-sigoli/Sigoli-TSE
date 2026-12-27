#!/usr/bin/env python3
"""
Prefeitos antigos por município (1947–1992) a partir do DataCross — ADR 0112.

Para cada eleição de Prefeito do DataCross com resultado por município (Paraíba pelo TRE-PB, Ceará pelo TRE-CE, São Paulo
pela Fundação Seade, Santa Catarina pelo TRE-SC, Mato Grosso do Sul pelo TRE-MS, Paraná pelo TRE-PR), grava o arquivo do
estado no formato das eleições municipais (public/data/{ano}/prefeito/{t}/{uf}.json: os candidatos de cada cidade, votos
por candidato e por partido) e o resumo do Brasil (br.json). A cidade em que a fonte só traz o vencedor ou só as
porcentagens fica de fora. Não mexe nas cidades que o site já mostra por zona (São Paulo e Rio, ADR 0099 e 0100).
As UFs de cada ano vão para src/lib/zonas-datacross.json («prefeitos»).
Uso: python3 scripts/datacross-prefeitos.py
"""
import importlib.util, json, os, sys
from collections import defaultdict
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from datacross_base import pacote, unidades, nomes, ELE
from malha_svg import feicoes

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('dz', os.path.join(RAIZ, 'scripts/datacross-zonas.py'))
dz = importlib.util.module_from_spec(spec); spec.loader.exec_module(dz)
# o site já tem a cidade por zona (cidadeMunicipal em src/lib/anos.ts): a UF dela fica como está
CIDADE_SITE = {(1953, 'sp'), (1955, 'sp'), (1957, 'sp'), (1961, 'sp'), (1965, 'sp'), (1985, 'sp'), (1988, 'sp'), (1988, 'rj'),
               (1992, 'sp'), (1992, 'rj'), (1985, 'rj'), (1996, 'rj')}
FONTE = 'DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz)'


def main():
    regras = defaultdict(lambda: defaultdict(list))
    log = []
    for eid, e in sorted(ELE.items(), key=lambda x: (x[1]['ano'], x[0])):
        if e['cargo'] != 'pref' or e['ano'] > 1992 or 'mun' not in e['niv'] or not e.get('mu'):
            continue
        ano, t = e['ano'], e['turno']
        cam = e.get('munh') or 'mun'
        try:
            n, cols = pacote(f'v/{eid}.{cam}.bin')
        except Exception:
            cam = 'mun'; n, cols = pacote(f'v/{eid}.mun.bin')
        u = unidades(cam)
        nm = nomes(eid)
        vcols = [c for c in cols if c.startswith('v') and c[1:].isdigit()]
        g = lambda k, i: 0 if k not in cols or np.isnan(cols[k][i]) else int(cols[k][i])
        por_uf = defaultdict(list)
        for i in range(n):
            if 'pc' in cols and not np.isnan(cols['pc'][i]) and cols['pc'][i] in (1, 2):
                continue
            v = {c[1:]: int(cols[c][i]) for c in vcols if not np.isnan(cols[c][i]) and cols[c][i] > 0}
            if v:
                por_uf[dz.UFS.get(str(u['id'][i])[:2])].append((str(u['id'][i]), v, i))
        resumo = {'v': 1, 'cargo': 'prefeito', 'turno': t, 'abr': 'br', 'tipo': 'prop', 'resumo': True, 'municipal': True,
                  'partidos': [], 'total': {'t': [0] * 6}, 'eleitos': {}, 'bancadas': [], 'mun': {}}
        bancadas = defaultdict(int)
        feitos = []
        for uf, linhas in sorted(por_uf.items(), key=lambda x: str(x[0])):
            if not uf or (ano, uf) in CIDADE_SITE:
                continue
            malha = feicoes(json.load(open(dz.arquivo_malha(ano, uf))), 'municipios')
            cands, mun, sgs, fora = [], {}, [], 0
            for ib, v, i in linhas:
                if ib not in malha:
                    fora += 1; continue
                dn = nm.get(ib) or {}
                reg = {'t': [g('aptos', i), g('comp', i), max(0, g('aptos', i) - g('comp', i)), sum(v.values()), g('brancos', i), g('nulos', i)], 'c': []}
                ordem = sorted(v.items(), key=lambda x: -x[1])
                eleito_num = ordem[0][0]
                for num, votos in ordem:
                    nome, partido, el = (dn.get(num) or [f'Candidato {num}', e['partidos'].get(num, ''), 0])[:3]
                    el = bool(el) if any((dn.get(k) or [0, 0, 0])[2] for k in v) else num == eleito_num and (t == 2 or len(ordem) == 1 or ordem[0][1] > ordem[1][1])
                    cands.append({'id': f'{ib}-{num}', 'n': num, 'nome': nome, 'partido': partido or 'S/P', 'eleito': el,
                                  'situacao': 'Eleito' if el else 'Não eleito', 'mun': ib, '_v': votos})
                    if cands[-1]['partido'] not in sgs:
                        sgs.append(cands[-1]['partido'])
                    reg['c'].append(len(cands) - 1)
                    if el:
                        bancadas[cands[-1]['partido']] += 1
                mun[ib] = reg
            # uma cidade só (a capital, que a fonte traz por zona) ou a malha do ano sem a maioria dos municípios: fica de fora
            if len(mun) < 3 and not (t == 2 and mun) or fora > len(mun):
                log.append(f'{eid} {uf}: {len(mun)} municípios na malha, {fora} fora — fica de fora')
                continue
            ordem = sorted(range(len(cands)), key=lambda k: -cands[k]['_v'])
            novo = {k: j for j, k in enumerate(ordem)}
            psg = {s: j for j, s in enumerate(sgs)}
            tot_t, tot_p = [0] * 6, [0] * len(sgs)
            for ib, reg in mun.items():
                p = [0] * len(sgs)
                for k in reg['c']:
                    p[psg[cands[k]['partido']]] += cands[k]['_v']
                reg['c'] = [x for k in reg['c'] for x in (novo[k], cands[k]['_v'])]
                reg['p'] = p
                tot_p = [a + b for a, b in zip(tot_p, p)]
                tot_t = [a + b for a, b in zip(tot_t, reg['t'])]
                j = max(range(len(p)), key=lambda x: p[x])
                if sgs[j] not in resumo['partidos']:
                    resumo['partidos'].append(sgs[j])
                nome = next((cands[k]['nome'] for k in ordem if cands[k]['mun'] == ib and cands[k]['partido'] == sgs[j]), '')
                resumo['mun'][ib] = [resumo['partidos'].index(sgs[j]), round(1000 * p[j] / max(1, reg['t'][3])), nome]
            lista = [{k: v for k, v in cands[k].items() if k != '_v'} for k in ordem]
            fonte = f"{FONTE} — {dz_fonte(e, uf)}"
            arq = {'v': 1, 'cargo': 'prefeito', 'turno': t, 'abr': uf, 'tipo': 'prop', 'vagas': sum(1 for c in lista if c['eleito']),
                   'atualizado': '', 'fonte': fonte, 'cands': lista, 'partidos': [{'sg': s, 'n': ''} for s in sgs],
                   'total': {'t': tot_t if all(r['t'][1] for r in mun.values()) else [0, 0, 0, tot_t[3], 0, 0], 'c': [cands[k]['_v'] for k in ordem], 'p': tot_p},
                   'mun': mun, 'municipal': True}
            pasta = os.path.join(RAIZ, f'public/data/{ano}/prefeito/{t}')
            os.makedirs(pasta, exist_ok=True)
            json.dump(arq, open(f'{pasta}/{uf}.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
            resumo['total']['t'][3] += tot_t[3]
            feitos.append(uf)
            log.append(f'{eid} {uf}: {len(mun)} municípios' + (f' ({fora} fora da malha do ano)' if fora else ''))
        if feitos:
            resumo['fonte'] = f"{FONTE} — " + '; '.join(sorted({dz_fonte(e, u) for u in feitos}))
            resumo['bancadas'] = sorted(bancadas.items(), key=lambda x: -x[1])
            br = os.path.join(RAIZ, f'public/data/{ano}/prefeito/{t}/br.json')
            if not (os.path.exists(br) and not json.load(open(br)).get('mun')):
                json.dump(resumo, open(br, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
            regras[str(ano)][str(t)] = sorted(set(regras[str(ano)][str(t)]) | set(feitos))
    caminho = os.path.join(RAIZ, 'src/lib/zonas-datacross.json')
    d = json.load(open(caminho))
    d['prefeitos'] = {a: dict(ts) for a, ts in sorted(regras.items())}
    json.dump(d, open(caminho, 'w'), ensure_ascii=False, indent=1)
    print('\n'.join(log))


def dz_fonte(e, uf):
    """a fonte da UF entre as que o DataCross lista (como scripts/extrair/datacross.py)"""
    import re
    src = open(os.path.join(RAIZ, 'scripts/extrair/datacross.py'), encoding='utf8').read()
    ns = {}
    exec(src[src.index('ESTADO'):src.index('lote = json.load')], ns)
    return ns['fonte_uf'](e, uf)

if __name__ == '__main__':
    main()
