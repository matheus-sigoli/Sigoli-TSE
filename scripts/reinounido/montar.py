"""Reino Unido (ADR 0065): eleições gerais para a Câmara dos Comuns por circunscrição, 2010–2024, e a estimativa (nocional)
de 2019 nas circunscrições de 2024, com a base de dados da Câmara dos Comuns (electionresults.parliament.uk, ukparliament/psephology).
Uso: python3 scripts/reinounido/montar.py psephology.db → public/data/uk/comuns/*.json"""
import sys, os, json, sqlite3
from collections import defaultdict
c = sqlite3.connect(sys.argv[1]); q = lambda s, *a: c.execute(s, a).fetchall()
OUT = 'public/data/uk/comuns'; os.makedirs(OUT, exist_ok=True)
# n1: regiões da Inglaterra pelo código ONS (E12000001–9) e as nações
REG = {f'E1200000{i}': f'{i:02d}' for i in range(1, 10)}
PAIS = {6: '10', 5: '11', 4: '12'}  # País de Gales, Escócia, Irlanda do Norte
regcod = dict(q('select id, geographic_code from english_regions'))
# partidos: sigla da base → (chave, nome, sigla, cor)
P = {
 'Lab': ('Lab', 'Labour Party', 'Labour', '#E4003B'), 'Con': ('Con', 'Conservative Party', 'Conservative', '#0087DC'),
 'LD': ('LD', 'Liberal Democrats', 'Lib Dem', '#FAA61A'), 'RUK': ('Reform', 'Reform UK', 'Reform UK', '#12B6CF'),
 'BRX': ('BRX', 'Brexit Party', 'Brexit Party', '#12B6CF'), 'UKIP': ('UKIP', 'UK Independence Party', 'UKIP', '#6D3177'),
 'Green': ('Green', 'Green Party / Scottish Greens', 'Green', '#02A95B'), 'SNP': ('SNP', 'Scottish National Party', 'SNP', '#FDF38E'),
 'PC': ('PC', 'Plaid Cymru', 'Plaid Cymru', '#005B54'), 'SF': ('SF', 'Sinn Féin', 'Sinn Féin', '#326760'),
 'DUP': ('DUP', 'Democratic Unionist Party', 'DUP', '#D46A4C'), 'UUP': ('UUP', 'Ulster Unionist Party', 'UUP', '#48A5EE'),
 'SDLP': ('SDLP', 'Social Democratic and Labour Party', 'SDLP', '#2AA82C'), 'APNI': ('APNI', 'Alliance Party of Northern Ireland', 'Alliance', '#F6CB2F'),
 'TUV': ('TUV', 'Traditional Unionist Voice', 'TUV', '#0C3A6A'), 'WPB': ('WPB', 'Workers Party of Britain', 'Workers Party', '#770000'),
 'BNP': ('BNP', 'British National Party', 'BNP', '#2E3B74'), 'Respect': ('Respect', 'Respect', 'Respect', '#46801C'),
 'TIG': ('TIG', 'Change UK', 'Change UK', '#222221'), 'Speaker': ('Speaker', 'Speaker', 'Speaker', '#666666'),
 'IND': ('IND', 'Independentes', 'Independentes', '#BBBBBB'),
}
def gravar(ge, slug, data):
    regs = q('''select e.id, e.valid_vote_count, e.invalid_vote_count, el.population_count, cg.name, ca.geographic_code, ca.english_region_id, ca.country_id
        from elections e join constituency_groups cg on cg.id=e.constituency_group_id join constituency_areas ca on ca.id=cg.constituency_area_id
        left join electorates el on el.id=e.electorate_id where e.general_election_id=?''', ge)
    votos = defaultdict(lambda: defaultdict(int)); nomes_p = {}; inds = defaultdict(list)
    for eid, v, ab, nm, sp, ind in q('''select cd.election_id, cd.vote_count, pp.abbreviation, pp.name, cd.is_standing_as_commons_speaker, cd.is_standing_as_independent
        from candidacies cd join elections e on e.id=cd.election_id
        left join certifications ce on ce.candidacy_id=cd.id and ce.adjunct_to_certification_id is null
        left join political_parties pp on pp.id=ce.political_party_id where e.general_election_id=?''', ge):
        ab = 'Speaker' if sp else (ab or 'IND') if not ind else 'IND'
        if ab == 'IND': inds[eid].append(v or 0); continue
        votos[eid][ab] += v or 0; nomes_p.setdefault(ab, nm)
    # só o independente mais votado de cada circunscrição fica em «Independentes»; os demais vão para «Outros»
    for eid, vs in inds.items():
        vs.sort(reverse=True); votos[eid]['IND'] += vs[0]
        if len(vs) > 1: votos[eid]['_outros'] += sum(vs[1:])
    nac = defaultdict(int)
    for d in votos.values():
        for a, v in d.items(): nac[P.get(a, (a,))[0]] += v
    tot = sum(nac.values())
    # partidos pequenos (< 0,2% e sem vitória) vão para «Outros»
    venc = {P.get(max(d, key=d.get), (max(d, key=d.get),))[0] for d in votos.values()}
    def chave(a):
        k = P.get(a, (a,))[0]
        return k if (k in venc or nac[k] >= 0.002 * tot or k in ('IND',)) and k != '_outros' else 'Outros'
    soma = defaultdict(int)
    for k, v in nac.items(): soma[k if (k in venc or v >= 0.002 * tot or k == 'IND') and k != '_outros' else 'Outros'] += v
    ordem = sorted(soma, key=lambda k: (k == 'Outros', -soma[k]))
    cands = []
    for k in ordem:
        a = next((x for x in P if P[x][0] == k), None)
        if k == 'Outros': cands.append({'k': 'Outros', 'n': 'Outros partidos', 's': 'Outros', 'cor': '#888888'}); continue
        if a: _, n, s, cor = P[a]; cands.append({'k': k, 'n': n, 's': s, 'cor': cor})
        else: n = next(nomes_p[x] for x in nomes_p if x == k); cands.append({'k': k, 'n': n, 's': k})
    idx = {k: i for i, k in enumerate(ordem)}
    n1 = defaultdict(lambda: [0] * (4 + len(cands))); n3 = {}; nomes = {}
    for eid, val, inv, elec, nome, cod, er, ct in regs:
        r = REG[regcod[er]] if er else PAIS[ct]
        l = [elec or 0, (val or 0) + (inv or 0), 0, inv or 0] + [0] * len(cands)
        for a, v in votos[eid].items(): l[4 + idx[chave(a)]] += v
        i = r + cod; n3[i] = l; nomes[i] = nome
        n1[r] = [x + y for x, y in zip(n1[r], l)]
    arq = {'eleicao': slug, 'data': data, 'cands': cands, 'nac': [sum(v[i] for v in n1.values()) for i in range(4 + len(cands))],
           'n1': dict(sorted(n1.items())), 'n3': dict(sorted(n3.items())), 'nomes': dict(sorted(nomes.items()))}
    json.dump(arq, open(f'{OUT}/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    v = sum(arq['nac'][4:])
    # cadeiras
    cad = defaultdict(int)
    for l in n3.values(): cad[cands[max(range(len(cands)), key=lambda i: l[4 + i])]['s']] += 1
    print(slug, len(n3), 'eleitores', arq['nac'][0], 'válidos', v, ' '.join(f"{c['s']} {x / v:.1%}" for c, x in list(zip(cands, arq['nac'][4:]))[:7]), dict(cad))
for ge, slug, data in [(6, '2024', '04/07/2024'), (5, '2019-nocional', '12/12/2019'), (4, '2019', '12/12/2019'), (3, '2017', '08/06/2017'), (2, '2015', '07/05/2015'), (1, '2010', '06/05/2010')]:
    gravar(ge, slug, data)
