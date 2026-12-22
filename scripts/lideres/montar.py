"""Líderes dos partidos nas eleições legislativas (ADR 0068): da caixa de informações da página de cada eleição na Wikipédia
em inglês (wikitexto baixado por scripts/lideres/fontes.sh) → config/lideres.json {país: {eleição: {chave do partido: líder}}}.
Uso: python3 scripts/lideres/montar.py PASTA_DO_WIKITEXTO"""
import json, glob, re, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from wiki import pares
L = sys.argv[1].rstrip('/') + '/'
M = {
 'es': [(r"Democratic Centre \(Spain\)|^Union of the Democratic", ['UCD']), (r"Socialist Workers|PSOE", ['PSOE']), (r"Communist Party of Spain", ['PCE']), (r"United Left|Plural Left", ['IU']),
        (r"^People's Alliance \(Spain\)", ['AP']), (r"Democratic Coalition \(Spain\)", ['CD']), (r"People's Alliance–People's Democratic", ['AP-PDP']), (r"People's Coalition", ['CP']), (r"People's Party \(Spain\)", ['PP']),
        (r"Democratic Pact for Catalonia", ['PDPC']), (r"Convergence and Union|CiU", ['CiU']), (r"Democracy and Freedom", ['DL']), (r"Democratic Convergence of Catalonia", ['CDC']), (r"^Junts", ['Junts', 'JxCAT-JUNTS']),
        (r"Basque Nationalist", ['EAJ-PNV', 'PNV']), (r"Democratic and Social Centre", ['CDS']), (r"Canarian Coalition", ['CC', 'CC-PNC', 'CC-NC']), (r"Republican Left|^ERC", ['ERC', 'ERC-CATSI', 'ERC-SOBIRANISTES']),
        (r"Union, Progress and Democracy", ['UPyD']), (r"^Amaiur", ['AMAIUR', 'Amaiur']), (r"^Podemos$", ['Podemos']), (r"Unidos Podemos", ['Unidos Podemos']), (r"Unidas Podemos", ['Unidas Podemos']),
        (r"^C's$|Citizens", ['Cs']), (r"^Vox", ['Vox']), (r"^Sumar", ['Sumar']), (r"Broad Front \(Spain\)", ['Frente Amplio']), (r"Bildu", ['EH Bildu', 'Bildu'])],
 'uk': [(r"Conservative", ['Con']), (r"Labour", ['Lab']), (r"Liberal Democrats", ['LD']), (r"Scottish National", ['SNP']), (r"^DUP", ['DUP']), (r"Sinn", ['SF'])],
 'de': [(r"CDU/CSU", ['CDU/CSU', 'CDU', 'Union']), (r"Social Democratic Party of Germany", ['SPD']), (r"Free Democratic", ['FDP']), (r"Bavaria Party", ['BP']), (r"German Party", ['DP']), (r"Communist Party of Germany", ['KPD']),
        (r"All-German Bloc", ['GB/BHE', 'BHE']), (r"Centre Party", ['Zentrum']), (r"Alliance 90|^Greens", ['GRÜNE', 'Grüne', 'Die Grünen', 'B90/Grüne']), (r"Democratic Socialism|Left\.PDS|The Left|Die Linke", ['PDS', 'Die Linke', 'DIE LINKE', 'Linke']),
        (r"Alternative for Germany", ['AfD']), (r"Wagenknecht", ['BSW']), (r"South Schleswig", ['SSW'])],
 'pt': [(r"^Socialist Party \(Portugal\)", ['PS']), (r"^PPD$|^PSD$|Social Democratic Party \(Portugal\)", ['PPD/PSD', 'PSD', 'PPD', 'AD', 'PAF']), (r"^PCP$|Portuguese Communist", ['PCP', 'PCP-PEV', 'CDU', 'APU', 'FEPU']), (r"^CDS", ['CDS', 'CDS-PP']),
        (r"MDP/CDE", ['MDP/CDE', 'MDP']), (r"Popular Democratic Union|^UDP", ['UDP']), (r"^PRD$|Democratic Renewal", ['PRD']), (r"^PSN$", ['PSN']), (r"Left Bloc", ['BE', 'B.E.']), (r"People-Animals|^PAN$", ['PAN', 'PPV']),
        (r"^CH$", ['CH']), (r"^IL$", ['IL']), (r"^LIVRE$", ['L', 'LIVRE']), (r"^JPP$", ['JPP'])],
 'jp': [(r"Constitutional Democratic|^CDP$", ['CDP']), (r"Liberal Democratic Party \(Japan", ['LDP']), (r"Democratic Party of Japan|Democratic Party \(Japan, 1998\)", ['DPJ']), (r"Democratic Party \(Japan, 2016\)", ['DP']), (r"Komeito", ['Komeito']),
        (r"Japanese Communist", ['JCP']), (r"Social Democratic Party \(Japan\)", ['SDP']), (r"People's New Party", ['PNP']), (r"New Party Nippon", ['NPN']), (r"Your Party", ['YP']),
        (r"Japan Restoration Party|Japan Innovation Party \(2014|Initiatives from Osaka|Japan Innovation Party$|Nippon Ishin", ['Ishin', 'JIP']), (r"Tomorrow Party", ['TPJ']), (r"Future Generations", ['PFG']),
        (r"Kibō", ['Kibo']), (r"Democratic Party For the People|^DPP$", ['DPFP']), (r"Reiwa", ['Reiwa']), (r"NHK", ['NHK']), (r"Sanseit", ['Sanseito']),
        (r"Conservative Party of Japan", ['CPJ']), (r"Centrist Reform", ['CRA']), (r"Team Mirai", ['Mirai']), (r"Tax Cuts Japan", ['Genzei'])],
}
ES = {'1977': '1977-06', '1979': '1979-03', '1982': '1982-10', '1986': '1986-06', '1989': '1989-10', '1993': '1993-06', '1996': '1996-03', '2000': '2000-03', '2004': '2004-03',
      '2008': '2008-03', '2011': '2011-11', '2015': '2015-12', '2016': '2016-06', '2023': '2023-07', '2026': '2026-11'}
