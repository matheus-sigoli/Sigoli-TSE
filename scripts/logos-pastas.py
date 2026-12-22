"""Logos dos partidos (ADR 0068): lista as pastas, uma por partido de cada país (a sigla/chave que o site usa),
a partir dos arquivos de dados. Uso: python3 scripts/logos-pastas.py → JSON {país: [pastas]} na saída padrão."""
import json, glob, os, re, sys, collections
PAISES = {'br': 'Brasil', 'ar': 'Argentina', 'bo': 'Bolivia', 'cl': 'Chile', 'co': 'Colombia', 'cr': 'Costa Rica', 'de': 'Alemanha',
          'es': 'Espanha', 'fr': 'Franca', 'jp': 'Japao', 'mx': 'Mexico', 'pe': 'Peru', 'pt': 'Portugal', 'py': 'Paraguai', 'uk': 'Reino Unido',
          'us': 'EUA', 'uy': 'Uruguai'}
MINIMO = 0.01  # partidos com ao menos 1% dos votos do país em alguma eleição
FORA = re.compile(r'^(outros?|otros|others?|independentes?|independientes?|blancos?|nulos?|ind|shoha|_outros|votos? .*|em branco|n/?a|-|)$', re.I)
def pasta(s):
    s = re.sub(r'[<>:"/\\|?*]', '-', str(s)).strip().rstrip('.')
    return s
def coletar():
    r = collections.defaultdict(set); anos = collections.defaultdict(lambda: collections.defaultdict(set))
    for f in glob.glob('public/data/[12][0-9][0-9][0-9]/*/[12]/*.json'):
        b = os.path.basename(f)
        if b not in ('br.json', 'estados.json') and not re.match(r'^[a-z]{2}\.json$', b): continue
        try: d = json.load(open(f))
        except Exception: continue
        for c in d.get('cands') or []:
            if isinstance(c, dict) and c.get('partido'): r['br'].add(c['partido']); anos['br'][c['partido']].add(f.split('/')[2])
        for p in d.get('partidos') or []:
            if isinstance(p, dict) and p.get('sg'): r['br'].add(p['sg']); anos['br'][p['sg']].add(f.split('/')[2])
    for cod in PAISES:
        if cod == 'br': continue
        for f in glob.glob(f'public/data/{cod}/**/*.json', recursive=True):
            if f.endswith('.nomes.json'): continue
            try: d = json.load(open(f))
            except Exception: continue
            if not isinstance(d, dict): continue
            lista = d.get('partidos') or d.get('cands') or []
            if not lista or not isinstance(lista[0], dict): continue
            # votos do país: lista densa (base 4) ou {v: [...]}
            nac = d.get('nac') if 'nac' in d else d.get('es')
            if isinstance(nac, dict): v = nac.get('v') or []
            elif isinstance(nac, list): v = nac[4:] if cod != 'us' else nac[1:]
            else: v = []
            if cod == 'pt' and isinstance(nac, dict) and nac.get('v') and len(nac['v']) != len(lista): v = []
            tot = sum(x for x in v if isinstance(x, (int, float))) or 0
            for i, c in enumerate(lista):
                x = v[i] if i < len(v) else 0
                if tot and x / tot < MINIMO: continue
                if not tot: continue
                k = (c.get('k') if 'partidos' in d else c.get('s')) or c.get('s') or c.get('k')
                r[cod].add(k)
                m = re.search(r'(1[89]\d\d|20\d\d)', str(d.get('data') or '')[-4:] + ' ' + os.path.basename(f))
                if m: anos[cod][k].add(m.group(1))
    return {PAISES[k]: {pasta(x): sorted(anos[k][x]) for x in sorted(v, key=str) if x and not FORA.match(str(x).strip())} for k, v in r.items()}
if __name__ == '__main__':
    json.dump(coletar(), sys.stdout, ensure_ascii=False, indent=1)
