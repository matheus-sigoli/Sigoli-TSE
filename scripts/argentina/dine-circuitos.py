#!/usr/bin/env python3
"""
Argentina: resultado provisório da DINE por mesa (datos.gob.ar, CKAN) somado por circuito eleitoral, só presidente
(cargo 1). Roda no GitHub Actions (ar-fontes.yml). Saída: data/ar-dine/{eleicao}.csv com
distrito_id;seccion_id;circuito_id;tipo;agrupacion;lista;votos;electores (tipo: POSITIVO, EN BLANCO, NULO...; electores só
na linha tipo=ELECTORES).
"""
import csv, io, json, os, sys, urllib.request, zipfile, collections
UA = {'User-Agent': 'SigoliTSE/1.0 (github.com/matheus-sigoli/Sigoli-TSE)'}
PACOTES = ['interior-resultados-provisionales-elecciones-2023', 'dine-resultados-provisionales-elecciones-2023',
           'interior-resultados-provisionales-elecciones-2019', 'dine-resultados-provisionales-elecciones-2019']
def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=600).read()
os.makedirs('data/ar-dine', exist_ok=True)
vistos = set()
for p in PACOTES:
    try: d = json.loads(get(f'https://datos.gob.ar/api/3/action/package_show?id={p}'))
    except Exception as e: print(p, 'erro', e); continue
    for r in d['result']['resources']:
        nome, url = r.get('name', ''), r.get('url', '')
        print(p, '|', nome, '|', url, flush=True)
        if url in vistos or not url.lower().endswith('.zip'): continue
        vistos.add(url)
        ano = '2023' if '2023' in p else '2019'
        tipo = 'paso' if 'PASO' in nome.upper() else '2t' if 'SEGUNDA' in nome.upper() else 'gen'
        slug = {('2023', 'gen'): '2023', ('2023', '2t'): '2023-2t', ('2023', 'paso'): '2023-paso', ('2019', 'gen'): '2019', ('2019', 'paso'): '2019-paso'}.get((ano, tipo))
        if not slug: continue
        try: z = zipfile.ZipFile(io.BytesIO(get(url)))
        except Exception as e: print('  falhou', e); continue
        arqs = [n for n in z.namelist() if n.lower().endswith('.csv')]
        print('  csv:', arqs, flush=True)
        for a in arqs:
            if 'ambito' in a.lower():
                open(f'data/ar-dine/{slug}-ambitos.csv', 'wb').write(z.read(a))
        soma = collections.Counter(); eleit = {}
        for a in arqs:
            with z.open(a) as f:
                rd = csv.DictReader(io.TextIOWrapper(f, encoding='utf-8-sig', errors='replace'))
                for row in rd:
                    if str(row.get('cargo_id', '')).strip() not in ('1', '1.0'): continue
                    chave = (row.get('distrito_id'), row.get('seccion_id'), row.get('circuito_id'))
                    tipo_v = row.get('votos_tipo', '')
                    ag = row.get('agrupacion_nombre', '') if tipo_v == 'POSITIVO' else ''
                    li = row.get('lista_nombre', '') if tipo_v == 'POSITIVO' and slug.endswith('paso') else ''
                    soma[chave + (tipo_v, ag, li)] += int(float(row.get('votos_cantidad') or 0))
                    eleit[chave + (row.get('mesa_id'),)] = int(float(row.get('mesa_electores') or 0))
        el = collections.Counter()
        for k, v in eleit.items(): el[k[:3]] += v
        with open(f'data/ar-dine/{slug}.csv', 'w', newline='') as f:
            w = csv.writer(f, delimiter=';')
            w.writerow(['distrito_id', 'seccion_id', 'circuito_id', 'tipo', 'agrupacion', 'lista', 'votos'])
            for k, v in sorted(soma.items()): w.writerow(list(k) + [v])
            for k, v in sorted(el.items()): w.writerow(list(k) + ['ELECTORES', '', '', v])
        print('  gravado', slug, len(soma), 'linhas', flush=True)
