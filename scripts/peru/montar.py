#!/usr/bin/env python3
"""Peru, eleição presidencial 1931–2026 (ADR 0036), a partir da Base de Datos do Infogob (JNE).

O Infogob traz, por eleição, uma planilha EG{ano}[-2V]_Resultados_Presidencial.xlsx: até 2016 só por departamento
(distrito electoral); em 2021 e 2026 também por província e distrito. Uma linha por unidade e organização política.
O ubigeo de cada distrito sai dos nomes (departamento, província, distrito) da malha do INEI (scripts/peru/malha.mjs
grava ubigeo.json). Saída: public/data/pe/presidente/{eleicao}.json (formato de src/lib/simples.ts).
Uso: python3 scripts/peru/montar.py PASTA_INFOGOB UBIGEO.json
"""
import collections
import glob
import json
import os
import re
import sys
import unicodedata

PASTA, UBIGEO = sys.argv[1], sys.argv[2]
SAIDA = 'public/data/pe/presidente'
os.makedirs(SAIDA, exist_ok=True)


def norm(s):
    s = unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().upper()
    s = re.sub(r'[^A-Z0-9]', '', s)
    return {'NASCA': 'NAZCA'}.get(s, s)


DEPS = {'AMAZONAS': '01', 'ANCASH': '02', 'APURIMAC': '03', 'AREQUIPA': '04', 'AYACUCHO': '05', 'CAJAMARCA': '06',
        'CALLAO': '07', 'CUSCO': '08', 'HUANCAVELICA': '09', 'HUANUCO': '10', 'ICA': '11', 'JUNIN': '12', 'LALIBERTAD': '13',
        'LAMBAYEQUE': '14', 'LIMA': '15', 'LIMAPROVINCIAS': '15', 'LORETO': '16', 'MADREDEDIOS': '17', 'MOQUEGUA': '18',
        'PASCO': '19', 'PIURA': '20', 'PUNO': '21', 'SANMARTIN': '22', 'TACNA': '23', 'TUMBES': '24', 'UCAYALI': '25'}
EXT = {'EXTRANJERO', 'RESIDENTESENELEXTRANJERO'}

ub = json.load(open(UBIGEO))
dist_por_nome, prov_por_nome, nomes = {}, {}, {}
for cod, dep, prov, dist in ub:
    dist_por_nome[(cod[:2], norm(prov), norm(dist))] = cod
    prov_por_nome[(cod[:2], norm(prov))] = cod[:4]
titulo = lambda s: re.sub(r'\b(De|Del|La|Las|Los|Y|El)\b', lambda m: m.group(0).lower(), str(s).title())
for cod, dep, prov, dist in ub:
    nomes[cod] = titulo(dist); nomes[cod[:4]] = titulo(prov)

