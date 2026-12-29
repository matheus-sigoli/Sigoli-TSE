#!/usr/bin/env python3
"""
Mapa parcial com o DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz), ADR 0121: os municípios em que a
fonte que o DataCross reuniu só traz as porcentagens (coluna pc = 1) ou só o vencedor (pc = 2, às vezes com a faixa da
porcentagem, coluna pfx) entram no arquivo do estado (ou no br.json do Presidente, quando ele é o arquivo por município),
marcados com q = 'pct' ou 'v'. Não são votos: o site não os soma, pinta pela porcentagem ou pela cor do vencedor e avisa
«mapa parcial». Os municípios que o arquivo já tem (com votos) ficam como estão; o total do estado continua o da fonte.
Uso: python3 scripts/datacross-parciais.py [--so el_gov_1954_1,...]
"""
import difflib, json, os, re, sys, unicodedata
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from datacross_base import ELE, nomes, pacote, unidades

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARGO = {'gov': 'governador', 'vgov': 'vice-governador', 'pres': 'presidente', 'vpres': 'vice-presidente', 'sen': 'senador'}
UF = {11: 'ro', 12: 'ac', 13: 'am', 14: 'rr', 15: 'pa', 16: 'ap', 17: 'to', 21: 'ma', 22: 'pi', 23: 'ce', 24: 'rn', 25: 'pb', 26: 'pe',
      27: 'al', 28: 'se', 29: 'ba', 31: 'mg', 32: 'es', 33: 'rj', 35: 'sp', 41: 'pr', 42: 'sc', 43: 'rs', 50: 'ms', 51: 'mt', 52: 'go', 53: 'df'}
SO = set(sys.argv[sys.argv.index('--so') + 1].split(',')) if '--so' in sys.argv else None
_src = open(os.path.join(RAIZ, 'scripts/extrair/datacross.py'), encoding='utf8').read()
_ns = {}
exec(_src[_src.index('ESTADO'):_src.index('lote = json.load')], _ns)
fonte_uf = _ns['fonte_uf']


def norm(s):
    return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9 ]', ' ', unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower())).strip()


def uf_da_epoca(uf, ibge, ano):
    if ibge == '3304557' and ano < 1975: return 'df' if ano < 1960 else 'gb'
    if uf == 'ms' and ano < 1979: return 'mt'
    if uf == 'to' and ano < 1988: return 'go'
    return uf


def ids_da_malha(ano, arq):
    """os municípios da malha do ano (a histórica, quando há; senão a de hoje)"""
    m = os.path.join(RAIZ, f'public/geo/{ano}/malhas.json')
    lista = json.load(open(m)) if os.path.exists(m) else []
    p = os.path.join(RAIZ, f'public/geo/{ano}/{arq}' if arq in lista else f'public/geo/{arq}')
    if not os.path.exists(p): return None
    t = json.load(open(p))
    o = t['objects'].get('municipios') or next(iter(t['objects'].values()))
    return {str(g.get('id')) for g in o['geometries']}


def casar(cands, nome, partido):
    """índice do candidato do site com esse nome (mesmo partido ajuda)"""
    n = norm(nome)
    melhor, pm = None, 0.0
    for i, c in enumerate(cands):
        r = difflib.SequenceMatcher(None, n, norm(c['nome'])).ratio()
        a, b = set(n.split()), set(norm(c['nome']).split())
        if a and b and (a <= b or b <= a): r = max(r, 0.9)
        if partido and c.get('partido') and norm(partido) == norm(c['partido']): r += 0.1
        if r > pm: melhor, pm = i, r
    return melhor if pm >= 0.6 else None


