#!/usr/bin/env python3
"""
Totais oficiais do TSE por UF (dados abertos: votacao_candidato_uf_{ano} e detalhe_votacao_uf_{ano}) no lugar dos
totais tirados da Wikipedia (ADR 0136). Para cada arquivo de Governador/Senador do ano com «oficial» da Wikipedia:
eleitorado, comparecimento, abstenção, brancos e nulos do TSE; votos de cada candidato conferidos (pelo nome) e trocados
pelos do TSE quando diferem; número do candidato acrescentado. O partido fica o do site (o TSE de 1990 às vezes traz o
partido da legenda, não o do candidato).

Uso: python3 scripts/oficial-tse-uf.py --ano 1990 --pasta PASTA_COM_AS_DUAS_PASTAS_DO_TSE
"""
import argparse, csv, glob, json, os, unicodedata, difflib
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
a = argparse.ArgumentParser(); a.add_argument('--ano', type=int, required=True); a.add_argument('--pasta', required=True); args = a.parse_args()
sa = lambda s: unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().upper().strip()
CARGO = {'3': 'governador', '5': 'senador'}
def ler(padrao):
    for f in glob.glob(os.path.join(args.pasta, padrao)):
        with open(f, encoding='latin1') as h:
            yield from csv.reader(h, delimiter=';')
det = {}  # (uf, cargo, turno) → [aptos, comp, abst, nominais, brancos, nulos]
for r in ler(f'DETALHE_VOTACAO_UF_{args.ano}/*.txt'):
    if r[7] in CARGO: det[(r[5].lower(), CARGO[r[7]], r[3])] = [int(r[9]), int(r[10]), int(r[11]), int(r[12]), max(0, int(r[13])), max(0, int(r[14]))]
cand = {}  # (uf, cargo, turno) → [(nome, nome completo, número, votos)]
for r in ler(f'VOTACAO_CANDIDATO_UF_{args.ano}/*.txt'):
    if r[7] in CARGO: cand.setdefault((r[5].lower(), CARGO[r[7]], r[3]), []).append((r[11] if r[11] not in ('#NULO#', '#NE#') else r[10], r[10], r[8], int(r[-1])))
FONTE = f'TSE, dados abertos (votação por UF, {args.ano})'
for f in sorted(glob.glob(os.path.join(RAIZ, f'public/data/{args.ano}/*/*/*.json'))):
    uf, turno, cargo = os.path.basename(f)[:-5], f.split(os.sep)[-2], f.split(os.sep)[-3]
    k = (uf, cargo, turno)
    if k not in det: continue
    d = json.load(open(f, encoding='utf8'))
    of = d.get('oficial') or {}
    if 'Wikipedia' not in (of.get('fonte') or ''): continue
    tse = cand.get(k, [])
    trocas = []
    for i, c in enumerate(d['cands']):
        nomes = {sa(x[0]): x for x in tse} | {sa(x[1]): x for x in tse}
        m = difflib.get_close_matches(sa(c['nome']), list(nomes), n=1, cutoff=0.6)
        if not m:
            # pelo sobrenome
            ult = sa(c['nome']).split()[-1]
            ms = [x for x in tse if ult in sa(x[1]).split()]
            if len(ms) == 1: m = [sa(ms[0][1])]; nomes[m[0]] = ms[0]
        if not m: trocas.append(f'{c["nome"]}: sem par no TSE'); continue
        x = nomes[m[0]]
        if not c.get('n'): c['n'] = x[2]
        if d['total']['c'][i] != x[3]:
            trocas.append(f'{c["nome"]}: {d["total"]["c"][i]} → {x[3]}'); d['total']['c'][i] = x[3]
    d['total']['t'] = det[k]
    d['oficial'] = {**of, 'fonte': FONTE}
    if not d['mun']: d['fonte'] = FONTE
    json.dump(d, open(f, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(f'{args.ano} {cargo} {turno}º {uf.upper()}: total do TSE' + (f' ({"; ".join(trocas)})' if trocas else ', votos iguais'))
