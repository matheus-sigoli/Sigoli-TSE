#!/usr/bin/env python3
"""
Titular do cargo em cada eleição (ADR 0138): quem ocupava o cargo quando a eleição aconteceu — o eleito na eleição
anterior do mesmo cargo e lugar (Presidente, Governador, Prefeito; no Senado, os eleitos de 8 anos antes, donos das
vagas em disputa) —, trocado pelas substituições conhecidas em data/titulares-substituicoes.csv (morte, impeachment,
renúncia: ano, cargo, onde = br/UF/código IBGE, nome, partido, nota). Grava public/data/{ano}/titulares.json:
{ cargo: { onde: [{ nome, partido, eleito_em, id?, nota? }] } }. O painel mostra o titular (com foto) e marca quem
disputa a reeleição.

Uso: python3 scripts/titulares.py
"""
import csv, glob, json, os
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(RAIZ, 'public/data')
MANDATO = {'presidente': (4, 6), 'governador': (3, 5), 'prefeito': (3, 6), 'senador': (8, 9)}  # (mín, máx) anos até a eleição seguinte
def anos(cargo): return sorted(int(a) for a in os.listdir(D) if a.isdigit() and os.path.isdir(os.path.join(D, a, cargo)))
def eleitos(ano, cargo):
    """{ onde: [candidatos eleitos] } — o 2º turno decide quando houve"""
    out = {}
    for turno in ('1', '2'):
        for f in glob.glob(os.path.join(D, str(ano), cargo, turno, '*.json')):
            onde = os.path.basename(f)[:-5]
            if onde in ('estados', 'zz') or (cargo != 'presidente' and onde == 'br') or (cargo == 'presidente' and onde != 'br'): continue
            try: d = json.load(open(f, encoding='utf8'))
            except Exception: continue
            if not isinstance(d, dict) or d.get('resumo') or not isinstance(d.get('cands'), list): continue
            for c in d['cands']:
                if not c.get('eleito'): continue
                chave = c.get('mun') if cargo == 'prefeito' else onde
                if not chave: continue
                lst = out.setdefault(chave, [])
                if turno == '2': lst[:] = [x for x in lst if x.get('_t') == '2']
                if not any(x['nome'] == c['nome'] for x in lst):
                    lst.append({'nome': c['nome'], 'partido': c.get('partido', ''), 'eleito_em': ano, 'id': c.get('id'), '_t': turno})
    for l in out.values():
        for x in l: x.pop('_t', None)
    return out
subs = {}
# automáticos (ADR 0139: Wikipédia em inglês e Wikidata, scripts/titulares/aplicar.py) e, por cima, os manuais
auto = {}
arq = os.path.join(RAIZ, 'data/titulares-automaticos.csv')
for r in csv.DictReader(open(arq, encoding='utf8')) if os.path.exists(arq) and not os.environ.get('SEM_AUTO') else []:
    auto.setdefault((int(r['ano']), r['cargo'], r['onde']), []).append({'nome': r['nome'], 'partido': r['partido'], 'nota': r['nota'], 'fonte': r['fonte'], 'substitui': r.get('substitui') or ''})
for r in csv.DictReader(open(os.path.join(RAIZ, 'data/titulares-substituicoes.csv'), encoding='utf8')):
    subs.setdefault((int(r['ano']), r['cargo'], r['onde']), []).append({'nome': r['nome'], 'partido': r['partido'], 'nota': r['nota'], 'substitui': r.get('substitui') or ''})
for velho in glob.glob(os.path.join(D, '*', 'titulares.json')): os.remove(velho)  # recria todos
por_ano = {}
for cargo, (mn, mx) in MANDATO.items():
    lista = anos(cargo); cache = {}
    for ano in lista:
        ant = [a for a in lista if mn <= ano - a <= mx]
        if cargo == 'senador': ant = [a for a in lista if ano - a == 8]
        tit = {}
        # por estado/município: a eleição mais recente dentro do mandato (1947 em MG para 1950; 1960 ou 1962 em 1965)
        for a in sorted(ant, reverse=True):
            cache.setdefault(a, eleitos(a, cargo))
            for k, v in cache[a].items(): tit.setdefault(k, v)
        for (sa, sc, onde), v in auto.items():
            if sa != ano or sc != cargo: continue
            for x in v:
                novo = {k: x[k] for k in ('nome', 'partido', 'nota', 'fonte') if x.get(k)}
                if x['substitui']:  # senado: troca só aquela vaga
                    novo['_substitui'] = x['substitui']
                    tit[onde] = [novo if y['nome'] == x['substitui'] else y for y in tit.get(onde, [])]
                else: tit[onde] = [novo]
        for (sa, sc, onde), v in subs.items():
            if sa != ano or sc != cargo: continue
            for x in v:
                novo = {k: x[k] for k in ('nome', 'partido', 'nota') if x.get(k)}
                if x['substitui']:  # senado: troca só aquela vaga (a do eleito ou a que o automático já trocou)
                    alvo = x['substitui'].upper()
                    tit[onde] = [novo if y['nome'].upper() == alvo or y.get('_substitui', '').upper() == alvo else y for y in tit.get(onde, [])]
                else: tit[onde] = [novo] if len(v) == 1 else [{k: y[k] for k in ('nome', 'partido', 'nota') if y.get(k)} for y in v]
        if tit: por_ano.setdefault(ano, {})[cargo] = tit
for ano, v in por_ano.items():
    for c in v.values():
        for L in c.values():
            for y in L: y.pop('_substitui', None)
    json.dump(v, open(os.path.join(D, str(ano), 'titulares.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(ano, {c: len(x) for c, x in v.items()})
