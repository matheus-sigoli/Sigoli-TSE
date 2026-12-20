import re, html, os, sys
def titulos(d):
    out={}
    for f in ['index.html']:
        t=open(f'{d}/{f}','rb').read().decode('cp932','ignore')
        for m in re.finditer(r'<a[^>]+href="([^"]+\.xlsx?)"[^>]*>(.*?)</a>',t,re.S):
            out[re.sub(r'<[^>]+>|\s+','',html.unescape(m.group(2)))]=f"{d}/{m.group(1).split('/')[-1]}"
    return out
def linhas(p):
    """todas as folhas → listas de linhas (str)"""
    res=[]
    if p.endswith('.xlsx'):
        import openpyxl
        wb=openpyxl.load_workbook(p,read_only=True,data_only=True)
        for ws in wb.worksheets:
            res.append((ws.title,[[('' if v is None else str(v)).strip() for v in r] for r in ws.iter_rows(values_only=True)]))
    else:
        import xlrd
        wb=xlrd.open_workbook(p)
        for ws in wb.sheets():
            rr=[]
            for i in range(ws.nrows):
                row=[]
                for v in ws.row_values(i):
                    if isinstance(v,float) and v==int(v): v=int(v)
                    row.append(str(v).strip())
                rr.append(row)
            res.append((ws.name,rr))
    return res
def num(s):
    s=str(s).replace(',','').replace(' ','').replace('\u3000','')
    if s in ('','－','-','―','‐'): return 0
    try: return float(s)
    except: return None

PREFS='北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県'.split()
def limpa(s): return re.sub(r'[\s\u3000]','',s)
def achapref(row):
    for j in range(min(3,len(row))):
        c=limpa(row[j])
        if c in PREFS: return PREFS.index(c)+1, j
    return None, None
NAOPART={'','男','女','計','得票率','得票総数','区分','政党等の','名簿登載者の','得票総数','合計','都道府県名','比例代表区','政党等の名称','開票区名','党派名'}
def eh_partido(v):
    return bool(re.search(r'党|の会|新選組|みらい|諸派|無所属|連合|党派|ネット|日本|維新|新党|フォーラム|の道|会$',v)) and not re.search(r'得票|名簿|政党等の|特定|除く|届出|選挙|都道府県',v)
def tabela_partidos(p):
    """{pref: {partido: votos}} — soma as folhas (páginas de colunas); 1º valor por (pref, partido) em cada folha"""
    out={}
    for nm,rows in linhas(p):
        ncol=max([len(r) for r in rows]+[0])
        segs=[]; cur=[]
        for i,r in enumerate(rows):
            if achapref(r)[0]:
                if cur and i-cur[-1]>4: segs.append(cur); cur=[]
                cur.append(i)
        if cur: segs.append(cur)
        visto=set(); fimant=0
        for seg in segs:
            cab=rows[fimant:seg[0]]; fimant=seg[-1]+1
            best=None
            for r in cab:
                hs=[(j,limpa(v)) for j,v in enumerate(r) if j>0 and eh_partido(limpa(v))]
                if hs and (best is None or len(hs)>len(best)): best=hs
            if not best: continue
            cols=[j for j,_ in best]
            for k,(j,v) in enumerate(best):
                fim=cols[k+1] if k+1<len(cols) else ncol
                alvo=None
                for alvoTxt in ('計','得票総数'):
                    for r in cab:
                        for jj in range(j,fim):
                            if jj<len(r) and limpa(r[jj])==alvoTxt: alvo=jj; break
                        if alvo is not None: break
                    if alvo is not None: break
                if alvo is None: alvo=j
                for i in seg:
                    pf,_=achapref(rows[i])
                    if (pf,v) in visto: continue
                    visto.add((pf,v))
                    x=num(rows[i][alvo]) if alvo<len(rows[i]) else 0
                    if x: out.setdefault(pf,{}); out[pf][v]=out[pf].get(v,0)+x
    return out
def tabela_eleitores(p):
    for nm,rows in linhas(p):
        o={}
        for r in rows:
            pf,j=achapref(r)
            if pf:
                v=[num(x) for x in r[j+1:] if num(x) is not None and limpa(x)!='']
                if len(v)>=6: o[pf]=(int(v[2]),int(v[5]))
        if o: return o
def tabela_totais(p):
    for nm,rows in linhas(p):
        o={}
        for r in rows:
            pf,j=achapref(r)
            if pf:
                v=[num(x) for x in r[j+1:] if limpa(x)!='' and num(x) is not None]
                o[pf]=(int(v[0]),int(v[1]),int(v[2]))
        if o: return o
