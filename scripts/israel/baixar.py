#!/usr/bin/env python3
"""
Israel: baixa as fontes públicas das eleições para o Knesset (roda no GitHub Actions: o container não alcança esses sites).
- data.gov.il (CKAN): conjuntos da Comissão Central de Eleições com resultado por localidade/urna e malhas de autoridades
  locais; grava a lista de conjuntos encontrados e os arquivos CSV/XLSX/ZIP deles.
- gov.il: a página de histórico da Comissão (election-committee-history), como HTML e pela API de conteúdo.
Saída em data/il/. Sem User-Agent falso.
Uso: python3 scripts/israel/baixar.py
"""
import json, os, re, sys, time, urllib.parse, urllib.request

OUT = 'data/il'
os.makedirs(OUT, exist_ok=True)
log = open(f'{OUT}/_log.txt', 'a', encoding='utf8')


def baixar(url, dest=None, limite=150 * 2**20):
    try:
        with urllib.request.urlopen(urllib.request.Request(url), timeout=180) as r:
            b = r.read(limite + 1)
        if len(b) > limite: raise ValueError('grande demais')
        if dest:
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            open(dest, 'wb').write(b)
        print('ok', len(b), url, file=log, flush=True)
        return b
    except Exception as e:
        print('FALHOU', url, e, file=log, flush=True)
        return None


def ckan(acao, **kw):
    b = baixar('https://data.gov.il/api/3/action/' + acao + '?' + urllib.parse.urlencode(kw))
    return json.loads(b)['result'] if b else None


# 1) data.gov.il
pacotes = {}
for q in ['בחירות', 'כנסת', 'ועדת הבחירות', 'elections', 'knesset', 'גבולות שיפוט', 'רשויות מקומיות', 'יישובים', 'מחוזות', 'נפות']:
    r = ckan('package_search', q=q, rows=200)
    for p in (r or {}).get('results', []):
        pacotes[p['name']] = p
    time.sleep(1)
json.dump(pacotes, open(f'{OUT}/_ckan.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
quer = re.compile(r'בחירות|כנסת|knesset|election|גבול|רשוי|יישוב|ישוב|מחוז|נפה|נפות|municipal|localit|boundar', re.I)
for nome, p in pacotes.items():
    if not quer.search(p.get('title', '') + ' ' + nome + ' ' + p.get('notes', '')[:300]): continue
    for res in p.get('resources', []):
        fmt = (res.get('format') or '').lower(); url = res.get('url') or ''
        if fmt not in ('csv', 'xlsx', 'xls', 'zip', 'json', 'geojson', 'shp', 'kml') and not re.search(r'\.(csv|xlsx?|zip|geojson|json)$', url, re.I): continue
        arq = re.sub(r'[^\w.\-]', '_', os.path.basename(urllib.parse.urlparse(url).path)) or res['id']
        baixar(url, f'{OUT}/ckan/{nome}/{arq}')
        time.sleep(0.5)

# 2) gov.il: página de histórico
baixar('https://www.gov.il/en/pages/election-committee-history', f'{OUT}/gov/election-committee-history.en.html')
baixar('https://www.gov.il/he/pages/election-committee-history', f'{OUT}/gov/election-committee-history.he.html')
for cult in ('en', 'he'):
    baixar(f'https://www.gov.il/ContentPageWebApi/api/content-pages/election-committee-history?culture={cult}', f'{OUT}/gov/election-committee-history.{cult}.json')
print('fim', file=log)
