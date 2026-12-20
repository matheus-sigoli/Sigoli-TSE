/**
 * Tabela das cores de todos os partidos dos outros países (sem o Brasil), com a cor que o site usa hoje em cada um:
 * grava o arquivo pedido (padrão cores-detalhe.json) (país, cargo, eleição, partido, candidato, cor, definida ou automática, posição).
 * Uso: npx tsx scripts/tabela-cores.ts SAIDA.json
 */
import fs from 'fs';
import path from 'path';
import { coresSimples } from '@/lib/simples';
import { coresES } from '@/lib/espanha';
import { coresAR } from '@/lib/argentina';
import { coresUS } from '@/lib/eua';
import { coresPT } from '@/lib/portugal';
import { coresMX } from '@/lib/mexico';
import { PAIS_CHILE } from '@/lib/chile';
import { PAIS_PERU } from '@/lib/peru';
import { PAIS_URUGUAI } from '@/lib/uruguai';
import { PAIS_FRANCA } from '@/lib/franca';
import { PAIS_COLOMBIA } from '@/lib/colombia';
import { PAIS_BOLIVIA } from '@/lib/bolivia';
import { PAIS_PARAGUAI } from '@/lib/paraguai';
import { PAIS_COSTARICA } from '@/lib/costarica';
import { PAIS_ALEMANHA } from '@/lib/alemanha';

const D = '/home/claude/SigoliTSE/public/data';
const rows: string[][] = [];
const ler = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));
const add = (pais: string, cargo: string, el: string, cands: { n?: string; s?: string; k?: string; cor?: string }[], cores: { [k: string]: string }[], partido: (c: any) => string) =>
  cands.forEach((c, i) => rows.push([pais, cargo, el, partido(c), c.n ?? '', (cores[i]?.['50'] ?? '').toUpperCase(), c.cor ? 'definida' : 'automática', String(i + 1)]));

for (const p of [PAIS_CHILE, PAIS_PERU, PAIS_URUGUAI, PAIS_FRANCA, PAIS_COLOMBIA, PAIS_BOLIVIA, PAIS_PARAGUAI, PAIS_COSTARICA, PAIS_ALEMANHA]) {
  for (const e of p.eleicoes) {
    const f = `${D}/${p.pasta}/${e.cargo ?? 'presidente'}/${e.slug}.json`;
    if (!fs.existsSync(f)) { console.error('falta', f); continue; }
    const a = ler(f);
    add(p.nome, e.cargo ?? 'presidente', e.slug, a.cands, coresSimples(p, a, false), (c) => c.s || c.k);
  }
}
for (const f of fs.readdirSync(`${D}/es/congreso`).filter((x) => /^\d{4}-\d{2}\.json$/.test(x))) {
  const a = ler(`${D}/es/congreso/${f}`);
  add('Espanha', 'congreso', f.slice(0, 7), a.partidos, coresES(a, false), (c) => c.s || c.k);
}
for (const f of fs.readdirSync(`${D}/ar/presidente`)) {
  const a = ler(`${D}/ar/presidente/${f}`);
  add('Argentina', 'presidente', f.slice(0, -5), a.cands.map((c: any) => ({ ...c, s: c.ag ? (a.agrup?.find((g: any) => g.k === c.ag)?.n ?? c.s) : c.s })), coresAR(a, false), (c) => c.s || c.k);
}
for (const f of fs.readdirSync(`${D}/us/presidente`)) {
  const a = ler(`${D}/us/presidente/${f}`);
  add('EUA', 'presidente', f.slice(0, -5), a.cands, coresUS(a.cands, false), (c) => c.s || c.k);
}
for (const t of ['pr', 'ar']) for (const f of fs.readdirSync(`${D}/pt/${t}`).filter((x) => x.endsWith('.json') && !x.includes('nomes'))) {
  const a = ler(`${D}/pt/${t}/${f}`);
  if (!a.partidos) continue;
  add('Portugal', t === 'pr' ? 'presidente' : 'assembleia', f.slice(0, -5), a.partidos, coresPT(a, false), (c) => c.s || c.k);
}
for (const f of fs.readdirSync(`${D}/mx/presidente`)) {
  const a = ler(`${D}/mx/presidente/${f}`);
  add('México', 'presidente', f.slice(0, -5), a.cands, coresMX(a, false), (c) => c.s || c.k);
}
fs.writeFileSync(process.argv[2] ?? 'cores-detalhe.json', JSON.stringify(rows));
console.log(rows.length);
