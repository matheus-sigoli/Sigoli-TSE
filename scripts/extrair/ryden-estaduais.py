#!/usr/bin/env python3
"""
Planilha "Eleições estaduais conhecidas Republica Velha" (compilada por Ryden_BR; cópia em data/tre/fontes/ryden/): uma
aba por estado, cada eleição em duas linhas — data, cargo e os candidatos ("Nome (PARTIDO)", par votos/%), e embaixo os
votos. Este módulo lê tudo (eleicoes() e todas()) e, rodado sozinho, grava data/pesquisa/ryden-estaduais-1889-1930.csv
(uma linha por candidato, com o que a planilha traz de estranho em «nota»), base dos totais de data/oficial/{ano}.csv.

- Ano: o da data (data antes de 1º/3/1900 vem do xlsx um dia adiantada — o bug de 1900 do Excel —: 1900-01-01 = 31/12/1899).
- Cargo: Governador = Presidente do estado; Vice (1º, 2º, 3º Vice ficam com o número); Senador. Apurações paralelas
  («oficial», «oposição», «governo», «dissidência»…) ficam com o rótulo em «apuracao».
- Votos com texto («4.304 (impugnado)», «? (jornal cortado)», «43.?05»): o número legível vai em «votos» só quando é limpo;
  senão fica vazio e o texto vai em «nota». Nada é corrigido.
Com --oficial: grava também os totais dos estados em data/oficial/{ano}.csv (Governador, Vice — o único ou o 1º — e
Senador; linhas com «Ryden_BR» na fonte são refeitas a cada rodada). Fica de fora (e vai para data/pesquisa/
ryden-divergencias.md): eleição indireta (pela Assembleia), apuração anulada, votos ilegíveis («?») de um candidato,
segunda eleição do mesmo cargo no mesmo ano (suplementar) e as apurações paralelas não reconhecidas (APURACAO).
Uso: python3 scripts/extrair/ryden-estaduais.py [--oficial]
"""
import collections, csv, datetime, json, os, re, unicodedata
import openpyxl

ARQ = 'data/tre/fontes/ryden/Eleições estaduais conhecidas Republica Velha.xlsx'
UF = {'Alagoas': 'al', 'Amazonas': 'am', 'Bahia': 'ba', 'Ceara': 'ce', 'Distrito Federal': 'df', 'Espirito Santo': 'es', 'Goias': 'go',
      'Maranhão': 'ma', 'Mato Grosso': 'mt', 'Minas Gerais': 'mg', 'Pará': 'pa', 'Paraiba': 'pb', 'Parana': 'pr', 'Pernambuco': 'pe',
      'Piaui': 'pi', 'Rio Grande do Norte': 'rn', 'Rio Grande do Sul': 'rs', 'Rio de Janeiro': 'rj', 'Santa Catarina': 'sc',
      'São Paulo': 'sp', 'Sergipe': 'se'}


def sem_acento(s): return ''.join(c for c in unicodedata.normalize('NFD', str(s)) if unicodedata.category(c) != 'Mn')


def data_txt(v):
    if isinstance(v, datetime.datetime):
        if v < datetime.datetime(1900, 3, 1): v -= datetime.timedelta(days=1)
        return v.strftime('%d/%m/%Y')
    if isinstance(v, float): return str(int(v))
    return str(v or '').strip()


def ano_de(d):
    m = re.search(r'(18[89]\d|19[0-3]\d)', d)
    if m: return int(m.group(1))
    m = re.search(r'/(\d{2})(18[89]\d|19[0-3]\d)', d)  # 22/061928
    return int(m.group(2)) if m else None


def cargo_de(rot):
    r = sem_acento(rot).lower().strip()
    apur = re.search(r'\(([^)]*)\)', r)
    apur = apur.group(1).strip() if apur else ''
    base = re.sub(r'\(.*?\)', '', r).strip()
    n = re.match(r'(\d)\D*\s*vice', base)
    if 'vice' in base: c = f'vice-governador-{n.group(1)}' if n else 'vice-governador'
    elif 'senador' in base: c = 'senador'
    elif 'governador' in base or 'presidente' in base: c = 'governador'
    else: c = base
    return c, apur


