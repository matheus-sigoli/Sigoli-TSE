#!/usr/bin/env python3
"""
Monta public/data/es/congreso/{eleicao}.json para o site (Congreso de los Diputados por município e província).

  montar.py infoelectoral ENTRADA.json        (saída de infoelectoral.py: escrutínio definitivo, 1977–2019)
  montar.py api FONTES_ES 2026|2023 [REF.json] (página oficial do 29-N: 2026 provisório e o 2023 definitivo que ela traz;
                                               REF = saída de infoelectoral.py de 2019-11, para a grafia dos nomes)

Formato (índices de partido = posição em "partidos", ordenada pelos votos na Espanha):
  partidos: [{k: família (cor), s: sigla, n: nome, inclui: [siglas regionais somadas]}]
  es / prov[cod]: {censo, votantes, blancos, nulos, v: [votos por partido], e: [cadeiras por partido]}
  mun[ine]: [censo, votantes, blancos, nulos, i, votos, i, votos, ...]
"""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from partidos import familia, rotulo

RAIZ = pathlib.Path(__file__).resolve().parents[2]
SAIDA = RAIZ / 'public/data/es/congreso'

def gravar(slug, ano, provisorio, fonte, cand_info, prov_tot, mun_tot, es_tot):
    """cand_info: cod -> (siglas, nome); prov_tot[prov] = {censo, votantes, blancos, nulos, c: {cod: [v, e]}};
    mun_tot[ine] = {censo, votantes, blancos, nulos, c: {cod: v}}; es_tot = {censo, votantes, blancos, nulos}"""
    fam = {cod: familia(s, ano) for cod, (s, n) in cand_info.items()}
    # votos de cada família na Espanha (soma das províncias, que incluem o voto do exterior) e de cada candidatura
    vf, ef, vc = {}, {}, {}
    for p in prov_tot.values():
        for cod, (v, e) in p['c'].items():
            f = fam.get(cod) or familia(cod, ano)
            vf[f] = vf.get(f, 0) + v; ef[f] = ef.get(f, 0) + e; vc[cod] = vc.get(cod, 0) + v
    ordem = sorted((f for f in vf if vf[f] > 0 or ef[f] > 0), key=lambda f: (-ef[f] * 0, -vf[f]))
    idx = {f: i for i, f in enumerate(ordem)}
    membros = {}
    for cod, f in fam.items():
        if vc.get(cod):
            membros.setdefault(f, []).append(cod)
    partidos = []
    for f in ordem:
        # siglas da família somadas (o rótulo é o da mais votada, ou o da época em partidos.rotulo)
        por_sigla = {}
        for c in membros.get(f, []):
            sg, nm = cand_info[c]
            q = por_sigla.setdefault(sg, [0, nm]); q[0] += vc.get(c, 0)
        sigs = sorted(por_sigla, key=lambda x: -por_sigla[x][0])
        s, n = (sigs[0], por_sigla[sigs[0]][1]) if sigs else (f[2:], f[2:])
        s = rotulo(f, ano, s) if not f.startswith('X:') else s
        from partidos import norm
        inclui = [x for x in sigs if norm(x) != norm(s)]
        partidos.append({'k': f if not f.startswith('X:') else None, 's': s, 'n': n, **({'inclui': inclui} if inclui else {})})
    def bloco(t, com_cadeiras=True):
        v = [0] * len(ordem); e = [0] * len(ordem)
        for cod, ve in t['c'].items():
            f = fam.get(cod) or familia(cod, ano)
            if f in idx:
                vv, ee = (ve if isinstance(ve, (list, tuple)) else (ve, 0))
                v[idx[f]] += vv; e[idx[f]] += ee
        out = {'censo': t['censo'], 'votantes': t['votantes'], 'blancos': t['blancos'], 'nulos': t['nulos'], 'v': v}
        if com_cadeiras:
            out['e'] = e
        return out
    prov = {k: bloco(p) for k, p in sorted(prov_tot.items())}
    es = {**{k: es_tot[k] for k in ('censo', 'votantes', 'blancos', 'nulos')}, 'v': [0] * len(ordem), 'e': [0] * len(ordem)}
    for p in prov.values():
        for i in range(len(ordem)):
            es['v'][i] += p['v'][i]; es['e'][i] += p['e'][i]
    mun = {}
    for ine, m in sorted(mun_tot.items()):
        agg = {}
        for cod, v in m['c'].items():
            f = fam.get(cod) or familia(cod, ano)
            if f in idx and v:
                agg[idx[f]] = agg.get(idx[f], 0) + v
        lin = [m['censo'], m['votantes'], m['blancos'], m['nulos']]
        for i in sorted(agg):
            lin += [i, agg[i]]
        mun[ine] = lin
    nomes = {ine: m['n'] for ine, m in mun_tot.items()}
    SAIDA.mkdir(parents=True, exist_ok=True)
    doc = {'eleicao': slug, 'provisorio': provisorio, 'fonte': fonte, 'partidos': partidos, 'es': es, 'prov': prov, 'mun': mun}
    (SAIDA / f'{slug}.json').write_text(json.dumps(doc, ensure_ascii=False, separators=(',', ':')))
    (SAIDA / f'{slug}.nomes.json').write_text(json.dumps(nomes, ensure_ascii=False, separators=(',', ':')))
    top = sorted(range(len(ordem)), key=lambda i: -es['e'][i])[:8]
    print(slug, f"{len(partidos)} partidos, {len(mun)} municípios, cadeiras {sum(es['e'])}:",
          ', '.join(f"{partidos[i]['s']} {es['e'][i]}" for i in top))

