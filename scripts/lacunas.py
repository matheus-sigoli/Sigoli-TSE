"""Lacunas do Brasil antigo (1945–1990): por ano e cargo, os estados com resultado por município, só com o total e sem
nada. Grava data/lacunas.md, que o agente pesquisador-eleitoral (.claude/agents) usa como lista de tarefas.
Uso: python3 scripts/lacunas.py"""
import json, os

TODAS = 'ac al am ap ba ce df es gb go ma mg ms mt pa pb pe pi pr rj rn ro rr rs sc se sp to'.split()


def ufs(ano):
    """estados que existiam (e votavam para governador/senador) no ano"""
    u = []
    for x in TODAS:
        if x == 'ac' and ano < 1962: continue
        if x in ('ms', 'ro') and ano < 1982: continue
        if x == 'to' and ano < 1988: continue
        if x in ('ap', 'rr') and ano < 1990: continue
        if x == 'df' and ano < 1990: continue  # o Distrito Federal (Rio até 1960, Brasília depois) não elegia governador
        if x == 'gb' and not 1960 <= ano <= 1974: continue
        u.append(x)
    return u


CARGOS = [('governador', 'Governador'), ('vice-governador', 'Vice-Governador'), ('senador', 'Senador'),
          ('deputado-federal', 'Deputado Federal'), ('deputado-estadual', 'Deputado Estadual')]
linhas = ['# Lacunas do Brasil antigo (1945–1990)', '',
          'Gerado por `scripts/lacunas.py`. «Por município»: tem o mapa por município; «só o total»: o estado inteiro;',
          '«sem dados»: o estado não está no site — pode não ter havido eleição para o cargo naquele ano no estado',
          '(mandatos desencontrados nos anos 1950–60; governador e senador indiretos de 1966 a 1978): conferir antes.', '']
for ano in sorted(int(a) for a in os.listdir('public/data') if a.isdigit() and 1945 <= int(a) <= 1990):
    bloco = []
    for slug, nome in CARGOS:
        p = f'public/data/{ano}/{slug}/1'
        if not os.path.isdir(p): continue
        mun, tot = [], []
        for f in sorted(os.listdir(p)):
            if len(f) != 7 or f == 'br.json': continue
            d = json.load(open(os.path.join(p, f)))
            if d.get('resumo'): continue
            (mun if d.get('mun') else tot).append(f[:2])
        sem = [u for u in ufs(ano) if u not in mun + tot] if slug in ('governador', 'senador') else []
        up = lambda l: ', '.join(x.upper() for x in l) or '—'
        bloco.append(f'| {nome} | {up(mun)} | {up(tot)} | {up(sem)} |')
    if bloco:
        linhas += [f'## {ano}', '', '| Cargo | Por município | Só o total | Sem dados |', '|---|---|---|---|', *bloco, '']
open('data/lacunas.md', 'w').write('\n'.join(linhas))
print('data/lacunas.md:', len(linhas), 'linhas')