def cand(txt):
    txt = re.sub(r'\s+', ' ', str(txt)).strip().strip('"')
    m = re.match(r'(.*?)\s*\(([^)]*)\)?\s*(\*?)$', txt)
    nome, p = (m.group(1), m.group(2)) if m else (txt, '')
    reel = '*' in txt
    nome = nome.rstrip('*').strip()
    p = p.replace('?', '').strip().rstrip('/').strip()
    if re.match(r'(?i)^(outros|diversos|votos dispersos)', nome): return nome, 'Outros', reel
    return nome, p, reel


def numero(v):
    if isinstance(v, bool) or v is None or v == '': return None, ''
    if isinstance(v, (int, float)): return int(round(v)), ''
    s = str(v).strip()
    if re.fullmatch(r'\d{1,3}(\.\d{3})*|\d+', s): return int(s.replace('.', '')), ''
    return None, s


def todas():
    wb = openpyxl.load_workbook(ARQ, data_only=True)
    out = []
    for aba, uf in UF.items():
        rows = [list(r) for r in wb[aba].iter_rows(values_only=True)]
        data = ''
        i = 1
        while i < len(rows) - 1:
            r, v = rows[i], rows[i + 1]
            c0, c1 = data_txt(r[0]) if r else '', str(r[1] or '').strip() if len(r) > 1 else ''
            if re.match(r'(?i)^(nota|extra|obs|"obs)', c0) or (c0 and not c1 and not ano_de(c0)): break
            if not c1 or not any(x not in (None, '') for x in r[2:]):
                i += 1; continue
            if c0: data = c0
            ano = ano_de(data)
            cargo, apur = cargo_de(c1)
            if '(supl' in data.lower(): apur = (apur + ' suplementar').strip()
            if 'anulad' in data.lower(): apur = (apur + ' anuladas').strip()
            if 'indireta' in data.lower(): apur = (apur + ' indireta').strip()
            cands, total, brancos = [], None, None
            for k in range(2, len(r)):
                nome = r[k]
                if nome in (None, ''): continue
                s = str(nome).strip()
                val = v[k] if k < len(v) else None
                x, txt = numero(val)
                if re.match(r'(?i)^total', s): total = x; continue
                if re.match(r'(?i)^em branco', s): brancos = x; continue
                n, p, reel = cand(s)
                nota = f'votos na planilha: «{txt}»' if txt else ''
                if reel: nota = (nota + '; candidato à reeleição').strip('; ')
                cands.append({'nome': n, 'partido': p, 'votos': x, 'nota': nota})
            out.append({'uf': uf, 'data': data, 'ano': ano, 'cargo': cargo, 'rotulo': c1, 'apuracao': apur, 'cands': cands,
                        'total': total, 'brancos': brancos})
            i += 2
    return out


def eleicoes():
    """(ano, uf, cargo) → a eleição principal (sem apuração paralela), {'data', 'votos': {nome: votos}}"""
    d = {}
    for e in todas():
        if e['cargo'] not in ('governador', 'vice-governador', 'senador') or e['apuracao'] not in ('', 'suplementar', 'apuracao oficial', 'dissidencia'): continue
        k = (e['ano'], e['uf'], e['cargo'])
        if k in d and e['apuracao'] != 'dissidencia': continue
        d[k] = {'data': e['data'], 'votos': {c['nome']: c['votos'] for c in e['cands']}}
    return d


# apurações paralelas: a que valeu (quem tomou posse); as outras ficam só na pesquisa
APURACAO = {(1916, 'am'): 'apuracao oficial', (1920, 'am'): 'apuracao oficial', (1912, 'ce'): 'oposicao', (1920, 'ce'): 'gov.',
            (1909, 'go'): 'oposicao', (1894, 'se'): 'op.', (1914, 'rj'): 'apuracao nilista', (1916, 'pi'): 'dissidencia',
            (1923, 'ba'): 'parecer aceito apos intervencao federal', (1899, 'se'): 'gov.'}
# a apuração por município tem os votos de quem foi impugnado; o total oficial (parecer) não: fica a soma dos municípios
SEM_TOTAL = {(1918, 'al', 'governador'), (1918, 'al', 'vice-governador'), (1912, 'pi', 'governador')}
CARGOS = {'governador': 'governador', 'vice-governador': 'vice-governador', 'vice-governador-1': 'vice-governador', 'senador': 'senador'}


