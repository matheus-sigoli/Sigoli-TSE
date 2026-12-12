#!/usr/bin/env python3
"""
Microdados oficiais do Ministerio del Interior (infoelectoral), Congreso por município → JSON normalizado.

Uso: infoelectoral.py PASTA_OU_ZIP SAIDA.json
Lê os ficheiros do processo 02AAAAMM_MUNI (formato FICHEROS.doc do Ministerio):
  03 candidaturas (código, siglas, nome e os códigos de acumulação provincial/autonômica/nacional)
  05 dados globais por município (usa só a linha de total, distrito 99)
  06 votos de cada candidatura por município (distrito 99)
  07/08 totais por província, comunidade e Espanha, com as cadeiras (inclui o voto do exterior, CERA)
Saída: {eleicao, candidaturas, municipios, provincias, espanha}
"""
import io, json, sys, zipfile, pathlib

def ler(origem):
    p = pathlib.Path(origem)
    arqs = {}
    if p.suffix == '.zip':
        with zipfile.ZipFile(p) as z:
            for n in z.namelist():
                arqs[pathlib.Path(n).name[:2]] = z.read(n).decode('latin-1')
    else:
        for f in p.iterdir():
            if f.suffix.upper() == '.DAT':
                arqs[f.name[:2]] = f.read_bytes().decode('latin-1')
    return arqs

def campo(l, ini, tam):
    return l[ini - 1: ini - 1 + tam]

def num(l, ini, tam):
    s = campo(l, ini, tam).strip()
    return int(s) if s.isdigit() else 0

def main(origem, saida):
    a = ler(origem)
    linhas = lambda k: [l for l in a.get(k, '').splitlines() if l.strip()]
    ano = mes = None
    cand = {}
    for l in linhas('03'):
        ano, mes = campo(l, 3, 4), campo(l, 7, 2)
        cod = campo(l, 9, 6)
        cand[cod] = {
            'siglas': campo(l, 15, 50).strip(), 'nome': campo(l, 65, 150).strip(),
            'prov': campo(l, 215, 6), 'auto': campo(l, 221, 6), 'nac': campo(l, 227, 6),
        }
    mun = {}
    for l in linhas('05'):
        if campo(l, 17, 2) != '99':
            continue
        ine = campo(l, 12, 2) + campo(l, 14, 3)
        mun[ine] = {
            'n': campo(l, 19, 100).strip(), 'ccaa': campo(l, 10, 2),
            'pop': num(l, 129, 8), 'mesas': num(l, 137, 5), 'censo': num(l, 150, 8),
            'v1': num(l, 174, 8), 'v2': num(l, 182, 8),
            'blancos': num(l, 190, 8), 'nulos': num(l, 198, 8), 'cand': num(l, 206, 8), 'c': {},
        }
    for l in linhas('06'):
        if campo(l, 15, 2) != '99':
            continue
        ine = campo(l, 10, 2) + campo(l, 12, 3)
        votos = num(l, 23, 8)
        if ine in mun and votos:
            mun[ine]['c'][campo(l, 17, 6)] = votos
    for m in mun.values():
        m['votantes'] = m['blancos'] + m['nulos'] + m['cand']
    sup = {}
    for l in linhas('07'):
        ccaa, prov, dist = campo(l, 10, 2), campo(l, 12, 2), campo(l, 14, 1)
        if dist not in ('9', ' '):
            continue
        chave = 'es' if ccaa == '99' else ('ccaa' + ccaa if prov == '99' else prov)
        sup[chave] = {
            'n': campo(l, 15, 50).strip(), 'ccaa': ccaa, 'censo': num(l, 86, 8), 'cera': num(l, 94, 8),
            'votantes_cera': num(l, 102, 8), 'blancos': num(l, 126, 8), 'nulos': num(l, 134, 8),
            'cand': num(l, 142, 8), 'escanos': num(l, 150, 6), 'c': {},
        }
    for l in linhas('08'):
        ccaa, prov, dist = campo(l, 10, 2), campo(l, 12, 2), campo(l, 14, 1)
        if dist not in ('9', ' '):
            continue
        chave = 'es' if ccaa == '99' else ('ccaa' + ccaa if prov == '99' else prov)
        if chave in sup:
            votos, esc = num(l, 21, 8), num(l, 29, 5)
            if votos or esc:
                sup[chave]['c'][campo(l, 15, 6)] = [votos, esc]
    for s in sup.values():
        s['votantes'] = s['blancos'] + s['nulos'] + s['cand']
    provincias = {k: v for k, v in sup.items() if k.isdigit()}
    saida_json = {
        'eleicao': f'{ano}-{mes}', 'fonte': 'Ministerio del Interior, infoelectoral (escrutinio definitivo)',
        'candidaturas': cand, 'municipios': mun, 'provincias': provincias,
        'comunidades': {k[4:]: v for k, v in sup.items() if k.startswith('ccaa')}, 'espanha': sup.get('es'),
    }
    pathlib.Path(saida).parent.mkdir(parents=True, exist_ok=True)
    pathlib.Path(saida).write_text(json.dumps(saida_json, ensure_ascii=False, separators=(',', ':')))
    es = sup.get('es') or {}
    soma_mun = sum(sum(m['c'].values()) for m in mun.values())
    print(f"{ano}-{mes}: {len(cand)} candidaturas, {len(mun)} municípios, {len(provincias)} províncias, "
          f"cadeiras {sum(v[1] for v in es.get('c', {}).values())}, votos a candidaturas Espanha {es.get('cand')} "
          f"(municípios {soma_mun}, diferença = exterior {es.get('cand', 0) - soma_mun})")

if __name__ == '__main__':
    main(*sys.argv[1:3])
