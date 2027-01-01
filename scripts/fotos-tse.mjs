#!/usr/bin/env node
/**
 * Fotos dos candidatos menores do Portal de Dados Abertos do TSE (licença CC-BY), de 2006 em diante (ADR 0145).
 * Só para quem não foi eleito nem ficou entre os 3 mais votados da eleição (presidente, governador, senador, 1º turno):
 * os candidatos relevantes o diretor faz à mão no Google Drive, e a foto do Drive sempre ganha da do TSE.
 * - nomes e SQ do cadastro consulta_cand_{ANO}.zip (cargo 1, 3, 5);
 * - fotos de foto_cand{ANO}_{UF}_div.zip (arquivos com o SQ no nome), reduzidas para WebP em public/fotos-tse/{uf ou brasil}/;
 * - índice public/fotos-tse/fotos.json (o mesmo formato de public/fotos/fotos.json, com credito).
 * Roda no GitHub Actions (workflow fotos-tse.yml): o container não alcança o TSE. Uso: node scripts/fotos-tse.mjs --anos 2006,2010
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import yauzl from 'yauzl';
import { CDN, baixar, lerCsvDoZip, num, texto } from './lib/dadosabertos.mjs';
import { normalizar } from './lib/texto.mjs';

const argv = process.argv.slice(2);
const ANOS = argv[argv.indexOf('--anos') + 1].split(',').map(Number);
const CACHE = '.cache/dadosabertos';
const SAIDA = 'public/fotos-tse';
const ALTURA = 360; // os quadros dos candidatos menores têm até 140 px
const CARGO = { presidente: 1, governador: 3, senador: 5 };
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const titulo = (s) => s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/ (Da|De|Do|Das|Dos|E) /g, (m) => m.toLowerCase());
const INDICE = path.join(SAIDA, 'fotos.json');
const indice = fs.existsSync(INDICE) ? JSON.parse(fs.readFileSync(INDICE, 'utf8')) : { v: 1, credito: 'TSE (CC-BY)', fotos: [] };
const ja = new Set(indice.fotos.map((f) => f.src));

/** quem precisa de foto: fora dos 3 mais votados e não eleito, por eleição (ano, cargo, UF) */
function menores(ano) {
  const out = [];
  for (const cargo of Object.keys(CARGO)) {
    const dir = `public/data/${ano}/${cargo}/1`;
    if (!fs.existsSync(dir)) continue;
    for (const arq of fs.readdirSync(dir)) {
      const uf = arq.replace(/\.json$/, '');
      if (cargo === 'presidente' ? uf !== 'br' : uf.length !== 2 || uf === 'br') continue;
      let d; try { d = JSON.parse(fs.readFileSync(path.join(dir, arq), 'utf8')); } catch { continue; }
      if (!Array.isArray(d.cands) || d.resumo) continue;
      const votos = d.total?.c ?? [];
      const ord = d.cands.map((c, i) => ({ c, v: votos[i] ?? 0 })).sort((a, b) => b.v - a.v);
      ord.forEach(({ c }, k) => { if (k >= 3 && !c.eleito && c.nome) out.push({ cargo, uf, nome: c.nome }); });
    }
  }
  return out;
}

/** entradas binárias de um zip que passam no filtro */
function lerZip(zip, filtro, aoArquivo) {
  return new Promise((ok, erro) => {
    yauzl.open(zip, { lazyEntries: true }, (e, z) => {
      if (e) return erro(e);
      z.on('entry', (en) => {
        if (/\/$/.test(en.fileName) || !filtro(en.fileName)) return z.readEntry();
        z.openReadStream(en, (e2, s) => {
          if (e2) return erro(e2);
          const partes = []; s.on('data', (b) => partes.push(b)); s.on('end', async () => { await aoArquivo(en.fileName, Buffer.concat(partes)); z.readEntry(); });
        });
      });
      z.on('end', ok); z.on('error', erro); z.readEntry();
    });
  });
}

