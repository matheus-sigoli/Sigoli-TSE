#!/usr/bin/env python3
"""
Chile: lê do relatório público Power BI da SERVEL (2ª votação presidencial de 2025) a tabela de locais de votação,
com nome, endereço e coordenadas (DimRegion: local_latitud/local_longitud), e grava out/locais-servel.json.
É a mesma consulta que o relatório faz para desenhar os locais; feita em páginas (janela de linhas do Power BI).
Roda no Actions (cl-servel.yml).
"""
import json, os, urllib.request

API = 'https://wabi-south-central-us-api.analysis.windows.net/public/reports/querydata?synchronous=true'
CHAVE = '40e33725-2652-4031-9729-b49e825ab239'  # parte "k" do link público do relatório
MODELO, DATASET, RELATORIO = 12160059, '35f42dc6-f892-4e75-82f1-a1cecb8aa3b4', 'b42d0f50-a28b-4d51-9cb6-51d991f824a3'
COLS = ['region_nombre', 'comuna_nombre', 'comuna_id', 'local_id', 'local_nombre', 'local_direccion', 'local_latitud', 'local_longitud']


def consulta(restart=None):
    q = {'Version': 2, 'From': [{'Name': 'd', 'Entity': 'DimRegion', 'Type': 0}],
         'Select': [{'Column': {'Expression': {'SourceRef': {'Source': 'd'}}, 'Property': c}, 'Name': f'DimRegion.{c}'} for c in COLS]}
    janela = {'Count': 30000}
    if restart:
        janela['RestartTokens'] = restart
    cmd = {'SemanticQueryDataShapeCommand': {'Query': q, 'Binding': {
        'Primary': {'Groupings': [{'Projections': list(range(len(COLS)))}]},
        'DataReduction': {'DataVolume': 4, 'Primary': {'Window': janela}}, 'Version': 1}, 'ExecutionMetricsKind': 1}}
    corpo = {'version': '1.0.0', 'queries': [{'Query': {'Commands': [cmd]}, 'QueryId': '',
             'ApplicationContext': {'DatasetId': DATASET, 'Sources': [{'ReportId': RELATORIO}]}}], 'cancelQueries': [], 'modelId': MODELO}
    req = urllib.request.Request(API, data=json.dumps(corpo).encode(), headers={
        'Content-Type': 'application/json', 'X-PowerBI-ResourceKey': CHAVE, 'User-Agent': 'SigoliTSE/1.0 (https://github.com/matheus-sigoli/Sigoli-TSE)'})
    return json.load(urllib.request.urlopen(req, timeout=300))


def linhas(r):
    """Descompacta o formato DSR do Power BI (valores repetidos por bitmask R, dicionários ValueDicts)."""
    ds = r['results'][0]['result']['data']['dsr']['DS'][0]
    dic = ds.get('ValueDicts', {})
    ph = ds['PH'][0]['DM0']
    esquema = None
    ant = [None] * len(COLS)
    out = []
    for row in ph:
        if 'S' in row:
            esquema = row['S']
        cs = row.get('C', [])
        rep = row.get('R', 0)
        nul = row.get('Ø', 0)
        vals, k = [], 0
        for i, s in enumerate(esquema):
            if rep >> i & 1:
                v = ant[i]
            elif nul >> i & 1:
                v = None
            else:
                v = cs[k]; k += 1
                if 'DN' in s and isinstance(v, int):
                    v = dic[s['DN']][v]
            vals.append(v)
        ant = vals
        out.append(dict(zip(COLS, vals)))
    return out, ds.get('RT'), ds.get('IC')


os.makedirs('out', exist_ok=True)
todas, rt = [], None
while True:
    r = consulta(rt)
    ls, rt, ic = linhas(r)
    todas += ls
    print(len(todas), 'linhas; continua' if ic is False and rt else '')
    if not rt or ic is not False:
        break
json.dump(todas, open('out/locais-servel.json', 'w'), ensure_ascii=False)
print(json.dumps(todas[:3], ensure_ascii=False))
