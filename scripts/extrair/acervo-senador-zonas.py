#!/usr/bin/env python3
"""Senador 1986 e 1990 por município — planilhas do acervo «senador-{ano}-no-brasil-por-zonas-eleitorais.csv» (pasta
Resultado do acervo) → data/tre/{ano}/{uf}-senador-acervo.csv (formato de scripts/tre.py).

Formato da planilha (;, UTF-8 com BOM): codigo;local;municipio;uf;mais_votado;votos_validos;eleitores_aptos;comparecimento;
votos_brancos;votos_nulos;<uma coluna por candidato>. `codigo` = IBGE do município (7 dígitos) + número da zona (4); a
linha é o município inteiro, menos nas cidades com mais de uma zona (capital de SP, Fortaleza, cidades grandes do PR),
que vêm por zona e aqui somam no município. O cabeçalho dos candidatos é só o partido (1990) ou «PARTIDO [id]» (1986:
vários por partido); o nome sai da coluna `mais_votado` (o nome que a planilha dá ao candidato mais votado da linha);
quem nunca foi o mais votado fica com a sigla do partido (ou o nome de NOMES, conferido pelo total do estado).
`votos_validos` é só a soma das colunas (não serve de conferência); brancos, nulos, aptos e comparecimento só existem
em alguns estados. Onde há os quatro, válidos + brancos + nulos = comparecimento × votos por eleitor em todas as linhas.

Só entram as UFs de UFS: as que o site não tinha por município e as que a planilha corrige (MS 1986: o arquivo do site
tinha os votos dos candidatos em dobro, a aba «1986 Senador» de data/historico/governador/MS.xlsx tem a tabela repetida;
MA 1990: o site só tinha 17 municípios). As outras UFs da planilha são iguais (ou quase) ao que o site já tem de
fonte do TRE e ficam como estão. SP 1990 fica de fora: falta a coluna de Guilherme Afif Domingos (PL, 2.491.597 votos).
Uso: python3 scripts/extrair/acervo-senador-zonas.py [pasta da planilha]
"""
import collections, csv, json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from comum import gravar

PASTA = sys.argv[1] if len(sys.argv) > 1 else '/mnt/user-data/uploads/Acervo de Mapas - Governador/Resultado'
LISTA = {m['ibge']: m for m in json.load(open('public/data/2026/municipios.json', encoding='utf8')) if m['uf'] != 'zz'}
FONTE = ('Acervo Sigoli.TSE — planilha «Senador {ano} no Brasil por zonas eleitorais» (votação por município; '
         'nas cidades com mais de uma zona, soma das zonas){extra}')

# (ano, uf): eleitos (nomes como na coluna mais_votado / NOMES) e observação da fonte
UFS = {
    (1986, 'ma'): (['Alexandre Alves Costa', 'Edison Lobão'], ''),
    (1986, 'ms'): (['Wilson Barbosa Martins', 'Rachid Saldanha Derzi'], ''),
    (1986, 'pr'): (['José Richa', 'Affonso Alves de Camargo Neto'], ''),
    (1986, 'sc'): (['Dirceu Jose Carneiro', 'Nelson Wedekin'], ''),
    (1986, 'sp'): (['Mário Covas Júnior', 'Fernando Henrique Cardoso'],
                   '. Os votos de José Maria Marin (PDS) só constam na capital; o total do estado é o oficial'),
    (1990, 'ma'): (['Epitácio Cafeteira Afonso Pereira'], ''),
    (1990, 'pr'): (['José Eduardo Andrade Vieira'],
                   '. Faltam na planilha 15 dos 323 municípios (de Adrianópolis a Antonina, Paranaguá e Xambrê): o total do estado é parcial'),
    (1990, 'sc'): (['Esperidiao Amin Helou Filho'], ''),
}
# coluna → (nome, número de urna) para quem a coluna mais_votado não nomeia (ou para pôr o número de urna)
NOMES = {
    # MS 1986: nomes e números do cabeçalho da aba «1986 Senador» (data/historico/governador/MS.xlsx); colunas casadas
    # pelos votos de cada município (a planilha do site tem os mesmos números, uma vez só)
    (1986, 'ms', 'PMDB [26600]'): ('Wilson Barbosa Martins', '154'), (1986, 'ms', 'PMDB [26601]'): ('Rachid Saldanha Derzi', '151'),
    (1986, 'ms', 'PTB [13900]'): ('Pedro Pedrossian', '141'), (1986, 'ms', 'PTB [13901]'): ('Paulo Coelho Machado', '142'),
    (1986, 'ms', 'PMDB [26602]'): ('João Totó da Camara', '155'), (1986, 'ms', 'PMDB [26603]'): ('Roberto Moaccar Orro', '152'),
    (1986, 'ms', 'PMDB [26604]'): ('Adir Pires Maia', '153'), (1986, 'ms', 'PMDB [26605]'): ('Marco Lúcio Trajano dos Santos', '156'),
    (1986, 'ms', 'PT [26700]'): ('Elvio Araújo Garabini', '132'), (1986, 'ms', 'PT [26701]'): ('Geraldo Biancatelli', '131'),
    # SP 1986: Agência Senado, «Todas as eleições para o Senado em São Paulo» (2026; dados do TSE): Hélio Bicudo (PT)
    # 2.456.837, Jacó Bittar (PT) 1.747.423, José Maria Marin (PDS) 2.256.142 — as colunas com o mesmo partido e
    # total parecido (Marin: só a capital)
    (1986, 'sp', 'PT [26700]'): ('Hélio Bicudo', ''), (1986, 'sp', 'PT [26701]'): ('Jacó Bittar', ''),
    (1986, 'sp', 'PDS [26500]'): ('José Maria Marin', ''),
    # SC 1990: Agência Senado, «Todas as eleições para o Senado em Santa Catarina» — José Fritsch (PT) 158.993 (igual)
    (1990, 'sc', 'PT'): ('José Fritsch', ''),
    (1986, 'ma', 'PFL [27401]'): ('Edison Lobão', ''),  # a planilha escreve «Edson»
}

