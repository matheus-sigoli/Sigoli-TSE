#!/usr/bin/env python3
"""
Zonas eleitorais antigas (1910–1992) a partir do DataCross — ADR 0109.

Para cada eleição do DataCross com resultado por zona (pacote v/{eid}.z{zc}.bin, unidades v/_u.z{zc}.json) e cada UF
em que o site já tem o arquivo do cargo (public/data/{ano}/{cargo}/{t}/{uf}.json):
- as cidades com zonas no DataCross viram as suas zonas (chave «ibge-zona»), desenhadas com o traçado do DataCross
  (g/zonas.fgb; em geral «traçado presumido»), recortado pelo contorno do município na malha do ano do site; o que
  sobra do município (território de então que a zona de hoje não cobre) vai para a zona vizinha de maior fronteira;
- as outras cidades ficam inteiras (chave «ibge-0»), com o resultado por município que o site já tem.
Só entra a cidade cuja soma das zonas confere com o resultado do site (até 1% de diferença por candidato com mais de
1% dos votos); se o site não tem a cidade, entram as zonas do DataCross.
Saída: public/data/{ano}/{cargo}/{t}/zonas-cidade/{uf}.json, public/geo/{ano}/zonas-cidade/{uf}.json (a malha é a
mesma para todos os cargos do ano; se dois cargos têm zonas diferentes na mesma UF, a malha junta as duas) e
src/lib/zonas-datacross.json (regras de zonasSo por ano).
Uso: python3 scripts/datacross-zonas.py [eid ...]
"""
import json, os, re, sys, unicodedata
from collections import defaultdict
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from datacross_base import pacote, unidades, nomes, ELE, get
from malha_svg import feicoes, topologia
import pyogrio
from shapely.geometry import shape
from shapely.ops import unary_union

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARGO = {'pres': 'presidente', 'vpres': 'vice-presidente', 'gov': 'governador', 'vgov': 'vice-governador', 'sen': 'senador'}
UFS = {v: k for k, v in json.load(open(os.path.join(RAIZ, 'scripts/ufs-codigo.json'))).items()}  # {"35": "sp", ...}
RIO = '3304557'


def uf_de(mun, ano):
    """a cidade do Rio foi o Distrito Federal (até 1960) e a Guanabara (1960–1975)"""
    if str(mun) == RIO and ano < 1960:
        return 'df'
    if str(mun) == RIO and ano < 1975:
        return 'gb'
    return UFS.get(str(mun)[:2])
# São Paulo em 1945: a capital já abre na visão da cidade, com as zonas do acervo (ADR 0104)
PULAR = {(1945, 'sp')}
CRED = 'Zonas: DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz; traçado presumido onde não há mapa da época)'


def norm(s):
    s = unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().upper()
    return re.sub(r'[^A-Z ]', ' ', s).split()


PART = {'PSD': 'PSD', 'UDN': 'UDN', 'PTB': 'PTB'}


def casar(nossos, dc):
    """dc: {num: [nome, partido, ...]} -> {num: índice em nossos}"""
    out = {}
    usados = set()
    for num, (nm, pt, *_) in dc.items():
        a = norm(nm)
        melhor, nota = None, 0
        for i, c in enumerate(nossos):
            b = norm(c.get('nome', ''))
            if not a or not b:
                continue
            if a == b:
                s = 100
            else:
                ca, cb = set(a) - {'DE', 'DA', 'DO', 'DOS', 'DAS', 'E'}, set(b) - {'DE', 'DA', 'DO', 'DOS', 'DAS', 'E'}
                comum = len(ca & cb)
                s = 0 if not comum else 40 + 10 * comum + (20 if a[-1] == b[-1] else 0) + (10 if a[0] == b[0] else 0)
            if s and pt and c.get('partido') and norm(pt) == norm(c['partido']):
                s += 15
            if s > nota:
                melhor, nota = i, s
        if melhor is None:  # pelo partido, se só um dos nossos é do partido
            ps = [i for i, c in enumerate(nossos) if pt and norm(c.get('partido', '')) == norm(pt)]
            if len(ps) == 1:
                melhor, nota = ps[0], 50
        if melhor is not None and nota >= 50:
            out[num] = melhor
            usados.add(melhor)
    return out


ZF = None


def zona_geo(f):
    global ZF
    if ZF is None:
        df = pyogrio.read_dataframe(get('g/zonas.fgb'))
        ZF = dict(zip(df['i'].values.tolist(), df.geometry.values))
    return ZF[f]


def de_outra_fonte(ano, uf):
    """a UF já tem zonas no ano vindas de outra fonte (acervo, TSE): não mexer"""
    import glob
    if not os.path.exists(os.path.join(RAIZ, f'public/geo/{ano}/zonas-cidade/{uf}.json')):
        return False
    fs = glob.glob(os.path.join(RAIZ, f'public/data/{ano}/*/*/zonas-cidade/{uf}.json'))
    return not fs or any(CRED not in (json.load(open(f, encoding='utf8')).get('fonte') or '') for f in fs)


