#!/usr/bin/env python3
"""
Tira candidatos repetidos (ADR 0136): o mesmo número e o mesmo nome duas vezes no arquivo, com os votos iguais em
todas as unidades — o TSE de 1998 traz dois códigos de candidatura para a mesma pessoa e os votos contavam em dobro.
Fica o primeiro; o índice do repetido sai de todas as listas `c` (unidades e total) e do `pintam`.
Roda em todos os níveis (estado, Brasil, zonas, bairros, locais) do ano.

Uso: python3 scripts/corrigir-duplicados.py --ano 1998 [--ano 1902 …]
"""
import argparse, glob, json, os, unicodedata
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
a = argparse.ArgumentParser(); a.add_argument('--ano', type=int, action='append', required=True); a.add_argument('--mesmo-nome', action='store_true',
    help='junta também quem tem o mesmo nome sem número (anos antigos, planilhas juntadas): soma os votos')
args = a.parse_args()
norm = lambda s: unicodedata.normalize('NFKD', (s or '').strip().upper()).encode('ascii', 'ignore').decode()

def corrigir(f):
    d = json.load(open(f, encoding='utf8'))
    if not isinstance(d, dict) or d.get('resumo') or not isinstance(d.get('cands'), list): return 0
    cs = d['cands']; mun = d.get('mun', {})
    grupos = {}
    for i, c in enumerate(cs):
        grupos.setdefault((str(c.get('n') or ''), norm(c.get('nome'))), []).append(i)
    tirar = {}  # índice repetido → índice que fica
    for (n, nome), ix in grupos.items():
        if len(ix) < 2 or not nome: continue
        i0 = ix[0]
        for j in ix[1:]:
            iguais = all((r.get('c') or [0] * len(cs))[i0] == (r.get('c') or [0] * len(cs))[j] for r in mun.values() if isinstance(r, dict) and len(r.get('c', [])) == len(cs))
            if n and iguais: tirar[j] = (i0, False)
            elif not n and args.mesmo_nome: tirar[j] = (i0, True)
    if not tirar: return 0
    def ajustar(lista):
        if not isinstance(lista, list) or len(lista) != len(cs): return lista
        lista = list(lista)
        for j, (i0, somar) in tirar.items():
            if somar: lista[i0] += lista[j]
        return [x for k, x in enumerate(lista) if k not in tirar]
    for r in mun.values():
        if isinstance(r, dict) and 'c' in r: r['c'] = ajustar(r['c'])
    if 'total' in d and 'c' in d['total']: d['total']['c'] = ajustar(d['total']['c'])
    novo = {}
    k2 = 0
    for k in range(len(cs)):
        if k in tirar: continue
        novo[k] = k2; k2 += 1
    for j, (i0, _) in tirar.items(): novo[j] = novo[i0]
    if isinstance(d.get('pintam'), dict) and d['pintam'].get('c'):
        d['pintam']['c'] = sorted({novo[i] for i in d['pintam']['c'] if i in novo})
    d['cands'] = [c for k, c in enumerate(cs) if k not in tirar]
    json.dump(d, open(f, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    return len(tirar)

for ano in args.ano:
    tot = 0; arqs = 0
    for f in glob.glob(os.path.join(RAIZ, f'public/data/{ano}/**/*.json'), recursive=True):
        n = corrigir(f)
        if n: tot += n; arqs += 1; print(f'  {os.path.relpath(f, RAIZ)}: -{n}')
    print(f'{ano}: {tot} repetidos tirados em {arqs} arquivos')
