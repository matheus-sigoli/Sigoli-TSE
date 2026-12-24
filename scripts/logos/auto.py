"""Logos que faltam, baixadas sozinhas (ADR 0079).

Para cada partido da filiação (scripts/logos/filiacao-wiki.tsv) que ainda não tem logo para o ano da eleição, procura a
logo na Wikidata (propriedade P154, com os períodos de uso) e, sem ela, na caixa de informações do artigo; grava:
  • o original em logos-auto/<País>/<SIGLA>.png ou logos-auto/<País>/<SIGLA>/<SIGLA> (de-até).png — o mesmo padrão da
    pasta «Cores e logos\\Logos», para o Matheus conferir, trocar ou copiar para a pasta dele;
  • a versão do site em public/logos/<código>/ e a entrada no manifesto, sem tocar nas logos que vieram da pasta dele.
Depois roda «filiacao.py montar», que passa a achar essas logos pela sigla.
Uma logo já baixada não é baixada de novo; apagar o arquivo em logos-auto faz a próxima rodada tentar de novo.
Uso (precisa de internet e do Pillow): python scripts/logos/auto.py
"""
import io, json, os, re, sys, time, urllib.parse, urllib.request
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import filiacao as F  # noqa: E402

AUTO = os.path.join(F.RAIZ, 'logos-auto')
LOGOS = os.path.join(F.RAIZ, 'public', 'logos')
MANIF = os.path.join(LOGOS, 'manifest.json')
REGISTRO = os.path.join(AUTO, 'registro.json')
PASTA_PAIS = {'pt': 'Portugal', 'co': 'Colombia', 'cl': 'Chile', 'cr': 'Costa Rica', 'pe': 'Peru', 'uy': 'Uruguai', 'py': 'Paraguai',
              'ar': 'Argentina', 'mx': 'Mexico', 'bo': 'Bolivia', 'fr': 'Franca', 'us': 'EUA'}


def get(url, binario=False):
    for t in range(4):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': F.UA}), timeout=60)
            b = r.read()
            return b if binario else json.loads(b)
        except Exception as e:
            err = e
            time.sleep(2 + 3 * t)
    raise err


def ano_de(q):
    v = (q or [{}])[0].get('datavalue', {}).get('value', {}).get('time')
    return int(v[1:5]) if v else None


def logos_do_artigo(artigo):
    """[(de, até, arquivo no Commons)] pela Wikidata; sem P154, a imagem da caixa de informações"""
    lang = 'en'
    if re.match(r'^[a-z]{2}:', artigo):
        lang, artigo = artigo[:2], artigo[3:]
    q = F.api(lang, action='query', prop='pageprops|revisions', rvprop='content', rvslots='main', titles=artigo, redirects=1)
    pg = list(q['query']['pages'].values())[0]
    if 'missing' in pg:
        return [], lang
    out = []
    item = pg.get('pageprops', {}).get('wikibase_item')
    if item:
        e = get(f'https://www.wikidata.org/wiki/Special:EntityData/{item}.json')['entities'][item]
        for c in e.get('claims', {}).get('P154', []):
            arq = c['mainsnak'].get('datavalue', {}).get('value')
            if arq and c.get('rank') != 'deprecated':
                qs = c.get('qualifiers', {})
                out.append((ano_de(qs.get('P580')), ano_de(qs.get('P582')), arq))
    if not out and 'revisions' in pg:
        b = F.caixa(pg['revisions'][0]['slots']['main']['*'])
        c = F.campos(b) if b else {}
        v = c.get('logo') or c.get('imagen') or c.get('image') or c.get('logotipo')
        m = re.search(r'([^|\[\]:=]+\.(?:svg|png|jpe?g|gif|webp))', v or '', re.I)
        if m:
            out.append((None, None, m.group(1).strip()))
    return out, lang


def baixar_arquivo(arq, lang):
    q = urllib.parse.quote(arq.replace(' ', '_'))
    for base in ('https://commons.wikimedia.org', f'https://{lang}.wikipedia.org'):
        try:
            return get(f'{base}/wiki/Special:FilePath/{q}?width=600', binario=True)
        except Exception as e:
            err = e
    raise err


def limpar(im):
    """igual ao logos-importar.py: fundo branco vira transparente e as margens saem (ADR 0073)"""
    im = im.convert('RGBA')
    im.thumbnail((512, 512), Image.LANCZOS)
    w, h = im.size
    px = im.load()
    if im.getchannel('A').getextrema()[0] == 255:
        cantos = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]
        if all(min(px[c][:3]) >= 235 for c in cantos):
            for c in cantos:
                if px[c][3]:
                    ImageDraw.floodfill(im, c, (255, 255, 255, 0), thresh=40)
    bb = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    return im.crop(bb) if bb else im


