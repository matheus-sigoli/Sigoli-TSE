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
from PIL import Image, ImageDraw

COD = {'Brasil': 'br', 'Argentina': 'ar', 'Bolivia': 'bo', 'Chile': 'cl', 'Colombia': 'co', 'Costa Rica': 'cr', 'Alemanha': 'de',
       'Espanha': 'es', 'Franca': 'fr', 'Japao': 'jp', 'Mexico': 'mx', 'Peru': 'pe', 'Portugal': 'pt', 'Paraguai': 'py',
       'Reino Unido': 'uk', 'EUA': 'us', 'Uruguai': 'uy'}
COD.update({'Bolívia': 'bo', 'Colômbia': 'co', 'França': 'fr', 'Japão': 'jp', 'México': 'mx', 'Estados Unidos': 'us'})
ERAS = {'Republica Populista': (1945, 1965), 'República Populista': (1945, 1965), 'Republica Nova': (1966, None), 'República Nova': (1966, None)}
# siglas repetidas na mesma era: o número da pasta diz qual partido é
PASTA_ANOS = {('41. PSD', 'PSD'): (1987, 2003), ('PSD41', 'PSD41'): (1987, 2003), ('55. PSD', 'PSD'): (2011, None),
              ('26. PMB', 'PMB'): (1985, 1998), ('35. PMB e DEMOCRATA', 'PMB'): (2015, 2024)}
PER = re.compile(r'\s*\((?:(?P<ate1>até|ate)\s*(?P<a1>\d{4})|(?P<de>\d{4})(?:\s*(?:-|–|a)\s*(?P<ate>\d{4}|atual))?)\)\s*$', re.I)
ORIG = sys.argv[1]; DEST = 'public/logos'
ALIAS = json.load(open(os.path.join(os.path.dirname(__file__), 'logos', 'aliases.json'), encoding='utf-8'))

def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^A-Za-z0-9]+', '-', s).strip('-') or 'x'

def limpar(im):
    """Fundo branco em volta (logo sem transparência) vira transparente, por preenchimento a partir dos cantos, e as
    margens vazias saem: assim o contorno branco do slide segue o formato da logo (ADR 0073)."""
    im = im.convert('RGBA')
    im.thumbnail((512, 512), Image.LANCZOS)
    w, h = im.size; px = im.load()
    if im.getchannel('A').getextrema()[0] == 255:
        cantos = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]
        if all(min(px[c][:3]) >= 235 for c in cantos):
            for c in cantos:
                if px[c][3]: ImageDraw.floodfill(im, c, (255, 255, 255, 0), thresh=40)
    bb = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    return im.crop(bb) if bb else im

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
man = {}; usados = set(); origem = {}; daPasta = set()
# logos-auto (ADR 0078): as baixadas sozinhas da Wikipédia entram depois e só quando a pasta do Matheus não tem o partido
AUTO = os.path.join(os.path.dirname(__file__), '..', 'logos-auto')
for ORIG, auto in [(ORIG, False)] + ([(AUTO, True)] if os.path.isdir(AUTO) else []):
  for pais in sorted(os.listdir(ORIG)):
    if pais not in COD: continue
    cod = COD[pais]
    for raiz, _, arqs in os.walk(os.path.join(ORIG, pais)):
          rel = os.path.relpath(raiz, os.path.join(ORIG, pais)).split(os.sep)
          era = next((ERAS[p] for p in rel if p in ERAS), None)
          for a in sorted(arqs):
              if not re.search(r'\.(png|webp|jpe?g|gif)$', a, re.I): continue
              nome, de, ate = ler(a, era)
              if auto and (cod, nome) in daPasta: continue
              if not auto: daPasta.add((cod, nome))
              pasta = os.path.basename(raiz)
              if (pasta, nome) in PASTA_ANOS: de, ate = PASTA_ANOS[(pasta, nome)]
              chaves = ALIAS.get(pais, {}).get(nome) or [nome]
              arq = f'{slug(nome)}-{de or 0}-{ate or "x"}.webp'
              while (cod, arq) in usados: arq = arq.replace('.webp', '_.webp')
              usados.add((cod, arq))
              origem[f'{cod}/{arq}'] = os.path.relpath(os.path.join(raiz, a), ORIG)
              im = limpar(Image.open(os.path.join(raiz, a)))
              im.thumbnail((256, 256), Image.LANCZOS)
              os.makedirs(os.path.join(DEST, cod), exist_ok=True)
              im.save(os.path.join(DEST, cod, arq), 'WEBP', quality=88, method=4)
              mt = os.path.getmtime(os.path.join(raiz, a))
              for k in chaves:
                  k = re.sub(r'[<>:"/\\|?*]', '-', k).strip().rstrip('.')
                  # também em maiúsculas com os espaços juntados (ex.: coligações do TSE, ADR 0076)
                  for kk in dict.fromkeys([k, re.sub(r'\s+', ' ', k.upper()).strip()]):
                      man.setdefault(cod, {}).setdefault(kk, []).append([de, ate, arq, mt])
# sem anos primeiro: uma logo de período (mais específica) ganha dela no slide
for p in man.values():
    # sem anos primeiro; no mesmo período, o arquivo mais novo por último (é o que o slide usa)
    for k in p:
        p[k].sort(key=lambda e: (not (e[0] == 0 and e[1] is None), e[0], e[3]))
        p[k] = [e[:3] for e in p[k]]
json.dump(man, open(os.path.join(DEST, 'manifest.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
if os.environ.get('LOGOS_ORIGEM'): json.dump(origem, open(os.environ['LOGOS_ORIGEM'], 'w'), ensure_ascii=False)
print({k: len(v) for k, v in man.items()}, sum(len(x) for v in man.values() for x in v.values()), 'entradas')