def de_infoelectoral(entrada):
    d = json.loads(pathlib.Path(entrada).read_text())
    slug = d['eleicao']; ano = int(slug[:4])
    cand = {c: (x['siglas'], x['nome']) for c, x in d['candidaturas'].items()}
    prov = {k: {'censo': p['censo'] + p['cera'], 'votantes': p['votantes'], 'blancos': p['blancos'], 'nulos': p['nulos'], 'c': p['c']} for k, p in d['provincias'].items()}
    mun = {k: {'n': m['n'], 'censo': m['censo'], 'votantes': m['votantes'], 'blancos': m['blancos'], 'nulos': m['nulos'], 'c': m['c']} for k, m in d['municipios'].items()}
    es = {k: sum(p[k] for p in prov.values()) for k in ('censo', 'votantes', 'blancos', 'nulos')}
    gravar(slug, ano, False, 'Ministerio del Interior, infoelectoral (escrutinio definitivo)', cand, prov, mun, es)

def titulo_es(n):
    minusc = {'de', 'del', 'la', 'las', 'los', 'el', 'y', 'i', 'e', 'a', 'o', 'en', 'da', 'do', 'das', 'dos'}
    ps = n.lower().split(' ')
    return ' '.join(p if (i and p in minusc) else p[:1].upper() + p[1:] for i, p in enumerate(ps))

def de_api(fontes, ano, nomes_ref=None):
    # grafia oficial dos nomes (a página do 29-N usa maiúsculas): a dos microdados mais recentes, senão título
    ref = {}
    if nomes_ref:
        ref = {k: m['n'] for k, m in json.loads(pathlib.Path(nomes_ref).read_text())['municipios'].items()}
    f = pathlib.Path(fontes) / '2026'
    cat = {e['eleccion']: e['convocatoria'] for e in json.loads((f / 'candidaturas.json').read_text())['elecciones']}[2]
    conv = {2026: '11-26', 2023: '07-23'}[ano]
    cand = {c: (x['siglas'], x['nombre']) for c, x in cat[conv]['partidos'].items()}
    provs = json.loads((f / 'provincias.json').read_text())['provincias']
    muns = json.loads((f / 'municipios.json').read_text())
    pega = (lambda x: x) if ano == 2026 else (lambda x: x.get('ant') or None)
    prov, mun = {}, {}
    for p in provs:
        q = pega(p)
        if not q: continue
        prov[p['co']] = {'censo': p.get('censoNoche') if ano == 2026 else None, 'votantes': q['votantes'], 'blancos': q['blancos'],
                         'nulos': q['nulos'], 'c': {c: [v or 0, e or 0] for c, v, e in q['p']}}
    for m in muns:
        q = pega(m)
        if not q: continue
        censo = m.get('censoNoche') if ano == 2026 else ((q['votantes'] or 0) + (q.get('abst') or 0))
        mun[m['co']] = {'n': ref.get(m['co']) or titulo_es(m['n']), 'censo': censo, 'votantes': q['votantes'], 'blancos': q['blancos'], 'nulos': q['nulos'],
                        'c': {c: v or 0 for c, v, _ in q['p']}}
    if ano == 2023:
        # censo da província em 2023: soma dos municípios (o resultado anterior não traz o censo do exterior)
        for k, p in prov.items():
            p['censo'] = sum(m['censo'] for i, m in mun.items() if i[:2] == k)
    es = {k: sum((p[k] or 0) for p in prov.values()) for k in ('censo', 'votantes', 'blancos', 'nulos')}
    if ano == 2026:
        gravar('2026-11', 2026, True, 'Ministerio del Interior, escrutinio provisional (resultados.29neleccionesgenerales.com)', cand, prov, mun, es)
    else:
        gravar('2023-07', 2023, False, 'Ministerio del Interior, resultado de 2023 publicado na página oficial do 29-N', cand, prov, mun, es)

if __name__ == '__main__':
    if sys.argv[1] == 'infoelectoral':
        for e in sys.argv[2:]:
            de_infoelectoral(e)
    else:
        de_api(sys.argv[2], int(sys.argv[3]), sys.argv[4] if len(sys.argv) > 4 else None)
