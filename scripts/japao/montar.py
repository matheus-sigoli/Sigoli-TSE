"""Japão (ADR 0064): eleições nacionais por prefeitura (2007–2026) e por município (Câmara dos Representantes, 2024 e 2026),
com as tabelas do Ministério do Interior e Comunicações (MIC/総務省, soumu.go.jp: 衆議院議員総選挙・参議院議員通常選挙 結果調).
Uso: python3 scripts/japao/montar.py PASTA_FONTES (ramo jpuk-fontes, jp/) PASTA_MALHA (N03 do smartnews-smri/japan-topography)
→ public/data/jp/{proporcional,distrital,conselheiros,conselheiros-pref}/*.json"""
import sys, os, re, json, html, unicodedata
from collections import defaultdict
sys.path.insert(0, os.path.dirname(__file__))
from ler import linhas, num, limpa, achapref, PREFS, tabela_partidos, tabela_eleitores, tabela_totais, eh_partido

F = sys.argv[1]; GEO = sys.argv[2]
OUT = 'public/data/jp'

# partidos: nome japonês → (chave, nome, sigla, cor)
P = {
 '自由民主党': ('LDP', 'Partido Liberal Democrata', 'LDP', '#3CA324'),
 '民主党': ('DPJ', 'Partido Democrático do Japão', 'DPJ', '#E8380D'),
 '民進党': ('DP', 'Partido Democrático (Minshintō)', 'DP', '#0071BC'),
 '立憲民主党': ('CDP', 'Partido Democrático Constitucional', 'CDP', '#184589'),
 '国民民主党': ('DPFP', 'Partido Democrático para o Povo', 'DPFP', '#F8BC00'),
 '公明党': ('Komeito', 'Komeitō', 'Komeitō', '#F55881'),
 '日本共産党': ('JCP', 'Partido Comunista Japonês', 'JCP', '#DB001C'),
 '社会民主党': ('SDP', 'Partido Social-Democrata', 'SDP', '#1CA9E9'),
 '日本維新の会': ('Ishin', 'Partido da Inovação do Japão (Nippon Ishin)', 'Ishin', '#9BBF0F'),
 'おおさか維新の会': ('Ishin', 'Partido da Inovação do Japão (Nippon Ishin)', 'Ishin', '#9BBF0F'),
 '維新の党': ('JIP', 'Partido da Inovação (Ishin no Tō)', 'Ishin no Tō', '#7FA81C'),
 'みんなの党': ('YP', 'Partido de Todos (Minna no Tō)', 'Minna', '#E7C900'),
 '国民新党': ('PNP', 'Novo Partido do Povo', 'PNP', '#B03A8C'),
 '新党日本': ('NPN', 'Novo Partido Nippon', 'NPN', '#8E7CC3'),
 '新党大地': ('Daichi', 'Novo Partido Daichi', 'Daichi', '#6AA84F'),
 '幸福実現党': ('HRP', 'Partido da Realização da Felicidade', 'Kōfuku', '#C9A227'),
 '新党本質': ('Honshitsu', 'Novo Partido Essência', 'Honshitsu', None),
 '日本未来の党': ('TPJ', 'Partido do Futuro do Japão', 'Mirai no Tō', '#E78AC3'),
 '次世代の党': ('PFG', 'Partido das Gerações Futuras', 'Jisedai', '#5B6F9E'),
 '生活の党': ('PLP', 'Partido da Vida do Povo (Seikatsu)', 'Seikatsu', '#F39800'),
 '生活の党と': ('PLP', 'Partido da Vida do Povo (Seikatsu)', 'Seikatsu', '#F39800'),
 '新党改革': ('NRP', 'Novo Partido da Reforma', 'Shintō Kaikaku', '#7F6000'),
 '支持政党なし': ('Nashi', 'Shiji Seitō Nashi («nenhum partido»)', 'Shiji Seitō Nashi', '#999999'),
 '希望の党': ('Kibo', 'Partido da Esperança (Kibō no Tō)', 'Kibō', '#17A86C'),
 '日本のこころ': ('Kokoro', 'Partido do Coração do Japão', 'Kokoro', '#8B4513'),
 '日本のこころを': ('Kokoro', 'Partido do Coração do Japão', 'Kokoro', '#8B4513'),
 'れいわ新選組': ('Reiwa', 'Reiwa Shinsengumi', 'Reiwa', '#C3007A'),
 'ＮＨＫと裁判してる党': ('NHK', 'Partido NHK', 'NHK', '#F5E400'),
 'ＮＨＫから国民を守る党': ('NHK', 'Partido NHK', 'NHK', '#F5E400'),
 'ＮＨＫ党': ('NHK', 'Partido NHK', 'NHK', '#F5E400'),
 '日本第一党': ('JFP', 'Partido Japão Primeiro', 'Nippon Daiichi', '#4A4A4A'),
 '新党やまと': ('Yamato', 'Novo Partido Yamato', 'Yamato', None),
 '対策強化新党': ('Taisaku', 'Novo Partido de Medidas Reforçadas', 'Taisaku', None),
 '参政党': ('Sanseito', 'Sanseitō', 'Sanseitō', '#D85D0F'),
 '日本保守党': ('CPJ', 'Partido Conservador do Japão', 'Hoshutō', '#6B3FA0'),
 'みんなでつくる党': ('Minnade', 'Partido Construído por Todos', 'Minna de Tsukuru', None),
 '安楽死制度を考える会': ('Anrakushi', 'Associação para Debater a Eutanásia', 'Anrakushi', None),
 '中道改革連合': ('CRA', 'Aliança Reformista do Centro (Chūdō Kaikaku Rengō)', 'Chūdō', '#2A7FBF'),
 '減税日本・ゆうこく連合': ('Genzei', 'Redução de Impostos Japão–Aliança Yūkoku', 'Genzei', '#E6A100'),
 'チームみらい': ('Mirai', 'Team Mirai', 'Team Mirai', '#00B3A4'),
 '女性党': ('Josei', 'Partido das Mulheres', 'Joseitō', None),
 '９条ネット': ('Art9', 'Rede Artigo 9', 'Kyūjō Net', None),
 '維新政党・新風': ('Shinpu', 'Ishin Seitō Shinpū', 'Shinpū', None),
 '共生新党': ('Kyosei', 'Novo Partido Kyōsei', 'Kyōsei', None),
 '緑の党': ('Greens', 'Partido Verde do Japão', 'Midori', '#3D8C40'),
 'ごぼうの党': ('Gobo', 'Partido Gobō', 'Gobō', None),
 '新党くにもり': ('Kunimori', 'Novo Partido Kunimori', 'Kunimori', None),
 '再生の道': ('Saisei', 'Caminho da Renovação (Saisei no Michi)', 'Saisei no Michi', '#4FB0C6'),
 '日本誠真会': ('Seishin', 'Nippon Seishinkai', 'Seishinkai', None),
 '無所属連合': ('MuRengo', 'Aliança dos Independentes', 'Mushozoku Rengō', None),
 '日本改革党': ('JRP', 'Partido da Reforma do Japão', 'Kaikakutō', None),
 '無所属': ('IND', 'Independentes', 'Independentes', '#BBBBBB'),
 '諸派': ('Shoha', 'Outros partidos (shoha)', 'Outros', '#888888'),
}
def part(nome):
    if nome in P: return P[nome]
    for k in P:
        if nome.startswith(k) and len(k) >= 4: return P[k]
    return (nome, nome, nome, None)