PAG = {'es': '*Spanish*', 'uk': '*United_Kingdom*', 'de': '*German_federal*', 'pt': '*Portuguese*', 'jp': '*Japanese*'}
def arqs(cod, ano, slug):
    return {'es': [f'public/data/es/congreso/{slug}.json'], 'uk': [f'public/data/uk/comuns/{ano}.json'],
            'de': [f'public/data/de/zweitstimme/{ano}.json', f'public/data/de/erststimme/{ano}.json'], 'pt': [f'public/data/pt/ar/{ano}.json'],
            'jp': glob.glob(f'public/data/jp/*/*{ano}.json')}[cod]
def nome(l):
    l = l.replace('Naoki HyakutaTakashi Kawamura', 'Naoki Hyakuta / Takashi Kawamura').replace('{{efn', '').replace(' & / ', ' / ').replace(' / & ', ' / ').replace(' & ', ' / ')
    return ' e '.join(x.strip() for x in re.split(r'\s*/\s*', l.strip(' /')) if x.strip())
out, faltas = {}, []
for cod, pat in PAG.items():
    for f in sorted(glob.glob(L + pat + '.json')):
        b = os.path.basename(f)[:-5]; ano = re.search(r'(\d{4})', b).group(1)
        slug = '2019-04' if b.startswith('April_2019') else '2019-11' if b.startswith('November_2019') else ES.get(ano)
        ps = pares(f)
        # 2024 (Reino Unido): o campo leader1 está antes do «party1» na caixa; confere no wikitexto: [[Keir Starmer]]
        if cod == 'uk' and ano == '2024': ps = [(p, l or ('Keir Starmer' if 'Labour' in p else l)) for p, l in ps]
        chave = slug if cod == 'es' else ano
        for fa in arqs(cod, ano, slug):
            if not os.path.exists(fa): continue
            d = json.load(open(fa)); lista = d.get('partidos') or d.get('cands')
            for p, l in ps:
                if not l or l.lower() in ('none', 'disputed leadership') or l.startswith('|'): continue
                alvo = next((ks for rx, ks in M[cod] if re.search(rx, p)), None)
                if not alvo: faltas.append((cod, chave, p)); continue
                hit = next((c for c in lista if c.get('k') in alvo or c.get('s') in alvo), None)
                if not hit: faltas.append((cod, chave, p, 'não está no site')); continue
                out.setdefault(cod, {}).setdefault(chave, {})[hit['k']] = nome(l)
json.dump({'_sobre': 'Líder (ou candidato a chefe de governo) de cada partido nas eleições legislativas, da caixa de informações da página da eleição na Wikipédia em inglês (ADR 0068). País → eleição (slug na Espanha; ano nos demais) → chave do partido no site.', **out},
          open('config/lideres.json', 'w'), ensure_ascii=False, indent=1)
print({k: len(v) for k, v in out.items()}); print(sorted(set(faltas)))
