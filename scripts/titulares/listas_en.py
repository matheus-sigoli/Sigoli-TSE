"""Lê as listas de governadores da Wikipédia em inglês (HTML da API) em mandatos {ini, fim, nome, partido, interino}."""
import re
from bs4 import BeautifulSoup
MESES = {}
for lista in (['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'],
              ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'],
              ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
              ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
              ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']):
    for i, m in enumerate(lista): MESES.setdefault(m, i + 1)
MESES['setiembre'] = 9; MESES['jänner'] = 1
for m, i in list(MESES.items()):  # abreviados: «1. Jan. 2007», «3 Apr 2014», «sept.»
    for k in (m[:3], m[:4]): MESES.setdefault(k, i)
ISO = re.compile(r'\b(1[89]\d\d|20\d\d)-(\d\d)-(\d\d)\b')
_M = '|'.join(sorted(MESES, key=len, reverse=True))
DMY = re.compile(r'\b(\d{1,2})(?:º|er|°)?\.?\s+(?:de\s+)?(' + _M + r')\.?\s*,?\s+(?:de\s+)?(1[89]\d\d|20\d\d)\b', re.I)
PONTO = re.compile(r'\b(\d{1,2})[./](\d{1,2})[./](1[89]\d\d|20\d\d)\b')
MDY = re.compile(r'\b(' + _M + r')\.?\s+(\d{1,2}),?\s+(1[89]\d\d|20\d\d)\b', re.I)
def datas(txt):
    out = []
    for m in ISO.finditer(txt): out.append((m.start(), f'{m.group(1)}-{m.group(2)}-{m.group(3)}'))
    if not out:
        for m in DMY.finditer(txt): out.append((m.start(), f'{m.group(3)}-{MESES[m.group(2).lower()]:02d}-{int(m.group(1)):02d}'))
        for m in MDY.finditer(txt): out.append((m.start(), f'{m.group(3)}-{MESES[m.group(1).lower()]:02d}-{int(m.group(2)):02d}'))
        for m in PONTO.finditer(txt):
            if 1 <= int(m.group(2)) <= 12: out.append((m.start(), f'{m.group(3)}-{int(m.group(2)):02d}-{int(m.group(1)):02d}'))
    return [d for _, d in sorted(out)]
PARTIDO = re.compile(r'\b(partito|progressista|liberale|partido|partei|parti|party|movement|alliance|union|front|democrat\w*|republican\w*|social\w*|labou?r|national|independent|liberal|progressive|brazilian|vacant|none|solidarity|citizenship|green|podemos|avante|republicanos)\b', re.I)
def partidario(x): return bool(PARTIDO.search(x)) or bool(re.fullmatch(r'[A-Z][A-Za-z]{0,3}[A-Z]{1,8}[A-Za-z]{0,3}|PCdoB|PSDB|MDB', x.strip()))
VIDA = re.compile(r'\(\s*(?:born\s*|b\.\s*)?\d{4}\s*(?:[–-]\s*\d{0,4})?\s*\)')
def ler(html):
    s = BeautifulSoup(html, 'html.parser'); out = []
    for t in s.find_all('table'):
        for r in t.find_all('tr'):
            cells = r.find_all(['td', 'th'])
            txt = [re.sub(r'\[\w+\]', '', c.get_text(' ', strip=True)) for c in cells]
            com = [(i, datas(x)) for i, x in enumerate(txt)]
            com = [(i, d) for i, d in com if d]
            if not com: continue
            i0, d0 = com[0]
            todas = [d for _, ds in com for d in ds]
            ini = todas[0]; fim = todas[1] if len(todas) > 1 else None
            nome = None
            for j in range(i0 - 1, -1, -1):
                if txt[j] and not re.fullmatch(r'[\d–\-.ºª# rdthst]+', txt[j]) and len(txt[j]) > 3 and not partidario(txt[j]):
                    nome = txt[j]; break
            if not nome:  # linha de continuação (célula do nome com rowspan): a mesma pessoa, outro mandato
                if not out or i0 > 1: continue
                nome, ant_partido = out[-1]['nome'], out[-1]['partido']
            else: ant_partido = None
            interino = bool(re.search(r'\b(acting|interim|interventor|provisional|junta)\b', nome, re.I))
            junta = bool(re.search(r'\b(junta|council|commission)\b', nome, re.I))
            nome = re.sub(r'\b(Acting|Interim|interventor)\b', '', VIDA.sub('', nome), flags=re.I)
            nome = re.sub(r'\[\s*\w{2}\s*\]', '', nome)
            nome = re.sub(r'\([^)]*\)?', '', nome)
            nome = re.sub(r'\s+', ' ', nome).strip(' ,;()')
            # «Carlos José Oliveira Santos Carlos Santos»: o apelido repetido no fim sai
            ws = nome.split()
            for k in range(len(ws) // 2, 1, -1):
                if all(w in ws[:-k] for w in ws[-k:]): nome = ' '.join(ws[:-k]); break
            j = com[1][0] + 1 if len(com) > 1 else i0 + 1
            resto = [x for x in txt[j:] if x and not re.search(r'\d+\s+(days?|years?|months?)|incumbent|present', x, re.I)]
            antes = [x for x in txt[:i0] if x and partidario(x) and len(x) <= 40]
            par = ant_partido if ant_partido is not None else (antes[-1] if antes else resto[0] if resto else '')
            out.append(dict(ini=ini, fim=fim, nome=nome, partido=par, interino=interino, junta=junta, linha=' | '.join(txt)[:300]))
    return out