def fonte_de(e):
    extra = f", apuração {e['apuracao'].replace('apuracao ', '')}" if e['apuracao'] and e['apuracao'] not in ('suplementar',) else ''
    return (f'Planilha "Eleições estaduais conhecidas Republica Velha", compilada por Ryden_BR ({e["data"]}, {e["rotulo"]}{extra}; '
            'resultado oficial dos legislativos ou o último conhecido) (total do estado)')


def nomes_municipais(ano, uf, cargo):
    import glob
    out = {}
    for f in glob.glob(f'data/tre/{ano}/{uf}-ryden.csv'):
        for r in csv.DictReader(open(f, encoding='utf8'), delimiter=';'):
            if r['cargo'] == cargo and not r['numero'].startswith('#'): out[r['nome']] = r['partido']
    return out


def mesmo(a, b):
    ka, kb = [re.sub(r'[^A-Z ]', '', sem_acento(x).upper()).split() for x in (a, b)]
    if not ka or not kb: return False
    fa, fb = ''.join(ka), ''.join(kb)
    if fa in fb or fb in fa: return True
    nt = lambda t: re.sub(r'(.)\1+', r'\1', t.replace('Y', 'I').replace('Z', 'S'))
    ka, kb = [nt(t) for t in ka if len(t) > 2], [nt(t) for t in kb if len(t) > 2]
    return bool(ka and kb) and ka[-1] == kb[-1] and (ka[0][:3] == kb[0][:3] or len(set(ka) & set(kb)) >= 2)


def gerar_oficial(es):
    escolhidas, fora = {}, []
    for e in es:
        cargo = CARGOS.get(e['cargo'])
        if not cargo or not e['ano']: continue
        k = (e['ano'], e['uf'], cargo)
        ap = e['apuracao']
        if 'indireta' in ap or 0 < (e['total'] or sum(c['votos'] or 0 for c in e['cands'])) < 100: fora.append((e, 'eleição indireta (Assembleia/Congresso estadual)')); continue
        if 'anulad' in ap: fora.append((e, 'apuração anulada')); continue
        quer = APURACAO.get((e['ano'], e['uf']))
        if quer and ap.replace(' suplementar', '') != quer and ap != 'suplementar' and ap:
            fora.append((e, f'apuração paralela (vale a «{quer}»)')); continue
        if not quer and ap not in ('', 'suplementar', 'incompleto suplementar', 'duas vagas'):
            fora.append((e, f'apuração «{ap}» sem regra')); continue
        principais = [c for c in e['cands'] if c['partido'] != 'Outros' and not re.match(r'(?i)^(invalid|branc)', c['nome'])]
        if any(c['votos'] is None for c in principais):
            fora.append((e, 'votos ilegíveis ou impugnados na planilha: ' + ', '.join(f"{c['nome']} «{c['nota']}»" for c in principais if c['votos'] is None))); continue
        if k in escolhidas:
            fora.append((e, f"segunda eleição do cargo no ano (fica a de {escolhidas[k]['data']})")); continue
        escolhidas[k] = e
    linhas = collections.defaultdict(list)
    pares = []
    for (ano, uf, cargo), e in sorted(escolhidas.items()):
        if (ano, uf, cargo) in SEM_TOTAL: fora.append((e, 'total oficial com candidato impugnado: fica a soma dos municípios')); continue
        mun = nomes_municipais(ano, uf, cargo)
        votos = collections.Counter(); partido = {}; nb = nn = 0; outros = 0
        for c in e['cands']:
            if c['votos'] is None: continue
            if re.match(r'(?i)^invalid', c['nome']): nn += c['votos']; continue
            if re.match(r'(?i)^branc', c['nome']): nb += c['votos']; continue
            if c['partido'] == 'Outros': outros += c['votos']; continue
            nome = next((m for m in mun if mesmo(m, c['nome'])), c['nome'])
            if nome != c['nome']: pares.append((ano, uf, cargo, c['nome'], nome))
            votos[nome] += c['votos']; partido[nome] = mun.get(nome) or c['partido'] or nome
        if outros: votos['Outros'] += outros; partido['Outros'] = 'Outros'
        vagas = 2 if 'duas vagas' in e['apuracao'] else 1
        if cargo == 'vice-governador' and e['cargo'] == 'vice-governador':
            # chapa de três vices numa cédula só (RJ, ES, GO, CE…): eleitos os que chegam perto do mais votado
            topo = max([v for n, v in votos.items() if n != 'Outros'] or [0])
            vagas = min(3, sum(1 for n, v in votos.items() if n != 'Outros' and v >= topo / 2)) or 1
        eleitos = [n for n, _ in votos.most_common() if n != 'Outros'][:vagas]
        f = fonte_de(e)
        for n, v in votos.most_common():
            linhas[ano].append([cargo, 1, uf, n, partido[n], v, 'S' if n in eleitos else '', f])
        if e['brancos'] or nb: linhas[ano].append([cargo, 1, uf, '#brancos', '', (e['brancos'] or 0) + nb, '', f])
        if nn: linhas[ano].append([cargo, 1, uf, '#nulos', '', nn, '', f])
    import glob
    for arq in glob.glob('data/oficial/1[89][0-9][0-9].csv'):  # ano que saiu: tira as linhas antigas da Ryden_BR
        ano = int(arq[-8:-4])
        if 1889 <= ano <= 1930 and ano not in linhas:
            rs = [r for r in csv.reader(open(arq, encoding='utf8'), delimiter=';')][1:]
            rs2 = [r for r in rs if not (r[0] in ('governador', 'vice-governador', 'senador') and 'Ryden_BR' in r[7])]
            if not rs2: os.remove(arq)
            elif len(rs2) != len(rs): linhas[ano] = []
    for ano, ls in sorted(linhas.items()):
        arq = f'data/oficial/{ano}.csv'
        velhas = []
        if os.path.exists(arq):
            velhas = [r for r in csv.reader(open(arq, encoding='utf8'), delimiter=';')][1:]
            velhas = [r for r in velhas if not (r[0] in ('governador', 'vice-governador', 'senador') and 'Ryden_BR' in r[7])]
        with open(arq, 'w', newline='', encoding='utf8') as f:
            w = csv.writer(f, delimiter=';', lineterminator='\n')
            w.writerow(['cargo', 'turno', 'uf', 'candidato', 'partido', 'votos', 'eleito', 'fonte'])
            for r in velhas + ls: w.writerow(r)
    return escolhidas, fora, pares


