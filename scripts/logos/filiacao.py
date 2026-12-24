"""Filiação dos candidatos (ADR 0078): para os candidatos cuja chave no site é o nome da pessoa (presidenciais de Portugal,
Colômbia, Chile…), o partido pelo qual concorreram, para o slide usar a logo do partido.

Duas etapas:
  python scripts/logos/filiacao.py buscar   → consulta a Wikipédia e grava scripts/logos/filiacao-wiki.tsv
  python scripts/logos/filiacao.py montar   → lê o TSV e grava public/logos/filiacao.json

«buscar» pega primeiro a caixa de informações do artigo da eleição na Wikipédia em inglês (candidateN / partyN); quem não
aparece ali é procurado no próprio artigo (party/otherparty, com o período de filiação que cobre o ano da eleição) na
Wikipédia em inglês e, sem resultado, na do idioma do país (pt, es, fr). Uma linha do TSV corrigida à mão vale mais:
as linhas com «manual» na 6ª coluna não são sobrescritas por uma nova busca.

«montar» converte o artigo do partido na chave da logo pelo scripts/logos/lista*.txt e pelas chaves do manifesto; sem logo,
fica só a sigla (o slide mostra a sigla no círculo).
"""
import json, os, re, sys, time, unicodedata, urllib.parse, urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.normpath(os.path.join(AQUI, '..', '..'))
TSV = os.path.join(AQUI, 'filiacao-wiki.tsv')
SAIDA = os.path.join(RAIZ, 'public', 'logos', 'filiacao.json')
DADOS = os.path.join(RAIZ, 'public', 'data')
UA = 'SigoliTSE/1.0 (https://github.com/matheus-sigoli/Sigoli-TSE)'

# pasta dos dados → (país das logos, adjetivo do artigo em inglês, idioma da Wikipédia local)
ELEICOES = {
    'pt/pr': ('pt', 'Portuguese', 'pt'), 'co/presidente': ('co', 'Colombian', 'es'), 'cl/presidente': ('cl', 'Chilean', 'es'),
    'cr/presidente': ('cr', 'Costa Rican', 'es'), 'pe/presidente': ('pe', 'Peruvian', 'es'), 'uy/presidente': ('uy', 'Uruguayan', 'es'),
    'py/presidente': ('py', 'Paraguayan', 'es'), 'ar/presidente': ('ar', 'Argentine', 'es'), 'mx/presidente': ('mx', 'Mexican', 'es'),
    'bo/presidente': ('bo', 'Bolivian', 'es'), 'fr/presidente': ('fr', 'French', 'fr'), 'us/presidente': ('us', 'United States', 'en'),
}
NOMES_PAIS = {'pt': 'Portugal', 'co': 'Colombia', 'cl': 'Chile', 'cr': 'Costa Rica', 'pe': 'Peru', 'uy': 'Uruguay', 'py': 'Paraguay',
              'ar': 'Argentina', 'mx': 'Mexico', 'bo': 'Bolivia', 'fr': 'France', 'us': 'United States'}
LISTA_PAIS = {'Portugal': 'pt', 'Colombia': 'co', 'Chile': 'cl', 'Costa Rica': 'cr', 'Peru': 'pe', 'Uruguai': 'uy', 'Paraguai': 'py',
              'Argentina': 'ar', 'Mexico': 'mx', 'Bolivia': 'bo', 'Franca': 'fr', 'EUA': 'us'}


def pasta(s):
    return re.sub(r'\.+$', '', re.sub(r'[<>:"/\\|?*]', '-', s).strip())


def chave(s):
    """a mesma normalização de normalizarChave() no GeradorSlide"""
    return re.sub(r'\s+', ' ', pasta(s).upper()).strip()


def tokens(s):
    s = unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().lower()
    return [w for w in re.split(r'[^a-z]+', s) if len(w) > 2 and w not in ('dos', 'das', 'del', 'los', 'las', 'von', 'van')]


def parecido(a, b):
    ta, tb = tokens(a), tokens(b)
    return len([w for w in ta if w in tb]) >= min(2, len(ta)) if ta else False


# ---------------------------------------------------------------- buscar
def get(url):
    for t in range(4):
        try:
            return json.loads(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60).read())
        except Exception as e:
            err = e
            time.sleep(2 + 3 * t)
    raise err


def api(lang, **p):
    return get(f'https://{lang}.wikipedia.org/w/api.php?' + urllib.parse.urlencode({**p, 'format': 'json'}))


