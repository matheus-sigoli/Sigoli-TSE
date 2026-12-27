import sys, json, os
sys.path.insert(0, os.path.dirname(__file__)); from datacross_base import *
L=json.loads(sys.argv[1]); out={'eleicoes':{}}
for eid,ufs in L.items():
    e=ELE[eid]; cam=e.get('munh') or 'mun'
    n,cols=pacote(f'v/{eid}.{cam}.bin'); u=unidades(cam); S=set(ufs); rows=[]
    for i in range(n):
        uf=int(u['uf'][i])
        if uf not in S: continue
        r={'id':u['id'][i],'uf':uf,'nome':u['nome'][i]}
        if u.get('junta') and u['junta'][i]: r['junta']=u['junta'][i]
        tem=False
        for c,a in cols.items():
            v=a[i]
            if v==v: r[c]=float(v); tem = tem or c[0]=='v' or c=='totval'
        if tem: rows.append(r)
    out['eleicoes'][eid]={'cargo':e['cargo'],'ano':e['ano'],'turno':e['turno'],'cam':cam,'fonte':e.get('fonte'),'fn':e.get('fn'),'parc':e.get('parc'),'partidos':e.get('partidos',{}),'nomes':nomes(eid),'rows':rows}
    print(eid,len(rows),file=sys.stderr)
json.dump(out,open(sys.argv[2],'w'))
