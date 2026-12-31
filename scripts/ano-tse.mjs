#!/usr/bin/env node
/**
 * Sigoli.TSE — resultados por município de uma eleição anterior, a partir dos dados abertos do TSE (ADR 0015).
 *
 * Para 2026 os resultados vieram da API de divulgação (scripts/coletar-tse.mjs + processar-tse.mjs). A API dos anos
 * anteriores saiu do ar; os mesmos números estão nos arquivos oficiais de totalização do Portal de Dados Abertos:
 *   - votacao_candidato_munzona_{ANO}.zip   votos de cada candidato por município e zona (+ situação, coligação)
 *   - votacao_partido_munzona_{ANO}.zip     votos de legenda e nominais válidos de cada partido
 *   - detalhe_votacao_munzona_{ANO}.zip     aptos, comparecimento, abstenção, válidos, brancos e nulos
 *   - consulta_cand_{ANO}.zip               vices e suplentes (não aparecem na votação)
 * Lê os arquivos por UF (BR = Presidente, com o exterior em SG_UF "ZZ"); o _BRASIL repete tudo e fica de fora.
 *
 * Saída em public/data/{ANO}/, no mesmo formato de 2026 (ADR 0007, scripts/lib/nucleo.mjs):
 *   municipios.json, {cargo}/{turno}/{uf}.json, presidente/{turno}/br.json e zz.json, {cargo}/{turno}/br.json (resumo)
 *
 * Uso: node scripts/ano-tse.mjs --ano 2022 [--baixar]
 *
 * Eleição suplementar (ADR 0123): --ano 2017 --suplementar --arquivos 2014 lê os arquivos de 2014 (que trazem as
 * suplementares do mandato) e fica só com as eleições de 2017; Governador e Senador viram governador-suplementar e
 * senador-suplementar, gravados em public/data/2017/ sem mexer no municipios.json, no meta.json e no resumo do ano.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CARGOS, ehEleito, montarArquivo, montarResumoBrasil, votoValido } from './lib/nucleo.mjs';
import { CDN, baixar, lerCsvDoZip, num, pad5, texto } from './lib/dadosabertos.mjs';
import { normalizar } from './lib/texto.mjs';

const argv = process.argv.slice(2);
const ANO = Number(argv[argv.indexOf('--ano') + 1]);
const SUPL = argv.includes('--suplementar');
/** ano dos arquivos do TSE (na suplementar, o da eleição geral do mandato) */
const FONTE = argv.includes('--arquivos') ? Number(argv[argv.indexOf('--arquivos') + 1]) : ANO;
if (!argv.includes('--ano') || !ANO || (ANO === 2026 && !SUPL)) throw new Error('uso: node scripts/ano-tse.mjs --ano 2022 [--baixar]');
const CACHE = '.cache/dadosabertos';
const SAIDA = `public/data/${ANO}`;
const ARQ = {
  cand: ['votacao_candidato_munzona', `votacao_candidato_munzona_${FONTE}.zip`],
  part: ['votacao_partido_munzona', `votacao_partido_munzona_${FONTE}.zip`],
  det: ['detalhe_votacao_munzona', `detalhe_votacao_munzona_${FONTE}.zip`],
  cons: ['consulta_cand', `consulta_cand_${FONTE}.zip`],
};
const zip = (k) => join(CACHE, ARQ[k][1]);
if (argv.includes('--baixar')) for (const k of Object.keys(ARQ)) await baixar(`${CDN}/${ARQ[k][0]}/${ARQ[k][1]}`, zip(k));

/**
 * Só a eleição geral de outubro do ano. Os arquivos de um ano trazem também as eleições suplementares do mesmo
 * mandato (ex.: no de 2014, governador do AM em 2017 e do TO em 2018; no de 2018, senador do MT em 2020).
 */
const ordinaria = SUPL ? (dt) => String(dt).trim().endsWith(`/${ANO}`)
  : (dt) => new RegExp(`^\\d{2}/${ANO === 1994 ? "1[01]" : "10"}/${ANO}$`).test(String(dt).trim()); // 1994: 2º turno em 15/11

/** entradas por UF (e BR); o _BRASIL repete tudo */
const porUf = (n) => /_[A-Z]{2}\.csv$/i.test(n);

// código TSE do cargo → slug (8 = deputado distrital, no DF)
const SLUG = SUPL ? { 3: 'governador-suplementar', 5: 'senador-suplementar' }
  : { 1: 'presidente', 3: 'governador', 5: 'senador', 6: 'deputado-federal', 7: 'deputado-estadual', 8: 'deputado-estadual' };
const CARGO = Object.fromEntries(CARGOS.map((c) => [c.slug, c]));
CARGO['governador-suplementar'] = { ...CARGO.governador, slug: 'governador-suplementar', nome: 'Governador (eleição suplementar)' };
CARGO['senador-suplementar'] = { ...CARGO.senador, slug: 'senador-suplementar', nome: 'Senador (eleição suplementar)' };

