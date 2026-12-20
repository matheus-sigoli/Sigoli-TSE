#!/usr/bin/env python3
"""Colômbia: coordenadas dos puestos de votação da DIVIPOLE 2026 da Registraduría (PDF «Divipole definitiva Elecciones
Congreso 2026 GEO», colunas Latitud/Longitud). Uso: python3 divipole-geo.py TEXTO.txt (pdftotext -layout) SAIDA.json
Saída: {código dd+mmm+zz+pp: [lon, lat]}. Um puesto pode ter as coordenadas numa das linhas seguintes (nome quebrado)."""
import json, re, sys

linhas = open(sys.argv[1], encoding='utf8').read().split('\n')
cod_re = re.compile(r'^\s*(\d{2})\s+(\d{3})\s+(\d{2})\s+([0-9A-Z]{2})\s')
num_re = re.compile(r'(?<![\d#-])(-?\d{1,2}\.\d{3,})(?!\d)')
pts, blocos, atual = {}, [], None
for l in linhas:
    m = cod_re.match(l)
    if m:
        atual = [''.join(m.groups()), [l[m.end():]]]
        blocos.append(atual)
    elif atual:
        atual[1].append(l)
for cod, ls in blocos:
    for l in ls[:4]:
        ns = [float(x) for x in num_re.findall(l)]
        par = [(a, b) for a, b in zip(ns, ns[1:]) if -5 <= a <= 14 and -82 <= b <= -66]
        if par:
            pts[cod] = [round(par[0][1], 6), round(par[0][0], 6)]
            break
json.dump(pts, open(sys.argv[2], 'w'), separators=(',', ':'))
print(len(blocos), 'puestos,', len(pts), 'com coordenadas')