if __name__ == '__main__':
    import sys, collections
    es = todas()
    if '--oficial' in sys.argv:
        escolhidas, fora, pares = gerar_oficial(es)
        print(len(escolhidas), 'eleições nos totais;', len(fora), 'de fora')
        for e, por in fora: print('  fora:', e['ano'], e['uf'], e['cargo'], e['apuracao'] or '-', '·', por)
        for p in pares: print('  nome do município:', *p)
        json.dump([{'ano': e['ano'], 'uf': e['uf'], 'cargo': e['cargo'], 'data': e['data'], 'rotulo': e['rotulo'], 'por': por} for e, por in fora],
                  open('data/pesquisa/ryden-fora.json', 'w', encoding='utf8'), ensure_ascii=False, indent=0)
    os.makedirs('data/pesquisa', exist_ok=True)
    with open('data/pesquisa/ryden-estaduais-1889-1930.csv', 'w', newline='', encoding='utf8') as f:
        w = csv.writer(f, delimiter=';', lineterminator='\n')
        w.writerow(['ano', 'data', 'uf', 'cargo', 'rotulo_na_planilha', 'apuracao', 'candidato', 'partido', 'votos', 'total_da_planilha', 'em_branco', 'nota'])
        for e in es:
            for c in e['cands']:
                w.writerow([e['ano'] or '', e['data'], e['uf'], e['cargo'], e['rotulo'], e['apuracao'], c['nome'], c['partido'],
                            '' if c['votos'] is None else c['votos'], '' if e['total'] is None else e['total'], '' if e['brancos'] is None else e['brancos'], c['nota']])
    print(len(es), 'eleições;', sum(len(e['cands']) for e in es), 'linhas')
    for e in es:
        s = sum(c['votos'] or 0 for c in e['cands'])
        flag = '' if e['total'] is None or s == e['total'] else f'  ≠ total {e["total"]} (soma {s})'
        print(e['ano'], e['uf'], e['cargo'], e['apuracao'] or '-', '|', ' · '.join(f"{c['nome']} {c['votos']}" for c in e['cands'][:3]), flag)
