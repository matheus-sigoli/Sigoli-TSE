import csv, glob, re, json, sys, unicodedata, collections, itertools
def norm(s): return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c)!='Mn').upper()
def numtok(t):
    t2=t.strip('“"\'‘’|:;()[]_—-~*•.,')
    t2=t2.replace(',','.')
    if not re.fullmatch(r'[\dOo]{1,3}(\.[\dOo]{3})*', t2) or not re.search(r'\d',t2): return None
    return int(t2.translate(str.maketrans('Oo','00')).replace('.',''))
G=json.load(open('/home/claude/SigoliTSE/public/data/1982/governador/1/mg.json'))
gov={ib:m['c'] for ib,m in G['mun'].items()}
nomes={str(m['ibge']):m['nome'] for m in json.load(open('/home/claude/SigoliTSE/public/data/2026/municipios.json')) if m['uf']=='mg'}
out=[]
for f in sorted(glob.glob('/tmp/acv/mg82/ocr/*.tsv')):
    pg=int(f.split('/')[-1][:3])
    ws=[]
    for r in csv.reader(open(f,encoding='utf8',errors='replace'),delimiter='\t',quoting=csv.QUOTE_NONE):
        if len(r)<12 or r[0]!='5' or not r[11].strip(): continue
        ws.append((int(r[6]),int(r[7]),int(r[8]),int(r[9]),r[11]))
    if not ws: continue
    W=max(x+w for x,y,w,h,t in ws); mid=W/2
    for half in (0,1):
        hw=[w for w in ws if ((w[0]+w[2]/2)<mid)==(half==0)]
        nums=[(w,numtok(w[4])) for w in hw]; nums=[(w,v) for w,v in nums if v is not None]
        vals=collections.Counter(v for w,v in nums)
        # municipality by gov values
        best=None
        for ib,c in gov.items():
            sc=sum(1 for v in c if v in vals and v>9)+0.3*sum(1 for v in c if v in vals and v<=9)
            if best is None or sc>best[0]: best=(sc,ib)
        d={'pag':pg,'half':half,'ib':best[1] if best and best[0]>=2 else None,'score':best[0] if best else 0}
        out.append((d,hw,nums))
# resolve duplicates: keep best score per ib
json.dump([d for d,_,_ in out],open('/tmp/acv/work/mg82id.json','w'))
ids=collections.Counter(d['ib'] for d,_,_ in out if d['ib'])
print('halves',len(out),'identified',sum(1 for d,_,_ in out if d['ib']),'unique',len(ids),'dups',[ (nomes[i],n) for i,n in ids.items() if n>1][:20])
print('muns in gov',len(gov),'missing',len(set(gov)-set(ids)))
import pickle; pickle.dump(out,open('/tmp/acv/work/mg82.pkl','wb'))
