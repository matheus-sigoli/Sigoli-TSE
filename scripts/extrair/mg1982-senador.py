"""
MG 1982 — Senador por município, do livro escaneado do TRE-MG («MG 1982 Senador.pdf», pasta Resultado; ADR 0133).

Cada página tem dois municípios (esquerda e direita), cada um com o boletim de Governador, Senador, Câmara e Assembleia.
O texto vem do Tesseract (por, psm 4) de cada metade. O município é identificado pelo resultado de Governador, que o site
já tem (os votos de Tancredo Neves e de Eliseu Resende), e confirmado pelo nome. Um boletim de Senador só entra se a soma
(candidatos + brancos + nulos) bater com o comparecimento lido, ou com o total do Governador do mesmo município;
se faltar um único número, ele sai dessa conta (marcado na nota do município).

Uso: python3 scripts/extrair/mg1982-senador.py PASTA_OCR [PASTA_OCR2 …] → data/tre/1982/mg-senador-tre.csv
(várias leituras do OCR: para cada número, vale a combinação cuja soma bate com o comparecimento)
"""
import glob, json, os, re, sys, unicodedata
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sa = lambda s: unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
NUM = r'(\d{1,3}(?:[.,]\d{3})+|\d{1,3})'
def num(s):
    return int(re.sub(r'[.,]', '', s))

gov = json.load(open(os.path.join(RAIZ, 'public/data/1982/governador/1/mg.json'), encoding='utf8'))
munis = json.load(open(os.path.join(RAIZ, 'public/data/1982/municipios.json'), encoding='utf8'))
nome_de = {m['ibge']: m['nome'] for m in munis if m.get('uf') == 'mg'}
# índice de Governador: (tancredo, eliseu) → ibge
ig = {}
for ibge, r in gov['mun'].items():
    c = r['c']; ig.setdefault((c[0], c[1]), []).append(ibge)
por_tancredo = {}
for (t, e), ids in ig.items(): por_tancredo.setdefault(t, []).extend(ids)

CANDS = [('ITAMAR FRANCO', 'PMDB', r'tamar|franco'), ('SIMÃO DA CUNHA', 'PMDB', r'sim.o|cunha|cuuha|curha|cha\b'),
         ('JOÃO MARQUES', 'PDS', r'marq'), ('FAGUNDES NETO', 'PDS', r'fagund|neto|xeto'),
         ('JOAQUIM DE OLIVEIRA', 'PT', r'joaquim|quim de|oliveira'), ('WILSON VIDIGAL', 'PDT', r'vidigal|lson')]

def ler(txt):
    linhas = txt.splitlines()
    t = sa(txt)
    r = {}
    m = re.search(r'ordem\D{0,6}(\d{1,3})', t); r['ordem'] = int(m.group(1)) if m else None
    m = re.search(r'munic\w*\s+([^\n]+?)\s+n[ºo°s]?\s*de', t); r['nome'] = m.group(1).strip() if m else ''
    # «COMPARECIMENTO/82 15.333»: pula o «/82»
    m = re.search(r'compar\w*\s*[/|]?\s*(?:8[2z]|s2|82)?\D{0,8}' + NUM, t); r['comp'] = num(m.group(1)) if m else None
    m = re.search(r'eleitorado\s*[/|]?\s*(?:8[2z]|s2|82|8º)?\D{0,8}' + NUM, t); r['eleit'] = num(m.group(1)) if m else None
    # Governador: brancos e nulos (para conferir o comparecimento com os válidos do site)
    ig0 = t.find('governador'); ig1 = t.find('senado')
    seg = t[ig0:ig1] if 0 <= ig0 < ig1 else ''
    mb = re.search(r'bran\w*\D{0,6}' + NUM, seg); mn = re.search(r'nulos\D{0,6}' + NUM, seg)
    r['gb'] = num(mb.group(1)) if mb else None; r['gn'] = num(mn.group(1)) if mn else None
    # Governador: Tancredo / Eliseu
    m = re.search(r'credo\s+neves\D{0,6}' + NUM, t); r['tan'] = num(m.group(1)) if m else None
    m = re.search(r'eliseu\s+resende\D{0,6}' + NUM, t); r['eli'] = num(m.group(1)) if m else None
    # Senado: das linhas entre SENADO e CAMARA
    i0 = next((i for i, l in enumerate(linhas) if 'senado' in sa(l)), None)
    i1 = next((i for i, l in enumerate(linhas) if i0 is not None and i > i0 and re.search(r'c.mara|deputad', sa(l))), None)
    sen = {}
    if i0 is not None:
        for l in linhas[i0:i1 or i0 + 14]:
            s = sa(l)
            nums = [num(x) for x in re.findall(r'(?<![\w.,])' + NUM + r'(?![\w.,]*\d)', s)]
            if 'branco' in s or 'brancas' in s or 'nulos' in s:
                # «VOTOS BRANCOS 1.115 VOTOS NULOS 488»
                mb = re.search(r'bran\w*\D{0,6}' + NUM, s); mn = re.search(r'nulos\D{0,6}' + NUM, s)
                if mb: sen['#brancos'] = num(mb.group(1))
                if mn: sen['#nulos'] = num(mn.group(1))
                continue
            # dois candidatos por linha: o 1º número é do da esquerda
            achados = [(re.search(p, s).start(), k) for k, (_, _, p) in enumerate(CANDS) if re.search(p, s)]
            achados.sort()
            for (pos, k), x in zip(achados, nums):
                sen.setdefault(k, x)
            # um candidato só achado mas dois números: o outro é o par da linha
            PAR = {0: 2, 2: 0, 1: 3, 3: 1, 4: 5, 5: 4}
            if len(achados) == 1 and len(nums) == 2:
                k = achados[0][1]
                esq = k in (0, 1, 4)
                sen.setdefault(PAR[k] if esq else k, nums[1] if esq else nums[0])
                if not esq: sen[k] = nums[1]
    r['sen'] = sen
    return r

