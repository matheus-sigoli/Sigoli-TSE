"""Titular de fato na data de cada eleição (ADR 0139), a partir de data/titulares/mandatos.json. Compara com o titular
calculado (o eleito antes, scripts/titulares.py) e, quando era outra pessoa, grava em data/titulares-automaticos.csv
quem governava, o partido (dos nossos dados quando possível) e uma nota só com fatos das fontes: a data em que assumiu,
morte do eleito (data de morte no Wikidata), renúncia para disputar a eleição (o eleito deixou o cargo no ano da
eleição e é candidato nos nossos dados), Revolução de 1930, Estado Novo, golpe de 1964, impeachment."""
# Ordem (ADR 0139): SEM_AUTO=1 python3 scripts/titulares.py && python3 scripts/titulares/aplicar.py && python3 scripts/titulares.py
import json, os, re, csv, glob, unicodedata
from datetime import date
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from listas_en import partidario
M = json.load(open('data/titulares/mandatos.json'))
MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
DATAS = {1945: '1945-12-02', 1947: '1947-01-19', 1950: '1950-10-03', 1954: '1954-10-03', 1955: '1955-10-03', 1958: '1958-10-03', 1960: '1960-10-03',
         1962: '1962-10-07', 1965: '1965-10-03', 1966: '1966-11-15', 1970: '1970-11-15', 1974: '1974-11-15', 1978: '1978-11-15', 1982: '1982-11-15',
         1986: '1986-11-15', 1989: '1989-11-15', 1990: '1990-10-03', 1994: '1994-10-03', 1998: '1998-10-04', 2002: '2002-10-06', 2006: '2006-10-01',
         2010: '2010-10-03', 2014: '2014-10-05', 2018: '2018-10-07', 2022: '2022-10-02', 2026: '2026-10-04'}
def dia(ano): return DATAS.get(ano, f'{ano}-03-01' if ano < 1930 else f'{ano}-10-03')
PARADA = {'DA', 'DE', 'DO', 'DAS', 'DOS', 'E', 'JR', 'JUNIOR', 'FILHO', 'NETO', 'SOBRINHO'}
def toks(n): return [t for t in re.sub(r'[^A-Z ]', ' ', unicodedata.normalize('NFD', n or '').encode('ascii', 'ignore').decode().upper()).split() if t not in PARADA and len(t) > 1]
from difflib import SequenceMatcher
def igual(t, u, lim=0.85): return t == u or (len(t) > 3 and len(u) > 3 and SequenceMatcher(None, t, u).ratio() >= lim)
def mesma(a, b, frouxo=False):
    """mesma pessoa: as palavras do nome mais curto (2 ou mais; 1 basta no modo frouxo, para «LULA») estão no outro"""
    x, y = toks(a), toks(b)
    if not x or not y: return False
    c, l = (x, y) if len(x) <= len(y) else (y, x)
    if len(c) < (1 if frouxo else 2): return False
    return all(any(igual(t, u) for u in l) for t in c)
def quando(d): y, m, _ = d.split('-'); return f'{MES[int(m) - 1]} de {y}'
# nossos candidatos: nome → [(ano, cargo, uf, partido, vices)]
CANDS = {}
ELEITOS = {}
POSSES = {}
for f in glob.glob('public/data/[0-9]*/*/[12]/*.json'):
    p = f.split('/'); ano, cargo, uf = int(p[2]), p[3], p[5][:-5]
    if cargo not in ('presidente', 'vice-presidente', 'governador', 'vice-governador', 'senador') or len(uf) != 2: continue
    try: a = json.load(open(f))
    except Exception: continue
    for c in a.get('cands', []) if isinstance(a, dict) else []:
        CANDS.setdefault(ano, []).append((c.get('nome', ''), cargo, uf, c.get('partido', ''), c.get('vices', [])))
        if c.get('eleito'):
            ELEITOS.setdefault((cargo, uf), []).append((ano, c.get('nome', ''), c.get('partido', '')))
            POSSES.setdefault(ano, []).append((c.get('nome', ''), cargo, uf))
            for v in c.get('vices') or []:
                if v.get('tipo') == 'v' and v.get('nome'): POSSES[ano].append((v['nome'], f'vice-{cargo}', uf))