const SITUACAO = {
  'ELEITO': 'Eleito', 'ELEITO POR QP': 'Eleito por QP', 'ELEITO POR MÉDIA': 'Eleito por média', 'ELEITO POR MEDIA': 'Eleito por média',
  '2º TURNO': '2º turno', 'NÃO ELEITO': 'Não eleito', 'NAO ELEITO': 'Não eleito', 'SUPLENTE': 'Suplente',
  // 2010: eleito pela média aparece só como "MÉDIA"
  'MÉDIA': 'Eleito por média', 'MEDIA': 'Eleito por média',
};
const situacao = (s) => SITUACAO[texto(s).toUpperCase()] ?? (texto(s) ? texto(s)[0] + texto(s).slice(1).toLowerCase() : '');

// ------------------------------------------------------------------ municípios (IBGE) e exterior (país)
const mun2026 = JSON.parse(readFileSync('public/data/2026/municipios.json', 'utf8'));
const ibgeDe = new Map(mun2026.filter((m) => m.uf !== 'zz').map((m) => [m.tse, m.ibge]));
// Boa Esperança do Norte (MT) de 2001 a 2004, extinto depois (o de 2025 tem outro código no TSE): área de Nova Ubiratã
if (!ibgeDe.has('91065')) ibgeDe.set('91065', '5106240');
const paises = new Map(readFileSync('data/exterior/cidades-pais.csv', 'utf8').split(/\r?\n/).slice(1).filter(Boolean)
  .map((l) => l.split(';')).map(([tse, , iso, pais, n]) => [pad5(tse), { pais: iso, paisNum: n, nomePais: pais }]));
// 2006: o exterior vem por país (o "município" é o próprio país): casa pelo nome do país da tabela
const PAIS_APELIDO = {
  INGLATERRA: 'REINO UNIDO', COREIA: 'COREIA DO SUL', CHECOSLOVAQUIA: 'TCHEQUIA', 'EMIRADOS ARABES': 'EMIRADOS ARABES UNIDOS',
  'HONG KONG': 'CHINA', 'GUIANA FRANCESA': 'FRANCA', CINGAPURA: 'SINGAPURA', KENIA: 'QUENIA', IUGOSLAVIA: 'SERVIA', HOLANDA: 'PAISES BAIXOS',
};
const paisPorNome = new Map([...paises.values()].map((p) => [normalizar(p.nomePais), p]));
const paisDoNome = (nome) => { const n = normalizar(nome); return paisPorNome.get(PAIS_APELIDO[n] ?? n); };
const cidadesExterior = new Map();
/**
 * Chave do município nos arquivos: IBGE no Brasil, código TSE no exterior. Voto em trânsito (2010: urnas nas
 * capitais, SG_UF "VT"): conta no total nacional de Presidente, mas não tem lugar no mapa.
 */
// --zonas (1998: sem votação por seção com locais): as mesmas contas por município e zona → zonas-cidade
const ZONAS = process.argv.includes('--zonas');
let zonaAtual = '';
const chaveMun = (uf, cdTse, nome) => {
  const tse = pad5(cdTse);
  if (ZONAS) { if (uf === 'zz' || uf === 'vt') return null; const ib = ibgeDe.get(tse); return ib ? `${ib}-${zonaAtual}` : null; }
  if (uf === 'vt') return `vt${tse}`;
  if (uf !== 'zz') return ibgeDe.get(tse) ?? null;
  if (!cidadesExterior.has(tse)) cidadesExterior.set(tse, nome);
  return tse;
};

const lerCsv = (zipPath, filtro, fn) => lerCsvDoZip(zipPath, filtro, (f, c, n) => { if (ZONAS) zonaAtual = String(num(f[c.NR_ZONA])); fn(f, c, n); });
// ------------------------------------------------------------------ acumuladores por cargo/turno/UF
const grupos = new Map(); // `${slug}/${turno}/${uf}` → grupo
function grupo(slug, turno, uf) {
  const k = `${slug}/${turno}/${uf}`;
  let g = grupos.get(k);
  if (!g) {
    g = { slug, turno, uf, cands: new Map(), partidos: new Map(), mun: new Map(), atualizado: '' };
    grupos.set(k, g);
  }
  return g;
}
function munDe(g, chave) {
  let m = g.mun.get(chave);
  if (!m) { m = { t: [0, 0, 0, 0, 0, 0], c: new Map(), p: new Map() }; g.mun.set(chave, m); }
  return m;
}
const naoMapeados = new Map();
const avisar = (uf, cd, nome) => naoMapeados.set(`${uf}-${pad5(cd)}`, nome);