def titulos(d, pag='index.html'):
    t = open(f'{F}/{d}/{pag}', 'rb').read().decode('cp932', 'ignore')
    return [(re.sub(r'<[^>]+>|\s+|（別ウィンドウ）', '', html.unescape(m.group(2))), f"{F}/{d}/{m.group(1).split('/')[-1]}")
            for m in re.finditer(r'<a[^>]+href="([^"]+\.xlsx?)"[^>]*>(.*?)</a>', t, re.S)]
def acha(T, padrao, nao=None):
    r = [p for k, p in T if re.search(padrao, k) and not (nao and re.search(nao, k))]
    assert len(r) == 1, (padrao, r); return r[0]

# ---------- malha: municípios (N03, 2021) com código JIS
G = json.load(open(GEO))
MUN = {}; NOMES = {}
def norm(s):
    s = unicodedata.normalize('NFKC', limpa(s or ''))
    for a, b in (('ヶ', 'ケ'), ('ヵ', 'カ'), ('鯵', '鰺'), ('桧', '檜'), ('檮', '梼'), ('龍', '竜'), ('舘', '館'), ('嶋', '島'), ('塚', '塚')):
        s = s.replace(a, b)
    return s
for f in G['features']:
    p = f['properties']; c = p.get('N03_007')
    if not c or '01695' <= c <= '01700': continue  # ilhas Curilas do Sul (sem votação)
    a3, a4 = p.get('N03_003') or '', p.get('N03_004') or ''
    nome = a3 + a4 if a3.endswith('市') and a4.endswith('区') else a4 or a3
    pf = PREFS.index(p['N03_001']) + 1
    MUN[(pf, norm(nome))] = c; NOMES[c] = nome
    if a3 == '浜松市':
        MUN[(pf, '浜松市')] = '22130'; NOMES['22130'] = '浜松市'; continue
    if a3.endswith('市') and a4.endswith('区'):
        MUN.setdefault((pf, norm(a3)), 'CIDADE:' + a3)

