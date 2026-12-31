#!/usr/bin/env python3
"""
Auditoria dos dados do Sigoli.TSE (agente «analista-externo», ADR 0135): procura erros e lacunas nos arquivos de
resultado e escreve um relatório em Markdown, por tipo de problema, do mais grave ao menos grave.

Verificações (sem fotos de candidatos, que o Matheus faz à mão):
  1. locais de votação no mapa sem resultado, ou com resultado zerado (comparecimento 0);
  2. estado só com o total (nenhum município no arquivo);
  3. mapa parcial (municípios só com o vencedor ou só com a porcentagem);
  4. soma dos municípios diferente do total do arquivo (mais de 0,5%, sem mapa parcial nem total oficial);
  5. candidato sem partido (S/P, N/I, vazio) e candidato repetido no mesmo arquivo;
  6. Presidente (1989+) e Governador (1982+) sem vice; vice igual ao titular ou dois vices do mesmo tipo;
  7. cidades do exterior sem país (fora do municipios.json do ano: o mapa do exterior fica cinza);

Uso: python3 scripts/analista/auditoria.py [--ano 1998] [--cargo presidente] [--saida relatorio.md] [--json saida.json]
"""
import argparse, collections, glob, json, os, sys
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
D = os.path.join(RAIZ, 'public/data'); G = os.path.join(RAIZ, 'public/geo')
SEM = {'', 'S/P', 'SP', 'N/I', 'NI', '-', '?'}
COM_VICE = {'presidente', 'governador'}
NIVEIS = {'zonas', 'zonas-cidade', 'bairros', 'locais', 'cidade'}

a = argparse.ArgumentParser(); a.add_argument('--ano', type=int); a.add_argument('--cargo'); a.add_argument('--saida'); a.add_argument('--json')
args = a.parse_args()
achados = collections.defaultdict(list)  # tipo → [(peso, texto)]
def ach(tipo, peso, texto): achados[tipo].append((peso, texto))
def ler(f):
    try: return json.load(open(f, encoding='utf8'))
    except Exception as e: ach('arquivo ilegível', 100, f'`{os.path.relpath(f, RAIZ)}`: {e}'); return None

