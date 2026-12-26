import pickle, json, collections, re, unicodedata
def norm(s): return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c)!='Mn').upper()
out=pickle.load(open('/tmp/acv/work/mg82.pkl','rb'))
asg,L=pickle.load(open('/tmp/acv/work/mg82asg.pkl','rb'))
G=json.load(open('/home/claude/SigoliTSE/public/data/1982/governador/1/mg.json'))
gov={ib:m['c'] for ib,m in G['mun'].items()}
nomes={str(m['ibge']):m['nome'] for m in json.load(open('/home/claude/SigoliTSE/public/data/2026/municipios.json')) if m['uf']=='mg'}
res={}
stats=collections.Counter()
for k,(d,hw,nums) in enumerate(out):
    if k not in asg: continue
    ib,sc=asg[k]; c=gov[ib]
    r={'pag':d['pag'],'half':d['half'],'ib':ib}
    # locate Tancredo/Eliseu tokens
    def tok(v): 
        t=[w for w,x in nums if x==v]; return t
    T=tok(c[0]); E=tok(c[1])
    if not T or not E: stats['sem_gov_tok']+=1; r['erro']='gov'; res[ib]=r; continue
    T=T[0]; E=E[0]
    xl=T[0]+T[2]; xr=E[0]+E[2]  # right edges
    # comp
    comp=[w for w in hw if 'PAREC' in norm(w[4])]
    r['comp']=None
    if comp:
        a=comp[0]; cand=[(abs(w[1]-a[1]),x) for w,x in nums if w[0]>a[0]+a[2] and w[0]<a[0]+a[2]+500 and abs(w[1]-a[1])<45]
        if cand: r['comp']=min(cand)[1]
    # sections by y: senate heading
    sen=[w for w in hw if re.search(r'NADO|SENA|FEDERA',norm(w[4])) and w[1]>T[1]+60]
    cam=[w for w in hw if re.search(r'DEPUT|AMARA|MARA',norm(w[4])) and w[1]>T[1]+150]
    ys=min(w[1] for w in sen) if sen else T[1]+230
    yc=min(w[1] for w in cam) if cam else ys+400
    def col(y0,y1):
        L_=[];R_=[]
        for w,x in nums:
            if not (y0<w[1]<y1): continue
            re_=w[0]+w[2]
            if abs(re_-xl)<170: L_.append((w[1],x))
            elif abs(re_-xr)<170: R_.append((w[1],x))
        return [x for y,x in sorted(L_)],[x for y,x in sorted(R_)]
    gl,gr=col(T[1]-200,ys-5)
    sl,sr=col(ys+5,yc-5)
    r['gl'],r['gr'],r['sl'],r['sr']=gl,gr,sl,sr
    # gov: expect gl=[gbr,tancredo,sandra], gr=[gnu,eliseu,teo]
    gov_ok=len(gl)==3 and len(gr)==3 and gl[1]==c[0] and gr[1]==c[1] and gl[2]==c[2] and gr[2]==c[3]
    if gov_ok:
        r['gbr'],r['gnu']=gl[0],gr[0]; r['compg']=sum(c)+gl[0]+gr[0]
    if len(sl)==4 and len(sr)==4:
        r['sen']={'sbr':sl[0],'itamar':sl[1],'simao':sl[2],'joaquim':sl[3],'snu':sr[0],'marques':sr[1],'fagundes':sr[2],'vidigal':sr[3]}
        s=sum(sl)+sum(sr)
        refs=[x for x in (r.get('compg'),r['comp']) if x]
        r['sen_ok']=bool(refs) and s in refs
        r['sen_sum']=s
    stats['gov_ok' if gov_ok else 'gov_bad']+=1
    stats['sen_ok' if r.get('sen_ok') else ('sen_bad' if 'sen' in r else 'sen_shape')]+=1
    res[ib]=r
print(stats)
pickle.dump(res,open('/tmp/acv/work/mg82res.pkl','wb'))
