#!/usr/bin/env python3
"""
EUA, presidente antes de 2008: baixa da Wikipedia em inglês, pela API (action=parse), as tabelas por condado das páginas
"{ano} United States presidential election in {estado}" e a tabela "Results by state" da página nacional de cada ano.
Guarda só as tabelas (wikitable), em data/eua-wiki/{ano}/{UF}.html e data/eua-wiki/{ano}/nacional.html.
Roda no GitHub Actions (eua-fontes.yml), porque daqui não se alcança a Wikipedia.
Uso: python3 scripts/eua/wiki-baixar.py [ano_ini] [ano_fim]
"""
import json, os, sys, time, urllib.parse, urllib.request
from bs4 import BeautifulSoup
ESTADOS = {'AL':'Alabama','AK':'Alaska','AZ':'Arizona','AR':'Arkansas','CA':'California','CO':'Colorado','CT':'Connecticut','DE':'Delaware',
 'DC':'the District of Columbia','FL':'Florida','GA':'Georgia','HI':'Hawaii','ID':'Idaho','IL':'Illinois','IN':'Indiana','IA':'Iowa','KS':'Kansas',
 'KY':'Kentucky','LA':'Louisiana','ME':'Maine','MD':'Maryland','MA':'Massachusetts','MI':'Michigan','MN':'Minnesota','MS':'Mississippi',
 'MO':'Missouri','MT':'Montana','NE':'Nebraska','NV':'Nevada','NH':'New Hampshire','NJ':'New Jersey','NM':'New Mexico','NY':'New York',
 'NC':'North Carolina','ND':'North Dakota','OH':'Ohio','OK':'Oklahoma','OR':'Oregon','PA':'Pennsylvania','RI':'Rhode Island',
 'SC':'South Carolina','SD':'South Dakota','TN':'Tennessee','TX':'Texas','UT':'Utah','VT':'Vermont','VA':'Virginia','WA':'Washington',
 'WV':'West Virginia','WI':'Wisconsin','WY':'Wyoming'}
UA = {'User-Agent': 'SigoliTSE/1.0 (https://github.com/matheus-sigoli/Sigoli-TSE; mapa eleitoral)'}
def pagina(titulo):
    q = urllib.parse.urlencode({'action': 'parse', 'page': titulo, 'prop': 'text', 'format': 'json', 'redirects': 1, 'formatversion': 2})
    for t in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request('https://en.wikipedia.org/w/api.php?' + q, headers=UA), timeout=60) as r:
                d = json.load(r)
            if 'error' in d: return None
            return d['parse']['text']
        except Exception as e:
            time.sleep(5 * (t + 1))
    return None
ini, fim = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (1789, 2004)
log = []
for ano in range(ini, fim + 1):
    if ano % 4 and ano != 1789: continue
    os.makedirs(f'data/eua-wiki/{ano}', exist_ok=True)
    html = pagina(f'{ano} United States presidential election')
    if html:
        s = BeautifulSoup(html, 'html.parser')
        t = [str(x) for x in s.select('table.wikitable')]
        open(f'data/eua-wiki/{ano}/nacional.html', 'w').write('\n'.join(t))
    for uf, nome in ESTADOS.items():
        html = pagina(f'{ano} United States presidential election in {nome}')
        time.sleep(0.3)
        if not html: log.append(f'{ano} {uf} sem página'); continue
        s = BeautifulSoup(html, 'html.parser')
        tabs = [x for x in s.select('table.wikitable')]
        # guarda todas as wikitables (a do resultado geral e a por condado), sem as de referência
        open(f'data/eua-wiki/{ano}/{uf}.html', 'w').write('\n'.join(str(x) for x in tabs))
        log.append(f'{ano} {uf} {len(tabs)} tabelas')
    print(ano, flush=True)
open(f'data/eua-wiki/log-{ini}-{fim}.txt', 'w').write('\n'.join(log))