// 1) vices e suplentes
const vices = new Map(); // `${ue}|${cargoTitular}|${numero}` → [{tipo, nome, partido}]
const vistosVice = new Set();
const TITULAR = { 2: [1, 'v'], 4: [3, 'v'], 9: [5, 's1'], 10: [5, 's2'] };
// cadastro dos titulares: para a UF que falta na votação por candidato (1998: DF), que vem da votação por seção
const titulares = new Map(); // `${uf}|${cargo}|${turno}|${nr}` → linha do cadastro
await lerCsvDoZip(zip('cons'), porUf, (f, c) => {
  if (!ordinaria(f[c.DT_ELEICAO])) return;
  if (SLUG[num(f[c.CD_CARGO])]) {
    const k = `${String(f[c.SG_UF]).toLowerCase()}|${num(f[c.CD_CARGO])}|${num(f[c.NR_TURNO])}|${num(f[c.NR_CANDIDATO])}`;
    if (!titulares.has(k) || /DEFERIDO/i.test(texto(f[c.DS_SITUACAO_CANDIDATURA]))) titulares.set(k, { f: [...f], c });
  }
  const t = TITULAR[num(f[c.CD_CARGO])];
  if (!t || vistosVice.has(f[c.SQ_CANDIDATO])) return;
  vistosVice.add(f[c.SQ_CANDIDATO]);
  const k = `${f[c.SG_UE]}|${t[0]}|${num(f[c.NR_CANDIDATO])}`;
  if (!vices.has(k)) vices.set(k, []);
  const sit = `${texto(f[c.DS_SITUACAO_CANDIDATURA])} ${c.DS_DETALHE_SITUACAO_CAND !== undefined ? texto(f[c.DS_DETALHE_SITUACAO_CAND]) : ''}`;
  vices.get(k).push({ tipo: t[1], nome: texto(f[c.NM_URNA_CANDIDATO]) || texto(f[c.NM_CANDIDATO]), partido: texto(f[c.SG_PARTIDO]),
    ok: !/REN[ÚU]NCIA|SUBSTITU|CANCELAD|FALEC|CASSAD|INDEFERID|N[ÃA]O CONHECID|INAPTO|IMPUGNAD|INELEG/i.test(sit), sq: String(f[c.SQ_CANDIDATO]) });
});
// um vice (ou suplente) por tipo: o de candidatura válida; empate, o registro mais recente (ADR 0136)
for (const [k, l] of vices) {
  const melhor = new Map();
  for (const x of l) {
    const m = melhor.get(x.tipo);
    if (!m || (x.ok && !m.ok) || (x.ok === m.ok && BigInt(x.sq) > BigInt(m.sq))) melhor.set(x.tipo, x);
  }
  vices.set(k, [...melhor.values()].map(({ tipo, nome, partido }) => ({ tipo, nome, partido })).sort((a, b) => a.tipo.localeCompare(b.tipo)));
}
// quem foi registrado como vice e virou titular (Haddad 2018, Marina 2014) não é vice de si mesmo
const vicesDe = (chave, nome) => (vices.get(chave) ?? []).filter((v) => v.nome !== nome);
console.log(`vices e suplentes: ${vistosVice.size}`);

