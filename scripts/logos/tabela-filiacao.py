"""Marca, no dados.json da tabela «Cores e logos dos partidos» (artefato), a filiação de cada candidato (ADR 0078):
as linhas cujo candidato já usa a logo do partido deixam de aparecer como «sem logo».
Uso: python scripts/logos/tabela-filiacao.py dados.json [saída.json]"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import filiacao as F  # noqa: E402

d = json.load(open(sys.argv[1], encoding='utf-8'))
fil = json.load(open(F.SAIDA, encoding='utf-8'))
for r in d['rows']:
    r.pop('fil', None); r.pop('resolvido', None)
    if r['logos']:
        continue
    nomes = {F.chave(r['chave'])} | {F.chave(x) for x in re.split(r'\s*[,;·]\s*', r.get('cands') or '') if x}
    es = [{'ano': a, 's': m[n]['s'], 'logo': 'k' in m[n]} for a, m in sorted(fil.get(r['cod'], {}).items()) for n in nomes if n in m]
    if es:
        r['fil'] = es
        r['resolvido'] = all(e['logo'] for e in es)
json.dump(d, open(sys.argv[2] if len(sys.argv) > 2 else sys.argv[1], 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(sum(1 for r in d['rows'] if r.get('resolvido')), 'linhas com a logo do partido pela filiação;',
      sum(1 for r in d['rows'] if not r['logos'] and not r.get('resolvido')), 'ainda sem logo')
