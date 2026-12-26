"""
Guanabara (Vice-Governador 1962, Governador 1965) e Prefeito do Rio de Janeiro (1985–1996), por zona eleitoral da
época (ADR 0100), no padrão do Prefeito de São Paulo (ADR 0099, scripts/sp-prefeito.py).

Entrada:
  data/rj-guanabara/{aba}.json  abas da planilha "Rio de Janeiro - Municipal + Guanabara - Governo" do acervo
                                (Google Sheets 1UDuFPEt7Vmlqyx3I4P6Du2Pp-4nBX8M2ZDpMdABqkXo, valores como vieram do
                                get_values; créditos: Politicando o Brasil)
  SVG das malhas de zonas da época, do acervo do autor (Politicando o Brasil), passados em --svg (pasta):
    "Malha Guanabara (1960 E 1962).svg", "Malha RJ (1965).svg", "Malha RJ (1985 E 1988).svg", "Malha RJ (1992).svg"

Saída (poucos arquivos, no Worker de dados):
  public/data/{ano}/{cargo}/{turno}/cidade/3304557.json  resultado por zona eleitoral da época
  public/geo/{ano}/cidade/3304557.json                   desenho das zonas (polígonos do SVG georreferenciados)
  public/data/1996/prefeito/{1,2}/rj.json                1996: só o total da cidade (a planilha só traz % por zona)
  public/data/1996/municipios.json, public/geo/1996/malhas.json   o ano 1996, que o site ainda não tinha
  data/rj-guanabara/conferencia.txt                      somas conferidas e o ajuste das malhas

Uso: python3 scripts/rj-guanabara.py --svg "/caminho/Acervo de Mapas - Governador/Resultado/PBR"
"""
import argparse, json, os, re, shutil, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from malha_svg import RAIZ, contorno_municipio, georreferenciar, ler_svg, topologia, ajustar  # noqa: E402
from shapely.ops import unary_union  # noqa: E402

ENTRADA = os.path.join(RAIZ, 'data', 'rj-guanabara')
RIO = '3304557'
FONTE = 'Planilha "Rio de Janeiro - Municipal + Guanabara - Governo" do acervo Sigoli.TSE (créditos: Politicando o Brasil)'
CREDITO_MALHA = 'malha das zonas da época do acervo (Politicando o Brasil)'
conf, novos = [], []


def log(s=''):
    conf.append(s)
    print(s)


def num(s):
    s = (s or '').strip().replace('.', '')
    return int(s) if re.fullmatch(r'-?\d+', s) else None


def aba(nome):
    return json.load(open(os.path.join(ENTRADA, nome + '.json')))['values']


def gravar(caminho, obj):
    caminho = os.path.join(RAIZ, caminho)
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    with open(caminho, 'w') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
    novos.append(caminho)


def slug(s):
    import unicodedata
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def bonito(nome):
    return ' '.join(w.lower() if w.lower() in ('da', 'de', 'do', 'das', 'dos', 'e') else w[:1].upper() + w[1:].lower() for w in nome.split())


# ------------------------------------------------------------------ candidatos (lista do alto de cada aba)
def nome_partido(s):
    s = (s or '').strip().rstrip('*').strip()
    m = re.match(r'^(.*?)\s*\(+\s*([\w]+)\s*\)$', s)
    return (m.group(1).strip(), m.group(2)) if m else (s, '')


def coligacao(s):
    """(nome da coligação, composição): "PSD • PTB" e "PSB-PCB-PCdoB" são composição; o resto é nome"""
    s = (s or '').strip()
    if not s or s == 'Sem coligação':
        return None, None
    partes = [p.strip() for p in re.split(r'\s*[•/]\s*|-', s)]
    if len(partes) > 1 and all(re.fullmatch(r'P[A-Za-z]{1,6}|PCdoB|PTdoB|UDN', p) for p in partes):
        return None, ' / '.join(partes)
    return s, None


