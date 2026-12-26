import pickle, json, re, glob, os, collections, itertools, sys
sys.path.insert(0,'/tmp/acv/work')
exec(open('/tmp/acv/work/mg82g.py').read().split('out={}')[0])  # LAB, NUM, parse, gov, res
KEYS=['br','nu','itamar','simao','joaquim','marques','fagundes','vidigal']
final={}; st=collections.Counter(); amb={}
for f in sorted(glob.glob('/tmp/acv/mg82/crop/*.png')):
    if '.b.' in f: continue
    ib=os.path.basename(f)[:-4]; c=gov[ib]
    passes=[p for p in (f[:-4]+'.txt',f[:-4]+'.b.txt',f[:-4]+'.e.txt') if os.path.exists(p)]
    cs=collections.defaultdict(collections.Counter); gb=collections.defaultdict(collections.Counter)
    for p in passes:
        found,sl=parse(open(p,errors='replace').read())
        g={};s={};seen=False
        for i,lab,v in found:
            if lab in ('tancredo','eliseu','sandra','teo'):
                g.setdefault(lab,v)
                if lab in ('teo','sandra'): seen=i
            elif lab in ('br','nu'):
                if (sl is not None and i>sl) or (seen is not False and i>seen): s.setdefault(lab,v)
                else: g.setdefault(lab,v)
            else: s.setdefault(lab,v)
        for k in KEYS:
            if s.get(k) is not None: cs[k][s[k]]+=1
        for k in ('br','nu'):
            if g.get(k) is not None: gb[k][g[k]]+=1
    refs=collections.Counter()
    for b in gb['br']:
        for n in gb['nu']: refs[sum(c)+b+n]+=1
    hc=res.get(ib,{}).get('comp')
    if hc: refs[hc]+=1
    if any(not cs[k] for k in KEYS): st['falta_campo']+=1; amb[ib]=('falta',dict(cs),dict(refs)); continue
    opts=[list(cs[k]) for k in KEYS]
    hits=set()
    n=1
    for o in opts: n*=len(o)
    if n>20000: st['muitas']+=1; amb[ib]=('muitas',dict(cs),dict(refs)); continue
    for comb in itertools.product(*opts):
        if sum(comb) in refs: hits.add(comb)
    if len(hits)==1:
        comb=hits.pop(); final[ib]=dict(zip(KEYS,comb)); final[ib]['comp']=sum(comb)
        # força: votos de consenso?
        st['ok']+=1
    elif len(hits)>1:
        # escolhe a de maior apoio
        sc=sorted(hits,key=lambda cb:-sum(cs[k][v] for k,v in zip(KEYS,cb)))
        top=[sum(cs[k][v] for k,v in zip(KEYS,cb)) for cb in sc]
        if top[0]>top[1]:
            final[ib]=dict(zip(KEYS,sc[0])); final[ib]['comp']=sum(sc[0]); st['ok_maioria']+=1
        else: st['ambiguo']+=1; amb[ib]=('amb',dict(cs),dict(refs))
    else: st['nao_fecha']+=1; amb[ib]=('nf',dict(cs),dict(refs))
print(st, len(final))
pickle.dump((final,amb),open('/tmp/acv/work/mg82final.pkl','wb'))
