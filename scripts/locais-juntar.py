"""Junta os locais de votação de um país num arquivo por n1 com todas as eleições (ADR 0086):
public/data/{pasta}/locais/{eleicao}/{n1}.json -> public/data/{pasta}/locais/{n1}.json = {eleicao: locais, ...}.
Se houver public/geo/{pasta}/distritos/{n1}.json (malha dos bairros/bureaux), ela entra no mesmo arquivo, em "_malha".
Pode rodar de novo depois de gerar mais eleições: junta ao arquivo que já existe.
Uso: python3 scripts/locais-juntar.py fr ru"""
import json, os, shutil, sys

for pasta in sys.argv[1:]:
    raiz = f'public/data/{pasta}/locais'
    geo = f'public/geo/{pasta}/distritos'
    eleicoes = sorted(d for d in os.listdir(raiz) if os.path.isdir(os.path.join(raiz, d)))
    por_n1 = {}
    for f in os.listdir(raiz):
        if f.endswith('.json'):
            por_n1[f] = json.load(open(os.path.join(raiz, f)))
    for e in eleicoes:
        for f in sorted(os.listdir(os.path.join(raiz, e))):
            por_n1.setdefault(f, {})[e] = json.load(open(os.path.join(raiz, e, f)))
    if os.path.isdir(geo):
        for f in os.listdir(geo):
            if f in por_n1:
                por_n1[f]['_malha'] = json.load(open(os.path.join(geo, f)))
                os.remove(os.path.join(geo, f))
        if not os.listdir(geo):
            os.rmdir(geo)
    for f, m in por_n1.items():
        with open(os.path.join(raiz, f), 'w') as o:
            json.dump(m, o, ensure_ascii=False, separators=(',', ':'))
    for e in eleicoes:
        shutil.rmtree(os.path.join(raiz, e))
    print(pasta, len(eleicoes), 'eleições novas ->', len(por_n1), 'arquivos')
