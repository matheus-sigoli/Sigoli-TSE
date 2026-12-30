#!/usr/bin/env python3
"""
Israel: letras → nome de cada lista, do anexo do memorando oficial de resultados (Comissão Central de Eleições), 16ª–25ª.
Os anexos antigos são digitalizações com OCR: o nome é procurado na linha em que aparecem as letras da lista (só as letras
que têm voto nos dados da Comissão). Grava data/israel/listas-auto.json para revisão; data/israel/listas.json é o revisado.
Uso: python3 scripts/israel/listas.py PASTA_IL_FONTES
"""
import glob, gzip, json, os, re, subprocess, sys
F = sys.argv[1]
BASE = {'_id', 'סמל ועדה', 'שם ישוב', 'סמל ישוב', 'בזב', "בז''ב", 'בוחרים', 'מצביעים', 'פסולים', 'כשרים', 'סמל קלפי', 'מספר קלפי', 'ת. עדכון', 'כתובת'}
out = {}
for k in range(16, 26):
    arq = f'{F}/votos/{k}-ishuv.json.gz' if os.path.exists(f'{F}/votos/{k}-ishuv.json.gz') else f'{F}/votos/{k}-kalpi.json.gz'
    d = json.load(gzip.open(arq))
    tot = {c: sum(int(float(x.get(c) or 0)) for x in d['linhas']) for c in d['campos'] if c not in BASE}
    pdf = glob.glob(f'{F}/memorando/{k}-*apdx*.pdf') + glob.glob(f'{F}/memorando/{k}-results_*.pdf')
    t = subprocess.run(['pdftotext', '-layout', '-f', '1', '-l', '6', pdf[0], '-'], capture_output=True, text=True).stdout
    t = re.sub('[\u202a-\u202e\u00ad]', '', t)
    t = t.split('בעלי זכות')[0]
    linhas = t.split('\n')
    res = {}
    for L, v in sorted(tot.items(), key=lambda x: -x[1]):
        if not v: continue
        achou = None
        LS = [x for x in tot if tot[x] and x != L]
        for i, l in enumerate(linhas):
            if re.search('שהתקיימו|סעיפים|נוסח|התשכ|המרכזית|הנחיוות|בעלי זכות|אותיות|הפרסומים', l): continue
            toks = re.findall(r'[\u05d0-\u05ea"\'׳״]+', l)
            # letras sozinhas ou grudadas ao número (".10יך")
            if L in toks or re.search(r'(?<![\u05d0-\u05ea])\.?\d*' + re.escape(L) + r'(?![\u05d0-\u05ea])', l):
                nome = re.sub(r'\s+', ' ', re.sub(r'(?<![\u05d0-\u05ea])' + re.escape(L) + r'(?![\u05d0-\u05ea])', ' ', l))
                nome = re.sub(r'[\d.♦*A\\|<>]+', ' ', nome).strip(' -­')
                if any(re.search(r'(?<![\u05d0-\u05ea])' + re.escape(o) + r'$', nome) for o in LS if len(o) >= 2): continue
                if len(nome) >= 3:
                    achou = re.sub(r'\s+', ' ', nome); break
        res[L] = {'n': achou, 'votos': v}
    out[k] = res
    print(k, sum(1 for x in res.values() if x['n']), '/', len(res))
json.dump(out, open('data/israel/listas-auto.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
