#!/usr/bin/env python3
"""
Colômbia (ADR 0047): eleição presidencial por departamento e município → public/data/co/presidente/{eleicao}.json
(formato do explorador simples, src/lib/simples.ts).

Fontes (baixadas por scripts/paises/co-baixar.sh no ramo co-fontes):
- 1958–2018: CEDAE, "Datos para la democracia" da Registraduría Nacional del Estado Civil — um CSV por eleição com os
  votos de cada candidato por município (códigos DIVIPOLA do DANE; consulados no departamento 9);
- 2022, 1ª volta: escrutínio definitivo mesa a mesa (base da Registraduría publicada pela MOE), somado por município.
As fontes não trazem o eleitorado apto por município: a coluna de inscritos fica 0 (sem dado).
Brancos: "votos en blanco"; nulos: votos nulos + cédulas não marcadas.
Uso: python3 scripts/colombia/montar.py FONTES [col_admin_boundaries.gdb]  (FONTES: pasta com cedae/*.csv e moe-2022-1v.xlsx)
"""
import collections, csv, glob, json, os, re, sys, unicodedata

FONTES = sys.argv[1]
# nome oficial (com acentos) do município, da malha do DANE no COD-AB, quando o código existe nela
NOME_DANE = {}
if len(sys.argv) > 2:
    import pyogrio
    NOME_DANE = {r.adm2_srcid[2:]: r.adm2_name for r in pyogrio.read_dataframe(sys.argv[2], layer='col_admin2', read_geometry=False).itertuples()}
SAIDA = 'public/data/co/presidente'
os.makedirs(SAIDA, exist_ok=True)

# partido (código da Registraduría) → sigla e cor
PARTIDO = {
    '18480001': ('Liberal', '#e10600'), '18490002': ('Conservador', '#1f4fa3'), '19610001': ('ANAPO', '#8d6e63'),
    '19780001': ('Conservador', '#1f4fa3'), '19829998': ('Conservador', '#1f4fa3'), '19790001': ('Nuevo Liberalismo', '#ff7a7a'),
    '19900001': ('MSN', '#5c7cc4'), '19900007': ('AD M-19', '#f4a300'), '19940003': ('AD M-19', '#f4a300'),
    '19940006': ('Conservador', '#1f4fa3'), '19989998': ('Conservador', '#1f4fa3'), '19970013': ('Sí Colombia', '#8e24aa'),
    '20020003': ('Sí Colombia', '#8e24aa'), '20020001': ('Primero Colombia', '#0b5ea8'), '20020005': ('Polo', '#f9d000'),
    '20050001': ('Polo', '#f9d000'), '20050002': ('La U', '#f39200'), '20090002': ('Verde', '#3aa935'),
    '20030001': ('Cambio Radical', '#c2185b'), '20180006': ('Cambio Radical', '#c2185b'), '20130001': ('Centro Democrático', '#3a75c4'),
    '20180003': ('Colombia Humana', '#8c00a0'), '20180001': ('Coalición Colombia', '#29a845'), '20180002': ('Liberal', '#e10600'),
    '19850001': ('UP', '#2e7d32'),
}
# 2022 (MOE): coluna → (nome, sigla, cor)
MOE_2022 = {
    'Gustavo Petro': ('Gustavo Petro', 'Pacto Histórico', '#8c00a0'),
    'Rodolfo Hernández': ('Rodolfo Hernández', 'Liga Anticorrupción', '#ffc400'),
    'Federico Gutiérrez': ('Federico Gutiérrez', 'Equipo por Colombia', '#005a9e'),
    'Sergio Fajardo': ('Sergio Fajardo', 'Centro Esperanza', '#2e9d3a'),
    'John Milton Rodríguez': ('John Milton Rodríguez', 'Colombia Justa Libres', None),
    'Enrique Gómez': ('Enrique Gómez', 'Salvación Nacional', None),
    'Ingrid Betancourt': ('Ingrid Betancourt', 'Verde Oxígeno', None),
    'Luis Pérez': ('Luis Pérez', 'Colombia Piensa en Grande', None),
}
# acentos que a fonte (em maiúsculas sem acento) perde, nos nomes e sobrenomes que aparecem
ACENTO = {w.lower().translate(str.maketrans('áéíóúñ', 'aeioun')): w for w in '''Iván Óscar Andrés César Germán Martín Jesús José María Lucía Martha
 López Gómez Pérez Rodríguez Sanín Márquez Peñalosa Martínez Hernández Gutiérrez Vélez Calderón Ramírez Sánchez Díaz Juliao Pernía
 Belisario Echeverri Mejía Córdoba Ángel Álvaro Noemí Espíritu Obregón Peña Rincón Gonzalez Garzón Maza Márquez Muñoz Núñez Ordóñez
 Pinilla Rojas Valderrama Durán Bermúdez Zuluaga Rubén Ramón Héctor Víctor Nicolás Tomás Joaquín Agustín Sebastián Ingrid Uribe
 Cuéllar Ríos Galán Pardo Avendaño Ibáñez Ñustes Simón Darío Efraín Fabián Julián'''.split()}
