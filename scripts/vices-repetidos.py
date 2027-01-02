#!/usr/bin/env python3
"""Tira o «vice» que é o próprio titular com outra grafia (ADR 0154; ex.: JULIO × JULIO DA SAÚDE). Uso: python3 scripts/vices-repetidos.py [--aplicar]"""
import json,glob,unicodedata,re,sys
def n(s): return re.sub(r'\b(DR|DRA|PROF|PROFESSOR|PROFESSORA)\b\.?','',''.join(c for c in unicodedata.normalize('NFD',s.upper()) if unicodedata.category(c)!='Mn')).replace('.',' ').split()
aplicar='--aplicar' in sys.argv
for f in glob.glob('public/data/*/*/*/*.json')+glob.glob('public/data/*/prefeito/*/cidade/*.json'):
    if any(x in f for x in ('/locais/','/zonas','/bairros/')): continue
    try: d=json.load(open(f))
    except: continue
    if not isinstance(d,dict) or 'cands' not in d: continue
    mud=False
    for c in d['cands']:
        vs=c.get('vices') or []
        tn=n(c['nome'])
        for v in list(vs):
            vn=n(v.get('nome',''))
            igual = vn==tn or (vn and tn and (' '.join(tn) in ' '.join(vn) or ' '.join(vn) in ' '.join(tn)))
            mesmo_tipo=sum(1 for x in vs if x.get('tipo')==v.get('tipo'))
            if igual and (mesmo_tipo>1 or vn==tn):
                print(f, c['nome'],'| sai:', v['nome']); vs.remove(v); mud=True
    if mud and aplicar: json.dump(d,open(f,'w'),ensure_ascii=False,separators=(',',':'))
