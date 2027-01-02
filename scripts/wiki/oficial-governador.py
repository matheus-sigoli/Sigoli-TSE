"""Governadores da Wikipedia (data/wiki/governador.json, scripts/wiki/governadores.py) no site (ADR 0087):
1. estado sem arquivo do cargo no ano → linhas em data/oficial/{ano}.csv (votos por candidato do estado inteiro), que o
   scripts/oficial.py transforma no arquivo da UF só com o total (o mapa «por estado» pinta a UF inteira);
2. depois do oficial.py (rodar este de novo com --completar): candidato do site sem vice ou sem coligação ganha os da
   Wikipedia (nome parecido ou mesmo partido).
3. (--totais, ADR 0153) mapa parcial cujo total é só a soma dos municípios e diverge da Wikipedia (ex.: Alagoas 1960):
   o total do estado passa a ser o da Wikipedia; o mapa por município fica como está.
Uso: python3 scripts/wiki/oficial-governador.py            (passo 1)
     python3 scripts/wiki/oficial-governador.py --completar (passo 2)
     python3 scripts/wiki/oficial-governador.py --totais    (passo 3; depois resumo-br.mjs e estados.py do ano)"""
import csv, difflib, json, os, re, sys, unicodedata

W = json.load(open('data/wiki/governador.json', encoding='utf8'))
ANOS_SITE = {int(a) for a in os.listdir('public/data') if a.isdigit()}
chave = lambda s: re.sub(r'[^A-Z]', '', ''.join(c for c in unicodedata.normalize('NFD', str(s)) if unicodedata.category(c) != 'Mn').upper())


def passo1():
    for ano, ufs in sorted(W.items()):
        if int(ano) not in ANOS_SITE: continue
        arq = f'data/oficial/{ano}.csv'
        velhas = list(csv.DictReader(open(arq, encoding='utf8'), delimiter=';')) if os.path.exists(arq) else []
        ja = {(r['cargo'], r['turno'], r['uf']) for r in velhas}
        novas = []
        for uf, cargos in sorted(ufs.items()):
            for cargo, turnos in cargos.items():
                if not os.path.isdir(f'public/data/{ano}/{cargo}'): continue
                for turno, r in sorted(turnos.items()):
                    if os.path.exists(f'public/data/{ano}/{cargo}/{turno}/{uf}.json') or (cargo, turno, uf) in ja: continue
                    cs = sorted(r['cands'], key=lambda c: -c['votos'])
                    tem2 = turno == '1' and '2' in turnos
                    fonte = f"Wikipedia em português, «{r['pagina']}»"
                    for k, c in enumerate(cs):
                        el = ('2' if k < 2 else '') if tem2 else ('S' if k == 0 else '')
                        novas.append({'cargo': cargo, 'turno': turno, 'uf': uf, 'candidato': c['nome'].upper(), 'partido': c['partido'],
                                      'votos': c['votos'], 'eleito': el, 'fonte': fonte})
                    for k in ('brancos', 'nulos'):
                        if r.get(k): novas.append({'cargo': cargo, 'turno': turno, 'uf': uf, 'candidato': f'#{k}', 'partido': '', 'votos': r[k], 'eleito': '', 'fonte': fonte})
        if not novas: continue
        if not velhas:
            with open(arq, 'w', encoding='utf8') as o: o.write('cargo;turno;uf;candidato;partido;votos;eleito;fonte\n')
        with open(arq, 'a', encoding='utf8', newline='') as o:
            w = csv.DictWriter(o, fieldnames=['cargo', 'turno', 'uf', 'candidato', 'partido', 'votos', 'eleito', 'fonte'], delimiter=';', lineterminator='\n')
            for r in novas: w.writerow(r)
        print(ano, sorted({(r['uf'], r['cargo'][:4] + r['turno']) for r in novas}))


def achar(cands, c):
    k = chave(c['nome'])
    sc = [((1.0 if (chave(x['nome']) in k or k in chave(x['nome'])) and len(chave(x['nome'])) > 5 else
            difflib.SequenceMatcher(None, k, chave(x['nome'])).ratio()), i) for i, x in enumerate(cands)]
    if sc and max(sc)[0] >= 0.72: return max(sc)[1]
    mesmos = [i for i, x in enumerate(cands) if c['partido'] and chave(x['partido']) == chave(c['partido'])]
    return mesmos[0] if len(mesmos) == 1 else None


def passo2():
    n = 0
    for ano, ufs in sorted(W.items()):
        for uf, cargos in ufs.items():
            for cargo, turnos in cargos.items():
                for turno, r in turnos.items():
                    p = f'public/data/{ano}/{cargo}/{turno}/{uf}.json'
                    if not os.path.exists(p): continue
                    d = json.load(open(p, encoding='utf8'))
                    mudou = False
                    for c in r['cands']:
                        i = achar(d['cands'], c)
                        if i is None: continue
                        x = d['cands'][i]
                        if c.get('vice') and not x.get('vices'):
                            x['vices'] = [{'tipo': 'v', 'nome': c['vice'].upper(), 'partido': c.get('vicePartido', '')}]; mudou = True
                        if c.get('col') and not x.get('col'): x['col'] = c['col'].upper(); mudou = True
                        if c.get('comp') and not x.get('comp'): x['comp'] = c['comp']; mudou = True
                    if mudou:
                        json.dump(d, open(p, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
                        n += 1
    print(n, 'arquivos com vice ou coligação da Wikipedia')


def passo3():
    for ano, ufs in sorted(W.items()):
        for uf, cargos in ufs.items():
            for cargo, turnos in cargos.items():
                for turno, r in turnos.items():
                    p = f'public/data/{ano}/{cargo}/{turno}/{uf}.json'
                    if not os.path.exists(p): continue
                    d = json.load(open(p, encoding='utf8'))
                    tot = d.get('total') or {}
                    fs = sum(tot.get('c', []))
                    ms = [0] * len(d['cands'])
                    for v in d['mun'].values():
                        if not v.get('q'):
                            for i, x in enumerate(v['c']): ms[i] += x
                    ws = sum(c['votos'] or 0 for c in r['cands'])
                    # só quando o total do arquivo é a soma do mapa (sem total oficial) e a Wikipedia diverge
                    if not ws or ms != tot.get('c') or abs(ws - fs) / ws <= 0.005: continue
                    novo, casados = list(tot['c']), 0
                    for c in r['cands']:
                        i = achar(d['cands'], c)
                        if i is not None and c['votos']: novo[i] = c['votos']; casados += 1
                    # um dígito trocado (a maioria dos candidatos igual): não dá para saber qual fonte errou
                    if casados < len(r['cands']) or sum(a == b for a, b in zip(novo, tot['c'])) * 2 >= len(novo): continue
                    tot['c'] = novo
                    t = tot.setdefault('t', [0] * 6)
                    t[3] = sum(novo)
                    if r.get('brancos'): t[4] = r['brancos']
                    if r.get('nulos'): t[5] = r['nulos']
                    nota = f"Total do estado: Wikipedia em português, «{r['pagina']}» (o mapa por município é parcial e soma diferente)"
                    d['fonte'] = ' · '.join(x for x in [d.get('fonte', '').rstrip('. '), nota] if x)
                    json.dump(d, open(p, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
                    print(ano, uf, cargo, turno, fs, '->', sum(novo))


passo3() if '--totais' in sys.argv else passo2() if '--completar' in sys.argv else passo1()