def cobre(ls, ano):
    return any(e[0] <= ano and (e[1] is None or ano <= e[1]) for e in ls) or any(
        (ano < e[0] and e[0] - ano <= 2) or (e[1] is not None and ano > e[1] and ano - e[1] <= 2) for e in ls)


def main():
    manif = json.load(open(MANIF, encoding='utf-8'))
    artigos = F.mapa_artigos(manif)
    reg = json.load(open(REGISTRO, encoding='utf-8')) if os.path.exists(REGISTRO) else {}
    # o que falta: (país, artigo do partido, sigla) → anos das eleições sem logo
    faltam = {}
    for l in open(F.TSV, encoding='utf-8'):
        if l.startswith('#') or not l.strip():
            continue
        k, nome, art, sigla, *_ = (l.rstrip('\n').split('\t') + [''] * 6)[:6]
        d, ano = k.split('|')
        pais, ano = F.ELEICOES[d][0], int(ano)
        art = art or sigla
        if not art or re.fullmatch(r'independ\w*( politician| candidate)?', art, re.I):
            continue
        a = re.sub(r'^[a-z]{2}:', '', art).lower()
        chave_logo = (artigos.get(pais, {}).get(a) or (None,))[0]
        dp = manif.get(pais, {})
        ls = dp.get(chave_logo) or dp.get(sigla) or dp.get(F.chave(sigla)) or []
        if not cobre(ls, ano):
            faltam.setdefault((pais, art, sigla.strip()), set()).add(ano)
    print(len(faltam), 'partidos sem logo para o ano da eleição')
    novos = 0
    for (pais, art, sigla), anos in sorted(faltam.items()):
        rid = f'{pais}|{art}'
        if reg.get(rid, {}).get('tentado') and not reg[rid].get('arquivos'):
            continue  # já procurado sem achar nada
        try:
            achados, lang = logos_do_artigo(art)
        except Exception as e:
            print('erro', art, e)
            continue
        reg[rid] = {'sigla': sigla, 'tentado': True, 'arquivos': []}
        if not achados:
            continue
        nome = F.pasta(sigla if len(sigla) <= 14 else re.sub(r'\s*\(.*\)$', '', art.split(':')[-1]))
        varias = len(achados) > 1
        for de, ate, arq in achados:
            if varias and not any((de or 0) <= y and (ate is None or y <= ate) for y in anos) and de is not None:
                continue  # logo de um período sem eleição deste candidato
            rot = f' ({de}-{ate or "ATUAL"})' if de else (f' (até {ate})' if ate else '')
            destino_rel = os.path.join(PASTA_PAIS[pais], nome, f'{nome}{rot}.png') if varias else os.path.join(PASTA_PAIS[pais], f'{nome}.png')
            destino = os.path.join(AUTO, destino_rel)
            try:
                if not os.path.exists(destino):
                    im = Image.open(io.BytesIO(baixar_arquivo(arq, lang)))
                    os.makedirs(os.path.dirname(destino), exist_ok=True)
                    im.convert('RGBA').save(destino)
                    novos += 1
                web = f'auto-{re.sub(r"[^A-Za-z0-9]+", "-", nome).strip("-")}-{de or 0}-{ate or "x"}.webp'
                im = limpar(Image.open(destino))
                im.thumbnail((256, 256), Image.LANCZOS)
                os.makedirs(os.path.join(LOGOS, pais), exist_ok=True)
                im.save(os.path.join(LOGOS, pais, web), 'WEBP', quality=88, method=4)
                for kk in dict.fromkeys([sigla, F.chave(sigla)]):
                    ls = manif.setdefault(pais, {}).setdefault(kk, [])
                    if not any(e[2] == web for e in ls):
                        ls.append([de or 0, ate, web])
                        ls.sort(key=lambda e: (not (e[0] == 0 and e[1] is None), e[0]))
                reg[rid]['arquivos'].append({'arquivo': destino_rel.replace(os.sep, '/'), 'commons': arq, 'de': de, 'ate': ate})
            except Exception as e:
                print('erro ao baixar', arq, e)
        time.sleep(0.3)
    os.makedirs(AUTO, exist_ok=True)
    from dedup import deduplicar  # logos iguais viram um arquivo só (ADR 0081)
    deduplicar(LOGOS, manif)
    json.dump(manif, open(MANIF, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(reg, open(REGISTRO, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)
    print(novos, 'logos novas em', AUTO)
    F.montar()


if __name__ == '__main__':
    main()