// 2) votos dos candidatos
await lerCsv(zip('cand'), porUf, (f, c) => {
  if (!ordinaria(f[c.DT_ELEICAO])) return;
  const cd = num(f[c.CD_CARGO]);
  const slug = SLUG[cd];
  if (!slug) return;
  const uf = f[c.SG_UF].toLowerCase();
  const turno = num(f[c.NR_TURNO]);
  const chave = chaveMun(uf, f[c.CD_MUNICIPIO], f[c.NM_MUNICIPIO]);
  if (!chave) return avisar(uf, f[c.CD_MUNICIPIO], f[c.NM_MUNICIPIO]);
  const g = grupo(slug, turno, uf);
  g.atualizado ||= `${f[c.DT_GERACAO]} ${f[c.HH_GERACAO]}`;
  const id = f[c.SQ_CANDIDATO];
  let k = g.cands.get(id);
  if (!k) {
    const destino = texto(f[c.NM_TIPO_DESTINACAO_VOTOS]);
    const coligacao = /colig/i.test(f[c.TP_AGREMIACAO]);
    const nr = String(num(f[c.NR_CANDIDATO]));
    k = {
      id, n: nr,
      nome: texto(f[c.NM_URNA_CANDIDATO]) || texto(f[c.NM_CANDIDATO]),
      partido: texto(f[c.SG_PARTIDO]),
      situacao: situacao(f[c.DS_SIT_TOT_TURNO]),
      ...(destino && !votoValido(destino) ? { anulado: destino } : {}),
      vices: vicesDe(`${f[c.SG_UE]}|${cd === 8 ? 8 : cd}|${nr}`, texto(f[c.NM_URNA_CANDIDATO]) || texto(f[c.NM_CANDIDATO])),
      col: coligacao ? texto(f[c.NM_COLIGACAO]) : '',
      comp: coligacao ? texto(f[c.DS_COMPOSICAO_COLIGACAO]) : '',
      votos: 0,
    };
    k.eleito = ehEleito(k.situacao);
    // sem coluna de destinação (2014 e antes): candidatura INAPTO com 0 votos na totalização final — os votos dele
    // nas urnas viraram nulos na retotalização (ex.: Antônio Gomide, GO 2014). Marcado no fim da leitura.
    if (c.NM_TIPO_DESTINACAO_VOTOS === undefined && /INAPTO/i.test(texto(f[c.DS_SITUACAO_CANDIDATURA]))) k.inapto = true;
    g.cands.set(id, k);
  }
  // 1998 (arquivo refeito em 2023): QT_VOTOS_NOMINAIS vem 0 e os votos estão em QT_VOTOS_NOMINAIS_VALIDOS
  const v = Math.max(num(f[c.QT_VOTOS_NOMINAIS]), num(f[c.QT_VOTOS_NOMINAIS_VALIDOS]));
  k.votos += v;
  const m = munDe(g, chave);
  m.c.set(id, (m.c.get(id) ?? 0) + v);
});
// substituído (renúncia/falecimento) com o mesmo número do substituto: o arquivo repete os votos nos dois
// (RJ 2002 governador: Cobbett e Gezilda, 8.100 cada; RJ 2006 senador: Tunico e Pingo). Os votos são do substituto.
for (const g of grupos.values()) {
  const porNr = new Map();
  for (const k of g.cands.values()) porNr.set(k.n, [...(porNr.get(k.n) ?? []), k]);
  for (const ks of porNr.values()) {
    if (ks.length < 2) continue;
    for (const k of ks) if (/substitui/i.test(k.situacao) && ks.some((x) => x !== k && !/substitui/i.test(x.situacao))) {
      g.cands.delete(k.id);
      for (const m of g.mun.values()) m.c.delete(k.id);
      console.log(`  substituído, votos do substituto: ${g.slug}/${g.turno}/${g.uf} ${k.n} ${k.nome}`);
    }
  }
}
// o mesmo candidato com dois códigos de candidatura (1998: Senado e Deputados): os votos vêm repetidos nos dois.
// Fica um só (ADR 0136).
for (const g of grupos.values()) {
  const vistos = new Map();
  for (const k of [...g.cands.values()]) {
    const ch = `${k.n}|${k.nome}`;
    const o = vistos.get(ch);
    if (!o) { vistos.set(ch, k); continue; }
    if (o.votos !== k.votos || [...g.mun.values()].some((m) => (m.c.get(o.id) ?? 0) !== (m.c.get(k.id) ?? 0))) continue;
    g.cands.delete(k.id);
    for (const m of g.mun.values()) m.c.delete(k.id);
    console.log(`  repetido (dois códigos de candidatura): ${g.slug}/${g.turno}/${g.uf} ${k.n} ${k.nome}`);
  }
}
for (const g of grupos.values()) for (const k of g.cands.values()) {
  if (k.inapto && k.votos === 0) { k.anulado = 'Nulo (candidatura indeferida, votos retotalizados como nulos)'; console.log(`  inapto, votos nulos: ${g.slug}/${g.turno}/${g.uf} ${k.n} ${k.nome}`); }
  delete k.inapto;
}
// 2b) UF sem votação por candidato (1998: não há o arquivo do DF): soma a votação por seção da UF, com os dados do
// candidato do cadastro (situação do turno, coligação)
if (!SUPL) {
  const comCand = new Set([...grupos.values()].map((g) => g.uf));
  const faltam = [];
  await lerCsvDoZip(zip('det'), porUf, (f, c) => { const uf = String(f[c.SG_UF]).toLowerCase(); if (uf !== 'br' && uf !== 'zz' && uf !== 'vt' && SLUG[num(f[c.CD_CARGO])] && SLUG[num(f[c.CD_CARGO])] !== 'presidente' && !comCand.has(uf) && !faltam.includes(uf)) faltam.push(uf); });
  const porPartido = new Map();
  for (const uf of faltam) {
    const z = join(CACHE, `votacao_secao_${FONTE}_${uf.toUpperCase()}.zip`);
    await baixar(`${CDN}/votacao_secao/votacao_secao_${FONTE}_${uf.toUpperCase()}.zip`, z);
    let linhas = 0;
    await lerCsv(z, (n) => /\.csv$/i.test(n), (f, c) => {
      if (!ordinaria(f[c.DT_ELEICAO])) return;
      const cd = num(f[c.CD_CARGO]);
      const slug = SLUG[cd];
      if (!slug || slug === 'presidente') return;
      const nr = num(f[c.NR_VOTAVEL]);
      if (nr === 95 || nr === 96 || nr === 97) return; // brancos e nulos vêm do detalhe
      const turno = num(f[c.NR_TURNO]);
      const cad = titulares.get(`${uf}|${cd}|${turno}|${nr}`) ?? titulares.get(`${uf}|${cd}|1|${nr}`); // cadastro só do 1º turno
      const chave = chaveMun(uf, f[c.CD_MUNICIPIO], f[c.NM_MUNICIPIO]);
      // proporcional: voto de legenda e voto nominal também contam para o partido (resolvido no fim, pelo número)
      if (CARGO[slug].tipo === 'prop' && chave) {
        const pk = `${slug}|${turno}|${uf}|${chave}|${String(nr).slice(0, 2)}`;
        porPartido.set(pk, (porPartido.get(pk) ?? 0) + num(f[c.QT_VOTOS]));
      }
      if (!cad) return; // voto de legenda (proporcional) ou número sem candidato
      if (!chave) return avisar(uf, f[c.CD_MUNICIPIO], f[c.NM_MUNICIPIO]);
      const g = grupo(slug, turno, uf);
      const fc = cad.f, cc = cad.c;
      g.atualizado ||= `${fc[cc.DT_GERACAO]} ${fc[cc.HH_GERACAO]}`;
      const id = fc[cc.SQ_CANDIDATO];
      let k = g.cands.get(id);
      if (!k) {
        const coligacao = /colig/i.test(fc[cc.TP_AGREMIACAO]);
        k = {
          id, n: String(nr), nome: texto(fc[cc.NM_URNA_CANDIDATO]) || texto(fc[cc.NM_CANDIDATO]), partido: texto(fc[cc.SG_PARTIDO]),
          situacao: situacao(fc[cc.DS_SIT_TOT_TURNO]), vices: vicesDe(`${fc[cc.SG_UE]}|${cd}|${nr}`, texto(fc[cc.NM_URNA_CANDIDATO]) || texto(fc[cc.NM_CANDIDATO])),
          col: coligacao ? texto(fc[cc.NM_COLIGACAO]) : '', comp: coligacao ? texto(fc[cc.DS_COMPOSICAO_COLIGACAO]) : '', votos: 0,
        };
        k.eleito = ehEleito(k.situacao);
        g.cands.set(id, k);
      }
      const v = num(f[c.QT_VOTOS]);
      k.votos += v;
      const m = munDe(g, chave);
      m.c.set(id, (m.c.get(id) ?? 0) + v);
      linhas++;
    });
    console.log(`${uf}: sem votação por candidato no arquivo do ano; somada a votação por seção (${linhas} linhas)`);
    // votos dos partidos (o arquivo de partidos também não tem a UF): número do partido → sigla pelos candidatos
    for (const [pk, v] of porPartido) {
      const [slug, turno, u, chave, pn] = pk.split('|');
      if (u !== uf) continue;
      const g = grupos.get(`${slug}/${turno}/${uf}`);
      const k = g && [...g.cands.values()].find((x) => x.n.slice(0, 2) === pn);
      if (!k) continue;
      let pp = g.partidos.get(k.partido);
      if (!pp) g.partidos.set(k.partido, (pp = { sg: k.partido, n: pn, fed: '', coligacao: k.col, votos: 0 }));
      pp.votos += v;
      const m = munDe(g, chave);
      m.p.set(k.partido, (m.p.get(k.partido) ?? 0) + v);
    }
    // 2º turno com o cadastro do 1º: o mais votado é eleito
    for (const g of grupos.values()) if (g.uf === uf && g.turno === 2) {
      [...g.cands.values()].sort((x, y) => y.votos - x.votos).forEach((k, i) => { k.situacao = i === 0 ? 'Eleito' : 'Não eleito'; k.eleito = i === 0; });
    }
  }
}
console.log(`candidatos lidos: ${grupos.size} cargos/turnos/UFs`);

