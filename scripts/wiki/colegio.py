"""Eleições indiretas da ditadura (ADR 0091), das páginas da Wikipedia em português (ramo wiki-fontes):
presidente no Colégio Eleitoral (1964–1985, votos de cada candidato, vice, abstenções e ausências), governadores
biônicos (1966–1978) e senadores biônicos (1978). Grava src/lib/colegio.json.
Uso: python3 scripts/wiki/colegio.py PASTA_DO_RAMO_WIKI_FONTES"""
import json, os, re, sys
from bs4 import BeautifulSoup

W = sys.argv[1]
ler = lambda n: BeautifulSoup(open(os.path.join(W, n), encoding='utf8').read(), 'html.parser')
txt = lambda el: re.sub(r'\s*\[[^\]]*\]', '', el.get_text(' ', strip=True)).strip()

# presidente: os números do quadro-resumo («infobox») de cada página; a ordem dos candidatos é a do quadro
PRES = {
    1964: ('11 de abril de 1964', 'Congresso Nacional'),
    1966: ('3 de outubro de 1966', 'Congresso Nacional'),
    1969: ('25 de outubro de 1969', 'Congresso Nacional'),
    1974: ('15 de janeiro de 1974', 'Colégio Eleitoral'),
    1978: ('15 de outubro de 1978', 'Colégio Eleitoral'),
    1985: ('15 de janeiro de 1985', 'Colégio Eleitoral'),
}
saida = {'presidente': [], 'governadores': {}, 'senadores1978': []}
for ano, (data, orgao) in PRES.items():
    pag = f'Eleição_presidencial_no_Brasil_em_{ano}.html'
    s = ler(pag)
    ib = s.find('table', class_='infobox')
    linhas = [[txt(c) for c in tr.find_all(['th', 'td'])] for tr in ib.find_all('tr')]
    def lin(rot):
        for l in linhas:
            if l and l[0] == rot: return [x for x in l[1:] if x]
        return []
    nomes, partidos, votos = lin('Candidato'), lin('Partido'), lin('Colégio eleitoral')
    vices = [re.sub(r'\s*\(.*', '', v) for v in lin('Vice-presidente')]
    rod = ib.get_text(' ', strip=True)
    outros = {}
    for chave, padrao in [('abstencoes', r'(\d+) absten'), ('brancos', r'(\d+) votos em branco'), ('ausencias', r'(\d+) aus')]:
        m = re.search(padrao, rod)
        if m: outros[chave] = int(m.group(1))
    if 'abstenções e ausências' in rod: outros = {'abstencoesAusencias': outros.pop('abstencoes')}
    # 1966: o quadro de resultados separa abstenções (41) e ausências (136)
    for t in s.find_all('table'):
        tt = t.get_text(' | ', strip=True)
        m1, m2 = re.search(r'Abstenções \| (\d+)', tt), re.search(r'Não compareceram \| (\d+)', tt)
        if m1 and m2: outros = {'abstencoes': int(m1.group(1)), 'ausencias': int(m2.group(1))}
    cands = []
    for i, n in enumerate(nomes):
        p = partidos[i] if i < len(partidos) else ''
        cands.append({'nome': n, 'partido': '' if p.startswith('Nenhum') else p, 'votos': int(votos[i]),
                      **({'vice': vices[i]} if i < len(vices) and vices[i] else {})})
    # 1964: o vice foi eleito à parte, em dois escrutínios (quadros da mesma página)
    if ano == 1964:
        outros['notaVice'] = 'Vice eleito à parte, em dois escrutínios: José Maria Alkmin (PSD), 256 votos no 2º (Auro de Moura Andrade 9, Milton Campos 2, Juarez Távora 1).'
    saida['presidente'].append({'ano': ano, 'data': data, 'orgao': orgao, 'cands': cands, **outros,
                                'fonte': f"Wikipedia em português, «{pag[:-5].replace('_', ' ')}»"})

s = ler('Senador_biônico.html')
tabs = [t for t in s.find_all('table') if 'wikitable' in (t.get('class') or [])]
# governadores: estado × ano (1966, 1970, 1974, 1978 são escolhas indiretas; 1965 e 1982, eleições diretas)
g = [[txt(c) for c in tr.find_all(['th', 'td'])] for tr in tabs[0].find_all('tr')]
anos = [re.search(r'(\d{4})', x).group(1) for x in g[0][1:]]
for l in g[1:]:
    for a, nome in zip(anos, l[1:]):
        if a in ('1966', '1970', '1974', '1978') and nome:
            saida['governadores'].setdefault(a, []).append({'estado': l[0], 'nome': nome})
for tr in tabs[2].find_all('tr')[1:]:
    c = [txt(x) for x in tr.find_all(['th', 'td'])]
    if len(c) >= 5: saida['senadores1978'].append({'estado': c[1], 'uf': c[2].lower(), 'nome': c[3], 'partido': c[4]})
saida['fonteBionicos'] = 'Wikipedia em português, «Senador biônico» (listas de governadores e senadores biônicos)'
json.dump(saida, open('src/lib/colegio.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
for p in saida['presidente']: print(p['ano'], [(c['nome'], c['partido'], c['votos'], c.get('vice')) for c in p['cands']], {k: v for k, v in p.items() if k in ('abstencoes', 'ausencias', 'brancos', 'abstencoesAusencias')})
print({a: len(v) for a, v in saida['governadores'].items()}, len(saida['senadores1978']), saida['senadores1978'][:2])