def candidato(nome, ano, onde=None):
    # primeiro o nome inteiro; depois o nome de urna («GAROTINHO», «TASSO») no mesmo estado ou nacional
    for n, cargo, uf, p, _ in CANDS.get(ano, []):
        if mesma(n, nome): return cargo, uf
    for n, cargo, uf, p, _ in CANDS.get(ano, []):
        if (onde is None or uf in (onde, 'br')) and mesma(n, nome, True): return cargo, uf
    # «ZÉ MARANHÃO», «VILMA»: uma palavra do nome de urna igual ao primeiro ou ao último nome (no mesmo estado)
    tn = toks(nome)
    if onde and len(tn) >= 2:
        for n, cargo, uf, p, _ in CANDS.get(ano, []):
            if uf == onde and any(len(t) >= 4 and (igual(t, tn[0], 0.8) or igual(t, tn[-1], 0.8)) for t in toks(n)): return cargo, uf
    return None
NOME_UF = {'ac': 'do Acre', 'al': 'de Alagoas', 'am': 'do Amazonas', 'ap': 'do Amapá', 'ba': 'da Bahia', 'ce': 'do Ceará', 'df': 'do Distrito Federal', 'es': 'do Espírito Santo', 'go': 'de Goiás', 'ma': 'do Maranhão', 'mg': 'de Minas Gerais', 'ms': 'de Mato Grosso do Sul', 'mt': 'de Mato Grosso', 'pa': 'do Pará', 'pb': 'da Paraíba', 'pe': 'de Pernambuco', 'pi': 'do Piauí', 'pr': 'do Paraná', 'rj': 'do Rio de Janeiro', 'rn': 'do Rio Grande do Norte', 'ro': 'de Rondônia', 'rr': 'de Roraima', 'rs': 'do Rio Grande do Sul', 'sc': 'de Santa Catarina', 'se': 'de Sergipe', 'sp': 'de São Paulo', 'to': 'do Tocantins', 'gb': 'da Guanabara'}
def posse(nome, de, ate, onde=None):
    """o ano da eleição em que a pessoa foi eleita para outro cargo (governador, vice, presidente) entre de e ate"""
    for y in sorted(POSSES):
        if de <= y <= ate:
            for n, cargo, uf in POSSES[y]:
                if (onde is None or uf in (onde, 'br')) and mesma(n, nome, True) and cargo != 'senador':
                    rot = {'governador': f'governador {NOME_UF.get(uf, "")}'.strip(), 'vice-governador': f'vice-governador {NOME_UF.get(uf, "")}'.strip(), 'presidente': 'presidente', 'vice-presidente': 'vice-presidente'}.get(cargo)
                    if rot: return y, rot
    return None
def partido(nome, ano, onde=None):
    """o partido da pessoa nos nossos dados (como candidata ou vice), na eleição mais próxima até o ano"""
    for a in sorted([a for a in CANDS if a <= ano], reverse=True)[:4]:
        for n, _, uf, p, vs in CANDS[a]:
            if onde and uf not in (onde, 'br'): continue
            if mesma(n, nome) and p and not mesma(p, nome, True): return p
            for v in vs:
                if mesma(v.get('nome', ''), nome) and v.get('partido'): return v['partido']
    return ''
SIGLA = re.compile(r'^[A-Z][A-Za-z]{1,9}$')
CARGO = {'senador': 'o Senado', 'presidente': 'a Presidência', 'governador': 'o governo', 'vice-presidente': 'a Vice-Presidência', 'vice-governador': 'a vice-governadoria'}
ONDE = [None]
def motivo(eleito, mand, ano, qid_morte=None):
    """por que o eleito saiu, só com o que as fontes mostram"""
    fim = mand.get('fim') if mand else None
    if not fim: return f'no lugar de {eleito}'
    if mand.get('causa'): 
        c = mand['causa']
        return {'impeachment': f'com o impeachment de {eleito}', 'morte': f'com a morte de {eleito}', 'renúncia': f'com a renúncia de {eleito}'}.get(c, f'({c} de {eleito})')
    if qid_morte:
        try:
            if abs((date.fromisoformat(qid_morte) - date.fromisoformat(fim)).days) <= 10: return f'com a morte de {eleito}'
        except ValueError: pass
    if '1930-10-01' <= fim <= '1930-11-30': return 'com a Revolução de 1930'
    if '1937-11-01' <= fim <= '1937-12-31': return 'com o Estado Novo'
    if '1964-03-31' <= fim <= '1964-06-30': return f'com a deposição de {eleito} após o golpe de 1964'
    # deixou o cargo no 1º semestre de um ano de eleição em que foi candidato (desincompatibilização)
    y = int(fim[:4])
    if fim[5:7] <= '07':
        c = candidato(eleito, y, ONDE[0])
        if c: return f"quando {eleito} deixou o cargo para disputar {CARGO.get(c[0], c[0])}{f' em {y}' if y != ano else ''}"

    return f'no lugar de {eleito}'

