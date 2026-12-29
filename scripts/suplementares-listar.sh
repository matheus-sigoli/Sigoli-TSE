#!/bin/bash
# Curitiba 2016: locais por turno no cadastro e na votação por seção; só imprime
B=https://cdn.tse.jus.br/estatistica/sead/odsele
mkdir -p t && cd t
curl -s -o v.zip $B/votacao_secao/votacao_secao_2016_PR.zip
curl -s -o e.zip $B/eleitorado_locais_votacao/eleitorado_local_votacao_2016.zip
unzip -o -q v.zip; unzip -o -q e.zip '*PR*' '*_PR.csv' 2>/dev/null || unzip -o -q e.zip
ls -la
V=$(ls votacao_secao_2016_PR.csv); E=$(ls eleitorado_local_votacao_2016*PR*.csv 2>/dev/null || ls eleitorado_local_votacao_2016.csv)
head -1 $E | iconv -f latin1 -t utf8
python3 - "$V" "$E" <<'PY'
import csv,sys,collections
csv.field_size_limit(10**9)
def rd(p):
    with open(p,encoding='latin1') as f:
        r=csv.reader(f,delimiter=';'); h=next(r); ix={k:i for i,k in enumerate(h)}
        for row in r: yield ix,row
vl=collections.defaultdict(dict); votos=collections.Counter()
for ix,r in rd(sys.argv[1]):
    if r[ix['CD_MUNICIPIO']]!='75353' or r[ix['CD_CARGO']]!='11': continue
    t=r[ix['NR_TURNO']]; s=(r[ix['NR_ZONA']],r[ix['NR_SECAO']])
    vl[t][s]=r[ix['NR_LOCAL_VOTACAO']]; votos[(t,s)]+=int(r[ix['QT_VOTOS']])
for t in sorted(vl): print('votacao turno',t,'secoes',len(vl[t]),'locais',len(set((z,l) for (z,_),l in vl[t].items())))
el=collections.defaultdict(dict); princ=collections.defaultdict(dict); datas=collections.Counter()
for ix,r in rd(sys.argv[2]):
    if r[ix['CD_MUNICIPIO']]!='75353': continue
    t=r[ix['NR_TURNO']]; s=(r[ix['NR_ZONA']],r[ix['NR_SECAO']])
    datas[(t,r[ix.get('DT_ELEICAO',0)])]+=1
    el[t][s]=r[ix['NR_LOCAL_VOTACAO']]; princ[t][s]=r[ix['NR_SECAO_PRINCIPAL']] if 'NR_SECAO_PRINCIPAL' in ix else ''
print('datas cadastro',datas)
for t in sorted(el): print('cadastro turno',t,'secoes',len(el[t]),'locais',len(set((z,l) for (z,_),l in el[t].items())), 'agregadas',sum(1 for v in princ[t].values() if v not in('','-1','0','#NULO')))
# compare
for t in ('1','2'):
    dif=[(s,el[t].get(s),vl[t].get(s)) for s in vl.get(t,{}) if el[t].get(s)!=vl[t].get(s)]
    print('turno',t,'secoes com local diferente cadastro x votacao',len(dif),dif[:8])
    falta=[s for s in vl.get(t,{}) if s not in el[t]]; print('  secoes votadas sem cadastro',len(falta))
dif12=[(s,el['1'].get(s),el['2'].get(s)) for s in el.get('2',{}) if el['1'].get(s)!=el['2'].get(s)]
print('cadastro t1 x t2 diferentes',len(dif12),dif12[:8])
PY
