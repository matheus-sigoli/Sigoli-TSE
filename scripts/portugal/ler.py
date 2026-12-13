"""Leitura das planilhas da SGMAI (escrutínio provisório) em todos os formatos usados de 1975 a 2026 (ADR 0034)."""
import re
import unicodedata


def _celulas(path):
    """Folhas -> listas de linhas (valores crus)."""
    if path.endswith('.xlsx'):
        import openpyxl
        wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
        return {ws.title: [list(r) for r in ws.iter_rows(values_only=True)] for ws in wb.worksheets}
    import xlrd
    wb = xlrd.open_workbook(path)
    return {s.name: [s.row_values(i) for i in range(s.nrows)] for s in wb.sheets()}


def _num(x):
    if x is None: return 0
    if isinstance(x, (int, float)): return int(round(x))
    s = str(x).strip().replace(' ', '')
    if not s or not re.match(r'^-?[\d.,]+$', s): return 0
    return int(round(float(s.replace(',', '.')))) if s.count(',') <= 1 and '.' not in s[:-4] else int(float(s.replace('.', '').replace(',', '.')))


def _cod(x):
    s = str(x).strip()
    if re.match(r'^\d+\.0$', s): s = s[:-2]
    return s.zfill(6) if s.isdigit() else s


def _norm_h(x):
    return unicodedata.normalize('NFD', str(x or '')).encode('ascii', 'ignore').decode().strip().lower()


NAO_PARTIDO = re.compile(r'^(%.*|perc.*|mandatos?|mand|total de manda.*|votos? validamente.*|votos validame.*|num_listas)$')


def _nivel_folha(nf):
    for k, n in (('freguesia', 'F'), ('concelho', 'C'), ('distrito', 'D'), ('globa', 'G'), ('_f', 'F'), ('_c', 'C'), ('_d', 'D')):
        if k in nf: return n
    return None


def _codigo(raw, nivel):
    """Código no formato da CAOP para o nível: DD, DDCC ou DDCCFF (os arquivos variam: 10100.0, '01010', '0101', '010100')."""
    numerico = isinstance(raw, (int, float))
    s = str(int(raw)) if numerico else str(raw).strip().upper()
    if nivel == 'F' and re.match(r'^\d{4}[0-9A-Z]{2}$', s): return s  # Barcelos tem freguesias "0302FA"…
    if not s.isdigit(): return None
    if nivel == 'F': return s.zfill(6)
    if nivel == 'C':
        if numerico: return s.zfill(6)[:4]
        return s[:4] if len(s) >= 4 else None
    if nivel in ('D', 'G'):
        if numerico: return s.zfill(2) if int(raw) < 100 else s.zfill(6)[:2]
        return s[:2] if len(s) in (2, 6) else s
    return s


NACIONAL = re.compile(r'(resultados globais|territorio nacional|total no pais|total do pais|total pais)', re.I)


def ler(path):
    """Linhas {nivel: G (global, com estrangeiro) | T (território nacional) | D | C | F, cod, nome, ins, vot, bra, nul,
    v: {sigla: votos}, m: {sigla: mandatos}, mt: mandatos totais}."""
    folhas = _celulas(path)
    blocos = []
    for nome_folha, rows in folhas.items():
        nf = _norm_h(nome_folha)
        if any(k in nf for k in ('consulado', 'continente', 'pais', 'país')) and 'distrito' not in nf: continue
        hi = next((i for i, r in enumerate(rows[:12]) if any(_norm_h(c) in ('codigo', 'cod_stape') for c in r)), None)
        if hi is None: continue
        h = [_norm_h(c) for c in rows[hi]]
        if any(x == 'sigla 1' for x in h) or 'num_listas' in h:
            blocos.append(('sigla', _formato_sigla(rows, hi, h)))
        else:
            blocos.append(('colunas', _formato_colunas(rows, hi, h, _nivel_folha(nf))))
    if any(t == 'sigla' for t, _ in blocos): blocos = [b for b in blocos if b[0] == 'sigla']
    vistos, out = set(), []
    for _, ls in blocos:
        for l in ls:
            nome = _norm_h(l['nome'])
            if NACIONAL.search(nome):
                l['nivel'] = 'G' if 'globais' in nome else 'T'
                l['cod'] = l['nivel']
            if l['nivel'] == 'G' and l['cod'] != 'G': l['nivel'] = 'D'  # folha "Globais" de 2009: linhas por distrito
            if l['nivel'] == 'D' and l['cod'] and len(l['cod']) > 2: l['cod'] = l['cod'][:2]
            if l['nivel'] == 'F' and l['cod'] and l['cod'].endswith('00'): continue  # subtotal de concelho na folha de freguesias
            if not l['nivel'] or not l['cod']: continue
            k = (l['nivel'], l['cod'])
            if k in vistos: continue
            vistos.add(k)
            out.append(l)
    return out