import difflib, itertools
NOMES = sorted(nome_de.items(), key=lambda x: sa(x[1]))
por_nome = {sa(n): i for i, n in nome_de.items()}
def por_nome_ocr(nm):
    nm = sa(nm).strip(' .,|')
    if not nm: return None
    m = difflib.get_close_matches(nm, list(por_nome), n=1, cutoff=0.82)
    return por_nome[m[0]] if m else None

pastas = sys.argv[1:]
linhas_csv = ['cargo;turno;ibge;numero;nome;partido;votos;eleito']
notas = []
ok = soma_ok = falta1 = 0
vistos = {}
chaves = list(range(6)) + ['#brancos', '#nulos']
for f0 in sorted(glob.glob(os.path.join(pastas[0], '*.txt'))):
    rs = [ler(open(os.path.join(p, os.path.basename(f0)), encoding='utf8', errors='ignore').read()) for p in pastas if os.path.exists(os.path.join(p, os.path.basename(f0)))]
    ibge = None
    for r in rs:
        c = ig.get((r['tan'], r['eli'])) or (por_tancredo.get(r['tan']) if r['tan'] and len(por_tancredo.get(r['tan'], [])) == 1 else None)
        if c and len(c) == 1: ibge = c[0]; break
    if not ibge:
        for r in rs:
            ibge = por_nome_ocr(r['nome'])
            if ibge: break
    if not ibge:
        print('sem município:', os.path.basename(f0), [r['nome'] for r in rs], file=sys.stderr); continue
    val_gov = sum(gov['mun'][ibge]['c'])
    comps = set()
    for r in rs:
        if r['comp']: comps.add(r['comp'])
        if r['gb'] is not None and r['gn'] is not None: comps.add(val_gov + r['gb'] + r['gn'])
    # o comparecimento lido é confiável quando confere com o Governador; senão vale o do Governador
    conf = {x for x in comps if any(r['gb'] is not None and r['gn'] is not None and x == val_gov + r['gb'] + r['gn'] for r in rs) and any(x == r['comp'] for r in rs)}
    alvo = conf or comps
    opc = {k: sorted({r['sen'][k] for r in rs if k in r['sen']}) for k in chaves}
    achou = None
    if all(opc[k] for k in chaves):
        for comb in itertools.product(*[opc[k] for k in chaves]):
            if sum(comb) in alvo: achou = (dict(zip(chaves, comb)), sum(comb), None); break
    if not achou:
        # um número ilegível: sai da conta (só com o comparecimento conferido com o Governador)
        for falt in chaves:
            outros = [k for k in chaves if k != falt]
            if opc[falt] or not all(opc[k] for k in outros): continue  # só o número que não foi lido
            for comb in itertools.product(*[opc[k] for k in outros]):
                for cp in sorted(conf):
                    x = cp - sum(comb)
                    if 0 <= x <= cp and (not opc[falt] or True):
                        achou = ({**dict(zip(outros, comb)), falt: x}, cp, falt); break
                if achou: break
            if achou: break
    if not achou:
        print(f'não fecha: {os.path.basename(f0)} {nome_de.get(ibge)} comps {sorted(comps)} {opc}', file=sys.stderr); continue
    sv, comp, falt = achou
    if ibge in vistos: print('repetido', ibge, f0, vistos[ibge], file=sys.stderr); continue
    vistos[ibge] = f0; ok += 1
    if falt is None: soma_ok += 1
    else:
        falta1 += 1
        nome_f = CANDS[falt][0].title() if isinstance(falt, int) else falt[1:]
        notas.append(f'{ibge};Senador: o número de {nome_f} saiu ilegível no livro escaneado; vem do comparecimento menos os demais.')
    for k in range(6):
        linhas_csv.append(f'senador;1;{ibge};_{k + 1};{CANDS[k][0]};{CANDS[k][1]};{sv[k]};{"S" if k == 0 else ""}')
    linhas_csv.append(f'senador;1;{ibge};#brancos;;;{sv["#brancos"]};')
    linhas_csv.append(f'senador;1;{ibge};#nulos;;;{sv["#nulos"]};')
    linhas_csv.append(f'senador;1;{ibge};#comparecimento;;;{comp};')
print(f'{ok} municípios ({soma_ok} fecham exatos, {falta1} com um número da conta); {722 - ok} de fora', file=sys.stderr)
os.makedirs(os.path.join(RAIZ, 'data/tre/1982'), exist_ok=True)
open(os.path.join(RAIZ, 'data/tre/1982/mg-senador-tre.csv'), 'w', encoding='utf8').write('\n'.join(linhas_csv) + '\n')
open(os.path.join(RAIZ, 'data/tre/1982/mg-senador-tre.notas.csv'), 'w', encoding='utf8').write('ibge;nota\n' + '\n'.join(notas) + '\n')
