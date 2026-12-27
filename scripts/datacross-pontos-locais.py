#!/usr/bin/env python3
"""
Locais de votação de 1998 a 2024 com o ponto aproximado (ou sem ponto) recebem a coordenada do DataCross (camada «loc»,
v/_u.loc.json, @datacross_br e @mroctoz) quando ele tem o mesmo local (mesma cidade e zona, nome parecido: ao menos 60%
das palavras) com a coordenada de uma fonte boa: TSE, CEM/USP, CNEFE (estabelecimento ou endereço) ou INEP. Depois,
refazer as áreas: node scripts/areas-ano.mjs --ano {ano}.
Uso: python3 scripts/datacross-pontos-locais.py -w public/geo/{1998,20??}/locais
"""
import json,glob,os,re,sys,unicodedata
from collections import defaultdict
BOM={'TSE','CEM/USP','CNEFE, estabelecimento','CNEFE, endereço','INEP, cadastro de escolas (nome e endereço)'}
VAZIO={'DE','DA','DO','DOS','DAS','E','ESCOLA','EE','EM','EMEF','EMEI','ESTADUAL','MUNICIPAL','PROF','PROFESSOR','PROFESSORA','COLEGIO','GRUPO','ESC','EST','MUN','DR','DONA','D','UNIDADE','ESCOLAR','CENTRO','EDUCACIONAL'}
def pal(s):
    s=unicodedata.normalize('NFD',s or '').encode('ascii','ignore').decode().upper()
    return set(re.sub(r'[^A-Z0-9 ]',' ',s).split())-VAZIO
u=json.load(open(os.path.join(os.environ.get('DATACROSS_CACHE', '/home/claude/dc/hf/'), 'v___u.loc.json')))
idx=defaultdict(list)
for i in range(len(u['id'])):
    if u['orig'][i] in BOM and u['x'][i] is not None:
        idx[(str(u['mun'][i]),int(u['zona'][i] or 0))].append(i)
P={i:pal(u['nome'][i]) for k in idx for i in idx[k]}
def fix(path,ano,escrever=False):
    g=json.load(open(path));C=g['campos'];I={k:C.index(k) for k in C}
    tot=fx=0
    for r in g['l']:
        if not (r[I['lon']] is None or ('aprox' in I and r[I['aprox']])): continue
        tot+=1
        pa=pal(r[I['nome']]); best=None;bs=0
        for i in idx.get((str(r[I['ibge']]),int(r[I['zona']])),[]):
            if ano and str(ano) not in u['anos'][i].split() and u['orig'][i]!='TSE': pass
            s=len(pa&P[i])/max(1,len(pa|P[i]))
            if s>bs: best,bs=i,s
        if best is not None and bs>=0.6:
            fx+=1
            if escrever:
                r[I['lon']]=u['x'][best]; r[I['lat']]=u['y'][best]
                if 'aprox' in I: r[I['aprox']]=0
    if escrever and fx: json.dump(g,open(path,'w'),ensure_ascii=False,separators=(',',':'))
    return tot,fx
if __name__=='__main__':
    esc='-w' in sys.argv
    for d in [a for a in sys.argv[1:] if a!='-w']:
        ano=re.search(r'/(\d{4})/',d); ano=ano.group(1) if ano else '2026'
        T=F=0
        for f in sorted(glob.glob(d+'/*.json')):
            t,x=fix(f,ano,esc); T+=t;F+=x
        print(d,T,F)
