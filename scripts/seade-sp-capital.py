#!/usr/bin/env python3
"""
Cidade de São Paulo por distrito e zona eleitoral, das planilhas da Fundação Seade (acervo Sigoli.TSE, pasta Resultado:
«Distritos de SP - 1974 a 1996.csv» e «Zonas eleitorais de SP - 1974 a 1996.csv», exportadas do Seade, ADR 0115).

- Distritos (1974, 1978 e 1982; Senador e Governador): os distritos/subdistritos do Seade são casados com os 96 distritos
  atuais do IBGE pelo nome, como em scripts/sp-prefeito.py (1985); os que caem no mesmo distrito atual são somados numa
  área. Grava public/data/{ano}/{cargo}/1/cidade/3550308.json (distritos e as 35 zonas) e public/geo/{ano}/cidade/3550308.json
  (zonas: a malha de 1985–1992 do acervo, a mesma de public/geo/1985/cidade).
- Zonas do Governador de 1986 (que o site não tinha): public/data/1986/governador/1/zonas-cidade/sp.json, as 35 zonas da
  capital e os demais municípios inteiros.
Os votos são só os dos candidatos (o Seade não traz brancos, nulos nem eleitorado por distrito ou zona).

Uso: python3 scripts/seade-sp-capital.py "<pasta Resultado>"
"""
import collections, csv, difflib, importlib.util, json, os, sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('spp', os.path.join(RAIZ, 'scripts/sp-prefeito.py'))
spp = importlib.util.module_from_spec(spec); spec.loader.exec_module(spp)
SP, OSASCO = spp.SP, spp.OSASCO
PASTA = sys.argv[1]
FONTE_D = 'Fundação Seade (planilha «Distritos de SP - 1974 a 1996», acervo Sigoli.TSE)'
FONTE_Z = 'Fundação Seade (planilha «Zonas eleitorais de SP - 1974 a 1996», acervo Sigoli.TSE)'
CARGO = {'Senador': 'senador', 'Governador': 'governador'}
DISTRITOS = [('1974', 'Senador'), ('1978', 'Senador'), ('1982', 'Senador'), ('1982', 'Governador')]


def ler(nome):
    return list(csv.DictReader(open(os.path.join(PASTA, nome), encoding='latin1'), delimiter=';'))