# candidato de cada organização (os mais votados de cada eleição): (ano, trecho do nome da organização) → candidato
CANDIDATOS = {
    1931: {'COALICION NACIONAL': 'José María de la Jara y Ureta', 'UNION REVOLUCIONARIA': 'Luis M. Sánchez Cerro', 'APRISTA': 'Víctor Raúl Haya de la Torre', 'DESCENTRALISTA': 'Arturo Osores', 'ACCION REPUBLICANA': 'José María de la Jara'},
    1936: {'SOCIAL DEMOCRATA': 'Luis Antonio Eguiguren', 'FRENTE NACIONAL': 'Jorge Prado y Ugarteche', 'NACIONAL DEMOCRATICO': 'Luis Antonio Eguiguren', 'AGRARIO': 'Jorge Prado y Ugarteche', 'UNION REVOLUCIONARIA': 'Luis A. Flores', 'SOCIAL NACIONAL': 'Manuel Vicente Villarán'},
    1939: {'CONCENTRACION NACIONAL': 'Manuel Prado Ugarteche', 'FRENTE PATRIOTICO': 'José Quesada Larrea'},
    1945: {'UNION REVOLUCIONARIA': 'Eloy G. Ureta', 'FRENTE DEMOCRATICO': 'José Luis Bustamante y Rivero', 'UNION NACIONAL': 'Eloy G. Ureta'},
    1950: {'RESTAURADOR': 'Manuel A. Odría'},
    1956: {'PRADISTA': 'Manuel Prado Ugarteche', 'JUVENTUDES DEMOCRATICAS': 'Fernando Belaúnde Terry', 'UNIDAD NACIONAL': 'Hernando de Lavalle', 'COALICION NACIONAL': 'Manuel Prado Ugarteche', 'ACCION POPULAR': 'Fernando Belaúnde Terry', 'FRENTE NACIONAL': 'Fernando Belaúnde Terry', 'UNION NACIONAL': 'Hernando de Lavalle', 'DEMOCRATA PERUANA': 'Hernando de Lavalle'},
    1962: {'DEMOCRACIA CRISTIANA': 'Héctor Cornejo Chávez', 'FRENTE DE LIBERACION NACIONAL': 'César Pando Egúsquiza', 'SOCIALISTA PERUANO': 'Luciano Castillo', 'APRISTA': 'Víctor Raúl Haya de la Torre', 'ACCION POPULAR': 'Fernando Belaúnde Terry', 'UNION NACIONAL ODRIISTA': 'Manuel A. Odría', 'DEMOCRATA CRISTIANO': 'Héctor Cornejo Chávez', 'SOCIAL PROGRESISTA': 'Alberto Ruiz Eldredge'},
    1963: {'ACCION POPULAR': 'Fernando Belaúnde Terry', 'APRISTA': 'Víctor Raúl Haya de la Torre', 'UNION NACIONAL ODRIISTA': 'Manuel A. Odría', 'UNION DEL PUEBLO PERUANO': 'Mario Samamé Boggio'},
    1980: {'ACCION POPULAR': 'Fernando Belaúnde Terry', 'APRISTA': 'Armando Villanueva', 'POPULAR CRISTIANO': 'Luis Bedoya Reyes', 'REVOLUCIONARIO DE LOS TRABAJADORES': 'Hugo Blanco', 'UNIDAD DE IZQUIERDA': 'Leonidas Rodríguez Figueroa'},
    1985: {'APRISTA': 'Alan García', 'IZQUIERDA UNIDA': 'Alfonso Barrantes', 'CONVERGENCIA DEMOCRATICA': 'Luis Bedoya Reyes', 'ACCION POPULAR': 'Javier Alva Orlandini'},
    1990: {'FREDEMO': 'Mario Vargas Llosa', 'CAMBIO 90': 'Alberto Fujimori', 'FRENTE DEMOCRATICO': 'Mario Vargas Llosa', 'APRISTA': 'Luis Alva Castro', 'IZQUIERDA UNIDA': 'Henry Pease', 'IZQUIERDA SOCIALISTA': 'Alfonso Barrantes'},
    1995: {'OBRAS': 'Ricardo Belmont', 'IZQUIERDA UNIDA': 'Agustín Haya de la Torre', 'CAMBIO 90': 'Alberto Fujimori', 'UNION POR EL PERU': 'Javier Pérez de Cuéllar', 'APRISTA': 'Mercedes Cabanillas', 'CODE': 'Alejandro Toledo', 'PERU POSIBLE': 'Alejandro Toledo', 'ACCION POPULAR': 'Raúl Diez Canseco'},
    2000: {'ACCION POPULAR': 'Víctor Andrés García Belaúnde', 'PERU 2000': 'Alberto Fujimori', 'PERU POSIBLE': 'Alejandro Toledo', 'SOMOS PERU': 'Alberto Andrade', 'SOLIDARIDAD NACIONAL': 'Luis Castañeda', 'AVANCEMOS': 'Federico Salas', 'APRISTA': 'Abel Salinas', 'FRENTE INDEPENDIENTE MORALIZADOR': 'Fernando Olivera'},
    2001: {'SOLUCION POPULAR': 'Carlos Boloña', 'RENACIMIENTO ANDINO': 'Ciro Gálvez', 'PERU POSIBLE': 'Alejandro Toledo', 'APRISTA': 'Alan García', 'UNIDAD NACIONAL': 'Lourdes Flores', 'FRENTE INDEPENDIENTE MORALIZADOR': 'Fernando Olivera', 'SOLIDARIDAD NACIONAL': 'Carlos Boloña'},
    2006: {'CONCERTACION DESCENTRALISTA': 'Susana Villarán', 'JUSTICIA NACIONAL': 'Jaime Salinas', 'ALIANZA PARA EL PROGRESO': 'Natale Amprimo', 'UNION POR EL PERU': 'Ollanta Humala', 'APRISTA': 'Alan García', 'UNIDAD NACIONAL': 'Lourdes Flores', 'ALIANZA POR EL FUTURO': 'Martha Chávez', 'FRENTE DE CENTRO': 'Valentín Paniagua', 'RESTAURACION NACIONAL': 'Humberto Lay'},
    2011: {'ALIANZA POR EL GRAN CAMBIO': 'Pedro Pablo Kuczynski', 'GANA PERU': 'Ollanta Humala', 'FUERZA 2011': 'Keiko Fujimori', 'ALIANZA PARA EL GRAN CAMBIO': 'Pedro Pablo Kuczynski', 'PERU POSIBLE': 'Alejandro Toledo', 'SOLIDARIDAD NACIONAL': 'Luis Castañeda'},
    2016: {'DEMOCRACIA DIRECTA': 'Gregorio Santos', 'FRENTE ESPERANZA': 'Fernando Olivera', 'PERU POSIBLE': 'Alejandro Toledo', 'ORDEN': 'Antero Flores-Aráoz', 'FUERZA POPULAR': 'Keiko Fujimori', 'PERUANOS POR EL KAMBIO': 'Pedro Pablo Kuczynski', 'FRENTE AMPLIO': 'Verónika Mendoza', 'ALIANZA PARA EL PROGRESO': 'César Acuña', 'ALIANZA POPULAR': 'Alan García', 'ACCION POPULAR': 'Alfredo Barnechea'},
    2021: {'POPULAR CRISTIANO': 'Alberto Beingolea', 'SOMOS PERU': 'Daniel Salaverry', 'PERU LIBRE': 'Pedro Castillo', 'FUERZA POPULAR': 'Keiko Fujimori', 'RENOVACION POPULAR': 'Rafael López Aliaga', 'AVANZA PAIS': 'Hernando de Soto', 'JUNTOS POR EL PERU': 'Verónika Mendoza', 'PODEMOS PERU': 'Daniel Urresti', 'ACCION POPULAR': 'Yonhy Lescano', 'ALIANZA PARA EL PROGRESO': 'César Acuña', 'PARTIDO MORADO': 'Julio Guzmán', 'VICTORIA NACIONAL': 'George Forsyth'},
    2026: {'BUEN GOBIERNO': 'Jorge Nieto', 'OBRAS': 'Ricardo Belmont', 'PAIS PARA TODOS': 'Carlos Álvarez', 'AHORA NACION': 'Alfonso López Chau', 'FUERZA POPULAR': 'Keiko Fujimori', 'JUNTOS POR EL PERU': 'Roberto Sánchez', 'RENOVACION POPULAR': 'Rafael López Aliaga'},
}
CORES = [('FUERZA', '#ff6600'), ('APRISTA', '#e30613'), ('ALIANZA POPULAR', '#e30613'), ('ACCION POPULAR', '#1a1a1a'),
         ('PERU LIBRE', '#c8102e'), ('RENOVACION POPULAR', '#1e88e5'), ('JUNTOS POR EL PERU', '#2e7d32'), ('CAMBIO 90', '#ffb300'),
         ('PERU 2000', '#ffb300'), ('PERU POSIBLE', '#7b1fa2'), ('UNION POR EL PERU', '#c2185b'), ('GANA PERU', '#c2185b'),
         ('PERUANOS POR EL KAMBIO', '#0d47a1'), ('ALIANZA PARA EL GRAN CAMBIO', '#0d47a1'), ('FRENTE AMPLIO', '#43a047'),
         ('UNIDAD NACIONAL', '#00838f'), ('POPULAR CRISTIANO', '#00838f'), ('CONVERGENCIA DEMOCRATICA', '#00838f'),
         ('IZQUIERDA UNIDA', '#8d1c1c'), ('FRENTE DEMOCRATICO', '#1565c0'), ('ALIANZA PARA EL PROGRESO', '#0277bd'),
         ('AVANZA PAIS', '#5d4037'), ('PODEMOS', '#fbc02d'), ('SOMOS PERU', '#00695c'), ('SOLIDARIDAD NACIONAL', '#f9a825'),
         ('UNION REVOLUCIONARIA', '#6d4c41'), ('RESTAURADOR', '#455a64'), ('UNION NACIONAL ODRIISTA', '#455a64'),
         ('PARTIDO MORADO', '#6a1b9a'), ('VICTORIA NACIONAL', '#26a69a'), ('OBRAS', '#ef6c00'), ('AHORA NACION', '#00897b')]


