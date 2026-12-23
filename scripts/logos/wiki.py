import json,glob,re
def limpo(v):
    v=re.sub(r'<ref[^>]*/>|<ref.*?</ref>','',v,flags=re.S)
    v=re.sub(r'\{\{(?:nowrap|nobr)\|([^{}]*)\}\}',r'\1',v)
    v=re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]',r'\1',v)
    v=re.sub(r'<br\s*/?>',' / ',v); v=re.sub(r'<[^>]+>','',v); v=re.sub(r'\{\{[^{}]*\}\}','',v)
    return re.sub(r'\s+',' ',v).strip(" '")
def campos(t):
    i=t.find('{{Infobox'); 
    if i<0: return {}
    # acha o fim do infobox por contagem de chaves
    n=0; j=i
    while j<len(t):
        if t.startswith('{{',j): n+=1; j+=2; continue
        if t.startswith('}}',j):
            n-=1; j+=2
            if n==0: break
            continue
        j+=1
    box=t[i:j]
    out={}
    for m in re.finditer(r'\n\s*\|\s*([a-z_]+\d*)\s*=\s*(.*?)(?=\n\s*\||\n\}\}|$)',box,re.S):
        out.setdefault(m.group(1),limpo(m.group(2)))
    return out
def pares(f):
    d=json.load(open(f)); pg=list(d['query']['pages'].values())[0]
    t=pg['revisions'][0]['slots']['main']['*']
    c=campos(t); r=[]
    for k in range(1,15):
        p=c.get(f'party{k}'); l=c.get(f'leader{k}') or c.get(f'candidate{k}')
        if p: r.append((p,l))
    return r
if __name__=='__main__':
    import sys
    for f in sorted(glob.glob(sys.argv[1])): print(f[:-5], pares(f))
