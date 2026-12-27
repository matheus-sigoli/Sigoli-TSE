#!/usr/bin/env python3
"""DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz; dados em huggingface.co/datasets/octoz/eledata):
votos por município das eleições que o Sigoli.TSE ainda não tinha, exportados do site num JSON por lote
(scripts/datacross-exportar.js, rodado no navegador na página do DataCross). Para cada eleição e UF grava
data/tre/{ano}/{uf}-datacross.csv (cargo, turno, município, candidato, votos), com a fonte original que o DataCross cita.
Linhas que a fonte só dá em porcentagem ou só com o vencedor (coluna pc) ficam de fora: não são votos.
Uso: python3 scripts/extrair/datacross.py lote.json [--so el_gov_1947_1,...]"""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from comum import gravar

CARGO = {'gov': 'governador', 'vgov': 'vice-governador', 'pres': 'presidente', 'vpres': 'vice-presidente', 'sen': 'senador',
         'depf': 'deputado-federal', 'depe': 'deputado-estadual'}
UF = {11: 'ro', 12: 'ac', 13: 'am', 14: 'rr', 15: 'pa', 16: 'ap', 17: 'to', 21: 'ma', 22: 'pi', 23: 'ce', 24: 'rn', 25: 'pb', 26: 'pe',
      27: 'al', 28: 'se', 29: 'ba', 31: 'mg', 32: 'es', 33: 'rj', 35: 'sp', 41: 'pr', 42: 'sc', 43: 'rs', 50: 'ms', 51: 'mt', 52: 'go', 53: 'df'}
ESTADO = {'sp': ['Seade'], 'rs': ['NUPERGS'], 'rj': ['TRE-RJ'], 'ba': ['TRE-BA']}
def fonte_uf(e, uf):
    """a fonte da UF entre as que o DataCross lista para a eleição (TRE-XX, Seade em SP, NUPERGS no RS)"""
    txt = (e.get('fn') or {}).get('mun') if isinstance(e.get('fn'), dict) else None
    txt = txt or e.get('fonte') or ''
    partes = [x.strip() for x in txt.split(';') if x.strip()]
    chave = [f'TRE-{uf.upper()}'] + ESTADO.get(uf, [])
    da = [x for x in partes if any(k in x for k in chave)]
    return '; '.join(da) if da else (txt or 'fontes reunidas pelo DataCross')

lote = json.load(open(sys.argv[1], encoding='utf8'))
so = set(sys.argv[sys.argv.index('--so') + 1].split(',')) if '--so' in sys.argv else None
feitos = []
for eid, e in lote['eleicoes'].items():
    if so and eid not in so: continue
    cargo = CARGO.get(e['cargo'])
    if not cargo: print('cargo sem página no site:', eid); continue
    ano, turno = e['ano'], e['turno']
    porUf = {}
    for r in e['rows']:
        if r.get('pc'): continue
        porUf.setdefault(r['uf'], []).append(r)
    for ufc, rows in porUf.items():
        uf = UF.get(ufc)
        if not uf: continue
        nomes = e['nomes'].get(str(ufc)) or e['nomes'].get('br') or e['nomes'].get('0') or {}
        linhas, eleitos = [], set()
        for r in rows:
            ib = str(r['id'])
            for k, v in r.items():
                if k.startswith('v') and k[1:].isdigit():
                    num = k[1:]
                    # Deputados do DataCross: votos por partido (sem candidato); o partido entra como «candidato»
                    sem = e['partidos'].get(num) if cargo.startswith('deputado') else f'Candidato {num}'
                    nome, partido, el = (nomes.get(num) or [sem, e['partidos'].get(num, ''), 0])[:3]
                    linhas.append((cargo, turno, ib, '_' + num, nome, partido or e['partidos'].get(num, ''), int(round(v))))
                    if el: eleitos.add((cargo, '_' + num))
            for k, alvo in (('brancos', '#brancos'), ('nulos', '#nulos'), ('comp', '#comparecimento'), ('aptos', '#eleitorado')):
                if r.get(k) is not None: linhas.append((cargo, turno, ib, alvo, '', '', int(round(r[k]))))
        if not any(l[3].startswith('_') for l in linhas): continue
        fonte = f"DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz) — {fonte_uf(e, uf)}"
        if cargo.startswith('deputado') and not nomes:
            fonte += ' (votos por partido)'
        os.makedirs(f'data/tre/{ano}', exist_ok=True)
        gravar(f'data/tre/{ano}/{uf}-{cargo}{"-t2" if turno == 2 else ""}-datacross.csv', linhas, eleitos, fonte)
        feitos.append((ano, cargo, turno, uf))
json.dump(feitos, open('/tmp/datacross-feitos.json', 'w'))
print(len(feitos), 'arquivos')