# (ano, uf, coluna): aviso nos municípios em que a coluna vem vazia
SEM_VOTO = {(1986, 'sp', 'PDS [26500]'): 'Os votos de José Maria Marin (PDS) não constam na fonte neste município (só há os da capital); '
                                         'o total do estado no painel é o oficial (2.256.142 votos).'}

for ano in (1986, 1990):
    arq = f'{PASTA}/senador-{ano}-no-brasil-por-zonas-eleitorais.csv'
    rows = list(csv.DictReader(open(arq, encoding='utf-8-sig'), delimiter=';'))
    cols = list(rows[0].keys())[10:]
    for (a, uf), (eleitos, extra) in UFS.items():
        if a != ano: continue
        rs = [r for r in rows if r['uf'].lower() == uf]
        usadas = [c for c in cols if any(r[c].strip() for r in rs)]
        # nome: o mais_votado das linhas em que a coluna é a maior
        nomes = collections.defaultdict(collections.Counter)
        for r in rs:
            vals = {c: int(r[c]) for c in usadas if r[c].strip()}
            if vals: nomes[max(vals, key=vals.get)][r['mais_votado']] += 1
        tot = {c: sum(int(r[c] or 0) for r in rs) for c in usadas}
        usadas.sort(key=lambda c: -tot[c])
        info, sem_nome = {}, collections.Counter(c.split(' [')[0] for c in usadas if (a, uf, c) not in NOMES and not nomes[c])
        ordem = collections.Counter()
        for c in usadas:
            partido = c.split(' [')[0]
            if (a, uf, c) in NOMES: nome, num = NOMES[(a, uf, c)]
            elif nomes[c]: nome, num = nomes[c].most_common(1)[0][0], ''
            else:
                ordem[partido] += 1
                nome, num = (partido if sem_nome[partido] == 1 else f'{partido} (sem nome, {ordem[partido]}º)'), ''
            info[c] = (num or '_' + c.replace(' ', '').replace('[', '').replace(']', ''), nome, partido)
        faltam = [e for e in eleitos if e not in {v[1] for v in info.values()}]
        assert not faltam, (ano, uf, faltam)
        linhas, muns = [], collections.defaultdict(lambda: collections.Counter())
        for r in rs:
            ib = r['codigo'][:7]
            assert ib in LISTA and LISTA[ib]['uf'] == uf, (ano, uf, r['codigo'], r['municipio'])
            m = muns[ib]
            for c in usadas:
                if r[c].strip(): m[c] += int(r[c])
            for k, t in (('eleitores_aptos', '#eleitorado'), ('comparecimento', '#comparecimento'), ('votos_brancos', '#brancos'), ('votos_nulos', '#nulos')):
                if r[k].strip() and int(r[k]): m[t] += int(r[k])
        # brancos/nulos só valem com o comparecimento fechando (válidos + brancos + nulos = comparecimento × votos por eleitor)
        vpe = 2 if ano == 1986 else 1
        for ib, m in muns.items():
            if m['#comparecimento'] and (m['#brancos'] or m['#nulos']):
                assert sum(m[c] for c in usadas) + m['#brancos'] + m['#nulos'] == m['#comparecimento'] * vpe, (ano, uf, ib)
        for ib, m in sorted(muns.items()):
            for c in usadas:
                if c in m: linhas.append(('senador', 1, ib, info[c][0], info[c][1], info[c][2], m[c]))
            for t in ('#eleitorado', '#comparecimento', '#brancos', '#nulos'):
                if m[t]: linhas.append(('senador', 1, ib, t, '', '', m[t]))
        notas = {}
        for (a2, u2, c), nota in SEM_VOTO.items():
            if (a2, u2) == (ano, uf): notas.update({ib: nota for ib, m in muns.items() if c not in m})
        if notas:
            with open(f'data/tre/{ano}/{uf}-senador-acervo.notas.csv', 'w', encoding='utf8') as f:
                f.write('ibge;nota\n' + ''.join(f'{ib};{n}\n' for ib, n in sorted(notas.items())))
            print(f'   {len(notas)} municípios com aviso')
        el = {('senador', v[0]) for v in info.values() if v[1] in eleitos}
        os.makedirs(f'data/tre/{ano}', exist_ok=True)
        gravar(f'data/tre/{ano}/{uf}-senador-acervo.csv', linhas, el, FONTE.format(ano=ano, extra=extra))
        print(f'   {ano} {uf.upper()}: {len(muns)} municípios, {len(rs)} linhas · ' + ' | '.join(f'{info[c][1]} ({info[c][2]}) {tot[c]}' for c in usadas))