for (const ANO of ANOS) {
  const alvos = menores(ANO);
  console.log(`${ANO}: ${alvos.length} candidatos menores`);
  if (!alvos.length) continue;
  const chave = (uf, cargo, nome) => `${uf}|${cargo}|${normalizar(nome)}`;
  const quer = new Map(alvos.map((a) => [chave(a.uf, CARGO[a.cargo], a.nome), a]));
  // SQ de cada um, pelo nome de urna (ou o nome completo) no cadastro
  const zipCad = path.join(CACHE, `consulta_cand_${ANO}.zip`);
  await baixar(`${CDN}/consulta_cand/consulta_cand_${ANO}.zip`, zipCad);
  const porSq = new Map(); // sq → alvo
  await lerCsvDoZip(zipCad, (n) => /\.csv$/i.test(n) && !/_BRASIL\.csv$/i.test(n), (f, c) => {
    const cargo = num(f[c.CD_CARGO]);
    if (![1, 3, 5].includes(cargo)) return;
    if (c.CD_TIPO_ELEICAO !== undefined && ![0, 2].includes(num(f[c.CD_TIPO_ELEICAO]))) return;
    const uf = cargo === 1 ? 'br' : texto(f[c.SG_UF]).toLowerCase();
    const a = quer.get(chave(uf, cargo, texto(f[c.NM_URNA_CANDIDATO]))) ?? quer.get(chave(uf, cargo, texto(f[c.NM_CANDIDATO])));
    if (a) porSq.set(String(f[c.SQ_CANDIDATO]).trim(), a);
  });
  console.log(`  ${porSq.size} com SQ no cadastro`);
  const ufs = [...new Set([...porSq.values()].map((a) => a.uf))];
  let novas = 0, vistas = 0;
  for (const uf of ufs) {
    const zip = path.join(CACHE, `foto_cand${ANO}_${uf.toUpperCase()}_div.zip`);
    try { await baixar(`https://cdn.tse.jus.br/estatistica/sead/eleicoes/eleicoes${ANO}/fotos/foto_cand${ANO}_${uf.toUpperCase()}_div.zip`, zip); }
    catch (e) { console.warn(`  sem fotos ${uf} ${ANO}: ${e.message}`); continue; }
    let primeira = true;
    await lerZip(zip, (n) => /\.(jpe?g|png|bmp|gif)$/i.test(n), async (n, buf) => {
      if (primeira) { console.log(`  exemplo de arquivo em ${uf}: ${n}`); primeira = false; }
      vistas++;
      // «F{UF}{SQ}_div.jpg»: o SQ tem 5 dígitos em 2006 e 11 ou mais depois
      const sq = (path.basename(n).match(/^F[A-Z]{2}(\d+)/i) ?? path.basename(n).match(/(\d{5,})/) ?? [])[1];
      const a = sq && porSq.get(sq);
      if (!a || a.feita) return;
      const base = `${titulo(a.nome)} ${ANO}`;
      const rel = `${a.cargo === 'presidente' ? 'brasil' : a.uf}/${slug(base)}.webp`;
      a.feita = true;
      const src = `/fotos-tse/${rel}`;
      if (ja.has(src)) return;
      try {
        const webp = await sharp(buf).rotate().resize({ height: ALTURA, withoutEnlargement: true }).webp({ quality: 80, effort: 5 }).toBuffer();
        fs.mkdirSync(path.dirname(path.join(SAIDA, rel)), { recursive: true });
        fs.writeFileSync(path.join(SAIDA, rel), webp);
        indice.fotos.push({ arquivo: base, cargo: a.cargo, ...(a.cargo === 'presidente' ? {} : { uf: a.uf }), src });
        ja.add(src); novas++;
      } catch (e) { console.warn(`  foto ruim ${n}: ${e.message}`); }
    });
    fs.rmSync(zip, { force: true });
  }
  console.log(`  ${vistas} fotos nos zips, ${novas} novas`);
}
indice.fotos.sort((a, b) => a.src.localeCompare(b.src));
fs.mkdirSync(SAIDA, { recursive: true });
fs.writeFileSync(INDICE, JSON.stringify(indice, null, 1));
console.log(`índice: ${indice.fotos.length} fotos`);
