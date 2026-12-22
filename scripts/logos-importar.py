"""Logos dos partidos (ADR 0068): copia a pasta Logos do Matheus (País/Partido/ANO.ext) para public/logos/{código}/{partido}/
e gera public/logos/manifest.json {código: {partido: ["1980.png", "2003.svg"]}}.
Uso: python3 scripts/logos-importar.py CAMINHO_DA_PASTA_Logos"""
import os, sys, json, shutil, re
sys.path.insert(0, os.path.dirname(__file__))
from importlib import import_module
PAISES = import_module('logos-pastas').PAISES
COD = {v: k for k, v in PAISES.items()}
ORIG = sys.argv[1]; DEST = 'public/logos'
man = {}
for pais in sorted(os.listdir(ORIG)):
    if pais not in COD: continue
    for partido in sorted(os.listdir(os.path.join(ORIG, pais))):
        dirp = os.path.join(ORIG, pais, partido)
        arqs = sorted(a for a in os.listdir(dirp) if re.match(r'^\d{4}\.(png|svg|webp|jpe?g)$', a, re.I))
        if not arqs: continue
        os.makedirs(os.path.join(DEST, COD[pais], partido), exist_ok=True)
        for a in arqs: shutil.copy2(os.path.join(dirp, a), os.path.join(DEST, COD[pais], partido, a.lower()))
        man.setdefault(COD[pais], {})[partido] = [a.lower() for a in arqs]
json.dump(man, open(os.path.join(DEST, 'manifest.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print({k: len(v) for k, v in man.items()})
