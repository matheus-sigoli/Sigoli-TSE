"""Logos dos partidos (ADR 0068, 0071, 0072): lê a pasta «Cores e logos/Logos» do Matheus e gera public/logos/{código}/*.webp
e public/logos/manifest.json {código: {chave do site: [[de, até, arquivo], ...]}}.

Como a pasta é organizada (convenção do Matheus):
  • uma logo só → «País/SIGLA.ext» (vale sempre);
  • várias → «País/SIGLA/SIGLA (de-até).ext»; também «(1994)» (só esse ano), «(até 2022)», «(2024-ATUAL)», «(1989 a 2000)»;
  • prefixos de número são ignorados («14 PTB.png», «70. AVANTE.webp»);
  • Brasil: «Republica Populista» vale de 1945 a 1965 e «Republica Nova» de 1966 em diante, quando o nome não traz anos.
O nome do arquivo (sem anos) vira a chave do site por scripts/logos/aliases.json (País → nome → [chaves]); sem entrada lá,
a chave é o próprio nome. As imagens são reduzidas a 256 px e gravadas em WebP.
Uso: python3 scripts/logos-importar.py CAMINHO_DA_PASTA_Logos"""
import os, sys, json, re, shutil, unicodedata
from PIL import Image

COD = {'Brasil': 'br', 'Argentina': 'ar', 'Bolivia': 'bo', 'Chile': 'cl', 'Colombia': 'co', 'Costa Rica': 'cr', 'Alemanha': 'de',
       'Espanha': 'es', 'Franca': 'fr', 'Japao': 'jp', 'Mexico': 'mx', 'Peru': 'pe', 'Portugal': 'pt', 'Paraguai': 'py',
       'Reino Unido': 'uk', 'EUA': 'us', 'Uruguai': 'uy'}
COD.update({'Bolívia': 'bo', 'Colômbia': 'co', 'França': 'fr', 'Japão': 'jp', 'México': 'mx', 'Estados Unidos': 'us'})
ERAS = {'Republica Populista': (1945, 1965), 'República Populista': (1945, 1965), 'Republica Nova': (1966, None), 'República Nova': (1966, None)}
# siglas repetidas na mesma era: o número da pasta diz qual partido é
PASTA_ANOS = {('41. PSD', 'PSD'): (1987, 2003), ('55. PSD', 'PSD'): (2011, None),
              ('26. PMB', 'PMB'): (1985, 1998), ('35. PMB e DEMOCRATA', 'PMB'): (2015, 2024)}
PER = re.compile(r'\s*\((?:(?P<ate1>até|ate)\s*(?P<a1>\d{4})|(?P<de>\d{4})(?:\s*(?:-|–|a)\s*(?P<ate>\d{4}|atual))?)\)\s*$', re.I)
ORIG = sys.argv[1]; DEST = 'public/logos'
ALIAS = json.load(open(os.path.join(os.path.dirname(__file__), 'logos', 'aliases.json'), encoding='utf-8'))

def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^A-Za-z0-9]+', '-', s).strip('-') or 'x'

def ler(nome, era):
    base = os.path.splitext(nome)[0].strip()
    m = PER.search(base)
    de = ate = None
    if m:
        base = base[:m.start()].strip()
        if m['a1']: ate = int(m['a1'])
        else:
            de = int(m['de'])
            ate = None if (m['ate'] or '').lower() == 'atual' else int(m['ate']) if m['ate'] else de
    base = re.sub(r'^\d+\.?\s+', '', base).strip()
    if era:
        if de is None: de = era[0]
        if ate is None and not m: ate = era[1]
    return base, de or 0, ate

if os.path.isdir(DEST): shutil.rmtree(DEST)
man = {}; usados = set()
for pais in sorted(os.listdir(ORIG)):
    if pais not in COD: continue
    cod = COD[pais]
    for raiz, _, arqs in os.walk(os.path.join(ORIG, pais)):
        rel = os.path.relpath(raiz, os.path.join(ORIG, pais)).split(os.sep)
        era = next((ERAS[p] for p in rel if p in ERAS), None)
        for a in sorted(arqs):
            if not re.search(r'\.(png|webp|jpe?g|gif)$', a, re.I): continue
            nome, de, ate = ler(a, era)
            pasta = os.path.basename(raiz)
            if (pasta, nome) in PASTA_ANOS: de, ate = PASTA_ANOS[(pasta, nome)]
            chaves = ALIAS.get(pais, {}).get(nome) or [nome]
            arq = f'{slug(nome)}-{de or 0}-{ate or "x"}.webp'
            while (cod, arq) in usados: arq = arq.replace('.webp', '_.webp')
            usados.add((cod, arq))
            im = Image.open(os.path.join(raiz, a))
            im = im.convert('RGBA') if im.mode in ('P', 'LA', 'RGBA', 'PA') or 'transparency' in im.info else im.convert('RGB')
            im.thumbnail((256, 256), Image.LANCZOS)
            os.makedirs(os.path.join(DEST, cod), exist_ok=True)
            im.save(os.path.join(DEST, cod, arq), 'WEBP', quality=88, method=6)
            for k in chaves:
                k = re.sub(r'[<>:"/\\|?*]', '-', k).strip().rstrip('.')
                man.setdefault(cod, {}).setdefault(k, []).append([de, ate, arq])
# sem anos primeiro: uma logo de período (mais específica) ganha dela no slide
for p in man.values():
    for k in p: p[k].sort(key=lambda e: (not (e[0] == 0 and e[1] is None), e[0]))
json.dump(man, open(os.path.join(DEST, 'manifest.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print({k: len(v) for k, v in man.items()}, sum(len(x) for v in man.values() for x in v.values()), 'entradas')
