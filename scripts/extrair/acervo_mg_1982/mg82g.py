import pickle, json, re, glob, unicodedata, collections, os
def norm(s): return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c)!='Mn').upper()
G=json.load(open('/home/claude/SigoliTSE/public/data/1982/governador/1/mg.json'))
gov={ib:m['c'] for ib,m in G['mun'].items()}
res=pickle.load(open('/tmp/acv/work/mg82res.pkl','rb'))
LAB=[('tancredo',r'TAN?[CE]?RED|NEVES|NOVES'),('eliseu',r'EL[I1]S[EC]U|RESEND'),('sandra',r'SAN[DI]?RA|STARL|STAR'),('teo',r'TEOT|SANTOS'),
     ('itamar',r'[IT]T?A[MN][AI]?R|FRANCO|ITA[A-Z]{1,3}R'),('simao',r'S[IT][MN][AI]?[AO]O? D|CUNHA|CURHA|CUN'),('joaquim',r'JOAQ|OLIVEIRA|OLIVCIRA'),
     ('marques',r'JO[AÃ]O|MAR[QO]U|MARAT'),('fagundes',r'FAG|FACUND|NETO|XETO'),('vidigal',r'WILSON|VIDIG|KILSON|VIDIC'),
     ('br',r'BRAN|BRIN|BRAX|ERAN|BRANG'),('nu',r'NULOS|XULOS|NUL0S|NULO|ULOS')]
NUM=re.compile(r'(?<![\d.,])(\d{1,3}(?:[.,]\s?\d{3})+|\d{1,4})(?![\d])')
def parse(txt):
    lines=[l for l in txt.splitlines() if l.strip()]
    found=[]  # (lineno,label,value)
    sen_line=None
    for i,l in enumerate(lines):
        u=norm(l)
        if sen_line is None and re.search(r'SENAD|SENAL|SEXAD|SEHAD|FEDERAL|FIDIRM|ELDIRM|FEDERM',u) and not re.search(r'BRAN|NULOS',u): sen_line=i
        hits=[]
        for lab,rx in LAB:
            for m in re.finditer(rx,u):
                hits.append((m.start(),m.end(),lab)); break
        hits.sort()
        # dedupe overlapping labels of same name side
        ded=[]
        for h in hits:
            if ded and h[0]<ded[-1][1]+6 and (ded[-1][2]==h[2] or {ded[-1][2],h[2]} in ({'tancredo','tancredo'},)): continue
            ded.append(h)
        # merge label pairs that are the same person (e.g. 'Itamar' and 'Franco')
        segs=[]
        for j,h in enumerate(ded):
            end=ded[j+1][0] if j+1<len(ded) else len(u)
            segs.append((h[2],h[1],end))
        merged=[]
        for s in segs:
            if merged and merged[-1][0]==s[0]: merged[-1]=(s[0],merged[-1][1],s[2])
            else: merged.append(s)
        for lab,a,b in merged:
            seg=u[a:b]
            ns=NUM.findall(seg)
            if lab=='teo': ns=[n for n in ns]  
            if ns: found.append((i,lab,int(re.sub(r'[.,\s]','',ns[-1] if lab not in ('br','nu') else ns[-1]))))
            else: found.append((i,lab,None))
    return found,sen_line
out={}
st=collections.Counter()
for f in glob.glob('/tmp/acv/mg82/crop/*.txt'):
    ib=os.path.basename(f)[:-4]; c=gov[ib]
    found,sl=parse(open(f).read())
    g={};s={}
    seen_teo=False
    for i,lab,v in found:
        if lab in ('tancredo','eliseu','sandra','teo'):
            g.setdefault(lab,v)
            if lab in ('teo','sandra'): seen_teo=i
        elif lab in ('br','nu'):
            if (sl is not None and i>sl) or (seen_teo is not False and i>seen_teo): s.setdefault(lab,v)
            else: g.setdefault(lab,v)
        else: s.setdefault(lab,v)
    r=res.get(ib,{})
    refs=set()
    if g.get('br') is not None and g.get('nu') is not None: refs.add(sum(c)+g['br']+g['nu'])
    if r.get('comp'): refs.add(r['comp'])
    keys=['br','nu','itamar','simao','joaquim','marques','fagundes','vidigal']
    ok = all(s.get(k) is not None for k in keys) and sum(s[k] for k in keys) in refs
    out[ib]={'g':g,'s':s,'refs':sorted(refs),'ok':ok}
    st['ok' if ok else ('incompleto' if not all(s.get(k) is not None for k in keys) else 'soma')]+=1
print(st)
pickle.dump(out,open('/tmp/acv/work/mg82sen.pkl','wb'))