def morte(nome):
    for L in (M['presidente'], M['senador'], *M['governador'].values()):
        for x in L:
            if x.get('qid') and mesma(x.get('nome', ''), nome) and x['qid'] in M['mortes']: return M['mortes'][x['qid']]
    return None
def no_cargo(L, d):
    # sem fim: só vale como mandato atual se começou há menos de 5 anos (no Wikidata falta o fim de muita gente)
    a = [x for x in L if x.get('ini') and x['ini'] <= d and (x['fim'] > d if x.get('fim') else int(d[:4]) - int(x['ini'][:4]) <= 4)]
    # o da lista em inglês primeiro; entre eles, o que assumiu por último
    a.sort(key=lambda x: (x.get('fonte', '').startswith('Wikipédia'), x['ini']), reverse=True)
    return a[0] if a else None
def mandato_de(L, nome, desde):
    c = [x for x in L if mesma(x.get('nome', ''), nome) and x.get('ini') and abs(int(x['ini'][:4]) - desde) <= 1]
    return sorted(c, key=lambda x: x['ini'])[-1] if c else None
nome_bonito = lambda n: ' '.join(w.capitalize() if w.isupper() and len(w) > 2 else w.lower() if w.isupper() else w for w in n.split()) if n.isupper() else n
linhas = []
ANOS = sorted({int(p.split('/')[2]) for p in glob.glob('public/data/[0-9]*/governador') + glob.glob('public/data/[0-9]*/presidente') + glob.glob('public/data/[0-9]*/senador')})
for ano in ANOS:
    f = f'public/data/{ano}/titulares.json'
    T = json.load(open(f)) if os.path.exists(f) else {}; d = dia(ano)
    for cargo, L in (('presidente', {'br': M['presidente']}), ('governador', M['governador'])):
        for onde, mand in L.items():
            ONDE[0] = None if onde == 'br' else onde
            if not os.path.exists(f'public/data/{ano}/{cargo}/1/{onde}.json'): continue
            h = no_cargo(mand, d)
            if not h or h.get('junta') or not h.get('nome') or partidario(h['nome']) or h['nome'].isupper() or len(h['nome'].split()) > 7: continue
            calc = (T.get(cargo, {}).get(onde) or [None])[0]
            if calc and mesma(calc['nome'], h['nome'], True): continue
            # nome diferente, mas assumiu na posse do mandato do eleito («Comandante Moisés» = Carlos Moisés da Silva)
            if calc and calc.get('eleito_em') and h['ini'][:4] == str(calc['eleito_em'] + 1) and h['ini'][5:7] in ('01', '02', '03'): continue
            # ou já estava no cargo na posse do mandato do eleito (o vice que assumiu e se reelegeu: «Zé Reinaldo»)
            if calc and calc.get('eleito_em'):
                y = calc['eleito_em'] + 1
                if h['ini'] <= f'{y}-01-02' and (not h.get('fim') or h['fim'] >= f'{y}-03-31'): continue
            if calc and calc.get('nota'): continue  # substituição manual
            # eleito numa eleição anterior que o cálculo não pegou (mandato fora da janela: Epitácio, eleito em 1919)
            prev = [(a, n, p) for a, n, p in ELEITOS.get((cargo, onde), []) if ano - 8 <= a < ano and mesma(n, h['nome'], True)]
            if prev:
                a, n, p = max(prev)
                linhas.append([ano, cargo, onde, h['nome'], p, f'eleito em {a}', 'Sigoli.TSE']); continue
            eleito = nome_bonito(calc['nome']) if calc else None
            par = ''
            if calc:
                for n, cg, uf, p, vs in CANDS.get(calc.get('eleito_em', 0), []):
                    if cg == cargo and uf == onde and mesma(n, calc['nome']):
                        for v in vs:
                            if v.get('tipo') == 'v' and mesma(v.get('nome', ''), h['nome']): par = v.get('partido', '')
            if par: h = dict(h, interino=False)  # o vice da chapa assume de vez
            # o partido da lista (o da época do mandato), senão o da chapa, senão o dos nossos dados
            # o partido da chapa, senão o dos nossos dados (o nome da época: PMDB, não MDB), senão o da lista
            par = par or partido(h['nome'], ano, onde) or (h.get('partido') if SIGLA.match(h.get('partido', '')) and h.get('fonte', '').startswith('Wikipédia') else '')
            if calc:
                me = mandato_de(mand, calc['nome'], calc.get('eleito_em', ano) + 1)
                # o antecessor na própria lista (quem saiu quando ele entrou): nome completo em vez do da urna («Serra»)
                ant = [x for x in mand if x.get('fim') and x.get('nome') and abs((date.fromisoformat(x['fim']) - date.fromisoformat(h['ini'])).days) <= 5]
                if ant and mesma(ant[-1]['nome'], calc['nome'], True):
                    me = me or ant[-1]; eleito = ant[-1]['nome']
                elif ant:  # houve outro no meio (o eleito saiu antes): o motivo é o de quem passou o cargo
                    me = ant[-1]; eleito = ant[-1]['nome']
                por = motivo(eleito, me, ano, morte(eleito))
                nota = f"{'interino, ' if h.get('interino') else ''}assumiu em {quando(h['ini'])} {por}".strip()
            else:
                interv = cargo == 'governador' and ('1930-10-24' <= h['ini'] <= '1935-06-30' or '1937-11-10' <= h['ini'] <= '1947-03-31')
                nota = f"{'interventor federal, ' if interv else 'interino, ' if h.get('interino') else ''}no cargo desde {quando(h['ini'])}"
            linhas.append([ano, cargo, onde, re.sub(r'\s*\([^)]*\)', '', h['nome']), par, nota, h.get('fonte', '')])
    # senado: o eleito que já tinha saído na data da eleição (fim do mandato no Wikidata antes dela)
    for onde, Ls in T.get('senador', {}).items():
        if not os.path.exists(f'public/data/{ano}/senador/1/{onde}.json'): continue
        for s in Ls:
            if s.get('nota'): continue
            st = [x for x in M['senador'] if mesma(x.get('nome', ''), s['nome'])]
            if any(x['ini'] <= d and (not x.get('fim') or x['fim'] > d) for x in st): continue
            me = [x for x in st if x.get('fim') and s.get('eleito_em') and int(x['ini'][:4]) in (s['eleito_em'], s['eleito_em'] + 1) and x['fim'] < d]
            if not me: continue
            me = sorted(me, key=lambda x: x['fim'])[-1]
            novo = me.get('depoisNome')
            if not novo:  # o 1º suplente da chapa
                for n, cg, uf, p, vs in CANDS.get(s['eleito_em'], []):
                    if cg == 'senador' and uf == onde and mesma(n, s['nome']):
                        novo = next((v['nome'] for v in vs if v.get('tipo') == 's1'), None)
            if not novo: continue
            eleito = nome_bonito(s['nome'])
            ONDE[0] = onde
            ps = posse(s['nome'], s['eleito_em'] + 1, ano - 1, onde)
            if ps and not me.get('causa'):  # saiu para assumir outro cargo: a data é a da posse
                nota = f"assumiu em {ps[0] + 1}, quando {eleito} tomou posse como {ps[1]}"
            else:
                nota = f"assumiu em {quando(me['fim'])} {motivo(eleito, me, ano, morte(s['nome']))}".replace(f"assumiu em {quando(me['fim'])} no lugar", f"assumiu em {quando(me['fim'])} a vaga")
            linhas.append([ano, 'senador', onde, nome_bonito(novo), partido(novo, ano, onde), nota, 'Wikidata', s['nome']])
os.makedirs('data', exist_ok=True)
with open('data/titulares-automaticos.csv', 'w', newline='') as fo:
    w = csv.writer(fo); w.writerow(['ano', 'cargo', 'onde', 'nome', 'partido', 'nota', 'fonte', 'substitui'])
    for l in sorted(linhas): w.writerow(l)
print(len(linhas))
