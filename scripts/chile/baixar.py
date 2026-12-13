#!/usr/bin/env python3
"""Baixa as fontes do Chile (ADR 0036) num runner do GitHub (a máquina de trabalho não alcança a SERVEL).

- 1989–2009: sitio histórico da SERVEL (historial.servel.cl), páginas estáticas: candidatos por comuna
  (paginas/{ano}/{eleição}/comunas/candidatos/total/{código}.htm) e, por circunscrição senatorial (201–219),
  votos válidos, nulos e brancos (vcomuna) e mesas e inscritos (mcomuna) de cada comuna.
- 2013–2025: arquivos por mesa que a SERVEL publica para o Power BI (recursos-powerbi.s3.us-east-1.amazonaws.com).
Uso: python3 baixar.py PASTA_SAIDA
"""
import concurrent.futures as cf
import json
import os
import re
import sys
import time
import urllib.request

SAIDA = sys.argv[1]
H = 'https://historial.servel.cl/SitioHistorico'
S3 = 'https://recursos-powerbi.s3.us-east-1.amazonaws.com/download'
HIST = ['1989/presidencial1v', '1993/presidencial1v', '1999/presidencial1v', '1999/presidencial2v',
        '2005/presidencial1v', '2005/presidencial2v', '2009/presidencial1v', '2009/presidencial2v']
MESA = ['2013/2013_11_Presidencial_DatosEleccion.rar', '2013/2013_12_Presidencial_2V_DatosEleccion.rar',
        '2017/2017_11_Presidencial_Datos_Eleccion.rar', '2017/2017_12_Presidencial_2V_Datos_Eleccion.rar',
        '2021/2021_11_Presidencial_1V_Datos_Eleccion.rar', '2021/2021_12_Presidencial_2V_Datos_Eleccion.rar',
        '2025/2025_11_Presidencial_1V_Datos_Eleccion_v2.zip', '2025/2025_12_Presidencial_2V_Datos_Eleccion_v2.zip']
UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36'}
rel = []


def baixar(url, dest, tentativas=4):
    for t in range(tentativas):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300) as r:
                dados = r.read()
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            open(dest, 'wb').write(dados)
            return 200, len(dados)
        except urllib.error.HTTPError as e:
            if e.code == 404: return 404, 0
            time.sleep(2 + 3 * t)
        except Exception:
            time.sleep(2 + 3 * t)
    return 0, 0


# códigos das comunas (os mesmos em todos os anos do sitio histórico)
codigos = {}
for r in range(1, 16):
    d = os.path.join(SAIDA, 'historico', 'g', f'g-region{r}.htm')
    st, _ = baixar(f'{H}/g-region{r}.htm', d)
    if st != 200: continue
    txt = open(d, encoding='latin-1').read()
    for cod, nome in re.findall(r"Consulta\([\"'+]*(\d{4})[\"'+]*\)[^>]*>([^<]+)<", txt):
        codigos[cod] = nome.replace('&nbsp;', ' ').strip()
json.dump(codigos, open(os.path.join(SAIDA, 'historico', 'comunas.json'), 'w'), ensure_ascii=False, indent=0)
print(len(codigos), 'comunas')

tarefas = []
for e in HIST:
    base = os.path.join(SAIDA, 'historico', e.replace('/', '_'))
    for cod in codigos:
        tarefas.append((f'{H}/paginas/{e}/comunas/candidatos/total/{cod}.htm', os.path.join(base, 'c', f'{cod}.htm')))
    for z in range(201, 220):
        tarefas.append((f'{H}/paginas/{e}/circunscripciones/total/vcomuna{z}.htm', os.path.join(base, f'vcomuna{z}.htm')))
        tarefas.append((f'{H}/paginas/{e}/circunscripciones/mcomuna{z}.htm', os.path.join(base, f'mcomuna{z}.htm')))
    tarefas.append((f'{H}/paginas/{e}/pais/candidatos/total/1.htm', os.path.join(base, 'pais.htm')))
with cf.ThreadPoolExecutor(12) as ex:
    for (u, d), (st, n) in zip(tarefas, ex.map(lambda t: baixar(*t), tarefas)):
        rel.append(f'{st} {d[len(SAIDA) + 1:]} {n}')
# malhas: geoBoundaries (comunas do Chile e distritos do Peru)
for pais in ('CHL', 'PER'):
    u = f'https://github.com/wmgeolab/geoBoundaries/raw/main/releaseData/gbOpen/{pais}/ADM3/geoBoundaries-{pais}-ADM3-all.zip'
    st, n = baixar(u, os.path.join(SAIDA, 'malha', f'{pais}-ADM3.zip'))
    rel.append(f'{st} malha/{pais}-ADM3.zip {n}')
for m in MESA:
    st, n = baixar(f'{S3}/{m}', os.path.join(SAIDA, 'mesa', os.path.basename(m)))
    rel.append(f'{st} mesa/{os.path.basename(m)} {n}')
open(os.path.join(SAIDA, 'relatorio.txt'), 'w').write('\n'.join(rel) + '\n')
print(sum(1 for x in rel if x.startswith('200')), 'de', len(rel))
