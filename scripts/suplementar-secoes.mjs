#!/usr/bin/env node
/**
 * Sigoli.TSE — eleição suplementar (ADR 0123): resultado por zona, zona da cidade, bairro e local de votação.
 *
 * As seções e os votos vêm dos arquivos da eleição geral do mandato (que trazem as suplementares):
 *   - votacao_secao_{FONTE}_{UF}.zip     votos por seção (filtrados pela data da suplementar)
 *   - detalhe_votacao_secao_{FONTE}.zip  aptos e local de votação de cada seção
 * Os locais e os bairros são os do cadastro de outro ano (--geo), já no site: public/geo/{GEO}/locais/{uf}.json; o
 * local é casado pelo código (município, zona e número), que muda pouco de um ano para o outro. Local que não está no
 * cadastro entra nos resultados por local e por zona, mas não tem ponto no mapa (o log diz quantos).
 *
 * Antes: scripts/ano-tse.mjs --suplementar (o arquivo por município, com os candidatos na ordem do site).
 * Saída: public/data/{ANO}/{cargo}/{turno}/{zonas,zonas-cidade,bairros,locais}/{uf}.json
 *
 * Uso: node scripts/suplementar-secoes.mjs --ano 2017 --uf am --arquivos 2014 --geo 2018 [--baixar]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CDN, baixar, lerCsvDoZip, num, pad5 } from './lib/dadosabertos.mjs';

const argv = process.argv.slice(2);
const opt = (k) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : undefined);
const ANO = Number(opt('ano'));
const UF = String(opt('uf') ?? '').toLowerCase();
const FONTE = Number(opt('arquivos'));
const GEO = Number(opt('geo') ?? ANO);
if (!ANO || !UF || !FONTE) throw new Error('uso: --ano 2017 --uf am --arquivos 2014 --geo 2018');
const CACHE = '.cache/dadosabertos';
const DADOS = `public/data/${ANO}`;
const zipVotos = join(CACHE, `votacao_secao_${FONTE}_${UF.toUpperCase()}.zip`);
const zipDet = join(CACHE, `detalhe_votacao_secao_${FONTE}.zip`);
if (argv.includes('--baixar')) {
  await baixar(`${CDN}/votacao_secao/votacao_secao_${FONTE}_${UF.toUpperCase()}.zip`, zipVotos);
  await baixar(`${CDN}/detalhe_votacao_secao/detalhe_votacao_secao_${FONTE}.zip`, zipDet);
}
const daSuplementar = (dt) => String(dt).trim().endsWith(`/${ANO}`);
const SLUG = { 3: 'governador-suplementar', 5: 'senador-suplementar' };

const mun2026 = JSON.parse(readFileSync('public/data/2026/municipios.json', 'utf8'));
const ibgeDe = new Map(mun2026.filter((m) => m.uf !== 'zz').map((m) => [m.tse, m.ibge]));

// cadastro de locais do ano das malhas: local → bairro
const pLocais = GEO === 2026 ? `public/geo/locais/${UF}.json` : `public/geo/${GEO}/locais/${UF}.json`;
const { campos, l: linhasLocais } = JSON.parse(readFileSync(pLocais, 'utf8'));
const ci = Object.fromEntries(campos.map((n, i) => [n, i]));
const bairroDoLocal = new Map(linhasLocais.map((r) => [String(r[ci.id]), String(r[ci.idBairro] ?? '')]));

// 1) seções da suplementar: aptos e local
const secao = new Map(); // `${turno}|${mun}-${zona}-${secao}` → { aptos, local }
await lerCsvDoZip(zipDet, (n) => n.endsWith(`_${UF.toUpperCase()}.csv`), (f, c) => {
  if (!daSuplementar(f[c.DT_ELEICAO]) || !SLUG[num(f[c.CD_CARGO])]) return;
  const mun = pad5(f[c.CD_MUNICIPIO]), zona = num(f[c.NR_ZONA]);
  const k = `${num(f[c.NR_TURNO])}|${mun}-${zona}-${num(f[c.NR_SECAO])}`;
  if (!secao.has(k)) secao.set(k, { aptos: num(f[c.QT_APTOS]), local: c.NR_LOCAL_VOTACAO !== undefined ? `${mun}-${zona}-${num(f[c.NR_LOCAL_VOTACAO])}` : null });
});
console.log(`${ANO} ${UF}: ${secao.size} seções no detalhe de ${FONTE}`);

// 2) votos por seção
const acc = new Map(); // `${slug}/${turno}` → { b, idxC, anulados, z, zc, b, l, contadas }
function acumulador(slug, turno) {
  const k = `${slug}/${turno}`;
  if (acc.has(k)) return acc.get(k);
  const p = join(DADOS, slug, String(turno), `${UF}.json`);
  const base = existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
  const a = base && {
    base, idxC: new Map(base.cands.map((x, i) => [String(num(x.n)), i])),
    anulados: new Set(base.cands.filter((x) => x.anulado).map((x) => String(num(x.n)))),
    nulos: new Set(base.cands.filter((x) => x.anulado?.startsWith('Nulo')).map((x) => String(num(x.n)))),
    niveis: { zonas: new Map(), 'zonas-cidade': new Map(), bairros: new Map(), locais: new Map() }, contadas: new Set(),
  };
  if (!a) console.warn(`sem ${p}: rode antes scripts/ano-tse.mjs --suplementar`);
  acc.set(k, a);
  return a;
}
const semLocal = new Set(), foraDoCadastro = new Set();
await lerCsvDoZip(zipVotos, (n) => n.endsWith('.csv'), (f, c) => {
  if (!daSuplementar(f[c.DT_ELEICAO])) return;
  const slug = SLUG[num(f[c.CD_CARGO])];
  if (!slug) return;
  const turno = num(f[c.NR_TURNO]);
  const a = acumulador(slug, turno);
  if (!a) return;
  const mun = pad5(f[c.CD_MUNICIPIO]), zona = num(f[c.NR_ZONA]), nSecao = num(f[c.NR_SECAO]);
  const chave = `${turno}|${mun}-${zona}-${nSecao}`;
  const s = secao.get(chave);
  const local = s?.local ?? (c.NR_LOCAL_VOTACAO !== undefined ? `${mun}-${zona}-${num(f[c.NR_LOCAL_VOTACAO])}` : `${mun}-${zona}-0`);
  if (!s?.local && c.NR_LOCAL_VOTACAO === undefined) semLocal.add(chave);
  if (!bairroDoLocal.has(local)) foraDoCadastro.add(local);
  const ibge = ibgeDe.get(mun) ?? mun;
  const bairro = bairroDoLocal.get(local) || `${ibge}-t-sem-bairro`;
  const votavel = String(num(f[c.NR_VOTAVEL]));
  const votos = num(f[c.QT_VOTOS]);
  for (const [nivel, id] of [['zonas', String(zona)], ['zonas-cidade', `${ibge}-${zona}`], ['bairros', bairro], ['locais', local]]) {
    const mapa = a.niveis[nivel];
    let r = mapa.get(id);
    if (!r) { r = { t: [0, 0, 0, 0, 0, 0], c: new Array(a.base.cands.length).fill(0), votos: 0 }; mapa.set(id, r); }
    const marca = `${nivel}|${chave}`;
    if (!a.contadas.has(marca)) { a.contadas.add(marca); r.t[0] += s?.aptos ?? 0; }
    r.votos += votos;
    if (votavel === '95') r.t[4] += votos;
    else if (votavel === '96' || votavel === '97' || a.nulos.has(votavel)) r.t[5] += votos;
    else {
      const i = a.idxC.get(votavel);
      if (i === undefined) r.t[5] += votos; // número fora da disputa: nulo, como no TSE
      else { r.c[i] += votos; if (!a.anulados.has(votavel)) r.t[3] += votos; }
    }
  }
});

// 3) grava
for (const [k, a] of acc) {
  if (!a) continue;
  const { mun: _m, total: _t, ...cab } = a.base;
  void _m; void _t;
  for (const [nivel, mapa] of Object.entries(a.niveis)) {
    const mun = {};
    const tot = { t: [0, 0, 0, 0, 0, 0], c: new Array(a.base.cands.length).fill(0), p: new Array(a.base.partidos.length).fill(0) };
    for (const [id, r] of [...mapa].sort((x, y) => x[0].localeCompare(y[0], 'pt-BR', { numeric: true }))) {
      r.t[1] = r.votos; // comparecimento: um voto por eleitor
      r.t[2] = Math.max(0, r.t[0] - r.t[1]);
      mun[id] = { t: r.t, c: r.c };
      r.t.forEach((x, i) => (tot.t[i] += x));
      r.c.forEach((x, i) => (tot.c[i] += x));
    }
    const p = join(DADOS, k, nivel, `${UF}.json`);
    mkdirSync(join(p, '..'), { recursive: true });
    writeFileSync(p, JSON.stringify({ ...cab, abr: UF, nivel, porPartido: false, total: tot, mun }));
    console.log(`${k}/${nivel}/${UF}.json  ${mapa.size} unidades`);
  }
  // conferência com a totalização por município
  const total = a.base.total;
  const somaZonas = [...a.niveis.zonas.values()].reduce((s, r) => s + r.t[3], 0);
  console.log(`${k}: válidos por município ${total.t[3]} | pelas seções ${somaZonas}; candidatos ${total.c.join('/')} | ${a.base.cands.map((_, i) => [...a.niveis.zonas.values()].reduce((s, r) => s + r.c[i], 0)).join('/')}`);
}
const locaisVotaram = new Set([...acc.values()].filter(Boolean).flatMap((a) => [...a.niveis.locais.keys()]));
console.log(`locais: ${locaisVotaram.size}; fora do cadastro de ${GEO}: ${foraDoCadastro.size}${semLocal.size ? `; seções sem local: ${semLocal.size}` : ''}`);
