import csv, glob, re, json, sys, unicodedata, collections
sys.path.insert(0,'/home/claude/SigoliTSE/scripts/extrair')
def norm(s): return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c)!='Mn').upper()
def numtok(t):
    t2=t.strip('“"\'‘’|:;()[]_—-')
    t2=t2.replace(',','.')
    if not re.fullmatch(r'[\dOoSlI]{1,3}(\.[\dOoSlI]{3})*|[\dOo]{1,6}', t2): return None
    if not re.search(r'\d',t2): return None
    t2=t2.translate(str.maketrans('OoSlI','00511')).replace('.','')
    return int(t2)
ANC={'tancredo':['TANCREDO','TANCRED','TAMCREDO','TEMEREDO','TANERED'],'eliseu':['ELISEU','ELISCU','FLISEU'],'sandra':['SANDRA'],'teotonio':['TEOTONIO','TEOTOMIO','TEOTÔNIO'],
     'itamar':['ITAMAR'],'simao':['SIMAO','SINAO','SIMIO','SIMÃO','SINIAO'],'marques':['MARQUES','MARQUCS','NARQUES'],'fagundes':['FAGUNDES','FAGUNDOS','FACUNDES'],'joaquim':['JOAQUIM','JOAQUIN'],'vidigal':['VIDIGAL','VIDICAL','VIDIGEL']}
def match(w,keys):
    n=norm(w)
    return any(n.startswith(k[:5]) or k in n for k in keys)
res=[]
for f in sorted(glob.glob('/tmp/acv/mg82/ocr/*.tsv')):
    pg=int(f.split('/')[-1][:3])
    ws=[]
    for r in csv.reader(open(f,encoding='utf8',errors='replace'),delimiter='\t',quoting=csv.QUOTE_NONE):
        if len(r)<12 or r[0]!='5' or not r[11].strip(): continue
        ws.append((int(r[6]),int(r[7]),int(r[8]),int(r[9]),r[11]))
    if not ws: continue
    W=max(x+w for x,y,w,h,t in ws)
    mid=W/2
    for half in (0,1):
        hw=[w for w in ws if (w[0]<mid)==(half==0)]
        if not hw: continue
        x0=min(w[0] for w in hw)
        def find(keys, ylo=-1, yhi=1e9):
            return [w for w in hw if match(w[4],keys) and ylo<w[1]<yhi]
        def numright(a, maxdx=720, dy=55):
            best=None
            for w in hw:
                v=numtok(w[4])
                if v is None: continue
                if w[0]<=a[0]+a[2] or w[0]>a[0]+maxdx: continue
                d=abs((w[1]+w[3]/2)-(a[1]+a[3]/2))
                if d>dy: continue
                sc=d*3+(w[0]-a[0])*0.05
                if best is None or sc<best[0]: best=(sc,v,w)
            return best
        sen=[w for w in hw if norm(w[4]).startswith(('SENADO','SEHADO','SENAD'))]
        cam=[w for w in hw if norm(w[4]).startswith(('CAMARA','CÂMARA','AMARA','CAMAR'))]
        ysen=sen[0][1] if sen else None; ycam=cam[0][1] if cam else 1e9
        d={'pag':pg,'half':half}
        mun=[w for w in hw if norm(w[4]).startswith(('MUNIC','NUNIC','MLNIC','HUNIC','MUXIC','MUSIC'))]
        if mun:
            m=mun[0]; toks=[w for w in hw if abs(w[1]-m[1])<35 and m[0]<w[0]<m[0]+1150 and w is not m]
            toks.sort(); nm=[]
            for w in toks:
                if norm(w[4]).startswith(('Nº','N°','NO','N9')) and len(w[4])<=3: break
                nm.append(w[4])
            d['mun']=' '.join(nm).strip('_ ')
        else: d['mun']=''
        comp=[w for w in hw if 'PARECIM' in norm(w[4]) or 'PAREC' in norm(w[4])]
        d['comp']=numright(comp[0],maxdx=900)[1] if comp and numright(comp[0],maxdx=900) else None
        el=[w for w in hw if 'ELEITORA' in norm(w[4]) and '82' in w[4]] 
        for k,keys in ANC.items():
            lo,hi=(-1,ysen or 1e9) if k in ('tancredo','eliseu','sandra','teotonio') else ((ysen or -1)-20,ycam)
            a=find(keys,lo,hi)
            d[k]=None
            for aa in a:
                b=numright(aa)
                if b: d[k]=b[1]; break
        # brancos/nulos por seção
        for sec,lo,hi in (('g',-1,ysen or 1e9),('s',(ysen or 1e9)-20,ycam)):
            br=[w for w in hw if lo<w[1]<hi and re.match(r'^(BRAN|BRAN|ERAN|BRAG|BRAX|FRAN|BIAN|BRIN|BRAM|BRAH|PRAN|IRAN|BRA|RRAN|BKAN)',norm(w[4]))]
            nu=[w for w in hw if lo<w[1]<hi and re.search(r'(NULOS|ULOS|XULOS|NUL0S)',norm(w[4]))]
            d[sec+'br']=None; d[sec+'nu']=None
            if not br and sec=='g':
                # 'VOTOS ...' left-most occurrence in governor section, not followed by NULOS
                vs=[w for w in hw if lo<w[1]<hi and norm(w[4]).startswith('VO') and w[0]<x0+300]
                br=vs[:1]
            if not br and sec=='s':
                vs=[w for w in hw if lo<w[1]<hi and norm(w[4]).startswith('VO') and w[0]<x0+300]
                br=vs[:1]
            for a in br:
                b=numright(a,maxdx=500)
                if b: d[sec+'br']=b[1]; break
            for a in nu:
                b=numright(a,maxdx=500)
                if b: d[sec+'nu']=b[1]; break
        res.append(d)
json.dump(res,open('/tmp/acv/work/mg82raw.json','w'),ensure_ascii=False)
print(len(res))
