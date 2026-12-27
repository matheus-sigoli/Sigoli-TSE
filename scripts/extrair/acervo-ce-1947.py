#!/usr/bin/env python3
"""Ceará 1947, Governador por município — recorte de jornal do acervo («CE 1947 Governador»: «A apuração do Estado»,
municípios do interior + Fortaleza, Faustino × Onofre). A soma do interior dá 123.290 para Faustino (o jornal imprime
123.340: uma linha difere em 50 votos, ilegível na imagem) e 111.939 para Onofre (confere); com Fortaleza, 146.815 e 123.857.
É uma apuração quase final: o total oficial (Wikipedia, data/oficial/1947.csv) é 147.911 × 124.852.
Nomes de 1947 → municípios da malha de 1940 (os nomes mudaram em 1943): Acopiara = Afonso Pena, Anacetaba = São Gonçalo,
Cariríaçu = São Pedro, Caucaia = Soure, Coreaú = Palma, Guaraciaba = Campo Grande, Itapagé = São Francisco, Jaguaruana = União,
Jucás = São Mateus, Licânia = Santana, Mombaça = Maria Pereira, Pacajús = Guarani, Reriutaba = Santa Cruz, Solonópolis =
Cachoeira, Joazeiro = Juazeiro, B. Santo = Brejo Santo, S. Pompeu = Senador Pompeu.
Uso: python3 scripts/extrair/acervo-ce-1947.py → data/tre/1947/ce-jornal.csv"""
import json, os, re, sys, unicodedata
sys.path.insert(0, os.path.dirname(__file__))
from comum import gravar
D = """Acaraú;3633;3255
Acopiara;1119;1239
Anacetaba;2651;1965
Aquiraz;674;828
Aracati;2048;1676
Aracoiaba;544;678
Araripe;161;717
Assaré;1158;860
Aurora;1848;630
Baixio;876;1639
Barbalha;605;1631
Baturité;1398;1835
Boa Viagem;672;661
B. Santo;1242;1667
Camocim;3030;572
Campos Sales;1234;1121
Canindé;1665;1385
Cariríaçu;522;810
Cariré;986;1273
Cascavel;1342;2303
Caucaia;2760;1031
Cedro;1738;1005
Coreaú;1915;898
Crateús;2540;963
Crato;2492;2559
Frade;802;1002
Granja;2920;1711
Guaraciaba;460;606
Ibiapina;927;1229
Icó;1678;1066
Iguatu;2673;2702
Independência;1570;1967
Ipu;1751;1078
Ipueiras;1535;1182
Itapagé;1637;2330
Itapipoca;3220;3241
Jaguaribe;1196;690
Jaguaruana;1305;1748
Jardim;1767;1512
Joazeiro;1852;1654
Jucás;1905;889
Lavras;997;2024
Licânia;1123;1477
Limoeiro;2108;2374
Maranguape;2142;2577
Massapê;1716;2019
Mauriti;821;639
Milagres;1318;1950
Missão Velha;1291;1050
Mombaça;1576;1181
Morada Nova;1906;646
Nova Russas;2366;1212
Pacajús;795;580
Pacatuba;1094;848
Pacoti;1213;1759
Pedra Branca;1469;612
Pentecoste;1353;1015
Pereiro;1193;1114
Quixadá;2479;2687
Quixará;262;691
Quixeramobim;1178;2517
Redenção;1027;719
Reriutaba;1080;807
Russas;2163;1626
Saboeiro;1332;1045
Santanópole;1016;637
Santa Quitéria;1955;1527
São Benedito;2820;1512
S. Pompeu;1382;1999
Sobral;3325;6118
Solonópolis;1161;816
Tamboril;2048;1412
Tauá;2668;2431
Tianguá;1239;790
Ubajara;1563;824
Uruburetama;1913;1146
Várzea Alegre;1210;953
Viçosa;937;797
Fortaleza;23525;11918"""

ANTIGO = {'Acopiara': 'Afonso Pena', 'Anacetaba': 'São Gonçalo', 'Cariríaçu': 'São Pedro', 'Caucaia': 'Soure', 'Coreaú': 'Palma',
          'Guaraciaba': 'Campo Grande', 'Itapagé': 'São Francisco', 'Jaguaruana': 'União', 'Jucás': 'São Mateus', 'Licânia': 'Santana',
          'Mombaça': 'Maria Pereira', 'Pacajús': 'Guarani', 'Reriutaba': 'Santa Cruz', 'Solonópolis': 'Cachoeira', 'Joazeiro': 'Juazeiro',
          'B. Santo': 'Brejo Santo', 'S. Pompeu': 'Senador Pompeu'}
k = lambda s: re.sub(r'[^A-Z]', '', ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn').upper())
t = json.load(open('public/geo/1947/uf/ce.json'))
ids = {k(g['properties']['n']): str(g['id']) for g in t['objects']['municipios']['geometries']}
linhas = []
for l in D.split('\n'):
    n, f, o = l.split(';')
    ib = ids[k(ANTIGO.get(n, n))]
    linhas += [('governador', 1, ib, '_FAUSTINO', 'FAUSTINO ALBUQUERQUE', 'UDN', int(f)), ('governador', 1, ib, '_ONOFRE', 'ONOFRE GOMES', 'PSD', int(o))]
assert len({x[2] for x in linhas}) == 79
gravar('data/tre/1947/ce-jornal.csv', linhas, {('governador', '_FAUSTINO')},
       'Acervo Sigoli.TSE — recorte de jornal «A apuração do Estado» (Governador 1947 por município, apuração quase final)')
