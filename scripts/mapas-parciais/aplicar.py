"""
Põe no site os vencedores tirados de um SVG do acervo (svg-vencedores.py, ADR 0131) como municípios de mapa parcial
(q = 'v', ADR 0121). Onde o site já tem o resultado (votos ou porcentagem), fica o que já tem.

Uso: python3 aplicar.py VENCEDORES.json ANO CARGO TURNO "FONTE"
  - arquivo do estado ({uf}.json), se existir: o município entra com c = 1 no candidato do partido (q = 'v');
  - br.json de resumo (Presidente e Vice): [partido, -1, nome do candidato].
"""
import json, os, sys
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
venc_f, ano, cargo, turno, fonte = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4], sys.argv[5]
venc = json.load(open(venc_f))
SIG = {'11': 'ro', '12': 'ac', '13': 'am', '14': 'rr', '15': 'pa', '16': 'ap', '17': 'to', '21': 'ma', '22': 'pi', '23': 'ce', '24': 'rn',
       '25': 'pb', '26': 'pe', '27': 'al', '28': 'se', '29': 'ba', '31': 'mg', '32': 'es', '33': 'rj', '35': 'sp', '41': 'pr', '42': 'sc',
       '43': 'rs', '50': 'ms', '51': 'mt', '52': 'go', '53': 'df'}
def uf_de(ibge):
    if ano < 1960 and ibge == '3304557': return 'df'          # a cidade do Rio era o Distrito Federal
    if ano < 1975 and ibge == '3304557': return 'gb'
    u = SIG[ibge[:2]]
    if ano < 1979 and u == 'ms': return 'mt'
    if ano < 1989 and u == 'to': return 'go'
    if ano < 1943 and u in ('ro', 'rr', 'ap'): return {'ro': 'mt', 'rr': 'am', 'ap': 'pa'}[u]
    return u
pasta = os.path.join(RAIZ, f'public/data/{ano}/{cargo}/{turno}')
marca = f' · Mapa parcial: {fonte}'
mexidos = {}
def abrir(f):
    if f not in mexidos: mexidos[f] = json.load(open(f, encoding='utf8'))
    return mexidos[f]
cont = {}
for ibge, partido in venc.items():
    # «PARTIDO:60» = a cor do SVG é a faixa de 60% a 69% do degradê (ADR 0121: f)
    partido, _, faixa = partido.partition(':')
    faixa = int(faixa) if faixa else None
    uf = uf_de(ibge)
    fu = os.path.join(pasta, f'{uf}.json')
    if os.path.exists(fu):
        d = abrir(fu)
        if not d.get('resumo') and d.get('tipo') == 'maj' and ibge not in d['mun']:
            js = [j for j, c in enumerate(d['cands']) if c.get('partido') == partido]
            if len(js) == 1:
                cc = [0] * len(d['cands']); cc[js[0]] = 1
                d['mun'][ibge] = {'t': [0, 0, 0, 1, 0, 0], 'c': cc, 'q': 'v', **({'f': faixa} if faixa else {})}
                cont[fu] = cont.get(fu, 0) + 1
    fb = os.path.join(pasta, 'br.json')
    if os.path.exists(fb):
        d = abrir(fb)
        if not d.get('resumo') and d.get('tipo') == 'maj' and ibge not in d['mun']:
            # br.json por município (Presidente e Vice): o mapa do Brasil sai dele
            js = [j for j, c in enumerate(d['cands']) if c.get('partido') == partido]
            if len(js) == 1:
                cc = [0] * len(d['cands']); cc[js[0]] = 1
                d['mun'][ibge] = {'t': [0, 0, 0, 1, 0, 0], 'c': cc, 'q': 'v', **({'f': faixa} if faixa else {})}
                cont[fb] = cont.get(fb, 0) + 1
        elif d.get('resumo') and ibge not in d['mun'] and partido in d['partidos']:
            p = d['partidos'].index(partido)
            nomes = {r[0]: r[2] for r in d['mun'].values() if len(r) > 2}
            d['mun'][ibge] = [p, -(faixa or 1)] + ([nomes[p]] if p in nomes else [])
            cont[fb] = cont.get(fb, 0) + 1
for f, n in sorted(cont.items()):
    d = mexidos[f]
    if marca not in (d.get('fonte') or ''): d['fonte'] = ((d.get('fonte') or '') + marca).lstrip(' ·')
    json.dump(d, open(f, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(f'{os.path.relpath(f, RAIZ)}: +{n} municípios (só o vencedor)')
