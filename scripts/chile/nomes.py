#!/usr/bin/env python3
"""
Chile: nome pelo qual cada candidato é conhecido (com acentos e, na maioria, só o primeiro sobrenome, como na Wikipedia),
no lugar do nome completo sem acento da SERVEL. Usado por montar.py e, sozinho, corrige public/data/cl/presidente/*.json.
"""
import glob, json, unicodedata

USUAL = {
    'Alejandro Guillier Alvarez': 'Alejandro Guillier', 'Alejandro Navarro Brain': 'Alejandro Navarro', 'Alfredo Sfeir Younis': 'Alfredo Sfeir',
    'Arturo Alessandri Besa': 'Arturo Alessandri', 'Arturo Frei Bolívar': 'Arturo Frei Bolívar', 'Beatriz Sanchez Muñoz': 'Beatriz Sánchez',
    'Carolina Goic Boroevic': 'Carolina Goic', 'Cristián Reitze Campos': 'Cristián Reitze', 'Eduardo Antonio Artes Brichetti': 'Eduardo Artés',
    'Eduardo Artes Brichetti': 'Eduardo Artés', 'Eduardo Frei Ruiz-Tagle': 'Eduardo Frei Ruiz-Tagle', 'Eugenio Pizarro Poblete': 'Eugenio Pizarro',
    'Evelyn Matthei Fornet': 'Evelyn Matthei', 'Francisco Javier Errázuriz Talavera': 'Francisco Javier Errázuriz',
    'Franco Aldo Parisi Fernandez': 'Franco Parisi', 'Franco Parisi Fernandez': 'Franco Parisi', 'Gabriel Boric Font': 'Gabriel Boric',
    'Gladys Marín Millie': 'Gladys Marín', 'Harold Mayne-Nicholls Secul': 'Harold Mayne-Nicholls', 'Hernán Büchi Buc': 'Hernán Büchi',
    'Jeannette Jara Roman': 'Jeannette Jara', 'Joaquin Lavin Infante': 'Joaquín Lavín', 'Joaquín Lavin Infante': 'Joaquín Lavín',
    'Johannes Kaiser Barents-Von Hohenhagen': 'Johannes Kaiser', 'Jorge Arrate Mac-Niven': 'Jorge Arrate', 'Jose Antonio Kast Rist': 'José Antonio Kast',
    'José Piñera Echeñique': 'José Piñera', 'Manfred Max Neef': 'Manfred Max-Neef', 'Marcel Claude Reyes': 'Marcel Claude',
    'Marco Antonio Enriquez-Ominami Gumucio': 'Marco Enríquez-Ominami', 'Marco Enriquez-Ominami Gumucio': 'Marco Enríquez-Ominami',
    'Marco Enríquez-Ominami Gumucio': 'Marco Enríquez-Ominami', 'Michelle Bachelet Jeria': 'Michelle Bachelet', 'Patricio Aylwin Azócar': 'Patricio Aylwin',
    'Ricardo Israel Zipper': 'Ricardo Israel', 'Ricardo Lagos Escobar': 'Ricardo Lagos', 'Roxana Miranda Meneses': 'Roxana Miranda',
    'Sara María Larraín Ruiz-Tagle': 'Sara Larraín', 'Sebastian Piñera Echenique': 'Sebastián Piñera', 'Sebastian Sichel Ramirez': 'Sebastián Sichel',
    'Sebastián Piñera Echenique': 'Sebastián Piñera', 'Sebastián Piñera Echeñique': 'Sebastián Piñera', 'Tomas Hirsch Goldschmidt': 'Tomás Hirsch',
    'Tomas Jocelyn-Holt Letelier': 'Tomás Jocelyn-Holt', 'Yasna Provoste Campillay': 'Yasna Provoste',
}


def usual(n):
    return USUAL.get(n, n)


if __name__ == '__main__':
    for f in sorted(glob.glob('public/data/cl/presidente/*.json')):
        d = json.load(open(f))
        for c in d['cands']:
            c['n'] = usual(c['n'])
        # exterior sem "votos emitidos" na fonte: soma de brancos, nulos e votos aos candidatos
        if d.get('ext') and not d['ext'][1]:
            d['ext'][1] = sum(d['ext'][2:])
        json.dump(d, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
        print(f, [c['n'] for c in d['cands']][:3])
