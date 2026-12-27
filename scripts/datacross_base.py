import json, gzip, struct, os, urllib.request, numpy as np
H='https://huggingface.co/datasets/octoz/eledata/resolve/main/'
D=os.environ.get('DATACROSS_CACHE', '/home/claude/dc/hf/'); os.makedirs(D, exist_ok=True)
ND=-2147483648
def get(p):
    f=D+p.replace('/','__')
    if not os.path.exists(f):
        with urllib.request.urlopen(H+p, timeout=120) as r: open(f,'wb').write(r.read())
    return f
def pacote(p):
    b=open(get(p),'rb').read()
    if b[:2]==b'\x1f\x8b': b=gzip.decompress(b)
    h=struct.unpack('<I',b[:4])[0]; m=json.loads(b[4:4+h]); pos=4+h; cols={}
    for c,t in m['c']:
        a=np.frombuffer(b,dtype='<i4' if t=='i' else '<f4',count=m['n'],offset=pos).astype(float)
        if t=='i': a[a==ND]=np.nan
        cols[c]=a; pos+=4*m['n']
    return m['n'],cols
def unidades(cam): return json.load(open(get(f'v/_u.{cam}.json')))
def nomes(eid):
    try: return json.load(open(get(f'v/{eid}.nomes.json')))
    except Exception: return {}
CAT=json.load(open(get('catalogo.json')))
ELE={e['id']:e for e in CAT['eleicoes']}
