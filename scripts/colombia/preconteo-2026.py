#!/usr/bin/env python3
"""Colômbia 2026 (1º e 2º turno) por município: pré-contagem (preconteo) da Registraduría.

Fonte: resultadosprecpresidente2026-1v / -2v.registraduria.gov.co, arquivos /json/ACT/PR/{código}.json (país, departamentos
e municípios), lidos do computador do Matheus (o portal recusa servidores de nuvem) e gravados num texto por turno:
  #cands {codcan: "NOME | codpar"}
  nivel|codigo|nome|censo|votantes|brancos|nulos|não marcados|mesas apuradas/total|codcan:votos,...
Os códigos da Registraduría (departamento + município) são convertidos para os do DANE (DIVIPOLA) pelo nome.
Uso: python3 scripts/colombia/preconteo-2026.py PASTA (com sigoli-co-2026-1v.txt e sigoli-co-2026-2v.txt)
"""
import glob, json, re, sys, unicodedata

PASTA = sys.argv[1] if __name__ == '__main__' else None
SAIDA = 'public/data/co/presidente'


def norm(s):
    s = unicodedata.normalize('NFD', s.upper()).encode('ascii', 'ignore').decode()
    s = re.sub(r'\(.*?\)|\(.*$', '', s)
    s = s.replace('D.C.', '').replace('DC', '')
    return re.sub(r'[^A-Z]', '', s)


# DANE: nomes dos municípios (dos arquivos já montados) e departamentos
DANE = {}
for f in sorted(glob.glob(f'{SAIDA}/*.json')):
    DANE.update(json.load(open(f))['nomes'])
GEO = {g['id'] for g in json.load(open('public/geo/co/pais.json'))['objects']['n3']['geometries']}
DEPS = {'05': 'ANTIOQUIA', '08': 'ATLANTICO', '11': 'BOGOTA', '13': 'BOLIVAR', '15': 'BOYACA', '17': 'CALDAS', '18': 'CAQUETA',
        '19': 'CAUCA', '20': 'CESAR', '23': 'CORDOBA', '25': 'CUNDINAMARCA', '27': 'CHOCO', '41': 'HUILA', '44': 'LAGUAJIRA',
        '47': 'MAGDALENA', '50': 'META', '52': 'NARINO', '54': 'NORTEDESAN', '63': 'QUINDIO', '66': 'RISARALDA', '68': 'SANTANDER',
        '70': 'SUCRE', '73': 'TOLIMA', '76': 'VALLE', '81': 'ARAUCA', '85': 'CASANARE', '86': 'PUTUMAYO', '88': 'SANANDRES',
        '91': 'AMAZONAS', '94': 'GUAINIA', '95': 'GUAVIARE', '97': 'VAUPES', '99': 'VICHADA'}
# nomes que mudaram ou se escrevem de outro jeito (Registraduría → DANE)
MANUAL = {
    '15304': '25843', '17012': '27425', '23139': '52835', '25001': '54001', '28300': '70820', '28320': '70823',
    '29076': '73443', '68010': '97777', '68013': '97511', '01031': '05042', '01058': '05101', '01082': '05148',
    '01235': '05664', '01256': '05697', '07139': '15407', '28260': '70742', '31022': '76111',
    # Nuevo Belén de Bajira (criado em 2022) ainda não está na malha do DANE: vai somado a Riosucio, de onde saiu
    '17082': '27615',
}
CANDS = {  # sobrenome → (nome, sigla, cor) — os mesmos do arquivo por departamento
}


def municipio_dane(cod, nome, reg2dane):
    """código DANE do município pelo código da Registraduría (departamento) e pelo nome"""
    dep = reg2dane.get(cod[:2])
    if not dep:
        return None
    if dep == '11':
        return '11001'
    alvo = MANUAL.get(cod)
    if not alvo:
        n = norm(nome)
        cand = [k for k, v in DANE.items() if k[:2] == dep and norm(v) == n]
        if not cand:
            cand = [k for k, v in DANE.items() if k[:2] == dep and (norm(v).startswith(n) or n.startswith(norm(v))) and len(n) > 3]
        alvo = cand[0] if len(cand) == 1 else None
    return alvo


