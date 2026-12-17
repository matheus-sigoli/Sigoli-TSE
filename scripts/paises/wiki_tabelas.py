"""
Lê tabelas "resultado por departamento/província" de artigos da Wikipedia em espanhol (wikitexto), para os países
sem resultado oficial por município alcançável (ADR 0050). Cada tabela vira {unidade: {rótulo da coluna: número}},
com o rótulo tirado das linhas de cabeçalho (expandidas) e sem as colunas de porcentagem.
"""
import re
import wikitextparser as wtp


def limpo(c):
    if c is None:
        return ''

    def tpl(t):
        n = t.name.strip().lower()
        pos = [a.value for a in t.arguments if a.positional]
        if n in ('formatnum', 'nts', 'num', 'fmtn', 'nowrap', 'nobr', 'small', 'big', 'resaltar', 'bold', 'sort', 'ordenar'):
            return pos[-1] if n in ('sort', 'ordenar') and pos else (pos[0] if pos else '')
        if n in ('color', 'colour', 'font color', 'fgcolor'):
            return pos[-1] if pos else ''
        if n.startswith('porcentaje') or n in ('percentage',):
            return (pos[0] + '%') if pos else ''
        return ''
    s = wtp.parse(c).plain_text(replace_templates=tpl)
    s = re.sub(r'<ref[^>]*/>|<ref.*?</ref>', '', s, flags=re.S)
    s = s.replace('&nbsp;', ' ').replace("'''", '').replace("''", '')
    return re.sub(r'\s+', ' ', s).strip()


def numero(s):
    s = s.strip()
    if not s or '%' in s:
        return None
    d = re.sub(r'[^\d]', '', s)
    return int(d) if d and re.fullmatch(r'[\d.,\s\u202f]+', s) else None


def tabelas(wikitexto, unidades, minimo=None):
    """Tabelas com ao menos `minimo` linhas cujo 1º campo é uma das unidades (prefixo, sem acento/caixa)."""
    import unicodedata
    sa = lambda x: unicodedata.normalize('NFD', x).encode('ascii', 'ignore').decode().lower().strip()
    chaves = {sa(u): u for u in unidades}
    minimo = minimo or len(unidades) - 1
    out = []
    for t in wtp.parse(wikitexto).get_tables(recursive=True):
        try:
            cru = [[limpo(c) for c in r] for r in t.data(span=False)]
            exp = [[limpo(c) for c in r] for r in t.data(span=True)]
        except Exception:
            continue

        def unidade(r):
            if not r:
                return None
            x = sa(r[0])
            return next((v for k, v in chaves.items() if x == k or x.startswith(k + ' ') or x == 'departamento de ' + k or x == 'provincia de ' + k), None)
        linhas = [i for i, r in enumerate(cru) if unidade(r)]
        if len(linhas) < minimo:
            continue
        cab = exp[:linhas[0]]
        ncol = max(len(r) for r in cab) if cab else 0
        rot = []
        for j in range(ncol):
            partes = []
            for r in cab:
                v = r[j] if j < len(r) else ''
                if v and v not in partes:
                    partes.append(v)
            rot.append(' / '.join(partes))
        dados = {}
        for i in linhas:
            r = cru[i]
            d = {}
            for j, v in enumerate(r[1:], start=1):
                if j >= len(rot):
                    break
                rj = rot[j]
                eh_pct = '%' in rj.split(' / ')[-1] or (j > 1 and rot[j - 1] == rj and '%' not in rot[j - 1].split(' / ')[-1] and rj in d)
                n = numero(v)
                if eh_pct or n is None or rj in d:
                    continue
                d[rj] = n
            dados[unidade(r)] = d
        out.append({'rotulos': rot, 'dados': dados})
    return out
