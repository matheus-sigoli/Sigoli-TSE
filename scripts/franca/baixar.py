#!/usr/bin/env python3
"""
França (ADR 0046): baixa no GitHub Actions (fr-fontes.yml) o que o site precisa da eleição presidencial e grava em fr/:
- "Données des élections agrégées" (data.gouv.fr, a partir dos arquivos do Ministère de l'Intérieur): só as linhas das
  presidenciais (id_election com "_pres_"), por bureau de vote → pres-geral.csv e pres-candidatos.csv;
- a tabela que liga o id do bureau ao do Répertoire électoral unique (table-bv-reu.csv);
- "Proposition de contours des bureaux de vote" (Etalab, a partir do REU) e os contornos das comunas, das comunas
  associadas e delegadas (as antigas comunas que se juntaram em "communes nouvelles") e dos departamentos (Etalab,
  contours-administratifs). Com SO_DELEGUEES=1, só as comunas associadas e delegadas (ramo fr-deleguees).
"""
import csv, gzip, io, json, os, sys, urllib.request
UA = {'User-Agent': 'SigoliTSE/1.0 (github.com/matheus-sigoli/Sigoli-TSE)'}
def abrir(url, t=900):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=t)
def baixar(url, dest):
    with abrir(url) as r, open(dest, 'wb') as f:
        while True:
            b = r.read(1 << 20)
            if not b: break
            f.write(b)
    print('ok', dest, os.path.getsize(dest), flush=True)
os.makedirs('fr', exist_ok=True)
SO_DELEGUEES = os.environ.get('SO_DELEGUEES')
csv.field_size_limit(10**8)
def recursos(ds):
    d = json.load(abrir(f'https://www.data.gouv.fr/api/1/datasets/{ds}/'))
    for r in d['resources']:
        print(' ', ds, '|', r['title'], '|', r.get('format'), '|', r.get('filesize'), '|', r['url'], flush=True)
    return d['resources']
# 1) resultados por bureau, só presidenciais
for r in ([] if SO_DELEGUEES else recursos('donnees-des-elections-agregees')):
    t = r['title'].lower(); url = r['url']
    if not url.endswith('.csv'): continue
    nome = 'pres-geral.csv' if 'general' in t or 'généraux' in t or 'general' in url else 'pres-candidatos.csv' if 'candidat' in t or 'candidat' in url else 'table-bv-reu.csv' if 'reu' in t or 'reu' in url else None
    if not nome: continue
    if nome == 'table-bv-reu.csv':
        baixar(url, f'fr/{nome}'); continue
    n = 0
    with abrir(url, 3600) as resp, open(f'fr/{nome}', 'w', newline='') as out:
        rd = csv.reader(io.TextIOWrapper(resp, encoding='utf-8', errors='replace'), delimiter=';')
        cab = next(rd)
        if len(cab) == 1:  # separador vírgula
            cab = cab[0].split(',')
        print(nome, cab, flush=True)
        w = csv.writer(out, delimiter=';'); w.writerow(cab)
        ie = [i for i, c in enumerate(cab) if c.strip().lower() == 'id_election'][0]
        for row in rd:
            if len(row) == 1: row = next(csv.reader([row[0]]))
            if '_pres_' in row[ie]: w.writerow(row); n += 1
    print(nome, n, 'linhas', flush=True)
# 2) contornos dos bureaux (Etalab)
for r in ([] if SO_DELEGUEES else recursos('649db7717013c57353de997a')):
    if r.get('format', '').lower() in ('geojson', 'json', 'zip', 'gpkg') or r['url'].endswith(('.geojson', '.gz', '.zip')):
        dest = 'fr/contours-bv-' + r['url'].rsplit('/', 1)[-1]
        try: baixar(r['url'], dest)
        except Exception as e: print('falhou', r['url'], e)
# 3) comunas e departamentos (Etalab, contours-administratifs)
for ano in ('2024', '2023', '2022'):
    try:
        for nivel in (('communes-associees-deleguees-50m',) if SO_DELEGUEES else ('communes-50m', 'departements-50m', 'communes-associees-deleguees-50m')):
            baixar(f'https://etalab-datasets.geo.data.gouv.fr/contours-administratifs/{ano}/geojson/{nivel}.geojson.gz', f'fr/{nivel}-{ano}.geojson.gz')
        break
    except Exception as e: print('sem', ano, e)
