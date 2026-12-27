#!/usr/bin/env node
/**
 * Sigoli.TSE — resumo do Brasil (vencedor por município e eleitos por UF) para um cargo estadual de um ano do acervo.
 * Lê public/data/{ano}/{cargo}/{turno}/{uf}.json e grava public/data/{ano}/{cargo}/{turno}/br.json.
 * Uso: node scripts/resumo-br.mjs --ano 1982 --cargo governador [--turno 1]
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { montarResumoBrasil } from './lib/nucleo.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : d);
const ano = opt('ano'), cargo = opt('cargo', 'governador');
for (const turno of opt('turno') ? [Number(opt('turno'))] : [1, 2]) {
  const dir = `public/data/${ano}/${cargo}/${turno}`;
  if (!existsSync(dir)) continue;
  const ufs = readdirSync(dir).filter((f) => /^[a-z]{2}\.json$/.test(f) && f !== 'br.json' && f !== 'zz.json');
  const arqs = ufs.map((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')));
  const r = montarResumoBrasil({ slug: cargo, tipo: cargo.startsWith('deputado') ? 'prop' : 'maj' }, turno, arqs);
  // estado sem eleitorado/comparecimento: o total do Brasil fica só com os válidos (somar os outros daria um número parcial)
  if (arqs.some((a) => !a.total.t[1])) r.total.t = [0, 0, 0, r.total.t[3], 0, 0];
  // estado só com o total (sem municípios; ex.: Wikipedia, ADR 0087): os municípios dele (da época) com o vencedor do estado
  // municípios da malha do ano (a histórica, quando houver; senão a atual), com a UF da época
  const malhas = existsSync(`public/geo/${ano}/malhas.json`) ? JSON.parse(readFileSync(`public/geo/${ano}/malhas.json`, 'utf8')) : [];
  const topo = JSON.parse(readFileSync(malhas.includes('br.json') ? `public/geo/${ano}/br.json` : 'public/geo/br.json', 'utf8'));
  const lista = topo.objects.municipios.geometries.map((g) => ({ ibge: String(g.id), uf: g.properties?.uf ?? '' }));
  const daEpoca = (m) => (m.ibge === '3304557' && ano < 1960 ? 'df' : m.uf === 'ms' && ano < 1979 ? 'mt' : m.uf === 'to' && ano < 1988 ? 'go' : m.uf);
  // e a lista desses estados (`soTotal`): no mapa por município eles ficam em cinza, sem a cor do vencedor
  const soTotal = [];
  if (!cargo.startsWith('deputado')) for (const a of arqs) {
    const c = a.total?.c ?? [];
    if (Object.keys(a.mun ?? {}).length || !c.some((x) => x > 0)) continue;
    soTotal.push(a.abr);
    const w = c.indexOf(Math.max(...c)), soma = c.reduce((x, y) => x + y, 0);
    let p = r.partidos.indexOf(a.cands[w].partido);
    if (p < 0) { r.partidos.push(a.cands[w].partido); p = r.partidos.length - 1; }
    for (const m of lista) if (daEpoca(m) === a.abr) r.mun[m.ibge] = [p, Math.round((1000 * c[w]) / soma), a.cands[w].nome];
  }
  if (soTotal.length) r.soTotal = soTotal.sort();
  writeFileSync(`${dir}/br.json`, JSON.stringify(r));
  console.log(`${dir}/br.json: ${ufs.length} UFs, ${Object.keys(r.mun).length} municípios`);
}
