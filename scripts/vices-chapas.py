"""
Vices das chapas de Presidente (ADR 0152): República Velha (o vice da mesma chapa, votado em separado; o site tem a eleição
de Vice à parte) e ditadura (eleição indireta; o vice é do mesmo partido). Grava `vices` nos candidatos de Presidente em
todos os arquivos do ano (br, estados e UFs). Só as chapas conhecidas; os avulsos ficam sem vice.
Uso: python3 scripts/vices-chapas.py
"""
import glob, json

CHAPAS = {
    1894: {'Prudente de Morais': ('Manuel Vitorino', 'PR FEDERAL')},
    1898: {'Campos Salles': ('Rosa e Silva', 'PR-PE'), 'Lauro Sodré': ('Fernando Lobo', 'PR FEDERAL')},
    1902: {'Rodrigues Alves': ('Silviano Brandão', 'PRM')},
    1906: {'Afonso Pena': ('Nilo Peçanha', 'PR-RJ')},
    1910: {'Hermes da Fonseca': ('Wenceslau Brás', 'PRM'), 'Ruy Barbosa': ('Albuquerque Lins', 'PRP')},
    1914: {'Wenceslau Brás': ('Urbano Santos', 'PRCON')},
    1918: {'Rodrigues Alves': ('Delfim Moreira', 'PRM')},
    1922: {'Artur Bernardes': ('Urbano Santos', 'PR-MA'), 'Nilo Peçanha': ('José Joaquim Seabra', 'PRD-BA')},
    1926: {'Washington Luís': ('Melo Viana', 'PRM')},
    1930: {'Júlio Prestes': ('Vital Soares', 'PR-BA'), 'Getúlio Vargas': ('João Pessoa', 'AL'), 'Minervino de Oliveira': ('Gastão Valentim', 'PCB')},
    # ditadura: o vice é do mesmo partido do candidato
    1966: {'Costa e Silva': ('Pedro Aleixo', 'ARENA')},
    1974: {'Ernesto Geisel': ('Adalberto Pereira dos Santos', 'ARENA'), 'Ulysses Guimarães': ('Barbosa Lima Sobrinho', 'MDB')},
    1978: {'João Figueiredo': ('Aureliano Chaves', 'ARENA'), 'Euler Bentes Monteiro': ('Paulo Brossard', 'MDB')},
    1985: {'Tancredo Neves': ('José Sarney', 'PMDB'), 'Paulo Maluf': ('Flávio Marcílio', 'PDS')},
}

def aplicar(ano: int, arq: dict) -> bool:
    mudou = False
    for c in arq.get('cands', []):
        v = CHAPAS.get(ano, {}).get(c['nome'])
        if v and not any(x.get('tipo') == 'v' for x in c.get('vices') or []):
            c['vices'] = [{'tipo': 'v', 'nome': v[0], 'partido': v[1]}]; mudou = True
    return mudou

if __name__ == '__main__':
    n = 0
    for ano in CHAPAS:
        for f in glob.glob(f'public/data/{ano}/presidente/*/*.json'):
            d = json.load(open(f, encoding='utf-8'))
            if aplicar(ano, d):
                json.dump(d, open(f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); n += 1
    print(n, 'arquivos com vices')
