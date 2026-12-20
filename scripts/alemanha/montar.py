#!/usr/bin/env python3
"""
Alemanha (ADR 0059): Bundestag (2º voto e 1º voto) e Parlamento Europeu → public/data/de/{cargo}/{eleicao}.json
(formato do explorador simples, src/lib/simples.ts). Níveis: Land (2 dígitos), Kreis (5) e Gemeinde (8, código AGS).

Fonte: GERDA — German Election Database (Heddesheimer, Hilbig, Sichart, Wiedemann; CC BY 4.0;
github.com/awiedem/german_election_data), que reúne os arquivos oficiais da Bundeswahlleiterin:
- 1980–2025 (Bundestag) e 2009–2024 (europeias): por município, com os limites de 2021 (federal_muni_harm_21,
  federal_muni_harm_21_first, european_muni_harm). O GERDA dá a parcela de cada partido; os votos são parcela × válidos.
  Municípios que se juntaram foram somados; os poucos que se dividiram, repartidos pela população (GERDA).
- 1949–1976 (e o 1º voto de 1987): por Wahlkreis (federal_wkr_unharm_long), somados por Land.
Partidos com menos de 0,3% no país e menos de 5% em todos os Länder vão para «Outros».
Uso: python3 scripts/alemanha/montar.py PASTA_GERDA (ramo de-fontes)
"""
import collections, json, math, os, sys
import pandas as pd

F = sys.argv[1]
SAIDA = 'public/data/de'
NOMES_KRS = json.load(open('scripts/alemanha/kreise.json', encoding='utf8'))

P = {  # coluna do GERDA → (sigla, nome, cor)
    'cdu': ('CDU', 'Christlich Demokratische Union', '#000000'), 'csu': ('CSU', 'Christlich-Soziale Union in Bayern', '#1b4f9c'),
    'spd': ('SPD', 'Sozialdemokratische Partei Deutschlands', '#e3000f'), 'gruene': ('Grüne', 'Bündnis 90/Die Grünen', '#409a3c'),
    'fdp': ('FDP', 'Freie Demokratische Partei', '#ffed00'), 'linke_pds': ('Linke', 'Die Linke (até 2005: PDS)', '#be3075'),
    'die_linke': ('Linke', 'Die Linke', '#be3075'), 'afd': ('AfD', 'Alternative für Deutschland', '#009ee0'),
    'bsw': ('BSW', 'Bündnis Sahra Wagenknecht', '#7d254f'), 'freie_wahler': ('Freie Wähler', 'Freie Wähler', '#f7a800'),
    'freie_waehler': ('Freie Wähler', 'Freie Wähler', '#f7a800'), 'npd': ('NPD', 'Nationaldemokratische Partei Deutschlands', '#8b4726'),
    'rep': ('REP', 'Die Republikaner', '#2c3e7a'), 'dvu': ('DVU', 'Deutsche Volksunion', '#5a3a22'),
    'piraten': ('Piraten', 'Piratenpartei Deutschland', '#ff8800'), 'tierschutz': ('Tierschutzpartei', 'Partei Mensch Umwelt Tierschutz', '#13a0a0'),
    'die_partei': ('Die PARTEI', 'Die PARTEI', '#b5152b'), 'volt': ('Volt', 'Volt Deutschland', '#502379'),
    'diebasis': ('dieBasis', 'Basisdemokratische Partei Deutschland', '#4f7f9f'), 'odp': ('ÖDP', 'Ökologisch-Demokratische Partei', '#ff6400'),
    'oedp': ('ÖDP', 'Ökologisch-Demokratische Partei', '#ff6400'), 'familie': ('Familie', 'Familien-Partei Deutschlands', '#8a6f00'),
    'graue': ('Graue', 'Die Grauen', '#999999'), 'schill': ('Schill', 'Partei Rechtsstaatlicher Offensive', '#2b4e8c'),
    'buendnis_deutschland': ('Bündnis Deutschland', 'Bündnis Deutschland', '#1d3c7c'), 'dava': ('DAVA', 'Demokratische Allianz für Vielfalt und Aufbruch', '#2e8b57'),
    'team_todenhofer': ('Team Todenhöfer', 'Team Todenhöfer', '#7c3aed'), 'pdf_partei': ('PdF', 'Partei des Fortschritts', None),
    'rrp': ('RRP', 'Rentnerinnen- und Rentner-Partei', None), 'rentner': ('Rentner', 'Rentner-Partei', None),
    'pbc': ('PBC', 'Partei Bibeltreuer Christen', None), 'die_frauen': ('Die Frauen', 'Feministische Partei Die Frauen', None),
    'pro_dm': ('Pro DM', 'Initiative Pro D-Mark', None), 'diem25': ('DiEM25', 'Demokratie in Europa', None),
    'volksabstimmung': ('Volksabstimmung', 'Ab jetzt… Demokratie durch Volksabstimmung', None),
    'tierschutz_hier': ('Tierschutz hier!', 'Aktion Partei für Tierschutz', None), 'ssw': ('SSW', 'Südschleswigscher Wählerverband', '#003c8f'),
    'other': ('Independentes', 'Candidatos sem partido e outros', None),
    # 1949–1976
    'gb_bhe': ('GB/BHE', 'Gesamtdeutscher Block / Bund der Heimatvertriebenen und Entrechteten', '#b8860b'),
    'dp': ('DP', 'Deutsche Partei', '#8b5a2b'), 'kpd': ('KPD', 'Kommunistische Partei Deutschlands', '#8b0000'),
    'bp': ('BP', 'Bayernpartei', '#4fa3d9'), 'gvp': ('GVP', 'Gesamtdeutsche Volkspartei', '#999933'),
    'drp': ('DRP', 'Deutsche Reichspartei', '#5c4033'), 'dkp_drp': ('DKP-DRP', 'Deutsche Konservative Partei – Deutsche Rechtspartei', '#5c4033'),
    'zentrum': ('Zentrum', 'Deutsche Zentrumspartei', '#003366'), 'wav': ('WAV', 'Wirtschaftliche Aufbau-Vereinigung', '#c08040'),
    'dfu': ('DFU', 'Deutsche Friedensunion', '#aa4444'), 'adf': ('ADF', 'Aktion Demokratischer Fortschritt', '#cc3366'),
    'dkp': ('DKP', 'Deutsche Kommunistische Partei', '#a50000'), 'gdp': ('GDP', 'Gesamtdeutsche Partei (GB/BHE + DP)', '#b8860b'),
    'fu': ('FU', 'Föderalistische Union (Zentrum + BP)', '#003366'), 'rsf': ('RSF', 'Radikal-Soziale Freiheitspartei', None),
}
DATAS = {}  # ano → data (do GERDA)