def org_info(ano, org):
    o = unicodedata.normalize('NFD', org).encode('ascii', 'ignore').decode().upper()
    cand = next((c for k, c in CANDIDATOS.get(ano, {}).items() if k in o), None)
    cor = next((c for k, c in CORES if k in o), None)
    return cand, cor


def num(x):
    if x is None: return 0
    if isinstance(x, (int, float)): return int(round(x))
    s = re.sub(r'[^\d]', '', str(x))
    return int(s) if s else 0


def linhas(ws):
    cab = None
    for r in ws.iter_rows(values_only=True):
        if cab is None: cab = [norm(str(c or '').replace('%', 'PCT ')) for c in r]; continue
        if r and any(x is not None for x in r): yield dict(zip(cab, r))


def unidades(ws, chave):
    """{unidade: {'ins','emi','val','v': {org: votos}, 'bra'}}"""
    u = {}
    for r in linhas(ws):
        k = chave(r)
        if k is None: continue
        d = u.setdefault(k, {'ins': num(r.get('ELECTORES')), 'emi': num(r.get('VOTOSEMITIDOS')), 'val': num(r.get('VOTOSVALIDOS')), 'v': collections.Counter(), 'bra': 0, 'nul': 0})
        org = str(r.get('ORGANIZACIONPOLITICA') or '').strip()
        n = norm(org)
        if n == 'VOTOSENBLANCO': d['bra'] += num(r.get('VOTOS')); continue
        if n == 'VOTOSNULOS': d['nul'] += num(r.get('VOTOS')); continue
        if not org: continue
        d['v'][org] += num(r.get('VOTOS'))
    return u


