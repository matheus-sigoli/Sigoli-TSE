#!/usr/bin/env python3
"""
Paraíba, eleições majoritárias de 1945 a 1990 por município: Sistema de Histórico de Eleições do TRE-PB
(https://apps.tre-pb.jus.br/she/, "Consultar votação por município" de cada cargo). Baixado pelo navegador (o sistema é
JSF: escolhe a eleição, o cargo e cada município) e guardado em data/tre/fontes/pb-she/{ano}.json:
{cargo: {"estado": [[nome, partido, votos, situação]…], "mun": {município: [[…]…]}}}. Linhas "Votos brancos",
"Votos nulos", "Total apurado", "Eleitorado", "Abstenção" = totais.
- Nome do município da época → IBGE de hoje (APELIDOS abaixo, além do de comum.py).
- O cargo que já tem a Paraíba no site por outra fonte (Presidente e Vice de 1950 e 1955, do banco de dados do acervo;
  Governador de 1982, do TSE) não é regravado.
- O total do estado (a linha do sistema) vai para data/oficial/{ano}.csv: o mapa por município soma só os municípios,
  e o total do estado é o oficial do TRE-PB.
Arquivos: {ano}.json (1º turno) e {ano}-2.json. Saída: data/tre/{ano}/pb-she[-2].csv. Uso: python3 scripts/extrair/tre-pb-she.py
"""
import csv, glob, json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from comum import gravar, chave, ibge_por_nome

APELIDOS = {'ANTENORNAVARRO': 'São João do Rio do Peixe', 'BATALHAO': 'Taperoá', 'BONITO': 'Bonito de Santa Fé',
            'BOQUEIRAODOSCOCHOS': 'Igaracy', 'CRUZDOESPSANTO': 'Cruz do Espírito Santo', 'CUREMAS': 'Coremas',
            'DESTERRODEMALTA': 'Vista Serrana', 'IBIAPINOPOLIS': 'Soledade', 'JATOBA': 'São José de Piranhas',
            'MAGUARI': 'Cruz do Espírito Santo', 'MISERICORDIA': 'Itaporanga', 'SOUZA': 'Sousa', 'TABAIANA': 'Itabaiana',
            'CAJA': 'Caldas Brandão', 'SAOSEBDELAGOADEROCA': 'São Sebastião de Lagoa de Roça'}
CARGO = {'Presidente': 'presidente', 'Vice Presidente': 'vice-presidente', 'Governador': 'governador',
         'Vice-Governador': 'vice-governador', 'Senador': 'senador'}
TOTAIS = {'Votos brancos': '#brancos', 'Votos nulos': '#nulos', 'Eleitorado': '#eleitorado', 'Abstenção': '#abstencao',
          'Total apurado': '#comparecimento'}
# partido quando o sistema não diz (a coluna vem vazia em várias eleições antigas)
PARTIDO = {(1947, 'OSVALDOTRIGUEIRODEAMELO'): 'UDN', (1947, 'ALCIDESVIEIRACARNEIRO'): 'PSD', (1947, 'JOSETARGINO'): 'UDN',
           (1947, 'ODIVIOBORBADUARTE'): 'PSD', (1947, 'JOSEAMERICODEALMEIDA'): 'UDN', (1950, 'JOAOFERNANDESDELIMA'): 'PSD',
           (1950, 'RENATORIBEIROCOUTINHO'): 'UDN', (1950, 'JOSEPEREIRALIRA'): 'UDN', (1958, 'JOSEAMERICODEALMEIDA'): 'UDN',
           (1962, 'JOAOAGRIPINOFILHO'): 'UDN', (1962, 'ALUISIOAFONSOCAMPOS'): 'UDN', (1962, 'JOSEJOFFILYBEZERRADEMELO'): 'PSB',
           (1947, 'JOSEVANDREGISELODEADIAS'): 'PCB', (1945, 'LUISCARLOSPRESTES'): 'PCB', (1962, 'ARGEMIRODEFIGUEIREDO'): 'PTB', (1962, 'DRAULTERNANYDEMELOESILVA'): 'PSD',
           (1965, 'JOAOAGRIPINOFILHO'): 'UDN', (1965, 'RUYCARNEIRO'): 'PSD'}