def candidatos(v, chave, cargo):
    """lista do alto da aba: titular (e vice) com partido e coligação; obs dos asteriscos"""
    cab = next(i for i, r in enumerate(v) if len(r) > 3 and r[3] in ('TITULAR', 'VICE'))
    tem_vice = len(v[cab]) > 5 and v[cab][5] == 'VICE'
    col_col = 7 if tem_vice else 5
    out = []
    for r in v[cab + 1:]:
        if len(r) < 4 or not r[3] or r[3].startswith(('FONTE', '(*)')):
            break
        n, p = nome_partido(r[3])
        c = {'id': f'{"gb" if cargo != "prefeito" else "rj"}{chave[:4]}-{slug(n)}', 'n': '', 'nome': n.upper(), 'partido': p,
             'eleito': False, 'situacao': 'Não eleito'}
        nome_col, comp = coligacao(r[col_col] if len(r) > col_col else '')
        if nome_col:
            c['col'] = nome_col
        if comp:
            c['comp'] = comp
        if tem_vice and len(r) > 5 and r[5]:
            vn, vp = nome_partido(r[5])
            c['vices'] = [{'tipo': 'v', 'nome': vn.upper(), 'partido': vp}]
        out.append(c)
    return out


OBS = {  # notas da própria planilha (asteriscos)
    ('1985', 'CLEMIR ROCHA'): 'Renunciou dez dias antes do pleito para favorecer Saturnino Braga (nota da planilha).',
    ('1992', 'TÉCIO LINS E SILVA'): 'A planilha não encontrou a filiação partidária do vice, Roberto Vitagliano.',
    ('1992', 'REGINA GORDILHO'): 'A planilha não conseguiu confirmar a candidatura do vice, Alcides Fonseca.',
    ('1996', 'VANDERLEI ASSIS'): 'Por um erro, a candidatura não foi registrada na base de dados do TSE; a candidatura e a votação constam de outras fontes (nota da planilha).',
}


# ------------------------------------------------------------------ zonas
def ler(chave):
    v = aba(chave)
    h_i = next(i for i, r in enumerate(v) if r and r[0] == 'Zonas')
    h = v[h_i]
    ib = h.index('Brancos')
    cols = list(range(3, ib))
    el_col = h.index('Eleitorado') if 'Eleitorado' in h else None
    zonas, parcial, final = [], None, None
    for r in v[h_i + 1:]:
        if not r or not r[0].strip():
            continue
        a = r[0].strip()
        g = lambda i: num(r[i]) if i is not None and i < len(r) else None
        reg = {'c': [g(i) for i in cols], 'brancos': g(ib), 'nulos': g(ib + 1), 'uteis': g(ib + 2), 'votantes': g(ib + 3), 'el': g(el_col)}
        if re.fullmatch(r'\d+ª', a):
            zonas.append({'n': a[:-1], 'nome': r[1].strip(), **reg})
        elif a.startswith('Total'):
            if 'Parcial' in a:
                parcial = reg
            else:
                final = reg
    return v, [h[i] for i in cols], zonas, parcial, final


def totais(r, el=None):
    validos = sum(x or 0 for x in r['c'])
    br, nu = r['brancos'] or 0, r['nulos'] or 0
    vot = r['votantes'] if r['votantes'] is not None else validos + br + nu
    el = el or 0
    return [el, vot, max(el - vot, 0) if el else 0, validos, br, nu]


def somar(regs):
    n = len(regs[0]['c'])
    s = {'c': [sum(r['c'][i] or 0 for r in regs) for i in range(n)]}
    for k in ('brancos', 'nulos', 'uteis', 'votantes'):
        vs = [r[k] for r in regs]
        s[k] = None if any(x is None for x in vs) else sum(vs)
    return s


def confere(rotulo, soma, alvo, nomes):
    dif = [f'{nomes[i]} {soma["c"][i] - (alvo["c"][i] or 0):+d}' for i in range(len(nomes)) if soma['c'][i] != (alvo['c'][i] or 0)]
    for k in ('brancos', 'nulos', 'votantes'):
        if soma.get(k) is not None and alvo.get(k) is not None and soma[k] != alvo[k]:
            dif.append(f'{k} {soma[k] - alvo[k]:+d}')
    log(f'  {rotulo}: {"confere" if not dif else "difere: " + ", ".join(dif)}')
    return not dif


def eleito(cands, total_c, segundo=False):
    ordem = sorted(range(len(cands)), key=lambda j: -(total_c[j] or 0))
    for k, c in enumerate(cands):
        if segundo:
            c['situacao'] = '2º turno' if k in ordem[:2] else 'Não eleito'
        elif k == ordem[0]:
            c['eleito'] = True
            c['situacao'] = 'Eleito'


