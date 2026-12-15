#!/usr/bin/env python3
"""
Eleições antigas dos outros países (ADR 0040): baixa da Wikipedia (es/pt), pela API action=parse, as tabelas (wikitable)
das páginas de cada eleição e grava em data/paises-wiki/{pais}/{ano}-{n}.html (n = qual título da lista achou a página).
Roda no GitHub Actions (paises-fontes.yml), porque daqui não se alcança a Wikipedia.
"""
import json, os, sys, time, urllib.parse, urllib.request
from bs4 import BeautifulSoup
UA = {'User-Agent': 'SigoliTSE/1.0 (https://github.com/matheus-sigoli/Sigoli-TSE; mapa eleitoral)'}
PAGINAS = {
    'ar': ('es', range(1854, 2024), ['Elecciones presidenciales de Argentina de {a}']),
    'pe': ('es', range(1850, 2027), ['Elecciones generales de Perú de {a}', 'Elecciones presidenciales de Perú de {a}']),
    'cl': ('es', range(1830, 1989), ['Elección presidencial de Chile de {a}']),
    'mx': ('es', range(1917, 1995), ['Elecciones federales de México de {a}', 'Elecciones presidenciales de México de {a}']),
    'es': ('es', [1989, 1993], ['Elecciones generales de España de {a}']),
    'uy': ('es', range(1900, 2025), ['Elecciones generales de Uruguay de {a}', 'Elecciones presidenciales de Uruguay de {a}', 'Balotaje en Uruguay de {a}', 'Segunda vuelta electoral de Uruguay de {a}']),
}
def pagina(lang, titulo):
    q = urllib.parse.urlencode({'action': 'parse', 'page': titulo, 'prop': 'text', 'format': 'json', 'redirects': 1, 'formatversion': 2})
    for t in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(f'https://{lang}.wikipedia.org/w/api.php?' + q, headers=UA), timeout=60) as r:
                d = json.load(r)
            if 'error' in d: return None, None
            return d['parse']['title'], d['parse']['text']
        except Exception:
            time.sleep(5 * (t + 1))
    return None, None
pais = sys.argv[1]
lang, anos, titulos = PAGINAS[pais]
os.makedirs(f'data/paises-wiki/{pais}', exist_ok=True)
log = []
for a in anos:
    for n, t in enumerate(titulos):
        titulo, html = pagina(lang, t.format(a=a))
        time.sleep(0.2)
        if not html: continue
        if str(a) not in titulo: continue  # redirecionou para outra eleição
        s = BeautifulSoup(html, 'html.parser')
        tabs = s.select('table.wikitable') + s.select('table.infobox')
        open(f'data/paises-wiki/{pais}/{a}-{n}.html', 'w').write(f'<!-- {titulo} -->\n' + '\n'.join(str(x) for x in tabs))
        log.append(f'{a} {n} {titulo} {len(tabs)} tabelas')
    print(a, flush=True)
open(f'data/paises-wiki/{pais}/log.txt', 'w').write('\n'.join(log))