feitos = []
for eid, e in ELE.items():
    if SO and eid not in SO: continue
    cargo = CARGO.get(e.get('cargo'))
    if not cargo or not e.get('munh') or 'mun' not in str(e.get('niv')): continue
    try: ano, turno = int(e['ano']), int(e['turno'])
    except (TypeError, ValueError): continue
    if ano > 1994: continue
    try:
        n, c = pacote(f"v/{eid}.{e['munh']}.bin"); u = unidades(e['munh'])
    except Exception:
        continue
    if 'pc' not in c: continue
    vs = [k for k in c if k.startswith('v') and k[1:].isdigit()]
    nm = nomes(eid)
    por_arq = {}
    for i in range(n):
        pc = c['pc'][i]
        if np.isnan(pc) or pc not in (1, 2): continue
        ibge = str(u['id'][i]); uf = uf_da_epoca(UF.get(u['uf'][i], ''), ibge, ano)
        if not uf: continue
        pres = cargo in ('presidente', 'vice-presidente')
        alvo = os.path.join(RAIZ, f'public/data/{ano}/{cargo}/{turno}/{uf}.json')
        if pres and not os.path.exists(alvo):
            alvo = os.path.join(RAIZ, f'public/data/{ano}/{cargo}/{turno}/br.json')
        if not os.path.exists(alvo): continue
        por_arq.setdefault(alvo, []).append((i, ibge, uf, int(pc), u['uf'][i]))
    for alvo, linhas in por_arq.items():
        d = json.load(open(alvo, encoding='utf8'))
        if d.get('resumo') or d.get('tipo') != 'maj': continue
        malha = ids_da_malha(ano, 'br.json' if alvo.endswith('/br.json') else f'uf/{os.path.basename(alvo)}')
        if alvo.endswith('/gb.json') or alvo.endswith('/df.json'): malha = None
        novos, sem_cand, fora = 0, set(), 0
        for i, ibge, uf, pc, ufc in linhas:
            if ibge in d['mun']: continue  # já tem votos
            if malha is not None and ibge not in malha: fora += 1; continue
            nn = nm.get(str(ufc)) or nm.get('br') or nm.get('0') or {}
            val = {}
            for k in vs:
                x = c[k][i]
                if np.isnan(x) or x <= 0: continue
                num = k[1:]
                nome, partido = (nn.get(num) or [None, None])[:2]
                j = casar(d['cands'], nome, partido) if nome else None
                if j is None: sem_cand.add(nome or num); val = None; break
                val[j] = val.get(j, 0) + float(x)
            if not val: continue
            if pc == 1:
                cc = [0] * len(d['cands'])
                for j, x in val.items(): cc[j] = int(round(x * 100))
                d['mun'][ibge] = {'t': [0, 0, 0, sum(cc), 0, 0], 'c': cc, 'q': 'pct'}
            else:
                w = max(val, key=val.get)
                cc = [0] * len(d['cands']); cc[w] = 1
                r = {'t': [0, 0, 0, 1, 0, 0], 'c': cc, 'q': 'v'}
                f = c['pfx'][i] if 'pfx' in c else np.nan
                if not np.isnan(f) and 10 <= f <= 100: r['f'] = int(f)
                d['mun'][ibge] = r
            novos += 1
        if not novos:
            if sem_cand: print('  sem candidato no site:', os.path.relpath(alvo, RAIZ), sorted(sem_cand)[:5])
            continue
        marca = ' · Mapa parcial: DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz)'
        if marca not in (d.get('fonte') or ''):
            ufs = sorted({UF.get(l[4], '') for l in linhas})
            d['fonte'] = ((d.get('fonte') or '') + f"{marca} — {'; '.join(sorted({fonte_uf(e, x) for x in ufs if x}))}").lstrip(' ·')
        json.dump(d, open(alvo, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
        feitos.append((ano, cargo, turno))
        print(f'{os.path.relpath(alvo, RAIZ)}: +{novos} municípios parciais' + (f', {fora} fora da malha' if fora else '') + (f', sem candidato: {sorted(sem_cand)[:3]}' if sem_cand else ''))
json.dump(sorted(set(feitos)), open('/tmp/parciais-feitos.json', 'w'))
