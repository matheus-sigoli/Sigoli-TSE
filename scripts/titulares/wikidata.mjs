// Titulares de fato (ADR 0139): quem ocupou cada cargo e quando, no Wikidata (CC0). Roda no GitHub Actions
// (o container do Claude não alcança o Wikidata) e grava data/titulares-wikidata/*.json.
import fs from 'node:fs';
const UA = 'Sigoli.TSE (github.com/matheus-sigoli/Sigoli-TSE)';
const SAIDA = 'data/titulares-wikidata';
fs.mkdirSync(SAIDA, { recursive: true });
async function q(nome, sparql) {
  for (let t = 0; t < 4; t++) {
    const r = await fetch('https://query.wikidata.org/sparql', { method: 'POST', headers: { 'User-Agent': UA, Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ query: sparql }) });
    if (r.ok) {
      const j = await r.json();
      const linhas = j.results.bindings.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])));
      fs.writeFileSync(`${SAIDA}/${nome}.json`, JSON.stringify(linhas));
      console.log(nome, linhas.length);
      return;
    }
    console.log(nome, 'HTTP', r.status, (await r.text()).slice(0, 300));
    await new Promise((s) => setTimeout(s, 20000 * (t + 1)));
  }
}
// cada mandato: pessoa, início, fim, causa do fim, partido, quem substituiu e quem veio antes
const MANDATO = `
  OPTIONAL { ?st pq:P580 ?ini } OPTIONAL { ?st pq:P582 ?fim }
  OPTIONAL { ?st pq:P1534 ?causa . ?causa rdfs:label ?causaNome FILTER(LANG(?causaNome) = "pt") }
  OPTIONAL { ?st pq:P102 ?partido . OPTIONAL { ?partido wdt:P1813 ?sigla } }
  OPTIONAL { ?st pq:P1365 ?antes } OPTIONAL { ?st pq:P1366 ?depois }
  OPTIONAL { ?st pq:P768 ?distrito . ?distrito wdt:P300 ?distIso }
  OPTIONAL { ?pessoa rdfs:label ?nomePt FILTER(LANG(?nomePt) = "pt") }
  OPTIONAL { ?pessoa rdfs:label ?nomeEn FILTER(LANG(?nomeEn) = "en") }`;
const SEL = 'SELECT ?pessoa ?nomePt ?nomeEn ?pos ?ini ?fim ?causa ?causaNome ?partido ?sigla ?antes ?depois ?distIso';
// presidente: o cargo do chefe de Estado do Brasil
await q('presidente', `${SEL} WHERE { wd:Q155 wdt:P1906 ?pos . ?pessoa p:P39 ?st . ?st ps:P39 ?pos . ${MANDATO} }`);
await q('vice-presidente', `${SEL} WHERE { ?pos wdt:P31|wdt:P279 wd:Q1144278 ; wdt:P1001 wd:Q155 . ?pessoa p:P39 ?st . ?st ps:P39 ?pos . ${MANDATO} }`);
// governador: o cargo do chefe de governo de cada unidade (sigla ISO BR-xx), com a UF
await q('governador', `${SEL} ?uf WHERE { ?jur wdt:P300 ?uf FILTER(STRSTARTS(?uf, "BR-")) . ?jur wdt:P1313 ?pos . ?pessoa p:P39 ?st . ?st ps:P39 ?pos . ${MANDATO} }`);
// o mesmo pela propriedade «chefe de governo» (P6) dos estados, que às vezes tem o que falta acima
await q('governador-p6', `SELECT ?uf ?pessoa ?nomePt ?nomeEn ?ini ?fim ?causa ?causaNome ?partido ?sigla WHERE { ?jur wdt:P300 ?uf FILTER(STRSTARTS(?uf, "BR-")) . ?jur p:P6 ?st . ?st ps:P6 ?pessoa .
  OPTIONAL { ?st pq:P580 ?ini } OPTIONAL { ?st pq:P582 ?fim }
  OPTIONAL { ?st pq:P1534 ?causa . ?causa rdfs:label ?causaNome FILTER(LANG(?causaNome) = "pt") }
  OPTIONAL { ?st pq:P102 ?partido . OPTIONAL { ?partido wdt:P1813 ?sigla } }
  OPTIONAL { ?pessoa rdfs:label ?nomePt FILTER(LANG(?nomePt) = "pt") } OPTIONAL { ?pessoa rdfs:label ?nomeEn FILTER(LANG(?nomeEn) = "en") } }`);
// senador: membro do Senado Federal (Q2119413 é o Senado Federal; o cargo é «parte de» ele)
await q('senador', `${SEL} ?posNome WHERE { ?pos wdt:P361|wdt:P2389|wdt:P642 wd:Q2119413 . ?pessoa p:P39 ?st . ?st ps:P39 ?pos . OPTIONAL { ?pos rdfs:label ?posNome FILTER(LANG(?posNome) = "pt") } ${MANDATO} }`);
// diagnóstico: cargos com distrito = estado brasileiro (senadores e deputados), para achar o item do senador
await q('cargos-por-estado', `SELECT ?pos ?posNome (COUNT(*) AS ?n) WHERE { ?pessoa p:P39 ?st . ?st ps:P39 ?pos ; pq:P768 ?d . ?d wdt:P300 ?iso FILTER(STRSTARTS(?iso, "BR-")) OPTIONAL { ?pos rdfs:label ?posNome FILTER(LANG(?posNome) = "pt") } } GROUP BY ?pos ?posNome ORDER BY DESC(?n) LIMIT 50`);
// partido de cada pessoa (com datas), para o titular que não tem partido no mandato
await q('partidos', `SELECT ?pessoa ?sigla ?partidoNome ?ini ?fim WHERE { { wd:Q155 wdt:P1906 ?pos } UNION { ?jur wdt:P300 ?uf FILTER(STRSTARTS(?uf, "BR-")) . ?jur wdt:P1313 ?pos } ?pessoa wdt:P39 ?pos ; p:P102 ?st . ?st ps:P102 ?partido . OPTIONAL { ?partido wdt:P1813 ?sigla } OPTIONAL { ?partido rdfs:label ?partidoNome FILTER(LANG(?partidoNome) = "pt") } OPTIONAL { ?st pq:P580 ?ini } OPTIONAL { ?st pq:P582 ?fim } }`);