ACENTO['gonzalez'] = 'González'
ACENTO['leon'] = 'León'
# nome pelo qual o candidato é conhecido, quando não é "nomes + primeiro sobrenome"
CONHECIDO = {'MOCKUS': 'Antanas Mockus', 'SANIN': 'Noemí Sanín', 'PETRO': 'Gustavo Petro', 'LOPEZ OBREGON': 'Clara López',
             'GAVIRIA DIAZ': 'Carlos Gaviria', 'ROJAS DE MORENO': 'María Eugenia Rojas', 'VARGAS LLERAS': 'Germán Vargas Lleras',
             'LOPEZ MICHELSEN': 'Alfonso López Michelsen', 'GOMEZ HURTADO': 'Álvaro Gómez Hurtado', 'ROJAS PINILLA': 'Gustavo Rojas Pinilla',
             'PASTRANA BORRERO': 'Misael Pastrana', 'LLERAS CAMARGO': 'Alberto Lleras Camargo', 'LLERAS RESTREPO': 'Carlos Lleras Restrepo'}


def bonito(s):
    out = []
    for w in s.split():
        lw = w.lower()
        if lw in ('de', 'del', 'la', 'las', 'los', 'y'):
            out.append(lw); continue
        out.append(ACENTO.get(lw, lw.capitalize()))
    r = ' '.join(out)
    return r[0].upper() + r[1:] if r else r


def ler(f):
    with open(f, encoding='utf-8', errors='replace') as h:
        return list(csv.DictReader(h))


def chave_mun(cd, cm):
    return f'{int(cm):05d}'


# departamentos atuais (DIVIPOLA); unidade de um departamento extinto (intendência antiga) só conta no total do país
DEPTOS = set('05 08 11 13 15 17 18 19 20 23 25 27 41 44 47 50 52 54 63 66 68 70 73 76 81 85 86 88 91 94 95 97 99'.split())


