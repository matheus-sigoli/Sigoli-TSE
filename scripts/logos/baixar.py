"""Logos dos partidos (ADR 0068): para cada linha de scripts/logos/lista.txt, a logo do partido pela Wikidata (P154, com os
períodos de uso quando houver) ou, sem ela, pela caixa de informações do artigo na Wikipédia em inglês. Grava em ./out/Logos
como o Matheus organiza: uma logo → «País/NOME.ext»; várias → «País/NOME/NOME (de-até).ext». Também out/aliases.json."""
import json, os, re, sys, time, urllib.parse, urllib.request
sys.path.insert(0, os.path.dirname(__file__))
from wiki import campos
UA = 'SigoliTSE/1.0 (https://github.com/matheus-sigoli/Sigoli-TSE)'
def get(url, binario=False):
    for t in range(4):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60)
            b = r.read(); return (b, r.headers.get('Content-Type', '')) if binario else json.loads(b)
        except Exception as e:
            err = e; time.sleep(2 + 3 * t)
    raise err
def api(base, **p):
    return get(base + '?' + urllib.parse.urlencode({**p, 'format': 'json'}))
def ano(q):
    v = (q or [{}])[0].get('datavalue', {}).get('value', {}).get('time')
    return int(v[1:5]) if v else None
saida = 'out/Logos'; aliases = {}; log = []
LISTA = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), 'lista.txt')
def baixar_arq(arq, lang):
    q = urllib.parse.quote(arq.replace(' ', '_'))
    for base in (f'https://{lang}.wikipedia.org', 'https://commons.wikimedia.org', 'https://en.wikipedia.org'):
        for suf in ('?width=600', ''):
            try: return get(f'{base}/wiki/Special:FilePath/{q}{suf}', binario=True)
            except Exception as e: err = e
    raise err
for linha in open(LISTA, encoding='utf-8'):
    linha = linha.strip()
    if not linha or linha.startswith('#'): continue
    pais, nome, artigo, chaves, *per = [x.strip() for x in linha.split('|')]
    per = per[0] if per else ''
    aliases.setdefault(pais, {})[nome] = chaves.split(';')
    try:
        lang = 'en'
        if re.match(r'^[a-z]{2}:', artigo): lang, artigo = artigo[:2], artigo[3:]
        q = api(f'https://{lang}.wikipedia.org/w/api.php', action='query', prop='pageprops|revisions', rvprop='content', rvslots='main', titles=artigo, redirects=1)
        pg = list(q['query']['pages'].values())[0]
        if 'missing' in pg: log.append(f'{pais}|{nome}: artigo não existe ({artigo})'); continue
        qid = pg.get('pageprops', {}).get('wikibase_item')
        logos = []
        if qid:
            c = api('https://www.wikidata.org/w/api.php', action='wbgetclaims', entity=qid, property='P154').get('claims', {}).get('P154', [])
            c = [x for x in c if x.get('rank') != 'deprecated' and x['mainsnak'].get('datavalue')]
            pref = [x for x in c if x.get('rank') == 'preferred']
            for x in c:
                qq = x.get('qualifiers', {})
                logos.append((x['mainsnak']['datavalue']['value'], ano(qq.get('P580')), ano(qq.get('P582')), x in pref))
        if not logos:
            t = pg['revisions'][0]['slots']['main']['*']; cp = campos(t)
            f = (cp.get('logo') or '').strip()
            if not f:
                m = re.search(r'\|\s*(?:logo|logotipo|imagen|image|ロゴ|画像)\s*=\s*([^|\n}]+)', t)
                f = m.group(1).strip() if m else ''
            f = re.sub(r'^(File|Image|Ficheiro|Archivo):', '', f).split('|')[0].strip()
            if f: logos.append((f, None, None, True))
        if not logos: log.append(f'{pais}|{nome}: sem logo ({artigo})'); continue
        # várias sem períodos: fica só a preferida (ou a primeira)
        com = [l for l in logos if l[1] or l[2]]
        if len(logos) > 1 and len(com) < len(logos):
            logos = com if len(com) >= 2 else [next((l for l in logos if l[3]), logos[0])]
        if per:
            de, ate = per.split('-'); logos = [(logos[-1][0], int(de), int(ate))] if len(logos) == 1 or not com else [(l[0], l[1], l[2]) for l in logos]
        else:
            logos = [(l[0], l[1], l[2]) for l in logos]
        logos.sort(key=lambda l: l[1] or 0)
        varias = len(logos) > 1
        for arq, de, ate in logos:
            b, ct = baixar_arq(arq, lang)
            ext = 'png' if 'png' in ct else 'jpg' if 'jpeg' in ct else 'svg' if 'svg' in ct else 'webp' if 'webp' in ct else 'gif' if 'gif' in ct else 'png'
            p = (f"({de}-{ate or 'ATUAL'})" if de else f"(até {ate})") if (de or ate) else ''
            if per and not varias: p = f'({per.replace("-2099", "-ATUAL")})'
            nomearq = f"{nome} {p}".strip() + '.' + ext
            pasta = os.path.join(saida, pais, nome) if varias else os.path.join(saida, pais)
            os.makedirs(pasta, exist_ok=True)
            open(os.path.join(pasta, nomearq.replace('/', '-')), 'wb').write(b)
            log.append(f'{pais}|{nome}: {arq} {p} {len(b)}')
        time.sleep(0.4)
    except Exception as e:
        log.append(f'{pais}|{nome}: ERRO {e}')
json.dump(aliases, open('out/aliases.json', 'w'), ensure_ascii=False, indent=1)
open('out/log.txt', 'w').write('\n'.join(log) + '\n'); print('\n'.join(log))
