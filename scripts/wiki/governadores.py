"""Governador (e vice, quando eleito à parte) por estado, das páginas «Eleições estaduais em {Estado} em {ano}» da
Wikipedia em português (HTML do Parsoid, baixado pelo wiki-fontes.yml no ramo wiki-fontes). Grava data/wiki/governador.json:
{ano: {uf: {cargo: {turno: {cands: [{nome, partido, vice, vicePartido, col, comp, votos, pct}], brancos, nulos, pagina}}}}}
Uso: python3 scripts/wiki/governadores.py PASTA_DO_RAMO_WIKI_FONTES"""
import glob, json, os, re, sys
from bs4 import BeautifulSoup

UF = {'Acre': 'ac', 'Alagoas': 'al', 'Amapá': 'ap', 'Amazonas': 'am', 'Bahia': 'ba', 'Ceará': 'ce', 'Distrito Federal': 'df',
      'Espírito Santo': 'es', 'Goiás': 'go', 'Guanabara': 'gb', 'Maranhão': 'ma', 'Mato Grosso': 'mt', 'Mato Grosso do Sul': 'ms',
      'Minas Gerais': 'mg', 'Pará': 'pa', 'Paraíba': 'pb', 'Paraná': 'pr', 'Pernambuco': 'pe', 'Piauí': 'pi', 'Rio de Janeiro': 'rj',
      'Rio Grande do Norte': 'rn', 'Rio Grande do Sul': 'rs', 'Rondônia': 'ro', 'Roraima': 'rr', 'Santa Catarina': 'sc',
      'São Paulo': 'sp', 'Sergipe': 'se', 'Tocantins': 'to'}
num = lambda s: int(re.sub(r'\D', '', s)) if re.search(r'\d', s or '') else None


def nome_partido(cel):
    """«Joaquim Francisco PFL» → (nome, partido): o partido é a última palavra (sigla)"""
    t = re.sub(r'\[[^\]]*\]', '', cel.get_text(' ', strip=True)).strip()
    if not t or t.startswith(('Ver ', 'Não hav', 'Sem ')) or t in ('-', '—'): return '', ''
    p = t.split()
    if len(p) > 1 and re.fullmatch(r'[A-Z][A-Za-z]{1,9}', p[-1]) and (p[-1].isupper() or re.search(r'[A-Z].*[A-Z]', p[-1])):
        return ' '.join(p[:-1]), p[-1]
    return t, ''


def tabela(t, cargo):
    linhas = t.find_all('tr')
    if not linhas: return None
    cab = [c.get_text(' ', strip=True).lower() for c in linhas[0].find_all(['th', 'td'])]
    if not any('vota' in c or 'votos' in c for c in cab): return None
    i_vot = next(i for i, c in enumerate(cab) if 'vota' in c or c == 'votos')
    i_pct = next((i for i, c in enumerate(cab) if 'percent' in c or c == '%'), None)
    i_col = next((i for i, c in enumerate(cab) if 'coliga' in c), None)
    i_vice = 1 if len(cab) > 1 and 'vice' in cab[1] and cargo == 'governador' else None
    r = {'cands': [], 'brancos': None, 'nulos': None}
    for tr in linhas[1:]:
        cs = tr.find_all(['th', 'td'])
        txt = [c.get_text(' ', strip=True) for c in cs]
        if not txt: continue
        j = ' '.join(txt).lower()
        if len(cs) <= i_vot:
            if 'branco' in j: r['brancos'] = num(txt[-1]) if len(txt) > 1 else None
            continue
        if 'branco' in txt[0].lower(): r['brancos'] = num(txt[i_vot] if len(txt) > i_vot else txt[-1]); continue
        if 'nulo' in txt[0].lower(): r['nulos'] = num(txt[i_vot] if len(txt) > i_vot else txt[-1]); continue
        if re.match(r'(total|comparecimento|absten|eleitorado|fonte|votos v)', txt[0].lower()): continue
        nome, partido = nome_partido(cs[0])
        v = num(txt[i_vot])
        if not nome or v is None: continue
        c = {'nome': nome, 'partido': partido, 'votos': v}
        if i_pct is not None and i_pct < len(txt): c['pct'] = txt[i_pct]
        if i_vice is not None:
            vn, vp = nome_partido(cs[i_vice])
            if vn: c['vice'], c['vicePartido'] = vn, vp
        if i_col is not None and i_col < len(txt):
            col = txt[i_col]
            m = re.match(r'(.*?)\s*\(([^)]*)\)\s*$', col)
            if m and 'sem coliga' not in m.group(2):
                c['col'], c['comp'] = m.group(1).strip(), ' / '.join(x.strip() for x in m.group(2).split(','))
            elif m: pass
            elif re.fullmatch(r'[A-Z][A-Za-z]{1,9}(\s*[,/]\s*[A-Z][A-Za-z]{1,9})+', col): c['comp'] = ' / '.join(re.split(r'\s*[,/]\s*', col))
            elif col and col not in ('-', '—') and 'sem coliga' not in col.lower(): c['col'] = col
        r['cands'].append(c)
    return r if r['cands'] else None


def pagina(f):
    s = BeautifulSoup(open(f, encoding='utf8').read(), 'html.parser')
    res = {}
    for sec in s.find_all('section'):
        h = sec.find(['h2', 'h3', 'h4'], recursive=False)
        if not h: continue
        tit = h.get_text(' ', strip=True).lower()
        pai = sec.find_parent('section')
        tp = pai.find(['h2', 'h3'], recursive=False).get_text(' ', strip=True).lower() if pai and pai.find(['h2', 'h3'], recursive=False) else ''
        if 'vice-governador' in tit: cargo = 'vice-governador'
        elif 'governador' in tit or ('turno' in tit and 'governador' in tp): cargo = 'governador'
        elif 'turno' in tit and not tp: cargo = 'governador'  # 1990: «Primeiro turno» e «Segundo turno» soltos
        else: continue
        turno = 2 if 'segundo' in tit or '2º' in tit else 1
        for t in sec.find_all('table', recursive=False):
            if 'wikitable' not in (t.get('class') or []): continue
            r = tabela(t, cargo)
            if r and (cargo, turno) not in res: res[(cargo, turno)] = r
    return res


saida = {}
for f in sorted(glob.glob(os.path.join(sys.argv[1], 'Eleições_estaduais_*_em_*.html'))):
    m = re.match(r'Eleições_estaduais_(?:em|no|na)_(.+)_em_(\d{4})\.html', os.path.basename(f))
    if not m or os.path.getsize(f) < 2000: continue
    est, ano = m.group(1).replace('_', ' '), m.group(2)
    uf = UF.get(est)
    if not uf: continue
    for (cargo, turno), r in pagina(f).items():
        r['pagina'] = f'Eleições estaduais em {est} em {ano}'
        saida.setdefault(ano, {}).setdefault(uf, {}).setdefault(cargo, {})[str(turno)] = r
os.makedirs('data/wiki', exist_ok=True)
json.dump(saida, open('data/wiki/governador.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1, sort_keys=True)
for ano in sorted(saida):
    print(ano, ' '.join(f"{uf}:{'/'.join(f'{c[0]}{t}' for c in saida[ano][uf] for t in saida[ano][uf][c])}" for uf in sorted(saida[ano])))