def _idx(h, *nomes, depois=0):
    for i, x in enumerate(h):
        if i >= depois and x in nomes: return i
    return None


def _formato_colunas(rows, hi, h, nivel):
    i_ins = _idx(h, 'inscritos')
    i_vot = _idx(h, 'votantes', 'votos', depois=i_ins + 1)
    i_bra = _idx(h, 'brancos', 'em_branco', depois=i_vot + 1)
    i_nul = _idx(h, 'nulos', depois=i_bra + 1)
    i_nome = 1
    # partidos: colunas depois dos nulos que não são %, mandatos ou votos válidos
    partidos = []
    mt_col = None
    for i in range(i_nul + 1, len(h)):
        x = h[i]
        if not x: continue
        if NAO_PARTIDO.match(x):
            if x.startswith('mand') or x.startswith('total de manda'):
                if partidos and partidos[-1][2] is None and i > partidos[-1][1]: partidos[-1][2] = i
                elif not partidos: mt_col = i
            continue
        partidos.append([str(rows[hi][i]).strip(), i, None])
    out = []
    for r in rows[hi + 1:]:
        if not r or r[0] in (None, ''): continue
        val = lambda i: r[i] if i is not None and i < len(r) else None
        out.append({
            'cod': _codigo(r[0], nivel), 'nome': str(val(i_nome) or '').strip(), 'nivel': nivel,
            'ins': _num(val(i_ins)), 'vot': _num(val(i_vot)), 'bra': _num(val(i_bra)), 'nul': _num(val(i_nul)),
            'v': {p: _num(val(i)) for p, i, _ in partidos if _num(val(i))},
            'm': {p: _num(val(j)) for p, _, j in partidos if j is not None and _num(val(j))},
            'mt': _num(val(mt_col)) if mt_col is not None else None,
        })
    return out


def _formato_sigla(rows, hi, h):
    i_div = _idx(h, 'div admin', 'div_admin')
    i_nome = _idx(h, 'denominacao', 'denominaþòo')
    if i_nome is None: i_nome = 2
    i_ins = _idx(h, 'inscritos'); i_vot = _idx(h, 'votantes')
    i_bra = _idx(h, 'brancos', 'em_branco'); i_nul = _idx(h, 'nulos')
    i_mt = _idx(h, 't mand', 'tot_mand')
    if 'num_listas' in h:
        ini, passo = h.index('num_listas') + 1, 3
    else:
        ini, passo = h.index('sigla 1'), 4
    out = []
    for r in rows[hi + 1:]:
        if not r or r[0] in (None, ''): continue
        cod = _cod(r[0])
        if not re.match(r'^\d{6}$', cod): continue
        v, m = {}, {}
        for i in range(ini, len(r) - 1, passo):
            s = str(r[i] or '').strip()
            if not s: continue
            x = _num(r[i + 1])
            if x: v[s] = v.get(s, 0) + x
            mi = i + (3 if passo == 4 else 2)
            if mi < len(r) and _num(r[mi]): m[s] = _num(r[mi])
        div = str(r[i_div] or '').strip().upper() if i_div is not None else ''
        nivel = {'D': 'D', 'R': 'D', 'C': 'C', 'F': 'F', 'P': 'T'}.get(div)
        if nivel is None: continue
        out.append({'cod': {'D': cod[:2], 'C': cod[:4], 'F': cod, 'T': 'T'}[nivel], 'nome': str(r[i_nome] or '').strip(), 'nivel': nivel,
                    'ins': _num(r[i_ins]), 'vot': _num(r[i_vot]), 'bra': _num(r[i_bra]), 'nul': _num(r[i_nul]),
                    'v': v, 'm': m, 'mt': _num(r[i_mt]) if i_mt is not None else None})
    return out
