#!/usr/bin/env python3
"""
Peru (ADR 0060): 2º turno de 2026 por LOCAL DE VOTAÇÃO.

Fontes:
- Resultados mesa a mesa da ONPE (API do site resultadosegundavuelta.onpe.gob.pe), extraídos e publicados pelo projeto
  github.com/oscarzamora/onpe-scraper-2026-2 (MIT): mesas_data.txt (mesa → local de votação e ubigeo da ONPE), votos.txt,
  ubicaciones.txt (nomes de departamento/província/distrito). O site da ONPE bloqueia acesso automatizado.
- Padrão de serviços educativos do MINEDU (ESCALE, Padron_web.dbf), com as coordenadas de cada instituição educativa.
  A ONPE não publica as coordenadas dos locais; como quase todos são escolas, cada local vai para o ponto da escola de
  mesmo nome no mesmo distrito (número da escola igual ou nome parecido, com uma palavra própria em comum). Local sem par
  fica fora do mapa de locais, mas seus votos continuam no distrito.
O ubigeo da ONPE (RENIEC) difere do INEI em vários distritos: o distrito vem dos nomes (como em scripts/peru/montar.py).
Saída: public/data/pe/locais/2026-2v/{departamento}.json = {cands, lv, nomes, com, pts}.
Uso: python3 scripts/peru/locais-2026.py PASTA_ONPE Padron_web.dbf
"""
import collections, csv, json, os, re, sys, unicodedata
from dbfread import DBF
from rapidfuzz import fuzz

ONPE, PADRON = sys.argv[1:3]
arq = json.load(open('public/data/pe/presidente/2026-2v.json'))
PAIS = open('src/lib/peru.ts', encoding='utf8').read()


def norm(s):
    s = unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().upper()
    return re.sub(r'[^A-Z0-9 ]', ' ', s)


def chave(s):
    return re.sub(r'[^A-Z0-9]', '', norm(s))


# distritos do INEI: (departamento, província, distrito) → ubigeo, pelos nomes do arquivo da eleição e de peru.ts
n1 = {m.group(1).zfill(2): m.group(2) for m in re.finditer(r"'?(\d{1,2})'?: \['([^']+)'", PAIS)}
inei = {}
for k in arq['n3']:
    inei[(chave(n1.get(k[:2], '')), chave(arq['nomes'].get(k[:4], '')), chave(arq['nomes'].get(k, '')))] = k
por_dist = collections.defaultdict(list)
for (d, p, di), k in inei.items():
    por_dist[(d, di)].append(k)


def ubigeo_inei(dep, prov, dist):
    d, p, di = chave(dep), chave(prov), chave(dist)
    if (d, p, di) in inei:
        return inei[(d, p, di)]
    c = por_dist.get((d, di), [])
    if len(c) == 1:
        return c[0]
    melhor = max(((fuzz.ratio(p + di, pp + dd), k) for (dd0, pp, dd), k in inei.items() if dd0 == d), default=(0, None))
    return melhor[1] if melhor[0] >= 85 else None


ubi = {}
for r in csv.DictReader(open(f'{ONPE}/ubicaciones.txt', encoding='utf8'), delimiter='\t'):
    if r['ambito'] == 'peru':
        ubi[r['ubigeo']] = ubigeo_inei(r['departamento'], r['provincia'], r['distrito'])
print('distritos ONPE sem par no INEI:', sum(1 for v in ubi.values() if not v), 'de', len(ubi))

# votos por mesa
PART = {'10': 'Roberto Sánchez', '8': 'Keiko Fujimori'}
ordem = [next(p for p, n in PART.items() if n == c['n']) for c in arq['cands']]
votos = collections.defaultdict(dict)
for r in csv.DictReader(open(f'{ONPE}/votos.txt', encoding='utf8'), delimiter='\t'):
    votos[r['codigo_mesa']][r['partido_id']] = int(r['votos'] or 0)