# nome em letras latinas: o do COD-AB da OCHA (HDX) cuja área contém o município (scripts/japao/nomes-latinos.json)
LAT = json.load(open(os.path.join(os.path.dirname(__file__), 'nomes-latinos.json')))
ERRATA = {'佐伯氏': '佐伯市'}
def achamun(pf, nome):
    nome = ERRATA.get(nome, nome)
    if nome.startswith('浜松市') and pf == 22: return '浜松市'
    if (pf, nome) in MUN: return nome
    m = re.match(r'^.+?郡(.+)$', nome)
    if m and (pf, m.group(1)) in MUN: return m.group(1)
    if nome.endswith('区'):
        cs = [k[1] for k in MUN if k[0] == pf and k[1].endswith('市' + nome)]
        if len(cs) == 1: return cs[0]
    return None
SUF = re.compile('(?:' + '|'.join(PREFS) + ')?第[0-9０-９]+区?$')

def municipal(arqs):
    """arquivos por município (pref ou bloco) → {(pf, nome_norm): {partido: votos}}"""
    out = defaultdict(lambda: defaultdict(float)); falta = set()
    for rotulo, p in arqs:
        for nm, rows in linhas(p):
            pf = None
            for cand in [nm] + [c for r in rows[:6] for c in r[:3]] + [rotulo]:
                c = limpa(cand).replace('選挙管理委員会', '')
                c = re.sub(r'第[0-9０-９]+区$', '', c)
                if c in PREFS: pf = PREFS.index(c) + 1; break
            if not pf: continue
            # linha dos partidos e dos candidatos
            topo = rows[:12]
            ip = max(range(len(topo)), key=lambda i: sum(eh_partido(limpa(v)) for v in topo[i][1:]))
            ic = next((i for i, r in enumerate(topo) if r and limpa(r[0]) == '候補者名'), None)
            if ic is not None:
                cols = [j for j, v in enumerate(topo[ic]) if j > 0 and limpa(v) and '計' not in v and '率' not in v]
            else:
                cols = [j for j, v in enumerate(topo[ip]) if j > 0 and eh_partido(limpa(v))]
            nomes_p = {j: (limpa(topo[ip][j]) if j < len(topo[ip]) and limpa(topo[ip][j]) else '無所属') for j in cols}
            ini = max(ip, ic or 0) + 1
            regs = []
            for r in rows[ini:]:
                if not r: continue
                n0, n1 = limpa(r[0]), limpa(r[1]) if len(r) > 1 else ''
                nome = n0 or n1
                if not nome or '計' in nome: continue
                if cols and cols[0] == 1 and n1 and not n0: continue
                vals = {j: num(r[j]) if j < len(r) else 0 for j in cols}
                if all(not v for v in vals.values()): 
                    regs.append((nome, 0 if n0 else 1, None)); continue
                regs.append((nome, 0 if n0 else 1, vals))
            # pais (nível 0 seguido de filhos no nível 1) saem
            usar = []
            for i, (nome, lv, vals) in enumerate(regs):
                if lv == 0 and i + 1 < len(regs) and regs[i + 1][1] == 1: continue
                if vals is None: continue
                usar.append((nome, vals))
            inteiros = {norm(n) for n, _ in usar if not SUF.search(n)}
            for nome, vals in usar:
                base = norm(SUF.sub('', nome))
                if SUF.search(nome) and base in inteiros: continue
                base = achamun(pf, base)
                if not base: falta.add((pf, nome)); continue
                for j, v in vals.items():
                    if v:
                        pn = nomes_p[j]
                        if re.match(r'^[（(].*[）)]$', pn): pn = '諸派'
                        out[(pf, base)][pn] += v
    if falta: print('  sem município na malha:', sorted(falta)[:40], len(falta))
    return out

