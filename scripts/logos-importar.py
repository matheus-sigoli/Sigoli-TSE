"""Logos dos partidos (ADR 0068): copia a pasta Logos do Matheus para public/logos/{código}/{partido}/ e gera
public/logos/manifest.json {código: {partido: [[de, até, arquivo], ...]}}.
Nomes aceitos (em qualquer subpasta do país): «1982-1992.png», «PMDB 1982-1992.png», «1980.png» (vale de 1980 em diante,
até a próxima). O partido é o nome antes dos anos ou, sem ele, a pasta onde está o arquivo.
Uso: python3 scripts/logos-importar.py CAMINHO_DA_PASTA_Logos"""
import os, sys, json, shutil, re
sys.path.insert(0, os.path.dirname(__file__))
from importlib import import_module
PAISES = import_module('logos-pastas').PAISES
pasta = import_module('logos-pastas').pasta
COD = {v: k for k, v in PAISES.items()}
COD.update({'Bolívia': 'bo', 'Colômbia': 'co', 'França': 'fr', 'Japão': 'jp', 'México': 'mx', 'Estados Unidos': 'us'})
NOME = re.compile(r'^(?P<p>.*?)[\s_-]*(?P<de>\d{4})(?:\s*[-–a]\s*(?P<ate>\d{4}))?\.(?P<ext>png|svg|webp|jpe?g)$', re.I)
ORIG = sys.argv[1]; DEST = 'public/logos'
man = {}
for pais in sorted(os.listdir(ORIG)):
    if pais not in COD: continue
    for raiz, _, arqs in os.walk(os.path.join(ORIG, pais)):
        for a in sorted(arqs):
            m = NOME.match(a)
            if not m: continue
            partido = pasta(m['p'].strip() or os.path.basename(raiz))
            de, ate = int(m['de']), int(m['ate']) if m['ate'] else None
            nome = f"{de}{f'-{ate}' if ate else ''}.{m['ext'].lower()}"
            os.makedirs(os.path.join(DEST, COD[pais], partido), exist_ok=True)
            shutil.copy2(os.path.join(raiz, a), os.path.join(DEST, COD[pais], partido, nome))
            man.setdefault(COD[pais], {}).setdefault(partido, []).append([de, ate, nome])
for p in man.values():
    for k in p: p[k].sort()
json.dump(man, open(os.path.join(DEST, 'manifest.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print({k: len(v) for k, v in man.items()})
