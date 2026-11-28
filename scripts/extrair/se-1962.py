#!/usr/bin/env python3
"""Sergipe 1962, Governador por município: planilha SERGIPE.xlsx do acervo (aba 1962), copiada em
data/tre/fontes/se-1962/governador.txt. Colunas da planilha: PSD = João de Seixas Dória (eleito, Aliança Social
Democrática) e UDN = Leandro Maynard Maciel (Aliança Nacional Trabalhista). Uso: python3 scripts/extrair/se-1962.py"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from comum import gravar, chave
C = [('JOÃO DE SEIXAS DÓRIA', 'PSD'), ('LEANDRO MAYNARD MACIEL', 'UDN')]
s = []
for l in open('data/tre/fontes/se-1962/governador.txt', encoding='utf8'):
    if l.startswith('#') or not l.strip(): continue
    p = l.strip().split(';')
    for (n, pt), v in zip(C, p[2:4]): s.append(('governador', 1, p[0], '_' + chave(n), n, pt, int(v)))
gravar('data/tre/1962/se.csv', s, {('governador', '_' + chave(C[0][0])): 'S'},
       fonte='Acervo Sigoli.TSE, planilha de Sergipe (Governador de 1962 por município)')