OUTRA_FONTE = {(1950, 'presidente'), (1950, 'vice-presidente'), (1955, 'presidente'), (1955, 'vice-presidente'), (1982, 'governador')}
FONTE = 'TRE-PB, Sistema de Histórico de Eleições (apps.tre-pb.jus.br/she), votação por município'
achar0 = ibge_por_nome('pb')
achar = lambda n: achar0(APELIDOS.get(chave(n), n))
num = lambda s: int(s.replace('.', '')) if s and s.replace('.', '').isdigit() else 0
nome_de = lambda s: re.split(r'\s*\n\s*', s)[0].strip()

for arq in sorted(glob.glob('data/tre/fontes/pb-she/*.json')):
    ano = int(os.path.basename(arq)[:4]); turno = 2 if '-2' in os.path.basename(arq) else 1
    d = json.load(open(arq, encoding='utf8'))
    linhas, eleitos, oficial = [], {}, []
    # o sistema mostra o PDS de 1986 com o nome de 1993 (PPR)
    partido = lambda n, p: PARTIDO.get((ano, chave(n))) or ('PDS' if (ano, p) == (1986, 'PPR') else p) or 'N/I'
    for cargo_she, x in d.items():
        cargo = CARGO[cargo_she]
        vagas = sum(r[3].startswith('Eleito') for r in x['estado'])
        if (ano, cargo) in OUTRA_FONTE or not any(num(r[2]) for r in x.get('estado') or []): continue  # (eleição indireta: sem votos)
        # 1945, Presidente: o total da PB já está em data/oficial/1945.csv (planilha por estado)
        so_mun = (ano, cargo) == (1945, 'presidente')
        for r in x['estado']:
            if so_mun: break
            if r[0] in TOTAIS or r[0].startswith('Votos'): continue
            if num(r[2]) == 0: continue  # sem voto (ex.: 1978, o senador eleito pela Assembleia)
            n = nome_de(r[0]); p = partido(n, r[1])
            if r[3].startswith('Eleito'): eleitos[(cargo, '_' + chave(n), turno)] = 'S'
            oficial.append((cargo, turno, 'pb', n, p, num(r[2]), 'S' if r[3].startswith('Eleito') else '', FONTE))
        for r in x['estado']:
            if r[0] in ('Votos brancos', 'Votos nulos') and not so_mun: oficial.append((cargo, turno, 'pb', TOTAIS[r[0]], '', num(r[2]), '', FONTE))
        for mun, rows in (x.get('mun') or {}).items():
            ib = achar(mun)
            if ib == '2500700' and ano < 1960: ib = '2513307'  # Antenor Navarro: na malha antiga, o código é o de Santa Helena
            if not ib: continue
            tt = {r[0]: num(r[2]) for r in rows}
            ruim = tt.get('Eleitorado', 0) and tt.get('Total apurado', 0) > tt['Eleitorado']
            for r in rows:
                if r[0] in TOTAIS:
                    # com duas vagas (Senado), o "total apurado" conta votos (dois por eleitor) e a abstenção sai negativa:
                    # fica só brancos e nulos; eleitorado e abstenção também saem quando o total passa do eleitorado
                    if TOTAIS[r[0]] in ('#comparecimento', '#eleitorado', '#abstencao') and (vagas > 1 or ruim): continue
                    linhas.append((cargo, turno, ib, TOTAIS[r[0]], '', '', num(r[2]))); continue
                n = nome_de(r[0]); p = partido(n, r[1])
                linhas.append((cargo, turno, ib, '_' + chave(n), n, p, num(r[2])))
    if linhas:
        os.makedirs(f'data/tre/{ano}', exist_ok=True)
        gravar(f'data/tre/{ano}/pb-she{"-2" if turno == 2 else ""}.csv', linhas, eleitos, fonte=FONTE)
    # total oficial do estado (também os cargos sem nada por município, ex.: Senador de 1970)
    p = f'data/oficial/{ano}.csv'
    # as linhas dos outros estados ficam como estão no arquivo (texto igual)
    velhas = open(p, encoding='utf8').read().rstrip('\n').split('\n')[1:] if os.path.exists(p) else []
    velhas = [l for l in velhas if not (next(csv.reader([l], delimiter=';'))[-1] == FONTE and l.split(';')[1] == str(turno))]
    with open(p, 'w', encoding='utf8', newline='') as f:
        f.write('cargo;turno;uf;candidato;partido;votos;eleito;fonte\n')
        for l in velhas: f.write(l + '\n')
        w = csv.writer(f, delimiter=';', lineterminator='\n')
        for r in oficial: w.writerow(r)
    print(ano, len(oficial), 'linhas do estado')