def gravar(rel, obj):
    p = os.path.join(RAIZ, rel); os.makedirs(os.path.dirname(p), exist_ok=True)
    json.dump(obj, open(p, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print('  gravou', rel)


def casa_cands(cands, seade):
    """nome do Seade -> índice do candidato do site (mesmo partido; o nome mais parecido)"""
    m = {}
    for part, nome in seade:
        op = [i for i, c in enumerate(cands) if c.get('partido') == part]
        if not op:
            raise SystemExit(f'sem candidato do {part} para {nome}')
        i = max(op, key=lambda i: difflib.SequenceMatcher(None, spp.norm(nome), spp.norm(cands[i]['nome'])).ratio())
        if len(op) > 1 and difflib.SequenceMatcher(None, spp.norm(nome), spp.norm(cands[i]['nome'])).ratio() < 0.45:
            raise SystemExit(f'nome sem par: {nome} ({[cands[j]["nome"] for j in op]})')
        m[(part, nome)] = i
    if len(set(m.values())) != len(m):
        raise SystemExit(f'dois nomes no mesmo candidato: {m}')
    return m


def unidades(rows, cands, chave):
    """{(cod, nome): c[]} com os votos na ordem dos candidatos do site"""
    m = casa_cands(cands, sorted({(r['sigla_part'], r['nome_cand']) for r in rows}))
    u = collections.OrderedDict()
    for r in rows:
        k = (r[chave], r['nome_loc'].strip())
        u.setdefault(k, [0] * len(cands))[m[(r['sigla_part'], r['nome_cand'])]] += int(r['qtd_votos'])
    return u, m


def reg(c):
    return {'t': [0, 0, 0, sum(c), 0, 0], 'c': c}


dist = ler('Distritos de SP - 1974 a 1996.csv')
zon = ler('Zonas eleitorais de SP - 1974 a 1996.csv')
geo85 = json.load(open(os.path.join(RAIZ, 'public/geo/1985/cidade', SP + '.json')))
feitos = []
# bairro dos locais de votação de 1998 a 2022 (o distrito atual de cada local): para os nomes que os de 2024 não têm,
# quando ao menos 3/4 dos locais com esse bairro caem num distrito só
ANTIGOS = collections.defaultdict(collections.Counter)
for a in range(1998, 2024, 2):
    p = os.path.join(RAIZ, f'public/geo/{a}/locais/sp.json')
    if os.path.exists(p):
        for r in json.load(open(p))['l']:
            if str(r[1]) == SP and r[8]:
                ANTIGOS[spp.norm(r[4] or '')][r[8]] += 1


def casar(nome):
    areas, como = spp.casar(nome)
    if areas:
        return areas, como
    c = ANTIGOS.get(spp.norm(nome)) or ANTIGOS.get(spp.norm(nome).replace('estacao ', ''))
    if c:
        d, v = c.most_common(1)[0]
        if v >= 0.75 * sum(c.values()):
            return [d], [f'{nome} → {spp.DIST[d]} (bairro dos locais de votação de 1998 a 2022, {round(100 * v / sum(c.values()))}% dos locais)']
    return [], []

for ano, nome_cargo in DISTRITOS:
    cargo = CARGO[nome_cargo]
    est = json.load(open(os.path.join(RAIZ, f'public/data/{ano}/{cargo}/1/sp.json'), encoding='utf8'))
    cands = est['cands']
    rd = [r for r in dist if r['ano'] == ano and r['nome_cargo'] == nome_cargo and r['turno'] == '1']
    rz = [r for r in zon if r['ano'] == ano and r['nome_cargo'] == nome_cargo and r['turno'] == '1']
    ud, _ = unidades(rd, cands, 'cod_loc')
    uz, _ = unidades(rz, cands, 'cod_loc')
    print(f'== {ano} {cargo}: {len(ud)} distritos, {len(uz)} zonas')
    # distritos -> distritos atuais (união dos que caem no mesmo)
    lista = [{'nome': n, 'c': c} for (_, n), c in ud.items()]
    for u in lista:
        u['areas'], u['como'] = casar(u['nome'])
    pai = list(range(len(lista)))
    def raiz(i):
        while pai[i] != i:
            pai[i] = pai[pai[i]]; i = pai[i]
        return i
    dono = {}
    for i, u in enumerate(lista):
        for a in u['areas']:
            if a in dono: pai[raiz(i)] = raiz(dono[a])
            else: dono[a] = i
    grupos = collections.defaultdict(list)
    for i in range(len(lista)): grupos[raiz(i)].append(lista[i])
    mun, nomes, notas, desc_a, sem = {}, {}, {}, {}, []
    for us in grupos.values():
        areas = sorted({a for u in us for a in u['areas']})
        if not areas:
            sem.extend(u['nome'] for u in us); continue
        gid = f'{SP}-d-{"osasco" if areas == [OSASCO] else min(a for a in areas if a != OSASCO)}'
        c = [sum(x) for x in zip(*(u['c'] for u in us))]
        mun[gid] = reg(c)
        nomes[gid] = ' + '.join(u['nome'] for u in us)
        notas[gid] = (f'Soma de {len(us)} distritos/subdistritos do Seade. ' if len(us) > 1 else '') + 'Área no mapa: ' + '; '.join(
            x for u in us for x in u['como']) + ' (distritos do IBGE, limites de 2022).'
        for a in areas: desc_a[a] = gid
    for (cod, n), c in uz.items():
        z = str(int(cod) - 5000)
        mun[f'{SP}-{z}'] = reg(c); nomes[f'{SP}-{z}'] = f'Zona {z} ({n})'
    tot_d = [sum(x) for x in zip(*ud.values())]; tot_z = [sum(x) for x in zip(*uz.values())]
    cap = est['mun'][SP]['c']
    cap = cap if len(cap) == len(cands) else [dict(zip(cap[::2], cap[1::2])).get(i, 0) for i in range(len(cands))]
    print(f'  capital no site {sum(cap)}, zonas {sum(tot_z)}, distritos {sum(tot_d)}; sem área: {sem or "nenhum"}')
    aviso = (f'O Seade traz {len(ud)} distritos/subdistritos e as 35 zonas, só com os votos dos candidatos (sem brancos, nulos e '
             'eleitorado). Os distritos da época foram casados com os distritos atuais do IBGE pelo nome; os que caem no mesmo '
             'distrito atual aparecem somados.' + (f' Sem distrito atual: {", ".join(sem)} (fora do mapa por distrito).' if sem else ''))
    arq = {'v': '1', 'cargo': cargo, 'turno': '1', 'abr': SP, 'uf': 'sp', 'tipo': 'maj', 'vagas': est.get('vagas', '1'), 'atualizado': '',
           'fonte': f'{FONTE_D}; {FONTE_Z}', 'cands': cands, 'partidos': [], 'total': {'t': [0, 0, 0, sum(tot_z), 0, 0], 'c': tot_z, 'p': []},
           'nomes': nomes, 'notas': notas, 'mun': mun,
           'malha': 'distritos do IBGE (Censo 2022) casados com os distritos/subdistritos do Seade pelo nome; zonas eleitorais da malha de 1985 a 1992 do acervo (Politicando o Brasil)',
           'detalhe': f'Por zona eleitoral (35) e distrito/subdistrito ({len(ud)})', 'aviso': aviso}
    gravar(f'public/data/{ano}/{cargo}/1/cidade/{SP}.json', arq)
    geo_p = os.path.join(RAIZ, f'public/geo/{ano}/cidade/{SP}.json')
    geo = json.load(open(geo_p)) if os.path.exists(geo_p) else {}
    geo['zonas'] = geo85['zonas']
    geo['bairros'] = {'base': 'distritos', 'a': desc_a}
    geo['malha'] = arq['malha']
    gravar(f'public/geo/{ano}/cidade/{SP}.json', geo)
    feitos.append((ano, cargo))

# Governador 1986 por zona: a capital do Seade, os demais municípios inteiros
est = json.load(open(os.path.join(RAIZ, 'public/data/1986/governador/1/sp.json'), encoding='utf8'))
sen = json.load(open(os.path.join(RAIZ, 'public/data/1986/senador/1/zonas-cidade/sp.json'), encoding='utf8'))
rz = [r for r in zon if r['ano'] == '1986' and r['nome_cargo'] == 'Governador' and r['turno'] == '1']
uz, _ = unidades(rz, est['cands'], 'cod_loc')
mun = {}
for (cod, n), c in uz.items():
    mun[f'{SP}-{int(cod) - 5000}'] = reg(c)
for ib, r in est['mun'].items():
    if ib != SP:
        mun[f'{ib}-0'] = r
z = {k: v for k, v in sen.items() if k not in ('mun', 'cands', 'total', 'fonte', 'cargo', 'vagas')}
z.update({'cargo': 'governador', 'vagas': '1', 'cands': est['cands'], 'total': est['total'], 'mun': mun,
          'fonte': f'{FONTE_Z} (zonas da capital); fora da capital, cada município: {est.get("fonte") or "acervo Sigoli.TSE"}'})
print(f'== 1986 governador: capital {sum(sum(v["c"]) for k, v in mun.items() if k.startswith(SP))}, site {sum(est["mun"][SP]["c"])}')
gravar('public/data/1986/governador/1/zonas-cidade/sp.json', z)