def gravar(cargo, slug, eleicao, data, cands, n1, n2, n3, nomes):
    nac = [sum(c) for c in zip(*n1.values())]
    os.makedirs(f'{SAIDA}/{cargo}', exist_ok=True)
    out = {'eleicao': eleicao, 'data': data, 'cands': cands, 'nac': nac, 'n1': n1, 'n3': n3, 'nomes': nomes}
    if n2:
        out['n2'] = n2
    json.dump(out, open(f'{SAIDA}/{cargo}/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    v = sum(nac[4:])
    print(cargo, slug, 'Länder', len(n1), 'Kreise', len(n2 or {}), 'Gemeinden', len(n3), 'votantes', nac[1], '|',
          ', '.join(f"{c['n']} {x / v * 100:.1f}%" for c, x in list(zip(cands, nac[4:]))[:6]))


def escolher(tot_nac, tot_land, cols):
    """partidos que ficam: ≥0,3% no país ou ≥5% num Land; o resto vai para «Outros»"""
    v = sum(tot_nac.values()) or 1
    fica = [c for c in cols if tot_nac[c] / v >= 0.003 or any(t[c] / (sum(t.values()) or 1) >= 0.05 for t in tot_land.values())]
    return sorted(fica, key=lambda c: -tot_nac[c])


def cand(c):
    s, n, cor = P.get(c, (c.replace('_', ' ').title(), c.replace('_', ' ').title(), None))
    return {'k': s, 'n': s, 's': n, **({'cor': cor} if cor else {})}


def montar_muni(arq, cargo, slugf, ini, fim, rotulo):
    df = pd.read_csv(f'{F}/{arq}', dtype={'ags': str, 'county': str, 'state': str}, low_memory=False)
    cols = list(df.columns)
    ps = [c for c in cols[cols.index(ini) + 1:cols.index(fim)] if c not in ('cdu_csu', 'far_right', 'far_left', 'far_left_w_linke')]
    for ano, g in df.groupby('election_year'):
        g = g.copy()
        # 1º voto: um município dividido entre Wahlkreise aparece em várias linhas — somar
        base = ['eligible_voters', 'number_voters', 'valid_votes', 'invalid_votes']
        for c in ps:
            g[c] = g[c].fillna(0) * g['valid_votes']
        agg = g.groupby('ags').agg({**{c: 'sum' for c in base + ps}, 'ags_name': 'first'}) if 'ags_name' in g else g.groupby('ags')[base + ps].sum()
        tot_nac = {c: agg[c].sum() for c in ps}
        tot_land = collections.defaultdict(lambda: collections.Counter())
        for ags, r in agg.iterrows():
            for c in ps:
                tot_land[ags[:2]][c] += r[c]
        fica = escolher(tot_nac, tot_land, [c for c in ps if tot_nac[c] > 0])
        resto = [c for c in ps if c not in fica]
        cands = [cand(c) for c in fica]
        if any(tot_nac[c] > 0 for c in resto):
            cands.append({'k': 'Outros', 'n': 'Outros', 's': 'Outros partidos e candidatos'})
        n3, nomes = {}, {}
        for ags, r in agg.iterrows():
            vs = [round(r[c]) for c in fica]
            if len(cands) > len(fica):
                vs.append(max(round(r['valid_votes']) - sum(vs), 0))
            el = r['eligible_voters']
            n3[ags] = [0 if el != el else round(el), round(r['number_voters']), 0, round(r['invalid_votes'])] + vs
            if 'ags_name' in agg and isinstance(r.get('ags_name'), str):
                nomes[ags] = r['ags_name']
        n2, n1 = {}, {}
        for ags, l in n3.items():
            for d, k in ((n2, ags[:5]), (n1, ags[:2])):
                d[k] = [a + b for a, b in zip(d[k], l)] if k in d else list(l)
        for k in n2:
            nomes[k] = NOMES_KRS.get(k, k)
        data = pd.to_datetime(g['election_date'].iloc[0]).strftime('%d/%m/%Y')
        gravar(cargo, slugf(ano), rotulo(ano), data, cands, n1, n2, n3, nomes)


def montar_wkr(anos_stimme):
    w = pd.read_csv(f'{F}/federal_wkr_unharm_long.csv', dtype={'state': str, 'wkr_nr': str}, low_memory=False)
    for (ano, stimme), g in w.groupby(['election_year', 'stimme']):
        cargo = {'zweitstimme': 'zweitstimme', 'einzelstimme': 'zweitstimme', 'erststimme': 'erststimme'}[stimme]
        if (ano, cargo) not in anos_stimme:
            continue
        g = g[g.votes.notna()]
        ps = sorted(g.party.unique())
        tot_land = {s: collections.Counter(dict(x.groupby('party').votes.sum())) for s, x in g.groupby('state')}
        tot_nac = collections.Counter(dict(g.groupby('party').votes.sum()))
        fica = escolher(tot_nac, tot_land, [p for p in ps if tot_nac[p] > 0])
        cands = [cand(c) for c in fica]
        resto = [p for p in ps if p not in fica and tot_nac[p] > 0]
        if resto:
            cands.append({'k': 'Outros', 'n': 'Outros', 's': 'Outros partidos e candidatos'})
        wk = g.drop_duplicates('wkr_nr')
        n1 = {}
        for s, x in wk.groupby('state'):
            t = tot_land[s]
            vs = [int(t[c]) for c in fica] + ([int(sum(t[p] for p in resto))] if resto else [])
            n1[s] = [int(x.eligible_voters.sum()), int(x.number_voters.sum()), 0, int(x.invalid_votes.sum())] + vs
        data = pd.to_datetime(g['election_date'].iloc[0]).strftime('%d/%m/%Y')
        slug = str(ano) if cargo == 'zweitstimme' else f'erst-{ano}'
        gravar(cargo, slug, f'Bundestag {ano}', data, cands, n1, None, {}, {})


montar_wkr({(a, 'zweitstimme') for a in (1949, 1953, 1957, 1961, 1965, 1969, 1972, 1976)} |
           {(a, 'erststimme') for a in (1953, 1957, 1961, 1965, 1969, 1972, 1976, 1987)})
montar_muni('federal_muni_harm_21.csv', 'zweitstimme', str, 'turnout_wo_mailin', 'cdu_csu', lambda a: f'Bundestag {a}')
montar_muni('federal_muni_harm_21_first.csv', 'erststimme', lambda a: f'erst-{a}', 'turnout', 'cdu_csu', lambda a: f'Bundestag {a}')
montar_muni('european_muni_harm.csv', 'europeias', lambda a: f'eur-{a}', 'turnout', 'flag_turnout_above_1', lambda a: f'Parlamento Europeu {a}')
