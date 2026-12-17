#!/usr/bin/env node
/**
 * Malha de um país do explorador simples (ADR 0036) a partir de um JSON preparado {n1:[{id,g}], n3:[{id,n1,g}]}
 * (g = geometria GeoJSON em graus):
 *   {SAIDA}/pais.json — n1 e n3 do país inteiro, simplificados (tolerância TOL_PAIS, em graus);
 *   {SAIDA}/{n1}.json — as unidades n3 de cada n1, com mais detalhe (TOL_N1).
 * Uso: node --max-old-space-size=8000 scripts/paises/malha-simples.mjs PREP.json SAIDA [TOL_PAIS=0.004] [TOL_N1=0.0004]
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { buildTopology, encodeTopo, groupPolygons, signedArea } from '../lib/shp.mjs';

const [prep, saida, tp = '0.004', tn = '0.0004'] = process.argv.slice(2);
const { n1, n3 } = JSON.parse(readFileSync(prep, 'utf8'));
const inverter = (r) => { const o = new Float64Array(r.length); for (let i = r.length - 2, j = 0; i >= 0; i -= 2, j += 2) { o[j] = r[i]; o[j + 1] = r[i + 1]; } return o; };
function aneis(g) {
  const ps = g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates];
  const out = [];
  for (const p of ps) p.forEach((r, k) => {
    const a = [];
    for (const [x, y] of r) a.push(Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5);
    if (a.length < 8) return;
    const f = Float64Array.from(a);
    out.push(k === 0 ? (signedArea(f) <= 0 ? f : inverter(f)) : (signedArea(f) > 0 ? f : inverter(f)));
  });
  return out;
}
function topologia(feats, objs, tol) {
  const { arcs } = buildTopology(feats, null);
  const usados = new Set();
  const geoms = {};
  for (const [obj, lista] of Object.entries(objs)) {
    geoms[obj] = { geometries: lista.map((f) => {
      for (const r of f.ringArcs) for (const a of r) usados.add(a < 0 ? ~a : a);
      const ps = groupPolygons(f);
      return ps.length === 1 ? { type: 'Polygon', id: f.id, arcs: ps[0] } : { type: 'MultiPolygon', id: f.id, arcs: ps };
    }) };
  }
  return encodeTopo(geoms, arcs, tol, [...usados].sort((a, b) => a - b));
}
mkdirSync(saida, { recursive: true });
{
  const f3 = n3.map((u) => ({ id: u.id, rings: aneis(u.g) })).filter((f) => f.rings.length);
  const f1 = n1.map((u) => ({ id: u.id, rings: aneis(u.g) })).filter((f) => f.rings.length);
  const s = JSON.stringify(topologia([...f1, ...f3], { n1: f1, n3: f3 }, +tp));
  writeFileSync(`${saida}/pais.json`, s);
  console.log('pais', (s.length / 1e6).toFixed(2), 'MB', f1.length, 'n1', f3.length, 'n3');
}
const porN1 = new Map();
for (const u of n3) { if (!porN1.has(u.n1)) porN1.set(u.n1, []); porN1.get(u.n1).push(u); }
let total = 0;
for (const [d, us] of porN1) {
  const f3 = us.map((u) => ({ id: u.id, rings: aneis(u.g) })).filter((f) => f.rings.length);
  const s = JSON.stringify(topologia(f3, { n3: f3 }, +tn));
  total += s.length;
  writeFileSync(`${saida}/${d}.json`, s);
}
console.log(porN1.size, 'arquivos n1,', (total / 1e6).toFixed(1), 'MB');