def caixa(t, padrao=r'\{\{\s*(Infobox|Info/|Ficha|Infocaja)'):
    m = re.search(padrao, t, re.I)
    if not m:
        return None
    i = j = m.start()
    n = 0
    while j < len(t):
        if t.startswith('{{', j):
            n += 1; j += 2; continue
        if t.startswith('}}', j):
            n -= 1; j += 2
            if not n:
                break
            continue
        j += 1
    return t[i:j]


def campos(b):
    out = {}
    for m in re.finditer(r'\n\s*\|\s*([^=|\n]+?)\s*=\s*([\s\S]*?)(?=\n\s*\|\s*[^=|\n]+?\s*=|\n\}\}$|$)', b):
        out.setdefault(m.group(1).strip().lower(), re.sub(r'<ref[^>]*/>|<ref[\s\S]*?</ref>|<!--[\s\S]*?-->', '', m.group(2)).strip())
    return out


def link(v):
    m = re.search(r'\[\[([^\]|]+)(?:\|([^\]]+))?\]\]', v or '')
    if m:
        return m.group(1).strip(), (m.group(2) or m.group(1)).strip()
    return '', re.sub(r"\{\{[^}]*\}\}|<[^>]+>|'''?", '', v or '').strip()


def partido_no_ano(v, ano):
    itens = []
    for m in re.finditer(r'\[\[([^\]|]+)(?:\|([^\]]+))?\]\]([^\[\n]*)', v or ''):
        anos = [int(x) for x in re.findall(r'\b(1[89]\d\d|20\d\d)\b', m.group(3))]
        atual = re.search(r'present|atual|actualidad|presente|auj', m.group(3), re.I)
        itens.append((m.group(1), m.group(2) or m.group(1), anos[0] if anos else None, 9999 if atual else (anos[1] if len(anos) > 1 else None)))
    if not itens:
        return None
    ok = [i for i in itens if i[2] and i[2] <= ano and (i[3] is None or i[3] >= ano)]
    return (ok or [i for i in itens if not i[2]] or itens[-1:])[0]


def precisam():
    """candidatos (até 6 por eleição) cuja chave é o nome da pessoa"""
    out = {}
    for d in ELEICOES:
        base = os.path.join(DADOS, d)
        if not os.path.isdir(base):
            continue
        for f in sorted(os.listdir(base)):
            a = re.search(r'(1[89]\d\d|20\d\d)', f)
            if not a or not f.endswith('.json'):
                continue
            j = json.load(open(os.path.join(base, f), encoding='utf-8'))
            for c in (j.get('cands') or j.get('partidos') or [])[:6]:
                n = c.get('n') or ''
                if n and (parecido(c.get('k'), n) or parecido(c.get('s'), n)):
                    out.setdefault((d, int(a.group(1))), set()).add(n)
    return out


def buscar():
    manuais = {}
    if os.path.exists(TSV):
        for l in open(TSV, encoding='utf-8'):
            p = l.rstrip('\n').split('\t')
            if len(p) >= 6 and p[5] == 'manual':
                manuais[(p[0], p[1])] = p
    linhas = list(manuais.values())
    for (d, ano), nomes in sorted(precisam().items()):
        pais, adj, lang = ELEICOES[d]
        k = f'{d}|{ano}'
        nomes = [n for n in sorted(nomes) if (k, n) not in manuais]
        if not nomes:
            continue
        pares = []
        for t in (f'{ano} {adj} presidential election', f'{ano} {adj} general election'):
            q = api('en', action='query', prop='revisions', rvprop='content', rvslots='main', titles=t, redirects=1)
            pg = list(q['query']['pages'].values())[0]
            b = caixa(pg['revisions'][0]['slots']['main']['*'], r'\{\{\s*Infobox (legislative )?election') if 'revisions' in pg else None
            if b:
                c = campos(b)
                for i in range(1, 13):
                    cand = c.get(f'candidate{i}') or c.get(f'nominee{i}')
                    if cand:
                        pares.append((link(cand)[1], *link(c.get(f'party{i}') or c.get(f'alliance{i}'))))
                break
        for n in nomes:
            par = next((p for p in pares if parecido(n, p[0])), None)
            if par:
                linhas.append([k, n, par[1], par[2], '', 'eleição'])
                continue
            achou = None
            for lg in ('en', lang) if lang != 'en' else ('en',):
                q = api(lg, action='query', generator='search', gsrlimit=3, gsrsearch=f'{n} {NOMES_PAIS[pais]}' if lg == 'en' else n,
                        prop='revisions', rvprop='content', rvslots='main')
                for pg in sorted((q.get('query') or {}).get('pages', {}).values(), key=lambda x: x.get('index', 0)):
                    if not parecido(n, pg['title']):
                        continue
                    b = caixa(pg['revisions'][0]['slots']['main']['*'])
                    if not b:
                        continue
                    c = campos(b)
                    pp = partido_no_ano(c.get('party') or c.get('otherparty') or c.get('partido') or c.get('parti'), ano)
                    if pp:
                        achou = [k, n, (f'{lg}:' if lg != 'en' else '') + pp[0], pp[1], '', f'artigo:{pg["title"]}']
                        break
                if achou:
                    break
            if achou:
                linhas.append(achou)
            time.sleep(0.2)
    with open(TSV, 'w', encoding='utf-8') as f:
        f.write('# eleição\tcandidato\tartigo do partido\tsigla ou nome\tcoligação\tfonte (manual = corrigida à mão)\n')
        for l in sorted(linhas):
            f.write('\t'.join(l) + '\n')
    print(len(linhas), 'linhas em', TSV)