fmt = lambda x: f'{x:,}'.replace(',', '.')


ANOS = {
    # aba: (ano, cargo, turno, uf da página, SVG)
    '1962': ('1962', 'vice-governador', 1, 'gb', 'Malha Guanabara (1960 E 1962).svg'),
    '1965': ('1965', 'governador', 1, 'gb', 'Malha RJ (1965).svg'),
    '1985': ('1985', 'prefeito', 1, 'rj', 'Malha RJ (1985 E 1988).svg'),
    '1988': ('1988', 'prefeito', 1, 'rj', 'Malha RJ (1985 E 1988).svg'),
    '1992-1': ('1992', 'prefeito', 1, 'rj', 'Malha RJ (1992).svg'),
    '1992-2': ('1992', 'prefeito', 2, 'rj', 'Malha RJ (1992).svg'),
}
SEGUNDO = {'1992-1'}  # 1º turno com 2º turno


def processar(chave, svgdir, transf):
    ano, cargo, turno, uf, svg = ANOS[chave]
    v, colunas, zonas, parcial, final = ler(chave)
    cands = candidatos(v, chave, cargo)
    log(f'===== {chave} — {cargo}, {turno}º turno, {len(zonas)} zonas')
    # colunas de votos × lista de candidatos (a ordem é a mesma; 1985: a lista tem 20 nomes e há 19 colunas)
    if ano == '1985':
        # as 18 primeiras colunas seguem a lista; a 19ª se chama "Chagas", nome que não está na lista. Francisco Paiva
        # Ribeiro (PRP) e Clemir Rocha (PDC, que renunciou) não têm coluna. Não dá para saber de quem é a coluna "Chagas":
        # fica com o nome do cabeçalho, sem partido.
        extra = cands[18:]
        cands = cands[:18] + [{'id': 'rj1985-chagas', 'n': '', 'nome': 'CHAGAS', 'partido': '', 'eleito': False, 'situacao': 'Não eleito',
                               'obs': 'Assim no cabeçalho da planilha; a lista de candidaturas da aba não tem esse nome e traz ainda '
                                      + ' e '.join(f'{bonito(c["nome"])} ({c["partido"]})' for c in extra) + ', sem coluna de votos.'}]
        log(f'  coluna "Chagas" sem candidato na lista; sem coluna: {", ".join(c["nome"] for c in extra)}')
    assert len(cands) == len(colunas), (chave, len(cands), colunas)
    for c, col in zip(cands, colunas):
        partes = {slug(p) for p in c['nome'].split()} | {slug(c['nome'])}
        if not ({slug(p) for p in col.split()} & partes) and col not in ('Allencar', 'Chagas'):
            log(f'  ATENÇÃO: coluna "{col}" × candidato {c["nome"]}')
    for c in cands:
        o = OBS.get((ano, c['nome']))
        if o:
            c['obs'] = o
            c['situacao'] = c['situacao']
    nomes_c = [bonito(c['nome']) for c in cands]

    sem_votos = [z for z in zonas if all(x is None for x in z['c'])]
    com_votos = [z for z in zonas if z not in sem_votos]
    parcial_cands = [z for z in com_votos if any(x is None for x in z['c'])]
    mun, nomes, notas = {}, {}, {}
    for z in zonas:
        zid = f'{RIO}-{z["n"]}'
        nomes[zid] = f'Zona {z["n"]} ({z["nome"]})'
        partes = [f'{z["n"]}ª Zona Eleitoral de {ano} ({z["nome"]}).']
        if z in sem_votos:
            partes.append('A planilha não traz os votos desta zona'
                          + (f' (só {fmt(z["votantes"])} votantes)' if z['votantes'] else '') + ': sem cor no mapa, entra só no total da cidade.')
        else:
            el = z['el']
            incompleta = z['brancos'] is None or z in parcial_cands
            if z in parcial_cands:
                partes.append(f'A planilha só traz os votos de {sum(x is not None for x in z["c"])} candidatos nesta zona (resultado tabelado parcial); os demais aparecem com 0.')
            if z['brancos'] is None:
                partes.append('Sem brancos e nulos por zona.')
            if incompleta and el:
                partes.append(f'Eleitorado da zona: {fmt(el)}.')
                el = None  # com a votação incompleta a abstenção calculada não teria sentido
            mun[zid] = {'t': totais(z, el), 'c': [x or 0 for x in z['c']]}
        partes.append(f'Área no mapa: a zona como desenhada na {CREDITO_MALHA}, ajustada ao contorno do município.')
        notas[zid] = ' '.join(partes)
    soma = somar([{'c': [x or 0 for x in z['c']], **{k: z[k] for k in ('brancos', 'nulos', 'uteis', 'votantes')}} for z in com_votos])
    if sem_votos:
        log(f'  zonas sem votos na planilha (sem cor, só no total): {", ".join(z["n"] for z in sem_votos)}')
    if parcial_cands:
        log(f'  zonas com só parte dos candidatos: {len(parcial_cands)}')
    if parcial:
        confere('soma das zonas = Total (Parcial)', soma, parcial, nomes_c)
    tot = final or parcial
    confere('soma das zonas = total' + (' final' if final and parcial else ''), soma, tot, nomes_c)
    # o total soma os candidatos? (conferência interna da planilha)
    sc = sum(x or 0 for x in tot['c'])
    if tot['uteis'] is not None and sc != tot['uteis']:
        log(f'  total: soma dos candidatos {sc} ≠ úteis {tot["uteis"]} ({sc - tot["uteis"]:+d})')
    total = {'t': totais(tot, tot['el']), 'c': [x or 0 for x in tot['c']], 'p': []}
    eleito(cands, total['c'], chave in SEGUNDO)
    log(f'  total da cidade: {", ".join(f"{n} {x}" for n, x in zip(nomes_c, total["c"]))}; t={total["t"]}')
    onde = 'Guanabara' if uf == 'gb' else 'cidade do Rio de Janeiro'
    arq = {
        'v': 1, 'cargo': cargo, 'turno': turno, 'abr': RIO, 'uf': uf, 'tipo': 'maj', 'municipal': cargo == 'prefeito', 'vagas': 1,
        'atualizado': '', 'fonte': FONTE, 'cands': cands, 'partidos': [], 'total': total, 'mun': mun, 'nomes': nomes, 'notas': notas,
        'malha': f'zonas eleitorais de {ano} da {CREDITO_MALHA}, ajustadas ao contorno do município (IBGE)', 'detalhe': 'Por zona eleitoral',
    }
    if soma['c'] != total['c']:
        falta = []
        if sem_votos:
            falta.append(f'as zonas {", ".join(z["n"] for z in sem_votos)} não têm votos na planilha')
        if parcial_cands:
            falta.append('por zona só há o resultado tabelado parcial dos principais candidatos')
        if not falta:
            falta.append('a votação por zona é a parcial da fonte')
        arq['aviso'] = (f'Resultado final ({onde}): ' + ', '.join(f'{n} {fmt(x)}' for n, x in zip(nomes_c, total['c']) if x)
                        + f'. A soma das zonas, que o mapa e o painel usam, difere desse total: {"; ".join(falta)}.')
    gravar(f'public/data/{ano}/{cargo}/{turno}/cidade/{RIO}.json', arq)

    # --- desenho das zonas (uma vez por ano)
    if turno == 1:
        ps = ler_svg(os.path.join(svgdir, svg))
        unidades, descs = {}, {}
        for pid, desc, cor, g in ps:
            m = re.fullmatch(r'zona-0*(\d+)', pid or '')
            if not m or g.is_empty:
                continue
            zid = f'{RIO}-{m.group(1)}'
            unidades[zid] = unary_union([unidades[zid], g]) if zid in unidades else g
            descs[zid] = desc
        geo, rel = georreferenciar(unidades, contorno_municipio('rj', RIO), transf)
        sem_des = [z['n'] for z in zonas if f'{RIO}-{z["n"]}' not in geo]
        sem_res = sorted(set(geo) - {f'{RIO}-{z["n"]}' for z in zonas})
        log(f'  malha "{svg}": {len(geo)} zonas; IoU do desenho com o contorno {rel["iou"]:.3f}; frestas repartidas {100 * rel["fresta"]:.1f}% da área;'
            f' zonas sem desenho: {sem_des or "nenhuma"}; desenhos sem zona no resultado: {sem_res or "nenhum"}')
        topo = topologia([(k, g, {'id': k, 'ibge': RIO, 'zona': k.split('-')[1]}) for k, g in geo.items()], 'zonas')
        gravar(f'public/geo/{ano}/cidade/{RIO}.json', {'zonas': {'base': 'propria', 'topo': topo, 'a': {k: k for k in geo}}, 'malha': arq['malha']})
        return rel


