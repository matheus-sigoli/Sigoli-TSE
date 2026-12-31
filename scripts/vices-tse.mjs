#!/usr/bin/env node
/**
 * Vices e suplentes do cadastro de candidatos do TSE (consulta_cand_{ANO}.zip), escolhidos direito (ADR 0136):
 * - por chapa (unidade eleitoral + cargo do titular + número), fica o vice cuja candidatura vale (deferida e sem
 *   renúncia, substituição, cancelamento, falecimento ou cassação); empate: o registro mais recente (SQ maior);
 * - sai o «vice» que tem o nome do próprio titular (quem foi registrado como vice e depois virou titular: Haddad 2018,
 *   Marina 2014, Padre Kelmon 2022).
 * Saída: data/vices/{ANO}.json — { ue: { 'UE|cargo do titular|número': lista }, sq: { SQ do titular: lista } }, lista =
 * [{ tipo: 'v'|'s1'|'s2', nome, partido }] (o SQ só é único no país a partir de 2008); aplicar com
 * scripts/vices-aplicar.py. Roda no GitHub Actions (workflow vices-tse.yml): o container não alcança o TSE.
 * Uso: node scripts/vices-tse.mjs --anos 1994,1996,…
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CDN, baixar, lerCsvDoZip, num, texto } from './lib/dadosabertos.mjs';
import { normalizar } from './lib/texto.mjs';

const argv = process.argv.slice(2);
const ANOS = argv[argv.indexOf('--anos') + 1].split(',').map(Number);
// --suplementar: só as eleições suplementares do ano (CD_TIPO_ELEICAO 1), em data/vices/{ANO}-suplementar.json (ADR 0141)
const SUPLEMENTAR = argv.includes('--suplementar');
const CACHE = '.cache/dadosabertos';
// cargo do vice → [cargo do titular, tipo]
const TITULAR = { 2: [1, 'v'], 4: [3, 'v'], 9: [5, 's1'], 10: [5, 's2'], 12: [11, 'v'] };
const TITULARES = new Set([1, 3, 5, 11]);
const ruim = /REN[ÚU]NCIA|SUBSTITU|CANCELAD|FALEC|CASSAD|INDEFERID|N[ÃA]O CONHECID|INAPTO|IMPUGNAD|INELEG/i;
mkdirSync('data/vices', { recursive: true });

for (const ANO of ANOS) {
  const nome = `consulta_cand_${ANO}.zip`;
  const zip = join(CACHE, nome);
  await baixar(`${CDN}/consulta_cand/${nome}`, zip);
  const titulares = new Map(); // chave → [{ sq, nome }]
  const vices = new Map(); // `${chave}|${tipo}` → [{ sq, nome, partido, ok }]
  // até 2000 o número do vice não é o do titular (1994: governador 451, vice 255): a chapa sai da coligação
  const titPorColig = new Map(); // `${ue}|${cargo}|${coligação}` → Set de chaves de titular
  const vicesPorColig = []; // [{ colig, tipo, registro }]
  let linhas = 0;
  const cargosVistos = new Map();
  await lerCsvDoZip(zip, (n) => /\.csv$/i.test(n) && !/_BRASIL\.csv$/i.test(n), (f, c) => {
    linhas++;
    // só a eleição ordinária do ano (as suplementares têm outra data)
    const tipoEl = c.CD_TIPO_ELEICAO !== undefined ? num(f[c.CD_TIPO_ELEICAO]) : 2;
    if (SUPLEMENTAR) { if (tipoEl === 2 || tipoEl === 0) return; }
    else {
      if (c.DT_ELEICAO !== undefined && !String(f[c.DT_ELEICAO]).trim().endsWith(String(ANO))) return;
      if (tipoEl !== 2 && tipoEl !== 0) return;
    }
    const cargo = num(f[c.CD_CARGO]);
    cargosVistos.set(cargo, (cargosVistos.get(cargo) ?? 0) + 1);
    const chave = `${texto(f[c.SG_UE])}|${TITULAR[cargo]?.[0] ?? cargo}|${num(f[c.NR_CANDIDATO])}`;
    const nm = texto(f[c.NM_URNA_CANDIDATO]) || texto(f[c.NM_CANDIDATO]);
    const sq = String(f[c.SQ_CANDIDATO]).trim();
    // chaves da chapa, da mais à menos precisa: código da coligação, composição, nome da coligação, partido
    const base = `${texto(f[c.SG_UE])}|${TITULAR[cargo]?.[0] ?? cargo}|${num(f[c.NR_TURNO]) || 1}`;
    const sqc = texto(f[c.SQ_COLIGACAO]);
    const colig = [num(sqc) > 0 ? `sq:${sqc}` : '', texto(f[c.DS_COMPOSICAO_COLIGACAO]) ? `comp:${normalizar(texto(f[c.DS_COMPOSICAO_COLIGACAO]))}` : '',
      texto(f[c.NM_COLIGACAO]) ? `nm:${normalizar(texto(f[c.NM_COLIGACAO]))}` : '', `pt:${texto(f[c.SG_PARTIDO])}`].filter(Boolean).map((x) => `${base}|${x}`);
    if (TITULARES.has(cargo)) {
      for (const cg of colig) { if (!titPorColig.has(cg)) titPorColig.set(cg, new Set()); titPorColig.get(cg).add(chave); }
      if (!titulares.has(chave)) titulares.set(chave, []);
      titulares.get(chave).push({ sq, nome: nm, completo: texto(f[c.NM_CANDIDATO]) });
      return;
    }
    const t = TITULAR[cargo];
    if (!t) return;
    const sit = `${texto(f[c.DS_SITUACAO_CANDIDATURA])} ${c.DS_DETALHE_SITUACAO_CAND !== undefined ? texto(f[c.DS_DETALHE_SITUACAO_CAND]) : ''}`;
    const k = `${chave}|${t[1]}`;
    if (!vices.has(k)) vices.set(k, []);
    const l = vices.get(k);
    if (l.some((x) => x.sq === sq)) return; // o mesmo registro nos dois turnos
    const reg = { sq, nome: nm, completo: texto(f[c.NM_CANDIDATO]), partido: texto(f[c.SG_PARTIDO]), ok: !ruim.test(sit) };
    l.push(reg);
    vicesPorColig.push({ colig, tipo: t[1], chave, reg });
  });
  // vice sem titular com o mesmo número: o titular único da mesma coligação
  let pelaColig = 0;
  for (const { colig, tipo, chave, reg } of vicesPorColig) {
    if (titulares.has(chave)) continue;
    const ts = colig.map((cg) => titPorColig.get(cg)).find((x) => x && x.size === 1);
    if (!ts) continue;
    const k = `${[...ts][0]}|${tipo}`;
    if (!vices.has(k)) vices.set(k, []);
    if (!vices.get(k).some((x) => x.sq === reg.sq)) { vices.get(k).push(reg); pelaColig++; }
  }
  // nomes completos dos titulares (o modelo «destaque» do slide separa o nome mais conhecido, ADR 0141)
  const saida = { ue: {}, sq: {}, nomes: {} };
  for (const [chave, tits] of titulares) { const c = tits.map((x) => x.completo).find(Boolean); if (c) saida.nomes[chave] = c; }
  let comVice = 0, tirados = 0;
  for (const [chave, tits] of titulares) {
    const nomesTit = new Set(tits.flatMap((x) => [normalizar(x.nome), normalizar(x.completo)]));
    const lista = [];
    for (const tipo of ['v', 's1', 's2']) {
      const cands = (vices.get(`${chave}|${tipo}`) ?? []).filter((x) => {
        const mesmo = nomesTit.has(normalizar(x.nome)) || nomesTit.has(normalizar(x.completo));
        if (mesmo) tirados++;
        return !mesmo;
      });
      if (!cands.length) continue;
      cands.sort((a, b) => (b.ok - a.ok) || (BigInt(b.sq) > BigInt(a.sq) ? 1 : -1));
      lista.push({ tipo, nome: cands[0].nome, partido: cands[0].partido });
    }
    if (!lista.length) continue;
    comVice++;
    saida.ue[chave] = lista;
    for (const t of tits) saida.sq[t.sq] = lista;
  }
  writeFileSync(`data/vices/${ANO}${SUPLEMENTAR ? '-suplementar' : ''}.json`, JSON.stringify(saida));
  console.log(`  cargos no cadastro: ${[...cargosVistos].map(([k, v]) => `${k}:${v}`).join(' ')}`);
  console.log(`  ${pelaColig} vices/suplentes ligados ao titular pela coligação`);
  console.log(`${ANO}: ${linhas} linhas, ${titulares.size} chapas, ${comVice} com vice/suplente, ${tirados} «vices» com o nome do titular tirados`);
}