# ---------------------------------------------------------------- montar
def mapa_artigos(manifesto):
    mp = {}
    for nome in ('lista.txt', 'lista2.txt'):
        f = os.path.join(AQUI, nome)
        if not os.path.exists(f):
            continue
        for l in open(f, encoding='utf-8'):
            l = l.strip()
            if not l or l.startswith('#'):
                continue
            p, logo, art, chs, *_ = [x.strip() for x in l.split('|')]
            c = LISTA_PAIS.get(p)
            if not c:
                continue
            k = next((x for x in [logo] + chs.split(';') if x in manifesto.get(c, {}) or chave(x) in manifesto.get(c, {})), None)
            if k:
                a = art[3:] if re.match(r'^[a-z]{2}:', art) else art
                mp.setdefault(c, {})[a.lower()] = (k, logo)
    return mp


def montar():
    manifesto = json.load(open(os.path.join(RAIZ, 'public', 'logos', 'manifest.json'), encoding='utf-8'))
    artigos = mapa_artigos(manifesto)
    out, sem = {}, 0
    for l in open(TSV, encoding='utf-8'):
        if l.startswith('#') or not l.strip():
            continue
        k, nome, art, sigla, col, *_ = (l.rstrip('\n').split('\t') + [''] * 6)[:6]
        d, ano = k.split('|')
        pais = ELEICOES[d][0]
        # sem partido (independente): fica sem filiação
        if re.fullmatch(r'independ(ent|iente|ente)?( politician| candidate)?', (art or sigla).strip(), re.I):
            continue
        a = re.sub(r'^[a-z]{2}:', '', art or sigla).lower()
        dp, y = manifesto.get(pais, {}), int(ano)
        doArtigo = artigos.get(pais, {}).get(a) or artigos.get(pais, {}).get(re.sub(r'\s*\(.*\)$', '', a))
        # a chave do manifesto: a do artigo ou a sigla; ganha a que tem logo para o ano da eleição
        opcoes = [o for o in [doArtigo, (sigla, sigla) if sigla in dp else None, (chave(sigla), sigla) if chave(sigla) in dp else None] if o]
        cobre = lambda ls: any(e[0] <= y and (e[1] is None or y <= e[1]) for e in ls) or any((y < e[0] and e[0] - y <= 2) or (e[1] is not None and y > e[1] and y - e[1] <= 2) for e in ls)
        logo = next((o for o in opcoes if cobre(dp.get(o[0], []))), None)
        # a sigla no círculo: a da logo, a anotada ou o nome do partido (o slide encurta nomes longos)
        s = sigla.strip() if len(sigla.strip()) <= 10 or not logo else re.sub(r'\s+\d{4}$', '', logo[1]).strip()
        item = {'s': s}
        if logo:
            item['k'] = logo[0]
        else:
            sem += 1
        out.setdefault(pais, {}).setdefault(ano, {})[chave(nome)] = item
    with open(SAIDA, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    n = sum(len(v) for p in out.values() for v in p.values())
    print(f'{n} candidatos em {SAIDA} ({n - sem} com logo do partido, {sem} só com a sigla)')


if __name__ == '__main__':
    {'buscar': buscar, 'montar': montar}.get(sys.argv[1] if len(sys.argv) > 1 else '', lambda: print(__doc__))()