def ano_1996():
    """1996: a planilha só traz % dos três primeiros por zona; os votos só no total da cidade"""
    for turno, chave in ((1, '1996-1'), (2, '1996-2')):
        v, colunas, zonas, parcial, final = ler(chave)
        cands = candidatos(v, chave, 'prefeito')
        assert len(cands) == len(colunas), (chave, colunas)
        tot = final
        votos = [x or 0 for x in tot['c']]
        log(f'===== {chave} — só o total da cidade ({len(zonas)} zonas com %, sem votos)')
        sc = sum(votos)
        log(f'  total: soma dos candidatos {sc} {"=" if sc == tot["uteis"] else "≠"} úteis {tot["uteis"]};'
            f' úteis + brancos + nulos = {sc + tot["brancos"] + tot["nulos"]} {"=" if sc + tot["brancos"] + tot["nulos"] == tot["votantes"] else "≠"} votantes {tot["votantes"]}')
        for c in cands:
            if OBS.get(('1996', c['nome'])):
                c['obs'] = OBS[('1996', c['nome'])]
        eleito(cands, votos, turno == 1)
        for c in cands:
            c['mun'] = RIO
        partidos = []
        for c in cands:
            if c['partido'] not in [p['sg'] for p in partidos]:
                partidos.append({'sg': c['partido'], 'n': ''})
        idx = {p['sg']: i for i, p in enumerate(partidos)}
        pv = [0] * len(partidos)
        for c, x in zip(cands, votos):
            pv[idx[c['partido']]] += x
        t = [tot['el'], tot['votantes'], tot['el'] - tot['votantes'], sc, tot['brancos'], tot['nulos']]
        pares = [x for i, vv in enumerate(votos) for x in (i, vv)]
        arq = {'v': 1, 'cargo': 'prefeito', 'turno': turno, 'abr': 'rj', 'tipo': 'prop', 'municipal': True, 'vagas': 1, 'atualizado': '',
               'fonte': FONTE + ', só o total da cidade do Rio de Janeiro', 'cands': cands, 'partidos': partidos,
               'total': {'t': t, 'c': votos, 'p': pv}, 'mun': {RIO: {'t': t, 'c': pares, 'p': pv}},
               'notas': {RIO: 'Em 1996 a planilha só traz o total da cidade; por zona eleitoral há apenas as porcentagens dos principais candidatos, sem os votos.'}}
        gravar(f'public/data/1996/prefeito/{turno}/rj.json', arq)
    gravar('public/geo/1996/malhas.json', [])
    dst = os.path.join(RAIZ, 'public/data/1996/municipios.json')
    shutil.copy(os.path.join(RAIZ, 'public/data/1998/municipios.json'), dst)
    novos.append(dst)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--svg', required=True)
    a = ap.parse_args()
    # as quatro malhas do Rio são o mesmo desenho (mesmo viewBox, mesmo contorno): um ajuste só, feito no de 1985
    base = unary_union([g for *_, g in ler_svg(os.path.join(a.svg, 'Malha RJ (1985 E 1988).svg'))]).buffer(0)
    transf, iou0, iou = ajustar(base, contorno_municipio('rj', RIO))
    log(f'ajuste afim do desenho do Rio ao contorno do município (IBGE): IoU {iou0:.3f} pela caixa → {iou:.3f} ajustado; '
        f'x = {transf[0]:.6g}·u + {transf[1]:.3g}·v + {transf[2]:.6f}, y = {transf[3]:.3g}·u + {transf[4]:.6g}·v + {transf[5]:.6f}')
    for chave in ANOS:
        processar(chave, a.svg, transf)
    ano_1996()
    log(f'\n{len(novos)} arquivos gravados.')
    open(os.path.join(ENTRADA, 'conferencia.txt'), 'w').write('\n'.join(conf) + '\n')