def departamentos(linhas):
    """código do departamento da Registraduría → DANE, pelo nome"""
    out = {}
    for l in linhas:
        if l[0] == '2':
            n = norm(l[2])
            d = [k for k, v in DEPS.items() if n.startswith(v) or v.startswith(n)]
            if d:
                out[l[1]] = d[0]
    return out


def ler(arq):
    cands, linhas = {}, []
    for l in open(arq, encoding='utf8'):
        l = l.rstrip('\n')
        if l.startswith('#cands '):
            cands = json.loads(l[7:])
        elif l and not l.startswith('#'):
            linhas.append(l.split('|'))
    return cands, linhas


def montar(turno):
    slug = '2026' if turno == 1 else '2026-2t'
    anterior = json.load(open(f'{SAIDA}/{slug}.json'))
    cands, linhas = ler(f'{PASTA}/sigoli-co-2026-{turno}v.txt')
    dep_reg = {l[1]: norm(l[2]) for l in linhas if l[0] == '2'}
    reg2dane = {}
    for c, n in dep_reg.items():
        d = [k for k, v in DEPS.items() if n.startswith(v) or v.startswith(n)]
        if d:
            reg2dane[c] = d[0]
    # candidatos do arquivo anterior, pelo sobrenome
    def achar(nome):
        nm = norm(nome)
        for c in anterior['cands']:
            sob = norm(c['n'].split(' ', 1)[1] if ' ' in c['n'] else c['n'])
            if sob[:6] in nm:
                return c
        return None
    ordem = list(cands)
    nc = len(ordem)
    n3, nomes, ext, sem = {}, {}, [0] * (4 + nc), []
    nac = None
    for l in linhas:
        nivel, cod, nome = l[0], l[1], l[2]
        censo, vot, bl, nu, nm = (int(x) for x in l[3:8])
        vs = dict(x.split(':') for x in l[9].split(',') if x)
        linha = [censo, vot, bl, nu + nm] + [int(vs.get(k, 0)) for k in ordem]
        if nivel == '1':
            nac = linha
            continue
        if nivel == '2':
            if cod == '88':
                ext = linha
            continue
        alvo = municipio_dane(cod, nome, reg2dane)
        if not alvo:
            if cod[:2] != '88':  # consulados: no total do exterior
                sem.append((cod, nome))
            continue
        if alvo in n3 and alvo not in ('27615', '11001'):
            raise SystemExit(f'dois municípios no mesmo código {alvo}: {nome}')
        n3[alvo] = [a + b for a, b in zip(n3[alvo], linha)] if alvo in n3 else linha
        nomes[alvo] = DANE.get(alvo, nome.title())
    n1 = {}
    for m, l in n3.items():
        n1[m[:2]] = [a + b for a, b in zip(n1[m[:2]], l)] if m[:2] in n1 else l
    soma = [a + b for a, b in zip([sum(c) for c in zip(*n3.values())], ext)]
    idx = sorted(range(nc), key=lambda i: -nac[4 + i])
    perm = lambda l: l[:4] + [l[4 + i] for i in idx]
    cs = []
    for i in idx:
        nome = cands[ordem[i]].split(' | ')[0]
        c = achar(nome)
        cs.append(dict(c) if c else {'k': nome.title(), 'n': nome.title(), 's': ''})
    out = {'eleicao': anterior['eleicao'], 'data': anterior['data'], 'cands': cs, 'nac': perm(nac),
           'n1': {k: perm(v) for k, v in n1.items()}, 'n3': {k: perm(v) for k, v in n3.items()}, 'nomes': nomes, 'ext': perm(ext)}
    json.dump(out, open(f'{SAIDA}/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(slug, 'municípios', len(n3), 'sem par', sem, 'fora da malha', sorted(set(n3) - GEO))
    print('  nac (fonte)', perm(nac)[:6], ' soma', perm(soma)[:6])
    print('  cands', [(c['n'], c.get('s')) for c in cs])


if __name__ == '__main__':
    for t in sys.argv[2:] or ['1', '2']:
        montar(int(t))