// 2c) impugnados (ADR 0090): na urna, mas sem votos na votação por candidato — a retotalização tira de lá quem teve os
// votos anulados (ou deixa com 0, «inapto»). Os votos dele vêm da votação por seção da UF, pelo número na urna; ficam
// com `anulado` (fora dos válidos; o site só os soma quando o usuário pede).
{
  const alvo = new Map(); // uf → Map(`${slug}|${turno}|${nr}` → {g, k})
  const pedir = (g, k) => { if (!alvo.has(g.uf)) alvo.set(g.uf, new Map()); alvo.get(g.uf).set(`${g.slug}|${g.turno}|${k.n}`, { g, k }); };
  for (const g of grupos.values()) if (g.slug !== 'presidente') for (const k of g.cands.values()) if (k.anulado && k.votos === 0) pedir(g, k);
  for (const [chave, cad] of titulares) {
    const [uf, cd, turno, nr] = chave.split('|');
    const slug = SLUG[Number(cd)], g = grupos.get(`${slug}/${turno}/${uf}`);
    if (!g || slug === 'presidente') continue;
    const fc = cad.f, cc = cad.c, sit = texto(fc[cc.DS_SIT_TOT_TURNO]);
    if (!sit || sit.startsWith('#') || [...g.cands.values()].some((k) => k.n === nr)) continue;
    const coligacao = /colig/i.test(fc[cc.TP_AGREMIACAO]);
    const k = {
      id: fc[cc.SQ_CANDIDATO], n: nr, nome: texto(fc[cc.NM_URNA_CANDIDATO]) || texto(fc[cc.NM_CANDIDATO]), partido: texto(fc[cc.SG_PARTIDO]),
      situacao: 'Fora da totalização final', anulado: 'Anulado (fora da totalização final do TSE: candidatura indeferida ou renúncia)',
      vices: vicesDe(`${fc[cc.SG_UE]}|${cd}|${nr}`, texto(fc[cc.NM_URNA_CANDIDATO]) || texto(fc[cc.NM_CANDIDATO])), col: coligacao ? texto(fc[cc.NM_COLIGACAO]) : '',
      comp: coligacao ? texto(fc[cc.DS_COMPOSICAO_COLIGACAO]) : '', votos: 0, eleito: false,
    };
    g.cands.set(k.id, k);
    pedir(g, k);
  }
  for (const [uf, alvos] of alvo) {
    const z = join(CACHE, `votacao_secao_${FONTE}_${uf.toUpperCase()}.zip`);
    await baixar(`${CDN}/votacao_secao/votacao_secao_${FONTE}_${uf.toUpperCase()}.zip`, z);
    await lerCsv(z, (n) => /\.csv$/i.test(n), (f, c) => {
      if (!ordinaria(f[c.DT_ELEICAO])) return;
      const a = alvos.get(`${SLUG[num(f[c.CD_CARGO])]}|${num(f[c.NR_TURNO])}|${num(f[c.NR_VOTAVEL])}`);
      if (!a) return;
      const chave = chaveMun(uf, f[c.CD_MUNICIPIO], f[c.NM_MUNICIPIO]);
      if (!chave) return;
      const v = num(f[c.QT_VOTOS]);
      a.k.votos += v;
      const m = munDe(a.g, chave);
      m.c.set(a.k.id, (m.c.get(a.k.id) ?? 0) + v);
    });
    for (const { g, k } of alvos.values()) {
      if (!k.votos) { g.cands.delete(k.id); continue; }
      if (/^Nulo \(/.test(k.anulado)) k.anulado = 'Anulado (candidatura indeferida, votos retotalizados como nulos)';
      console.log(`  impugnado, votos da votação por seção: ${g.slug}/${g.turno}/${uf} ${k.n} ${k.nome} ${k.votos}`);
    }
  }
}

// 3) votos dos partidos (legenda + nominais válidos)
await lerCsv(zip('part'), porUf, (f, c) => {
  if (!ordinaria(f[c.DT_ELEICAO])) return;
  const slug = SLUG[num(f[c.CD_CARGO])];
  if (!slug) return;
  const uf = f[c.SG_UF].toLowerCase();
  const g = grupos.get(`${slug}/${num(f[c.NR_TURNO])}/${uf}`);
  if (!g) return;
  const chave = chaveMun(uf, f[c.CD_MUNICIPIO], f[c.NM_MUNICIPIO]);
  if (!chave) return;
  const sg = texto(f[c.SG_PARTIDO]);
  let p = g.partidos.get(sg);
  if (!p) {
    p = { sg, n: String(num(f[c.NR_PARTIDO])), fed: texto(f[c.SG_FEDERACAO]), coligacao: /colig/i.test(f[c.TP_AGREMIACAO]) ? texto(f[c.NM_COLIGACAO]) : '', votos: 0 };
    g.partidos.set(sg, p);
  }
  // 2014 e antes: o arquivo traz QT_VOTOS_NOMINAIS e QT_VOTOS_LEGENDA (sem as colunas *_VALIDOS)
  const v = (num(f[c.QT_TOTAL_VOTOS_LEG_VALIDOS]) + num(f[c.QT_VOTOS_NOMINAIS_VALIDOS])) || (num(f[c.QT_VOTOS_NOMINAIS]) + num(f[c.QT_VOTOS_LEGENDA]));
  p.votos += v;
  const m = munDe(g, chave);
  m.p.set(sg, (m.p.get(sg) ?? 0) + v);
});

// 4) totais: [aptos, comparecimento, abstenção, válidos, brancos, nulos]
await lerCsv(zip('det'), porUf, (f, c) => {
  if (!ordinaria(f[c.DT_ELEICAO])) return;
  const slug = SLUG[num(f[c.CD_CARGO])];
  if (!slug) return;
  const uf = f[c.SG_UF].toLowerCase();
  const g = grupos.get(`${slug}/${num(f[c.NR_TURNO])}/${uf}`);
  if (!g) return;
  const chave = chaveMun(uf, f[c.CD_MUNICIPIO], f[c.NM_MUNICIPIO]);
  if (!chave) return;
  const t = munDe(g, chave).t;
  t[0] += num(f[c.QT_APTOS]); t[1] += num(f[c.QT_COMPARECIMENTO]); t[2] += num(f[c.QT_ABSTENCOES]);
  // 2002–2014: QT_TOTAL_VOTOS_VALIDOS só tem os nominais → soma a legenda (QT_TOTAL_VOTOS_LEG_VALIDOS).
  // 1994: válidos, legenda e QT_TOTAL_VOTOS_NULOS vêm 0 → nulos = QT_VOTOS_NULOS e válidos = comparecimento − brancos − nulos
  const nulos = num(f[c.QT_TOTAL_VOTOS_NULOS]) || num(f[c.QT_VOTOS_NULOS]);
  const leg = num(f[c.QT_TOTAL_VOTOS_LEG_VALIDOS]), tot = num(f[c.QT_TOTAL_VOTOS_VALIDOS]);
  // senador em 1994: 2 vagas, cada eleitor deu 2 votos (brancos e nulos já contam os 2) → válidos = 2 × comparecimento − brancos − nulos
  const votosPorEleitor = ANO === 1994 && slug === 'senador' ? 2 : 1;
  t[3] += !tot && !leg ? votosPorEleitor * num(f[c.QT_COMPARECIMENTO]) - num(f[c.QT_VOTOS_BRANCOS]) - nulos : Math.max(tot, num(f[c.QT_VOTOS_NOMINAIS_VALIDOS]) + leg);
  t[4] += num(f[c.QT_VOTOS_BRANCOS]); t[5] += nulos;
});
if (naoMapeados.size) console.warn(`municípios sem código IBGE (fora dos mapas): ${[...naoMapeados].slice(0, 20).map(([k, n]) => `${k} ${n}`).join(', ')}`);

// ------------------------------------------------------------------ montagem (mesmo formato de 2026)
/** grupo → { total, regs } no formato de normalizar() (scripts/lib/nucleo.mjs) */
function normalizado(g) {
  const prop = CARGO[g.slug].tipo === 'prop';
  const cands = [...g.cands.values()];
  const partidos = [...g.partidos.values()];
  const totais = (t) => ({ eleitorado: t[0], comparecimento: t[1], abstencao: t[2], validos: t[3], brancos: t[4], nulos: t[5] });
  const tTotal = [0, 0, 0, 0, 0, 0];
  const regs = new Map();
  for (const [chave, m] of g.mun) {
    m.t.forEach((x, i) => (tTotal[i] += x));
    regs.set(chave, {
      totais: totais(m.t),
      candidatos: cands.map((k) => ({ id: k.id, votos: m.c.get(k.id) ?? 0 })),
      partidos: partidos.map((p) => ({ sg: p.sg, votos: m.p.get(p.sg) ?? 0 })),
    });
  }
  const vagas = prop ? cands.filter((k) => k.eleito).length : g.slug === 'senador' ? Math.max(1, cands.filter((k) => k.eleito).length) : 1;
  return { total: { vagas, atualizado: g.atualizado, totais: totais(tTotal), candidatos: cands, partidos }, regs };
}
const gravar = (rel, obj) => {
  const p = join(SAIDA, rel);
  mkdirSync(join(p, '..'), { recursive: true });
  const txt = JSON.stringify(obj);
  writeFileSync(p, txt);
  return (txt.length / 1024).toFixed(0);
};

if (ZONAS) {
  // zonas-cidade por UF (Presidente também, separado por UF) e a zona inteira (soma das cidades da zona)
  const somarZona = (arq) => {
    const mun = {};
    for (const [k, r] of Object.entries(arq.mun)) {
      const z = k.split('-')[1];
      const a = (mun[z] ??= { t: [0, 0, 0, 0, 0, 0], c: new Array(r.c.length).fill(0) });
      r.t.forEach((x, i) => (a.t[i] += x));
      r.c.forEach((x, i) => (a.c[i] += x));
    }
    return { ...arq, mun };
  };
  for (const g of grupos.values()) {
    if (g.uf === 'zz' || g.uf === 'vt' || !g.mun.size) continue;
    const n = normalizado(g);
    const arq = montarArquivo(CARGO[g.slug], g.turno, g.uf, n.total, n.regs);
    console.log(`${g.slug}/${g.turno}/zonas-cidade/${g.uf}.json  ${n.regs.size} zonas-cidade  ${gravar(`${g.slug}/${g.turno}/zonas-cidade/${g.uf}.json`, arq)} KB`);
    gravar(`${g.slug}/${g.turno}/zonas/${g.uf}.json`, somarZona(arq));
  }
  process.exit(0);
}
// municipios.json: os do Brasil (mesmos de 2026) + as cidades do exterior desta eleição
const exterior = [...cidadesExterior].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR')).map(([tse, nome]) => {
  const p = paises.get(tse) ?? paisDoNome(nome);
  if (!p) console.warn(`cidade do exterior sem país em data/exterior/cidades-pais.csv: ${tse} ${nome}`);
  return { tse, ibge: '', nome, uf: 'zz', ...(p ?? {}) };
});
if (!SUPL || !existsSync(join(SAIDA, 'municipios.json'))) gravar('municipios.json', [...mun2026.filter((m) => m.uf !== 'zz'), ...exterior]);
console.log(`municipios.json: ${mun2026.filter((m) => m.uf !== 'zz').length} + ${exterior.length} no exterior`);

