// Listas de governadores da Wikipédia em inglês (ADR 0139), pela API oficial com identificação do projeto.
// Grava o HTML de cada lista em data/titulares-wikidata/en-{uf}.html e as datas de morte (Wikidata) das pessoas.
import fs from 'node:fs';
const UA = 'Sigoli.TSE (github.com/matheus-sigoli/Sigoli-TSE)';
const SAIDA = 'data/titulares-wikidata';
const UFS = { ac: 'Acre', al: 'Alagoas', ap: 'Amapá', am: 'Amazonas', ba: 'Bahia', ce: 'Ceará', df: 'the Federal District (Brazil)', es: 'Espírito Santo', go: 'Goiás', gb: 'Guanabara', ma: 'Maranhão', mt: 'Mato Grosso', ms: 'Mato Grosso do Sul', mg: 'Minas Gerais', pa: 'Pará', pb: 'Paraíba', pr: 'Paraná', pe: 'Pernambuco', pi: 'Piauí', rj: 'Rio de Janeiro (state)', rn: 'Rio Grande do Norte', rs: 'Rio Grande do Sul', ro: 'Rondônia', rr: 'Roraima', sc: 'Santa Catarina', sp: 'São Paulo (state)', se: 'Sergipe', to: 'Tocantins' };
try { const { execSync } = await import('node:child_process'); execSync(`git fetch -q origin titulares-fontes && git archive origin/titulares-fontes | tar x -C ${SAIDA}`, { stdio: 'inherit' }); } catch {}
const api = async (params, lang = 'en') => {
  // devagar e com novas tentativas: a API limita quem pede rápido demais
  for (let t = 0; t < 5; t++) {
    await new Promise((s) => setTimeout(s, 8000 + 30000 * t));
    const r = await fetch(`https://${lang}.wikipedia.org/w/api.php?${new URLSearchParams({ format: 'json', formatversion: '2', maxlag: '5', ...params })}`, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA } });
    if (r.ok) { const j = await r.json(); if (!j.error || j.error.code === 'missingtitle') return j; console.log('erro', j.error.code); }
    else console.log('HTTP', r.status);
  }
  return null;
};
for (const [uf, nome] of Object.entries(UFS)) {
  if (fs.existsSync(`${SAIDA}/en-${uf}.html`)) continue;
  let titulo = null;
  for (const t of [`List of governors of ${nome}`, `List of governors of ${nome.replace(/ \(.*\)$/, '')}`, `Governor of ${nome.replace(/ \(.*\)$/, '')}`]) {
    const j = await api({ action: 'parse', page: t, prop: 'text', redirects: '1' });
    if (j?.parse?.text && /<table/.test(j.parse.text)) { titulo = j.parse.title; fs.writeFileSync(`${SAIDA}/en-${uf}.html`, j.parse.text); break; }
    await new Promise((s) => setTimeout(s, 500));
  }
  console.log(uf, titulo ?? 'sem lista');
}

// estados sem lista boa em inglês: listas em alemão, espanhol, francês e italiano (achadas pela busca da própria wiki)
const FALTAM = (process.env.FALTAM || 'go,pa,pb,pi,sc,se,gb,pe,pr,ce,df,ba,mt').split(',');
const NOMES = { go: 'Goiás', pa: 'Pará', pb: 'Paraíba', pi: 'Piauí', sc: 'Santa Catarina', se: 'Sergipe', gb: 'Guanabara', pe: 'Pernambuco', pr: 'Paraná', ce: 'Ceará', df: 'Distrito Federal', ba: 'Bahia', mt: 'Mato Grosso' };
const BUSCA = { de: ['Liste der Gouverneure', /Gouverneur/], es: ['Gobernadores', /Gobernador/], fr: ['gouverneurs', /ouverneur/], it: ['Governatori', /overnator/], pt: null };
for (const uf of FALTAM) {
  for (const [lang, b] of Object.entries(BUSCA)) {
    if (!b || fs.existsSync(`${SAIDA}/${lang}-${uf}.html`)) continue;
    const j = await api({ action: 'query', list: 'search', srsearch: `${b[0]} ${NOMES[uf]}`, srlimit: '5' }, lang);
    const t = j?.query?.search?.find((x) => b[1].test(x.title) && x.title.includes(NOMES[uf].split(' ')[0]))?.title;
    if (!t) { console.log(lang, uf, 'sem lista'); continue; }
    const p = await api({ action: 'parse', page: t, prop: 'text', redirects: '1' }, lang);
    if (p?.parse?.text && /<table/.test(p.parse.text)) { fs.writeFileSync(`${SAIDA}/${lang}-${uf}.html`, p.parse.text); console.log(lang, uf, t); }
  }
}
// datas de morte e nascimento das pessoas dos mandatos (para «morreu no cargo»)
const ids = new Set();
for (const f of ['presidente', 'governador', 'governador-p6', 'senador']) {
  try { for (const r of JSON.parse(fs.readFileSync(`${SAIDA}/${f}.json`, 'utf8'))) if (r.pessoa) ids.add(r.pessoa.split('/').pop()); } catch {}
}
const lista = [...ids], mortes = [];
for (let i = 0; i < lista.length; i += 300) {
  const sparql = `SELECT ?p ?morte WHERE { VALUES ?p { ${lista.slice(i, i + 300).map((x) => `wd:${x}`).join(' ')} } ?p wdt:P570 ?morte }`;
  const r = await fetch('https://query.wikidata.org/sparql', { method: 'POST', headers: { 'User-Agent': UA, Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ query: sparql }) });
  if (r.ok) for (const b of (await r.json()).results.bindings) mortes.push({ pessoa: b.p.value.split('/').pop(), morte: b.morte.value });
}
fs.writeFileSync(`${SAIDA}/mortes.json`, JSON.stringify(mortes));
console.log('mortes', mortes.length, 'de', lista.length);
