"""Partidos (a legenda) de cada país da suposição (ADR 0075): sigla/nome usado no site, rótulo e cor, a partir da tabela
«Cores e logos dos partidos» (export JSON do artefato, com as linhas de cada país) e das bases da suposição (que dão o lado).
Uso: python3 scripts/suposicao/legendas.py dados.json > public/data/suposicao/legendas.json"""
import json, sys, glob, os, re
PAIS = {'Alemanha': 'alemanha', 'Argentina': 'argentina', 'Bolívia': 'bolivia', 'Chile': 'chile', 'Colômbia': 'colombia', 'Costa Rica': 'costarica',
        'Espanha': 'espanha', 'EUA': 'eua', 'França': 'franca', 'México': 'mexico', 'Paraguai': 'paraguai', 'Peru': 'peru', 'Portugal': 'portugal',
        'Uruguai': 'uruguai', 'Japão': 'japao', 'Reino Unido': 'reinounido'}
HEX = re.compile(r'^#[0-9a-fA-F]{6}$')
rows = json.load(open(sys.argv[1]))['rows']
out = {}
for r in rows:
    p = PAIS.get(r['pais'])
    if not p or r.get('tipo', '').startswith('coligação'): continue
    ch = str(r['chave']).strip()
    if not ch or re.match(r'^(outros|otros|independiente|independente)$', ch, re.I): continue
    cor = (r.get('nova') or '').strip() if HEX.match((r.get('nova') or '').strip()) else (r.get('cor') or '').strip()
    rot = str(r.get('cands') or '').split(';')[0].strip()
    out.setdefault(p, {})[ch.upper()] = {'s': ch, 'r': f'{ch} · {rot}' if rot and rot.upper() != ch.upper() else ch, **({'cor': cor.lower()} if HEX.match(cor) else {})}
for f in glob.glob('public/data/suposicao/*.json'):
    p = os.path.basename(f)[:-5]
    if p in ('brasil', 'legendas'): continue
    b = json.load(open(f))
    m = out.setdefault(p, {})
    for e in b['eleicoes']:
        for c in e['cands']:
            for k in (c.get('s'), c.get('n')):
                if k and k.upper() in m:
                    m[k.upper()].setdefault('lado', c.get('lado', 0)); break
            else:
                k = c.get('s') or c.get('n')
                if not k or re.match(r'^(outros|otros)', k, re.I): continue
                m[k.upper()] = {'s': k, 'r': f"{k} · {c['n']}" if c.get('n') and c['n'] != k else k, 'lado': c.get('lado', 0), **({'cor': c['cor'].lower()} if c.get('cor') else {})}
json.dump({p: sorted(m.values(), key=lambda x: x['s'].lower()) for p, m in out.items()}, sys.stdout, ensure_ascii=False, separators=(',', ':'))
