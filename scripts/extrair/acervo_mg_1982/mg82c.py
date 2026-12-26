import pickle, json, collections, difflib, unicodedata, re
def norm(s): return re.sub(r'[^A-Z ]','',''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c)!='Mn').upper()).strip()
out=pickle.load(open('/tmp/acv/work/mg82.pkl','rb'))
G=json.load(open('/home/claude/SigoliTSE/public/data/1982/governador/1/mg.json'))
gov={ib:m['c'] for ib,m in G['mun'].items()}
nomes={str(m['ibge']):m['nome'] for m in json.load(open('/home/claude/SigoliTSE/public/data/2026/municipios.json')) if m['uf']=='mg'}
L=sorted(gov,key=lambda i:norm(nomes[i]))
def munname(hw):
    mun=[w for w in hw if norm(w[4]).startswith(('MUNIC','NUNIC','HUNIC','MUXIC','MLNIC','MUNTC','MUNI'))]
    if not mun: return ''
    m=min(mun,key=lambda w:w[1]); toks=sorted([w for w in hw if abs(w[1]-m[1])<35 and m[0]+m[2]<w[0]<m[0]+1100])
    nm=[]
    for w in toks:
        if re.match(r'^N[º°o9]',w[4]) and len(w[4])<=3: break
        nm.append(w[4])
    return norm(' '.join(nm))
H=[]
for d,hw,nums in out:
    vals=collections.Counter(v for w,v in nums)
    H.append((d,munname(hw),vals))
def score(h,ib):
    d,nm,vals=h; c=gov[ib]
    s=sum(1 for v in c if v in vals and v>9)+0.3*sum(1 for v in c if v in vals and v<=9)
    if nm: s+=3*difflib.SequenceMatcher(None,nm,norm(nomes[ib])).ratio()-1.5
    return s
N,M=len(H),len(L)
import numpy as np
S=np.zeros((N+1,M+1)); B=np.zeros((N+1,M+1),dtype=np.int8)
for i in range(1,N+1):
    h=H[i-1]
    for j in range(1,M+1):
        a=S[i-1,j-1]+score(h,L[j-1]); b=S[i-1,j]; c=S[i,j-1]
        if a>=b and a>=c: S[i,j]=a;B[i,j]=0
        elif b>=c: S[i,j]=b;B[i,j]=1
        else: S[i,j]=c;B[i,j]=2
i,j=N,M; asg={}
while i>0 and j>0:
    if B[i,j]==0: asg[i-1]=(L[j-1],score(H[i-1],L[j-1])); i-=1;j-=1
    elif B[i,j]==1: i-=1
    else: j-=1
pickle.dump((asg,L),open('/tmp/acv/work/mg82asg.pkl','wb'))
weak=[(H[k][0]['pag'],H[k][0]['half'],H[k][1],nomes[ib],round(s,1)) for k,(ib,s) in sorted(asg.items()) if s<2.5]
print('assigned',len(asg),'weak',len(weak)); 
for w in weak[:60]: print(w)
print('unassigned munis',[nomes[i] for i in set(L)-{ib for ib,s in asg.values()}][:50])