def rodar(eid, malhas, regras, log):
    e = ELE[eid]
    cargo = CARGO.get(e['cargo'])
    if not cargo or 'zona' not in e['niv'] or not e.get('zc'):
        return
    ano, t = e['ano'], e['turno']
    cam = f"z{e['zc']}"
    try:
        n, cols = pacote(f'v/{eid}.{cam}.bin')
    except Exception as x:
        log.append(f'{eid}: sem pacote de zonas ({x})')
        return
    u = unidades(cam)
    nm = nomes(eid)
    vcols = [c for c in cols if c.startswith('v') and c[1:].isdigit()]
    tem = np.zeros(n, bool)
    for c in vcols:
        tem |= ~np.isnan(cols[c])
    por_uf = defaultdict(list)
    for i in range(n):
        if tem[i] and u['zona'][i] is not None:
            por_uf[uf_de(u['mun'][i], ano)].append(i)
    inv = {v: k for k, v in UFS.items()}
    for uf, idx in sorted(por_uf.items(), key=lambda x: str(x[0])):
        cuf = inv.get(uf, '33')
        arq = os.path.join(RAIZ, f'public/data/{ano}/{cargo}/{t}/{uf}.json')
        arq_br = os.path.join(RAIZ, f'public/data/{ano}/{cargo}/{t}/br.json')
        if not uf or not (os.path.exists(arq) or os.path.exists(arq_br)):
            log.append(f'{eid} {uf}: o site não tem {ano}/{cargo}/{t}/{uf}')
            continue
        if (ano, uf) in PULAR:
            continue
        if (ano, uf) not in malhas and de_outra_fonte(ano, uf):
            log.append(f'{eid} {uf}: o site já tem zonas de outra fonte em {ano} — mantidas')
            continue
        if os.path.exists(arq):
            base = json.load(open(arq, encoding='utf8'))
        else:  # só o arquivo do Brasil (1989, República Velha): os municípios da UF
            base = json.load(open(arq_br, encoding='utf8'))
            pre = RIO if uf in ('df', 'gb') and ano < 1975 else cuf
            base['mun'] = {k: v for k, v in (base.get('mun') or {}).items() if k.startswith(pre)}
        if base.get('resumo') or 'cands' not in base:
            continue
        cands = base['cands']
        dcn = nm.get(cuf) or nm.get('0') or {}
        mapa = casar(cands, {k: v for k, v in dcn.items() if f'v{k}' in cols})
        zonas = defaultdict(dict)  # ibge -> {zona: (c, t, i)}
        falta = defaultdict(int)
        for i in idx:
            c = [0] * len(cands)
            for col in vcols:
                v = cols[col][i]
                if np.isnan(v) or v <= 0:
                    continue
                j = mapa.get(col[1:])
                if j is None:
                    falta[col[1:]] += int(v)
                else:
                    c[j] += int(v)
            br = 0 if 'brancos' not in cols or np.isnan(cols['brancos'][i]) else int(cols['brancos'][i])
            nu = 0 if 'nulos' not in cols or np.isnan(cols['nulos'][i]) else int(cols['nulos'][i])
            comp = 0 if 'comp' not in cols or np.isnan(cols['comp'][i]) else int(cols['comp'][i])
            ib = str(u['mun'][i])
            z = re.sub(r'\D', '', str(u['zona'][i])) or str(i)
            zonas[ib][z] = (c, [0, comp, 0, sum(c), br, nu], u['f'][i])
        tot = sum(falta.values())
        validos = sum(sum(c) for zs in zonas.values() for c, _, _ in zs.values())
        if tot > 0.005 * (validos + tot):
            log.append(f'{eid} {uf}: candidatos do DataCross sem par no site: {dict(falta)} — UF pulada')
            continue
        mun = {}
        cidades = []
        for ib, zs in zonas.items():
            soma = [sum(c[j] for c, _, _ in zs.values()) for j in range(len(cands))]
            nosso = base.get('mun', {}).get(ib)
            if nosso and any(nosso['c']):
                tv = sum(nosso['c'])
                ok = all(abs(a - b) <= max(2, 0.01 * max(a, b)) for a, b in zip(soma, nosso['c']) if max(a, b) > 0.01 * tv)
                if not ok:
                    log.append(f'{eid} {uf} {ib}: soma das zonas {soma[:4]} ≠ site {nosso["c"][:4]} — cidade inteira')
                    continue
            if len(zs) < 2:
                continue
            for z, (c, tt, f) in zs.items():
                mun[f'{ib}-{z}'] = {'t': tt, 'c': c}
            cidades.append((ib, {z: f for z, (_, _, f) in zs.items()}))
        if not cidades:
            continue
        com_zona = {ib for ib, _ in cidades}
        for ib, v in base.get('mun', {}).items():
            if ib not in com_zona and any(v['c']):
                mun[f'{ib}-0'] = v
        saida = {k: base[k] for k in base if k not in ('mun', 'fonte', 'abr')}
        saida.update({'abr': uf, 'fonte': (base.get('fonte') or '') + '. ' + CRED, 'mun': mun})
        pasta = os.path.join(RAIZ, f'public/data/{ano}/{cargo}/{t}/zonas-cidade')
        os.makedirs(pasta, exist_ok=True)
        json.dump(saida, open(f'{pasta}/{uf}.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
        m = malhas.setdefault((ano, uf), {'zonas': {}, 'munis': set()})
        for ib, zs in cidades:
            m['zonas'].setdefault(ib, {}).update(zs)
        m['munis'] |= {k.split('-')[0] for k in mun}
        regras[ano][cargo].add(uf)
        log.append(f'{eid} {uf}: {len(cidades)} cidade(s) por zona ({sum(len(z) for _, z in cidades)} zonas)')


def arquivo_malha(ano, uf):
    """a malha municipal do ano como o site a acha (public/geo/{ano}/malhas.json; senão, a de hoje)"""
    lista = os.path.join(RAIZ, f'public/geo/{ano}/malhas.json')
    trocadas = json.load(open(lista)) if os.path.exists(lista) else []
    return os.path.join(RAIZ, f'public/geo/{ano}/uf/{uf}.json' if f'uf/{uf}.json' in trocadas else f'public/geo/uf/{uf}.json')


def desenhar(ano, uf, m):
    am = arquivo_malha(ano, uf)
    if uf == 'gb':  # a Guanabara usa a malha do estado do Rio (dados.ts, MALHA_DA_EXTINTA)
        am = arquivo_malha(ano, 'rj')
    # o Distrito Federal antes de 1960 era a cidade do Rio: sem malha própria, só as zonas
    munis = {} if uf == 'df' and ano < 1960 else feicoes(json.load(open(am)), 'municipios')
    feats = []
    for ib in sorted(m['munis'] | set(m['zonas'])):
        if ib not in munis:
            if ib in m['zonas']:  # sem malha do estado no ano (o Distrito Federal, cidade do Rio, até 1960): só as zonas
                for z, f in m['zonas'][ib].items():
                    feats.append((f'{ib}-{z}', zona_geo(f).buffer(0), {'id': f'{ib}-{z}', 'ibge': ib, 'zona': z}))
            continue
        g, _ = munis[ib]
        if ib not in m['zonas']:
            feats.append((f'{ib}-0', g, {'id': f'{ib}-0', 'ibge': ib, 'zona': '0'}))
            continue
        contorno = g.buffer(0)
        partes = {}
        for z, f in m['zonas'][ib].items():
            p = zona_geo(f).buffer(0).intersection(contorno)
            if not p.is_empty:
                partes[z] = p
        if not partes:
            feats.append((f'{ib}-0', g, {'id': f'{ib}-0', 'ibge': ib, 'zona': '0'}))
            continue
        resto = contorno.difference(unary_union(list(partes.values())))
        for r in getattr(resto, 'geoms', [resto]):
            if r.is_empty or r.area < 1e-10:
                continue
            viz = max(partes, key=lambda z: r.buffer(1e-4).intersection(partes[z]).area)
            partes[viz] = partes[viz].union(r)
        for z, p in partes.items():
            feats.append((f'{ib}-{z}', p, {'id': f'{ib}-{z}', 'ibge': ib, 'zona': z}))
    feats.sort(key=lambda f: f[0])
    topo = topologia(feats, 'zonas', tol=0.0006)
    pasta = os.path.join(RAIZ, f'public/geo/{ano}/zonas-cidade')
    os.makedirs(pasta, exist_ok=True)
    json.dump(topo, open(f'{pasta}/{uf}.json', 'w'), separators=(',', ':'))


if __name__ == '__main__':
    eids = sys.argv[1:] or [k for k, e in ELE.items() if e.get('zc') and e['ano'] <= 1992 and e['cargo'] in CARGO]
    malhas, log = {}, []
    regras = defaultdict(lambda: defaultdict(set))
    for eid in eids:
        rodar(eid, malhas, regras, log)
    for (ano, uf), m in sorted(malhas.items()):
        desenhar(ano, uf, m)
    caminho = os.path.join(RAIZ, 'src/lib/zonas-datacross.json')
    antigo = json.load(open(caminho)) if os.path.exists(caminho) else {}
    if len(sys.argv) == 1:  # rodada completa: refaz as regras dos anos que este script gera
        antigo = {k: v for k, v in antigo.items() if not k.isdigit() or int(k) > 1992}
    for ano, cs in regras.items():
        r = defaultdict(set)
        for x in antigo.get(str(ano), []):
            for c in x['cargos']:
                r[c] |= set(x['ufs'])
        for c, ufs in cs.items():
            r[c] |= ufs
        antigo[str(ano)] = [{'cargos': [c], 'ufs': sorted(u)} for c, u in sorted(r.items())]
    json.dump(dict(sorted(antigo.items())), open(caminho, 'w'), ensure_ascii=False, indent=1)
    print('\n'.join(log))