import difflib


def parecido(nome, opcoes, minimo=0.85):
    """grafias diferentes entre o Infogob e o INEI (Raimondi/Raymondi, Nasca/Nazca)"""
    m = difflib.get_close_matches(nome, list(opcoes), n=1, cutoff=minimo)
    return opcoes[m[0]] if m else None


ELEICOES = []
for f in sorted(glob.glob(os.path.join(PASTA, '*', '*.xlsx'))):
    m = re.search(r'EG(\d{4})(-2V|_2V)?', os.path.basename(f))
    ano, v2 = int(m.group(1)), bool(m.group(2))
    ELEICOES.append((ano, v2, f))

import openpyxl
falhas_tot = collections.Counter()
for ano, v2, f in sorted(ELEICOES):
    slug = f'{ano}-2v' if v2 else str(ano)
    wb = openpyxl.load_workbook(f, read_only=True)
    fs = {norm(w.title): w for w in wb.worksheets}
    f_dep = wb.worksheets[0]
    deps = unidades(f_dep, lambda r: norm(r.get('DISTRITOELECTORAL')))
    nac = deps.pop('NACION')
    ext = next((deps.pop(k) for k in list(deps) if k in EXT), None)
    # organizações em ordem de votos no país
    ordem = [o for o, _ in nac['v'].most_common()]
    linha = lambda d: [d['ins'], d['emi'], d['bra'], max(0, d['emi'] - d['val'] - d['bra']) if not d['nul'] else d['nul']] + [d['v'].get(o, 0) for o in ordem]
    n1 = collections.defaultdict(list)
    for k, d in deps.items():
        c = DEPS.get(k)
        if not c: print('  departamento?', k); continue
        n1[c].append(linha(d))
    soma = lambda ls: [sum(x) for x in zip(*ls)]
    out = {'eleicao': slug, 'data': '', 'cands': [], 'nac': linha(nac), 'n1': {c: soma(ls) for c, ls in n1.items()}, 'n3': {}, 'nomes': {}}
    # departamentos que ainda não existiam: pinta com o de origem
    alias = {}
    if '19' not in out['n1']: alias['19'] = '12'
    if '25' not in out['n1']: alias['25'] = '16'
    if alias: out['alias'] = alias
    if ext: out['ext'] = linha(ext)
    fp = next((w for t, w in fs.items() if 'PROVINCIAL' in t), None)
    fd = next((w for t, w in fs.items() if 'DISTRITAL' in t), None)
    if fp and fd:
        n2, n3, falhas = {}, collections.defaultdict(list), []
        for (dep, prov), d in unidades(fp, lambda r: (norm(r.get('REGION')), norm(r.get('PROVINCIA')))).items():
            c = DEPS.get(dep)
            p = prov_por_nome.get((c, prov)) or parecido(prov, {k[1]: v for k, v in prov_por_nome.items() if k[0] == c})
            if not p: falhas.append(('prov', dep, prov)); continue
            n2[p] = linha(d)
        for (dep, prov, dist), d in unidades(fd, lambda r: (norm(r.get('REGION')), norm(r.get('PROVINCIA')), norm(r.get('DISTRITO')))).items():
            c = DEPS.get(dep)
            u = dist_por_nome.get((c, prov, dist)) or parecido(dist, {k[2]: v for k, v in dist_por_nome.items() if k[0] == c and (k[1] == prov or parecido(prov, {k[1]: 1}))}) \
                or parecido(dist, {k[2]: v for k, v in dist_por_nome.items() if k[0] == c}, 0.92)
            if not u: falhas.append(('dist', dep, prov, dist, d['emi'])); continue
            n3[u].append(linha(d))
        out['n2'] = n2
        out['n3'] = {u: soma(ls) for u, ls in n3.items()}
        out['nomes'] = {k: nomes[k] for k in list(n2) + list(out['n3']) if k in nomes}
        emi_f = sum(x[-1] for x in falhas if x[0] == 'dist')
        print(f'  {slug}: {len(n2)} províncias, {len(out["n3"])} distritos; sem par: {len(falhas)} ({emi_f:,} votos emitidos)', [x[1:4] for x in falhas[:12]])
    cands = []
    for o in ordem:
        cand, cor = org_info(ano, o)
        c = {'k': norm(o).lower()[:24], 'n': cand or titulo(o), 's': titulo(o) if cand else ''}
        if cor: c['cor'] = cor
        cands.append(c)
    # só os 12 mais votados no país; o resto vira "Outros"
    if len(cands) > 12:
        def corta(l): return l[:4 + 12] + [sum(l[4 + 12:])]
        out['nac'] = corta(out['nac'])
        for k in ('n1', 'n2', 'n3'):
            if k in out: out[k] = {u: corta(l) for u, l in out[k].items()}
        if 'ext' in out: out['ext'] = corta(out['ext'])
        cands = cands[:12] + [{'k': 'outros', 'n': 'Outros', 's': f'{len(cands) - 12} organizações', 'cor': '#9e9e9e'}]
    out['cands'] = cands
    json.dump(out, open(os.path.join(SAIDA, f'{slug}.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    val = sum(out['nac'][4:])
    print(slug, ', '.join(f"{c['n']} {out['nac'][4 + i] / val:.2%}" for i, c in enumerate(cands[:3])))