const ordem = [...grupos.values()].sort((a, b) => a.slug.localeCompare(b.slug) || a.turno - b.turno || a.uf.localeCompare(b.uf));
for (const slug of [...new Set(ordem.map((g) => g.slug))]) {
  const cargo = CARGO[slug];
  for (const turno of [1, 2]) {
    const gs = ordem.filter((g) => g.slug === slug && g.turno === turno);
    if (!gs.length) continue;
    if (slug === 'presidente') {
      // um grupo só (UF "BR" na entrada, separada aqui por SG_UF): junta o Brasil e o exterior
      const brasil = { slug, turno, uf: 'br', cands: new Map(), partidos: new Map(), mun: new Map(), atualizado: gs[0].atualizado };
      const zz = gs.find((g) => g.uf === 'zz');
      const vt = gs.find((g) => g.uf === 'vt');
      for (const g of gs) {
        for (const [id, k] of g.cands) { const x = brasil.cands.get(id); if (x) x.votos += k.votos; else brasil.cands.set(id, { ...k }); }
        for (const [sg, p] of g.partidos) { const x = brasil.partidos.get(sg); if (x) x.votos += p.votos; else brasil.partidos.set(sg, { ...p }); }
        if (g !== zz && g !== vt) for (const [ch, m] of g.mun) brasil.mun.set(ch, m);
      }
      // sem situação no arquivo (2010): calcula pelo resultado nacional — 1º turno: maioria absoluta ou os dois
      // primeiros vão ao 2º turno; 2º turno: o mais votado é eleito
      const lista = [...brasil.cands.values()].sort((a, b) => b.votos - a.votos);
      if (lista.every((k) => !k.situacao)) {
        const validos = lista.filter((k) => !k.anulado).reduce((t, k) => t + k.votos, 0);
        lista.forEach((k, i) => {
          k.situacao = turno === 2 ? (i === 0 ? 'Eleito' : 'Não eleito')
            : lista[0].votos > validos / 2 ? (i === 0 ? 'Eleito' : 'Não eleito') : i < 2 ? '2º turno' : 'Não eleito';
          k.eleito = k.situacao === 'Eleito';
        });
        for (const g of gs) for (const [id, k] of g.cands) Object.assign(k, { situacao: brasil.cands.get(id).situacao, eleito: brasil.cands.get(id).eleito });
      }
      // total nacional com o exterior e o voto em trânsito (como o TSE); o mapa do Brasil só tem os municípios
      const nBr = normalizado(brasil);
      if (vt) {
        const nVt = normalizado(vt);
        for (const k of Object.keys(nBr.total.totais)) nBr.total.totais[k] += nVt.total.totais[k];
      }
      if (zz) {
        const nZz = normalizado(zz);
        for (const k of Object.keys(nBr.total.totais)) nBr.total.totais[k] += nZz.total.totais[k];
        console.log(`presidente/${turno}/zz.json  ${nZz.regs.size} cidades  ${gravar(`presidente/${turno}/zz.json`, montarArquivo(cargo, turno, 'zz', nZz.total, nZz.regs))} KB`);
      }
      console.log(`presidente/${turno}/br.json  ${nBr.regs.size} mun  ${gravar(`presidente/${turno}/br.json`, montarArquivo(cargo, turno, 'br', nBr.total, nBr.regs))} KB`);
      continue;
    }
    const arquivos = [];
    for (const g of gs) {
      const n = normalizado(g);
      const arq = montarArquivo(cargo, turno, g.uf, n.total, n.regs);
      arquivos.push(arq);
      console.log(`${slug}/${turno}/${g.uf}.json  ${n.regs.size} mun  ${gravar(`${slug}/${turno}/${g.uf}.json`, arq)} KB`);
    }
    if (!SUPL) gravar(`${slug}/${turno}/br.json`, montarResumoBrasil(cargo, turno, arquivos));
  }
}
if (!SUPL) gravar('meta.json', { geradoEm: new Date().toISOString(), fonte: `${CDN} (${Object.values(ARQ).map((a) => a[1]).join(', ')})` });
