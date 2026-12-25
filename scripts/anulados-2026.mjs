#!/usr/bin/env node
/**
 * Sigoli.TSE — candidatos impugnados de 2026 (ADR 0088). A API de divulgação do TSE, depois da retotalização, tira do
 * arquivo quem teve os votos anulados (ex.: Anthony Garotinho, governador do RJ: 274.411 votos anulados). Aqui eles
 * voltam aos arquivos de public/data/2026, com `anulado` (a destinação do voto) e os votos por município, a partir dos
 * dados abertos (votacao_candidato_munzona_2026). Quem aparece lá com 0 votos (votos retotalizados como nulos) é
 * contado na votação por seção da UF (votacao_secao_2026_{UF}), pelo número na urna.
 * Os votos deles continuam fora dos válidos: o site só os soma quando o usuário pede («contar os impugnados»).
 * Uso: node scripts/anulados-2026.mjs [--baixar]
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { votoValido } from './lib/nucleo.mjs';
import { CDN, baixar, lerCsvDoZip, num, pad5, texto } from './lib/dadosabertos.mjs';

const ANO = 2026;
const CACHE = '.cache/dadosabertos';
const BAIXAR = process.argv.includes('--baixar');
const SLUG = { 1: 'presidente', 3: 'governador', 5: 'senador', 6: 'deputado-federal', 7: 'deputado-estadual', 8: 'deputado-estadual' };
const ordinaria = (dt) => /^\d{2}\/10\/2026$/.test(String(dt).trim());
const porUf = (n) => /_[A-Z]{2}\.csv$/i.test(n);
const ibgeDe = new Map(JSON.parse(readFileSync(`public/data/${ANO}/municipios.json`, 'utf8')).map((m) => [m.tse, m.ibge]));
const arquivo = (slug, turno, uf) => `public/data/${ANO}/${slug}/${turno}/${uf}.json`;

const zipCand = join(CACHE, `votacao_candidato_munzona_${ANO}.zip`);
if (BAIXAR) await baixar(`${CDN}/votacao_candidato_munzona/votacao_candidato_munzona_${ANO}.zip`, zipCand);

// 1) candidatos com voto não válido que faltam no arquivo do site
const ids = new Map(); // arquivo → Set(ids)
const idsDe = (p) => {
  if (!ids.has(p)) ids.set(p, existsSync(p) ? new Set(JSON.parse(readFileSync(p, 'utf8')).cands.map((c) => c.id)) : null);
  return ids.get(p);
};
const novos = new Map(); // `${arquivo}|${id}` → candidato
await lerCsvDoZip(zipCand, porUf, (f, c) => {
  if (!ordinaria(f[c.DT_ELEICAO])) return;
  const slug = SLUG[num(f[c.CD_CARGO])];
  if (!slug) return;
  const destino = texto(f[c.NM_TIPO_DESTINACAO_VOTOS]);
  if (!destino || votoValido(destino)) return;
  const uf = String(f[c.SG_UF]).toLowerCase(), turno = num(f[c.NR_TURNO]);
  if (uf === 'zz' || uf === 'vt') return;
  const p = arquivo(slug, turno, slug === 'presidente' ? 'br' : uf);
  const ja = idsDe(p);
  if (!ja || ja.has(f[c.SQ_CANDIDATO])) return;
  const k = `${p}|${f[c.SQ_CANDIDATO]}`;
  if (!novos.has(k)) novos.set(k, {
    p, slug, turno, uf, id: f[c.SQ_CANDIDATO], n: String(num(f[c.NR_CANDIDATO])),
    nome: texto(f[c.NM_URNA_CANDIDATO]) || texto(f[c.NM_CANDIDATO]), partido: texto(f[c.SG_PARTIDO]),
    situacao: texto(f[c.DS_SIT_TOT_TURNO]) || texto(f[c.DS_SITUACAO_CANDIDATURA]), anulado: destino, mun: new Map(),
  });
  const ib = ibgeDe.get(pad5(f[c.CD_MUNICIPIO]));
  if (!ib) return;
  const v = Math.max(num(f[c.QT_VOTOS_NOMINAIS]), num(f[c.QT_VOTOS_NOMINAIS_VALIDOS]));
  const m = novos.get(k).mun;
  m.set(ib, (m.get(ib) ?? 0) + v);
});
const soma = (k) => [...k.mun.values()].reduce((a, b) => a + b, 0);

// 1b) quem estava na urna (cadastro de candidatos) e sumiu da votação por candidato: a retotalização tira do arquivo quem
// teve os votos anulados (ex.: Anthony Garotinho, RJ 2026). Entra com 0 votos e é contado na votação por seção (passo 2).
const zipCons = join(CACHE, `consulta_cand_${ANO}.zip`);
if (BAIXAR) await baixar(`${CDN}/consulta_cand/consulta_cand_${ANO}.zip`, zipCons);
const naVotacao = new Set();
await lerCsvDoZip(zipCand, porUf, (f, c) => { naVotacao.add(f[c.SQ_CANDIDATO]); });
const VICE = { 4: 3, 2: 1 }; // vice-governador → governador, vice-presidente → presidente
const vices = new Map();
let colunas = false;
await lerCsvDoZip(zipCons, porUf, (f, c) => {
  if (!colunas) { colunas = true; console.log(`colunas do cadastro: ${Object.keys(c).join(' ')}`); }
  if (String(f[c.SG_UF]) === 'RJ' && num(f[c.CD_CARGO]) === 3) console.log(`cadastro RJ governador: ${Object.keys(c).map((k) => `${k}=${f[c[k]]}`).filter((x) => /NM_URNA|SITUA|URNA|DT_ELEI|SQ_CAND|TURNO/.test(x)).join(' ')}`);
  if (!ordinaria(f[c.DT_ELEICAO])) return;
  const cd = num(f[c.CD_CARGO]);
  if (VICE[cd]) { vices.set(`${f[c.SG_UE]}|${VICE[cd]}|${num(f[c.NR_CANDIDATO])}`, { tipo: 'v', nome: texto(f[c.NM_URNA_CANDIDATO]) || texto(f[c.NM_CANDIDATO]), partido: texto(f[c.SG_PARTIDO]) }); return; }
  const slug = SLUG[cd];
  if (!slug || !/^S/i.test(texto(f[c.ST_CANDIDATO_INSERIDO_URNA])) || naVotacao.has(f[c.SQ_CANDIDATO])) return;
  const uf = String(f[c.SG_UF]).toLowerCase();
  if (uf === 'zz' || uf === 'vt') return;
  for (const turno of [1, 2]) {
    if (turno === 2 && num(f[c.NR_TURNO]) !== 2) continue;
    const p = arquivo(slug, turno, slug === 'presidente' ? 'br' : uf);
    const ja = idsDe(p);
    if (!ja || ja.has(f[c.SQ_CANDIDATO])) continue;
    const k = `${p}|${f[c.SQ_CANDIDATO]}`;
    if (novos.has(k)) continue;
    novos.set(k, {
      p, slug, turno, uf, id: f[c.SQ_CANDIDATO], n: String(num(f[c.NR_CANDIDATO])), ue: f[c.SG_UE], cd,
      nome: texto(f[c.NM_URNA_CANDIDATO]) || texto(f[c.NM_CANDIDATO]), partido: texto(f[c.SG_PARTIDO]),
      situacao: texto(f[c.DS_DETALHE_SITUACAO_CAND]) || texto(f[c.DS_SITUACAO_CANDIDATURA]),
      anulado: `Anulado (${(texto(f[c.DS_DETALHE_SITUACAO_CAND]) || texto(f[c.DS_SITUACAO_CANDIDATURA])).toLowerCase()})`, mun: new Map(),
    });
    console.log(`na urna e fora da votação: ${p} ${num(f[c.NR_CANDIDATO])} ${texto(f[c.NM_URNA_CANDIDATO])} (${texto(f[c.SG_PARTIDO])}), ${texto(f[c.DS_DETALHE_SITUACAO_CAND])}`);
  }
});

// 2) quem veio com 0 votos: conta na votação por seção, pelo número na urna
const semVotos = [...novos.values()].filter((k) => soma(k) === 0 && k.slug !== 'presidente');
for (const uf of [...new Set(semVotos.map((k) => k.uf))]) {
  const z = join(CACHE, `votacao_secao_${ANO}_${uf.toUpperCase()}.zip`);
  if (BAIXAR) await baixar(`${CDN}/votacao_secao/votacao_secao_${ANO}_${uf.toUpperCase()}.zip`, z);
  const daUf = semVotos.filter((k) => k.uf === uf);
  await lerCsvDoZip(z, () => true, (f, c) => {
    if (!ordinaria(f[c.DT_ELEICAO])) return;
    const slug = SLUG[num(f[c.CD_CARGO])], turno = num(f[c.NR_TURNO]), nr = String(num(f[c.NR_VOTAVEL]));
    const k = daUf.find((x) => x.slug === slug && x.turno === turno && x.n === nr);
    if (!k) return;
    const ib = ibgeDe.get(pad5(f[c.CD_MUNICIPIO]));
    if (ib) k.mun.set(ib, (k.mun.get(ib) ?? 0) + num(f[c.QT_VOTOS]));
  });
}

// 3) grava: o candidato entra no fim da lista, com os votos no total e em cada município
const porArquivo = new Map();
for (const k of novos.values()) if (soma(k) > 0) porArquivo.set(k.p, [...(porArquivo.get(k.p) ?? []), k]);
for (const [p, ks] of porArquivo) {
  const d = JSON.parse(readFileSync(p, 'utf8'));
  const prop = d.tipo === 'prop';
  for (const k of ks.sort((a, b) => soma(b) - soma(a))) {
    const i = d.cands.length;
    const vice = k.cd ? vices.get(`${k.ue}|${k.cd}|${k.n}`) : undefined;
    d.cands.push({ id: k.id, n: k.n, nome: k.nome, partido: k.partido, eleito: false, situacao: k.situacao, ...(vice ? { vices: [vice] } : {}), anulado: k.anulado });
    d.total.c.push(soma(k));
    for (const [chave, reg] of Object.entries(d.mun)) {
      const v = k.mun.get(chave) ?? 0;
      if (prop) { if (v) reg.c.push(i, v); } else reg.c.push(v);
    }
    console.log(`${p}: ${k.nome} (${k.partido}) ${soma(k)} votos, ${k.anulado}`);
  }
  writeFileSync(p, JSON.stringify(d));
}
console.log(`${[...porArquivo.values()].flat().length} candidatos impugnados de volta em ${porArquivo.size} arquivos`);