def gravar(slug, data, cands, nac, n1, n3, nomes, ext):
    n1 = {k: v for k, v in n1.items() if k in DEPTOS}
    n3 = {k: v for k, v in n3.items() if k[:2] in DEPTOS}
    nomes = {k: NOME_DANE.get(k) or nomes.get(k) or k for k in n3}
    arq = {'eleicao': slug, 'data': data, 'cands': cands, 'nac': nac, 'n1': n1, 'n3': n3, 'nomes': nomes}
    if ext and sum(ext[1:]):
        arq['ext'] = ext
    json.dump(arq, open(f'{SAIDA}/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    tot = sum(nac[4:]) or 1
    print(slug, data, len(n3), 'municípios |', '; '.join(f"{c['n']} {v * 100 / tot:.1f}%" for c, v in zip(cands, nac[4:]) if v * 100 / tot >= 1))


MESES = dict(zip('enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(), range(1, 13)))


def montar_cedae(f):
    m = re.match(r'(\d{4})_presidencia(?:_(primera|segunda)_vuelta)?', os.path.basename(f))
    ano, volta = int(m.group(1)), m.group(2)
    slug = f'{ano}-2t' if volta == 'segunda' else str(ano)
    r = ler(f)
    mes, dia = r[0]['fecha_eleccion'].split()
    data = f'{int(dia):02d}/{MESES[mes.lower()]:02d}/{ano}'
    # o CSV de 1958 e o de 1978 trazem a data das eleições legislativas daquele ano
    data = {'1958': '04/05/1958', '1978': '04/06/1978'}.get(slug, data)
    votos = collections.defaultdict(lambda: collections.Counter())  # município → chave → votos
    nome_var = collections.defaultdict(collections.Counter)
    nomes, exterior = {}, collections.Counter()
    sem_mun = collections.defaultdict(collections.Counter)  # unidade antiga sem código DIVIPOLA atual: só no departamento
    sem_dep = collections.Counter()  # nem departamento: só no total do país
    for x in r:
        v = int(float(x['votos'] or 0))
        ap = x['primer_apellido'].strip().upper()
        if ap in ('VOTOS EN BLANCO',):
            k = '_b'
        elif ap in ('VOTOS NULOS', 'TARJETAS NO MARCADAS', 'TARJETAS NO  MARCADAS', 'LISTAS NO INSCRITAS'):
            k = '_n'
        else:
            k = (x['codigo_partido'], ap or x['nombres'].strip().upper())
            if x['nombres'].strip():
                cheio = f"{x['primer_apellido']} {x['segundo_apellido']}".strip().upper()
                usual = next((n for c, n in CONHECIDO.items() if cheio == c or cheio.startswith(c + ' ') or ap == c), None)
                nome_var[k][usual or bonito(f"{x['nombres']} {x['primer_apellido']}")] += v
        if x['coddpto'].strip() == '9':
            exterior[k] += v
            continue
        if not x['codmpio'].strip():
            if x['coddpto'].strip():
                sem_mun[f"{int(x['coddpto']):02d}"][k] += v
            else:
                sem_dep[k] += v
            continue
        mun = chave_mun(x['coddpto'], x['codmpio'])
        votos[mun][k] += v
        nomes[mun] = bonito(x['municipio'])
    total = collections.Counter()
    for c in list(votos.values()) + list(sem_mun.values()) + [exterior, sem_dep]:
        total.update(c)
    ks = sorted((k for k in total if isinstance(k, tuple)), key=lambda k: -total[k])
    cands = []
    for k in ks:
        nome = nome_var[k].most_common(1)[0][0] if nome_var[k] else bonito(k[1])
        if nome.lower() == 'otros':
            nome = 'Outros'
        sig, cor = PARTIDO.get(k[0], ('', None))
        cands.append({'k': f'{sig or nome}' if sig and sum(1 for j in ks if PARTIDO.get(j[0], ('',))[0] == sig) == 1 else nome,
                      'n': nome, 's': sig, **({'cor': cor} if cor else {})})
    linha = lambda c: [0, sum(c.values()), c['_b'], c['_n']] + [c[k] for k in ks]
    n3 = {m: linha(c) for m, c in votos.items()}
    n1 = collections.defaultdict(lambda: [0] * (4 + len(ks)))
    for m, l in list(n3.items()) + [(d, linha(c)) for d, c in sem_mun.items()]:
        n1[m[:2]] = [a + b for a, b in zip(n1[m[:2]], l)]
    ext = linha(exterior)
    nac = [sum(c) for c in zip(*n1.values(), ext, linha(sem_dep))]
    gravar(slug, data, cands, nac, dict(n1), n3, nomes, ext)


def montar_moe_2022(f):
    import openpyxl
    ws = openpyxl.load_workbook(f, read_only=True).worksheets[0]
    linhas = ws.iter_rows(values_only=True)
    cab = list(next(linhas))
    cs = [c for c in cab[7:] if c in MOE_2022]
    ib, inm, iblan = cab.index('Votos en blanco'), cab.index('Votos nulos'), cab.index('Votos no marcados')
    votos = collections.defaultdict(lambda: [0] * (4 + len(cs)))
    nomes, ext = {}, [0] * (4 + len(cs))
    for r in linhas:
        if r[0] is None:
            continue
        vs = [int(r[cab.index(c)] or 0) for c in cs]
        b, n = int(r[ib] or 0), int(r[inm] or 0) + int(r[iblan] or 0)
        l = [0, sum(vs) + b + n, b, n] + vs
        dep = str(r[1]).upper()
        if 'CONSULADO' in dep or int(r[0]) < 1000:
            ext = [a + c for a, c in zip(ext, l)]
            continue
        mun = f'{int(r[0]):05d}'
        votos[mun] = [a + c for a, c in zip(votos[mun], l)]
        nomes[mun] = bonito(str(r[2]))
    ordem = sorted(range(len(cs)), key=lambda i: -sum(v[4 + i] for v in votos.values()))
    re_ord = lambda l: l[:4] + [l[4 + i] for i in ordem]
    n3 = {m: re_ord(l) for m, l in votos.items()}
    ext = re_ord(ext)
    cands = [{'k': MOE_2022[cs[i]][1], 'n': MOE_2022[cs[i]][0], 's': MOE_2022[cs[i]][1], **({'cor': MOE_2022[cs[i]][2]} if MOE_2022[cs[i]][2] else {})} for i in ordem]
    n1 = collections.defaultdict(lambda: [0] * (4 + len(cs)))
    for m, l in n3.items():
        n1[m[:2]] = [a + b for a, b in zip(n1[m[:2]], l)]
    nac = [a + b for a, b in zip([sum(c) for c in zip(*n3.values())], ext)]
    gravar('2022', '29/05/2022', cands, nac, dict(n1), n3, nomes, ext)


for f in sorted(glob.glob(f'{FONTES}/cedae/*.csv')):
    montar_cedae(f)
montar_moe_2022(f'{FONTES}/moe-2022-1v.xlsx')
