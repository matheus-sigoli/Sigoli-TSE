"""
Malha da cidade de São Paulo na República Populista (1953–1961), do acervo ("PBR/SP", Politicando o Brasil, com o
ajuste das zonas do Matheus) → polígonos georreferenciados por distrito/subdistrito e por zona eleitoral (ADR 0101).

Arquivos (todos no mesmo quadro de desenho, 399,9 × 612,2, com o nome de cada área em inkscape:label):
  Distritos Rep Populista/1953.svg, 1957.svg, 1961.svg   distritos/subdistritos da época, separados
  Zonas Rep Populista/1953.svg                           os mesmos distritos de 1953 agrupados por zona (base)
  Zonas Rep Populista/1953 - Sigoli.svg                  as 6 zonas de 1953 com as áreas juntas (o desenho das zonas)
Como todos estão no mesmo quadro, uma transformação afim só (ajustada pelo desenho de 1961 contra o contorno de São
Paulo + Osasco, que era subdistrito da capital até 1962) serve para todos (scripts/malha_svg.py).

Usado por scripts/sp-prefeito.py.
"""
import os, re, sys, unicodedata
from shapely.ops import unary_union
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from malha_svg import aneis_do_caminho, poligono_dos_aneis, contorno_municipio, ajustar, georreferenciar, iou


def chave(s):
    s = ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn').upper()
    return re.sub(r'[^A-Z]', '', s)


def ler(caminho):
    """[(rótulo, grupo, geometria)] de cada <path> com inkscape:label (grupo: o rótulo do <g> em volta, se houver)"""
    s = open(caminho, encoding='utf-8').read()
    out, grupo = [], None
    for m in re.finditer(r'<(/?)(g|path)\b(.*?)(/?)>', s, re.S):
        fecha, tag, attrs = m.group(1), m.group(2), m.group(3)
        if tag == 'g':
            if fecha:
                grupo = None
            else:
                l = re.search(r'inkscape:label="([^"]*)"', attrs)
                grupo = l.group(1) if l else grupo
            continue
        l = re.search(r'inkscape:label="([^"]*)"', attrs)
        d = re.search(r'\sd="([^"]*)"', attrs)
        if not l or not d:
            continue
        g = poligono_dos_aneis(aneis_do_caminho(d.group(1)))
        if not g.is_empty:
            out.append((l.group(1).strip(), grupo, g))
    return out


# nomes do desenho → nome da planilha (chave sem acentos), quando diferem
APELIDOS = {
    'GUAIANAZES': 'GUAIANASES', 'VIALBELA': 'VILABELA', 'IBERAPUERA': 'IBIRAPUERA', 'ACLIIMACAO': 'ACLIMACAO', 'TUCURUVI1953': 'TUCURUVITREMEMBE',
    'VILAISOLINAMAZZEI': 'ISOLINAMAZZEI', 'CARRAO': 'VILACARRAO', 'SACOMA1957': 'VILASACOMA', 'CIDADEADHEMAR': 'CIDADEADEMAR',
    'VILADADILA': 'VILADALILA', 'NOSSASNHRDOO': 'NOSSASENHORADOO', 'PARADAINGL': 'PARADAINGLESA', 'VILANVCACHOEIRINHA': 'VILANOVACACHOEIRINHA',
    'VILAPREVIDENCIA': 'BAIRRODAPREVIDENCIA', 'LIMAO': 'BAIRRODOLIMAO', 'VILAPALMEIRAS': 'VILAPALMEIRANSAO', 'BRASILANDIA': 'VILABRASILANDIANSAO',
    'ITAIMPAULISTA': 'ITAIMSAOMIGUEL', 'LAUZANEPAULISTA': 'LAUSANEPAULISTA', 'PARADATAIPAS': 'PARADADETAIPAS', 'JARAGUA': 'JARAGUA',
    'VILAJAGUARA': 'VILAJAGUARA', 'SANTATERESINHA': 'SANTATEREZINHA', 'VILAPOMPEIA': 'VILAPOMPEIA', 'PENHA1961': 'PENHADAFRANCA',
    'FREGUESIADOO': 'FREGUESIADEONSAO', 'CRUZDASALMAS': 'CRUZDASALMASNSAO', 'ITABERABA': 'ITABERABANSAO', 'MOINHOVELHO': 'MOINHOVELHONSAO',
    'VILASANTAMARIA': 'VILASANTAMARIANSAO', 'CAMPOSELISIOS': 'CAMPOSELISEOS', 'VILAISOLINAMAZZEI1961': 'IZOLINAMAZZEI',
}


def casar(rotulos, nomes, ano):
    """{nome da planilha: [geometrias]} casando cada rótulo do desenho com um nome da planilha"""
    por = {chave(n): n for n in nomes}
    out, sobra = {}, []
    for r, _, g in rotulos:
        k = chave(r)
        k = APELIDOS.get(k + ano, APELIDOS.get(k, k))
        n = por.get(k)
        if n is None:
            sobra.append(r)
            continue
        out.setdefault(n, []).append(g)
    return out, sobra


class Malha:
    def __init__(self, pasta):
        self.pasta = pasta
        self.dist = {a: ler(os.path.join(pasta, 'Distritos Rep Populista', f'{a}.svg')) for a in ('1953', '1957', '1961')}
        # 1957: o polígono de Parelheiros veio com o rótulo "SÉ" (o desenho tem dois "SÉ"): o maior dos dois é Parelheiros
        ses = [i for i, (r, _, _) in enumerate(self.dist['1957']) if chave(r) == 'SE']
        if len(ses) == 2:
            i = max(ses, key=lambda i: self.dist['1957'][i][2].area)
            r, gr, g = self.dist['1957'][i]
            self.dist['1957'][i] = ('PARELHEIROS', gr, g)
        self.zonas_base = ler(os.path.join(pasta, 'Zonas Rep Populista', '1953.svg'))
        self.zonas = ler(os.path.join(pasta, 'Zonas Rep Populista', '1953 - Sigoli.svg'))
        self.alvo = unary_union([contorno_municipio('sp', '3550308'), contorno_municipio('sp', '3534401')]).buffer(0)
        desenho = unary_union([g for _, _, g in self.dist['1961']]).buffer(0)
        self.p, self.iou_caixa, self.iou = ajustar(desenho, self.alvo)

    def geo(self, unidades):
        return georreferenciar(unidades, self.alvo, self.p)

    def distritos(self, ano, nomes):
        """{nome da planilha: geometria no SVG} do ano; 1955 usa o desenho de 1957 (pedido do Matheus), com os
        subdistritos criados de 1955 a 1957 devolvidos ao distrito de 1953 de que saíram (o de maior sobreposição)"""
        if ano == '1955':
            de53, _ = casar(self.dist['1953'], nomes, '1953')
            u53 = {n: unary_union(gs) for n, gs in de53.items()}
            out = {}
            for r, gr, g in self.dist['1957']:
                k = chave(r)
                k = APELIDOS.get(k + '1957', APELIDOS.get(k, k))
                n = next((x for x in nomes if chave(x) == k), None)
                if n is None:
                    n = max(u53, key=lambda x: u53[x].intersection(g).area)
                out.setdefault(n, []).append(g)
            sobra = []
        else:
            out, sobra = casar(self.dist[ano], nomes, ano)
        return {n: unary_union(gs).buffer(0) for n, gs in out.items()}, sobra