locais = {}
for r in csv.DictReader(open(f'{ONPE}/mesas_data.txt', encoding='utf8'), delimiter='\t'):
    if r['id_ambito_geografico'] != '1':
        continue
    u = ubi.get(r['id_ubigeo'])
    if not u:
        continue
    v = votos.get(r['codigo_mesa'], {})
    linha = [int(r['electores_habiles'] or 0), int(r['votos_emitidos'] or 0), v.get('80', 0), v.get('81', 0) + v.get('82', 0)] + [v.get(p, 0) for p in ordem]
    k = f"{u}-{r['codigo_local_votacion']}"
    if k in locais:
        locais[k]['l'] = [a + b for a, b in zip(locais[k]['l'], linha)]
    else:
        locais[k] = {'l': linha, 'n': r['nombre_local_votacion'], 'u': u}

# escolas do MINEDU por distrito (uma por código de local)
GEN = set('IE I E IEP IEI IEE CEP CE CEBA CEBE PRONOEI COLEGIO COL ESCUELA INSTITUTO EDUCATIVA EDUCATIVO INSTITUCION NACIONAL PARTICULAR '
          'PRIVADA PUBLICO PUBLICA INICIAL PRIMARIA SECUNDARIA N NRO NO DE DEL LA LAS LOS EL Y SAN SANTA SANTO EMBLEMATICO EMBLEMATICA '
          'JARDIN CUNA CENTRO EDUCACION BASICA REGULAR ALTERNATIVA ESPECIAL SUPERIOR TECNOLOGICO PEDAGOGICO UNIVERSIDAD LOCAL'.split())


def numeros(s):
    return set(re.findall(r'\d{2,}', norm(s)))


def palavras(s):
    return {w for w in norm(s).split() if w not in GEN and not w.isdigit() and len(w) > 2}


esc = collections.defaultdict(dict)
for r in DBF(PADRON, encoding='cp850', load=False):
    if not r['NLAT_IE'] or not r['NLONG_IE'] or not r['CODGEO']:
        continue
    esc[r['CODGEO']].setdefault(r['CODLOCAL'] or r['COD_MOD'], []).append((r['CEN_EDU'], float(r['NLONG_IE']), float(r['NLAT_IE'])))


def achar(nome, u):
    melhor, ponto = 0, None
    nn, pn = numeros(nome), palavras(nome)
    for loc, ies in esc.get(u, {}).items():
        for cen, lon, lat in ies:
            s = 0
            ce = numeros(cen)
            if nn and ce & nn:
                s = 100 if (not pn or pn & palavras(cen) or not palavras(cen)) else 92
            elif pn and pn & palavras(cen):
                s = fuzz.token_set_ratio(' '.join(sorted(pn)), ' '.join(sorted(palavras(cen))))
            if s > melhor:
                melhor, ponto = s, [round(lon, 5), round(lat, 5)]
    return ponto if melhor >= 88 else None


saida = collections.defaultdict(lambda: {'cands': [c['k'] for c in arq['cands']], 'lv': {}, 'nomes': {}, 'com': {}, 'pts': {}})
com_ponto = eleit_ponto = eleit = 0
for k, x in locais.items():
    eleit += x['l'][1]
    p = achar(x['n'], x['u'])
    if not p:
        continue
    com_ponto += 1
    eleit_ponto += x['l'][1]
    d = saida[x['u'][:2]]
    d['lv'][k] = x['l']
    d['nomes'][k] = x['n'].title().replace('Ie ', 'IE ').replace('Iep ', 'IEP ')
    d['com'][k] = x['u']
    d['pts'][k] = p
os.makedirs('public/data/pe/locais/2026-2v', exist_ok=True)
for dep, d in saida.items():
    json.dump(d, open(f'public/data/pe/locais/2026-2v/{dep}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(locais), 'locais;', com_ponto, f'no mapa ({eleit_ponto / eleit * 100:.1f}% dos votantes)')