anos = sorted(int(x) for x in os.listdir(D) if x.isdigit() and (not args.ano or int(x) == args.ano))
for ano in anos:
    # 7. exterior
    mfile = os.path.join(D, str(ano), 'municipios.json')
    zz_conh = set()
    if os.path.exists(mfile):
        zz_conh = {m['tse'] for m in (ler(mfile) or []) if m.get('uf') == 'zz'}
    for cdir in sorted(glob.glob(os.path.join(D, str(ano), '*', '*'))):
        cargo = cdir.split(os.sep)[-2]; turno = cdir.split(os.sep)[-1]
        if args.cargo and cargo != args.cargo: continue
        if not turno.isdigit(): continue
        rot = f'{ano} {cargo}{" 2º turno" if turno == "2" else ""}'
        zz = os.path.join(cdir, 'zz.json')
        if os.path.exists(zz):
            d = ler(zz)
            if d and not d.get('resumo'):
                falta = [k for k in d['mun'] if k not in zz_conh]
                if falta: ach('Exterior sem país no mapa', 70, f'{rot}: {len(falta)} de {len(d["mun"])} cidades do exterior fora do municipios.json ({", ".join(falta[:6])}) — elas ficam fora do mapa e dos continentes')
        # 1. locais
        for f in sorted(glob.glob(os.path.join(cdir, 'locais', '*.json'))):
            uf = os.path.basename(f)[:-5]
            d = ler(f)
            if not d or d.get('resumo'): continue
            zerados = [k for k, r in d['mun'].items() if isinstance(r, dict) and r.get('t') and r['t'][1] == 0 and sum(r.get('c', [])) == 0]
            g = os.path.join(G, str(ano), 'locais', f'{uf}.json')
            sem = []
            if os.path.exists(g):
                gl = ler(g)
                if gl and 'l' in gl:
                    ids = [l[0] for l in gl['l']]
                    sem = [i for i in ids if i not in d['mun']]
            if sem: ach('Locais de votação sem resultado', 60 + min(30, len(sem) // 20), f'{rot} {uf.upper()}: {len(sem)} locais no mapa sem resultado (ex.: {", ".join(sem[:4])})')
            if zerados: ach('Locais de votação zerados', 50, f'{rot} {uf.upper()}: {len(zerados)} locais com comparecimento 0 (ex.: {", ".join(zerados[:4])})')
        # arquivos do estado
        for f in sorted(glob.glob(os.path.join(cdir, '*.json'))):
            uf = os.path.basename(f)[:-5]
            if uf in ('estados', 'zz'): continue
            d = ler(f)
            if not d or d.get('resumo') or 'cands' not in d: continue
            mun = d.get('mun', {})
            # 2. só total
            if not mun:
                ach('Estado só com o total', 40, f'{rot} {uf.upper()}: nenhum município (só o total do estado)'); continue
            # 3. parcial
            q = sum(1 for r in mun.values() if isinstance(r, dict) and r.get('q'))
            if q: ach('Mapa parcial', 30, f'{rot} {uf.upper()}: {q} de {len(mun)} municípios só com o vencedor ou a porcentagem')
            # 4. soma ≠ total
            if not q and d.get('tipo') == 'maj' and not d.get('oficial') and d.get('total', {}).get('c'):
                soma = [0] * len(d['cands'])
                for r in mun.values():
                    if isinstance(r, dict) and len(r.get('c', [])) == len(soma):
                        for i, x in enumerate(r['c']): soma[i] += x
                tot = d['total']['c']; st, tt = sum(soma), sum(tot)
                if tt and abs(st - tt) / tt > 0.005:
                    ach('Soma dos municípios ≠ total', 65, f'{rot} {uf.upper()}: municípios somam {st:,} votos válidos, o total diz {tt:,} ({(st - tt) / tt:+.1%})'.replace(',', '.'))
            # 5. partido e repetidos
            nomes = collections.Counter((c.get('nome') or '').strip().upper() for c in d['cands'])
            # prefeito/vereador: homônimos de cidades diferentes; Senador com 2 vagas: o mesmo nome em cada vaga
            rep = [] if cargo in ('prefeito', 'vereador', 'vice-prefeito') or (d.get('vagas') or 1) > 1 else [n for n, k in nomes.items() if k > 1 and n]
            if rep: ach('Candidato repetido', 55, f'{rot} {uf.upper()}: {", ".join(rep[:4])} aparece mais de uma vez na lista')
            sp = [c.get('nome') for c in d['cands'] if (c.get('partido') or '').strip().upper() in SEM and c.get('nome') not in ('Brancos', 'Nulos')]
            if sp: ach('Candidato sem partido', 35, f'{rot} {uf.upper()}: {", ".join(map(str, sp[:5]))}{"…" if len(sp) > 5 else ""}')
            # 6. vice
            # de 1945 a 1962 o vice era eleito à parte (outro cargo no site): só a partir das chapas (1982 governador, 1989 presidente)
            if cargo in COM_VICE and ano >= (1989 if cargo == 'presidente' else 1982) and turno == '1':
                sv = [c.get('nome') for c in d['cands'][:3] if not c.get('vices')]
                if sv: ach('Sem vice', 15, f'{rot} {uf.upper()}: {", ".join(map(str, sv))}')
            # vice errado: o próprio titular, ou dois do mesmo tipo (substituído que ficou)
            ruins = [c.get('nome') for c in d['cands'] if c.get('vices') and (
                any((v.get('nome') or '').upper() == (c.get('nome') or '').upper() for v in c['vices'])
                or len({v.get('tipo') for v in c['vices']}) < len(c['vices']))]
            if ruins: ach('Vice ou suplente repetido', 58, f'{rot} {uf.upper()}: {len(ruins)} candidatos (ex.: {", ".join(map(str, ruins[:4]))})')

# relatório
ORDEM = sorted(achados, key=lambda t: -max(p for p, _ in achados[t]))
linhas = [f'# Auditoria do Sigoli.TSE', '', f'Anos: {anos[0]}–{anos[-1]}' + (f' · cargo: {args.cargo}' if args.cargo else ''), '',
          '| Problema | Ocorrências |', '|---|---|']
linhas += [f'| {t} | {len(achados[t])} |' for t in ORDEM]
for t in ORDEM:
    linhas += ['', f'## {t} ({len(achados[t])})', '']
    linhas += [f'- {x}' for _, x in sorted(achados[t], key=lambda z: -z[0])[:60]]
    if len(achados[t]) > 60: linhas.append(f'- … e mais {len(achados[t]) - 60}')
txt = '\n'.join(linhas) + '\n'
if args.saida: open(args.saida, 'w', encoding='utf8').write(txt)
else: sys.stdout.write(txt)
if args.json: json.dump({t: [x for _, x in v] for t, v in achados.items()}, open(args.json, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print(f'{sum(len(v) for v in achados.values())} achados em {len(achados)} tipos', file=sys.stderr)
