import pickle, json, re, sys, subprocess, os
from PIL import Image
out=pickle.load(open('/tmp/acv/work/mg82.pkl','rb'))
asg,L=pickle.load(open('/tmp/acv/work/mg82asg.pkl','rb'))
G=json.load(open('/home/claude/SigoliTSE/public/data/1982/governador/1/mg.json'))
gov={ib:m['c'] for ib,m in G['mun'].items()}
os.makedirs('/tmp/acv/mg82/crop',exist_ok=True)
import unicodedata
def norm(s): return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c)!='Mn').upper()
info={}
for k,(d,hw,nums) in enumerate(out):
    if k not in asg: continue
    ib,sc=asg[k]
    # anchor: block top-left = min x of words in half, 'SENADO' heading y, 'CAMARA' heading y
    xs=sorted(w[0] for w in hw); x0=xs[len(xs)//50] if xs else 0
    xmax=sorted(w[0]+w[2] for w in hw)[-max(1,len(hw)//50)]
    sen=[w for w in hw if re.search(r'SENAD|NADO|FEDERA|PEDERA',norm(w[4]))]
    cam=[w for w in hw if re.search(r'DEPUT|CAMARA|AMARA',norm(w[4]))]
    vot=[w for w in hw if re.search(r'GOVERN|OVERNA',norm(w[4]))]
    ys=min((w[1] for w in sen),default=None); yc=min((w[1] for w in cam if ys is None or w[1]>ys+150),default=None)
    info[ib]=(d['pag'],d['half'],x0,xmax,ys,yc)
pickle.dump(info,open('/tmp/acv/work/mg82info.pkl','wb'))
import collections
print(collections.Counter((v[4] is not None, v[5] is not None) for v in info.values()))
