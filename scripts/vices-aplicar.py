#!/usr/bin/env python3
"""
Põe nos arquivos do site os vices e suplentes escolhidos por scripts/vices-tse.mjs (data/vices/{ano}.json, ADR 0136):
cada candidato titular (id = SQ do TSE) recebe a lista certa — tira os substituídos e o «vice» com o nome do titular,
e completa os anos em que faltavam (1994–2010). Candidato sem chapa no arquivo de vices fica como está, menos o vice
com o nome do próprio titular, que sai sempre.

Uso: python3 scripts/vices-aplicar.py PASTA_DOS_JSON [--ano 2018 …]
"""
import argparse, glob, json, os
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
a = argparse.ArgumentParser(); a.add_argument('pasta'); a.add_argument('--ano', type=int, action='append')
args = a.parse_args()
anos = args.ano or sorted(int(os.path.basename(f)[:-5]) for f in glob.glob(os.path.join(args.pasta, '*.json')))
for ano in anos:
    fv = os.path.join(args.pasta, f'{ano}.json')
    if not os.path.exists(fv): print(f'{ano}: sem arquivo de vices'); continue
    V = json.load(open(fv, encoding='utf8'))
    UE, SQ = V.get('ue', {}), V.get('sq', {})
    CARGO = {'presidente': 1, 'governador': 3, 'senador': 5, 'prefeito': 11}
    arqs = mud = cands = 0
    for f in glob.glob(os.path.join(RAIZ, f'public/data/{ano}/**/*.json'), recursive=True):
        try: d = json.load(open(f, encoding='utf8'))
        except Exception: continue
        if not isinstance(d, dict) or not isinstance(d.get('cands'), list): continue
        alterou = False
        cg = CARGO.get(d.get('cargo'))
        if not cg: continue  # deputados, vereadores: sem vice
        abr = (d.get('abr') or d.get('uf') or '').upper()
        for c in d['cands']:
            antes = c.get('vices') or []
            # chapa: UE (BR no Presidente, a UF no Governador e no Senador) + cargo + número; Prefeito pelo SQ (único de 2008 em diante)
            ue = 'BR' if cg == 1 else abr
            novo = UE.get(f"{ue}|{cg}|{int(c['n'])}") if cg != 11 and str(c.get('n') or '').isdigit() and len(ue) == 2 else None
            if novo is None and cg == 11 and '-' in str(c.get('id') or '') and str(c.get('n') or '').isdigit():
                novo = UE.get(f"{str(c['id']).split('-')[0]}|11|{int(c['n'])}")  # 2004 e 2008: id = «UE-SQ»
            if novo is None and cg == 11 and len(str(c.get('id') or '')) >= 9: novo = SQ.get(str(c['id']))
            if novo is None: novo = antes
            novo = [v for v in novo if (v.get('nome') or '').strip().upper() != (c.get('nome') or '').strip().upper()]
            if novo != antes:
                if novo: c['vices'] = novo
                else: c.pop('vices', None)
                alterou = True; cands += 1
        if alterou:
            json.dump(d, open(f, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); mud += 1
        arqs += 1
    print(f'{ano}: {cands} candidatos com vices/suplentes acertados em {mud} de {arqs} arquivos')