def gravar(cargo, slug, data, prefs, tot, eleit, mun=None):
    """prefs: {pf: {partido: votos}}; tot: {pf: (投票総数, 有効, 無効)}; eleit: {pf: (有権者, 投票者)}"""
    nac = defaultdict(float)
    for pf in prefs:
        for p, v in prefs[pf].items(): nac[p] += v
    # agrupa por chave
    chaves = defaultdict(float); info = {}
    for p, v in nac.items():
        k = part(p); chaves[k[0]] += v; info[k[0]] = k
    ordem = sorted(chaves, key=lambda k: -chaves[k])
    cands = []
    for k in ordem:
        _, n, s, cor = info[k]
        c = {'k': k, 'n': n, 's': s}
        if cor: c['cor'] = cor
        cands.append(c)
    idx = {k: i for i, k in enumerate(ordem)}
    def linha(d, base):
        l = list(base) + [0] * len(cands)
        for p, v in d.items():
            k = part(p)[0]
            if k not in idx: k = 'Shoha'
            l[4 + idx[k]] += v
        return [int(round(x)) for x in l]
    n1 = {}
    for pf in sorted(prefs):
        e = eleit.get(pf, (0, 0)); t = tot.get(pf, (0, 0, 0))
        n1[f'{pf:02d}'] = linha(prefs[pf], [e[0], t[0], 0, t[2]])
    arq = {'eleicao': slug, 'data': data, 'cands': cands,
           'nac': [sum(v[i] for v in n1.values()) for i in range(4 + len(cands))], 'n1': n1, 'n3': {}, 'nomes': {}}
    if mun:
        n3 = {}
        for (pf, nome), d in mun.items():
            c = MUN[(pf, nome)]
            if c.startswith('CIDADE:'): continue
            l = linha(d, [0, 0, 0, 0]); l[1] = sum(l[4:])
            if c in n3: n3[c] = [a + b for a, b in zip(n3[c], l)]
            else: n3[c] = l
        arq['n3'] = dict(sorted(n3.items()))
        arq['nomes'] = {k: f'{LAT[k]} ({NOMES[k]})' if k in LAT else NOMES[k] for k in arq['n3']}
        # conferência: municípios × prefeitura
        for pf in prefs:
            sm = sum(sum(v[4:]) for k, v in n3.items() if k[:2] == f'{pf:02d}'); sp = sum(n1[f'{pf:02d}'][4:])
            if abs(sm - sp) > 0.002 * sp: print(f'  {slug} pref {PREFS[pf-1]}: municípios {sm} × prefeitura {sp}')
    os.makedirs(f'{OUT}/{cargo}', exist_ok=True)
    json.dump(arq, open(f'{OUT}/{cargo}/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    v = sum(arq['nac'][4:])
    print(cargo, slug, 'insc', arq['nac'][0], 'emit', arq['nac'][1], 'nulos', arq['nac'][3], 'válidos', v,
          ' '.join(f"{c['s']} {x / v:.2%}" for c, x in list(zip(cands, arq['nac'][4:]))[:6]), 'mun', len(arq.get('n3', {})))

SHU = {45: '30/08/2009', 46: '16/12/2012', 47: '14/12/2014', 48: '22/10/2017', 49: '31/10/2021', 50: '27/10/2024', 51: '08/02/2026'}
SAN = {21: '29/07/2007', 23: '21/07/2013', 24: '10/07/2016', 25: '21/07/2019', 26: '10/07/2022', 27: '20/07/2025'}
for n, data in SHU.items():
    d = f'shugiin{n}'; T = titulos(d); ano = int(data[-4:])
    mun_pr = mun_sm = None
    if os.path.exists(f'{F}/{d}/shikuchouson.html'):
        M = [x for x in titulos(d, 'shikuchouson.html') if x[0]]
        if M:
            mun_pr = municipal([x for x in M if x[0].endswith('選挙区') and x[0] != '東京都選挙区'] + [('東京都', p) for k, p in M if k == '東京都選挙区'])
            mun_sm = municipal([x for x in M if not x[0].endswith('選挙区')])
    gravar('proporcional', str(ano), data, tabela_partidos(acha(T, r'^選挙区別都道府県別党派別得票数')),
           tabela_totais(acha(T, r'^都道府県別選挙区別投票総数')), tabela_eleitores(acha(T, r'^都道府県別有権者数、投票者数（比例代表）')), mun_pr)
    gravar('distrital', f'dist-{ano}', data, tabela_partidos(acha(T, r'^都道府県別届出政党等別得票数')),
           tabela_totais(acha(T, r'^都道府県別投票総数.*（小選挙区）')), tabela_eleitores(acha(T, r'^都道府県別有権者数、投票者数（小選挙区）')), mun_sm)
for n, data in SAN.items():
    d = f'sangiin{n}'; T = titulos(d); ano = int(data[-4:])
    gravar('conselheiros', f'cons-{ano}', data, tabela_partidos(acha(T, r'^都道府県別党派別得票数（比例代表）')),
           tabela_totais(acha(T, r'^都道府県別投票総数.*（比例代表）')), tabela_eleitores(acha(T, r'^都道府県別有権者数.*（比例代表）$')))
    gravar('conselheiros-pref', f'consp-{ano}', data, tabela_partidos(acha(T, r'^都道府県別党派別得票数（選挙区）')),
           tabela_totais(acha(T, r'^都道府県別投票総数.*（選挙区）')), tabela_eleitores(acha(T, r'^都道府県別有権者数.*（選挙区）$')))
