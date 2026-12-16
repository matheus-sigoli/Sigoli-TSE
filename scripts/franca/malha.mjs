#!/usr/bin/env node
/**
 * França (ADR 0046): topologias do site a partir de scripts/franca/malha-prep.py.
 * public/geo/fr/{ano}/pais.json — departamentos (n1) e comunas (n3) do país inteiro, com o ultramar em quadros ao lado
 *   da metrópole (deslocado e, se for grande, reduzido), como os mapas oficiais franceses;
 * public/geo/fr/{ano}/{departamento}.json — as comunas de um departamento, no lugar real e com mais detalhe.
 * Uso: node --max-old-space-size=12000 scripts/franca/malha.mjs PREP_DIR ANO
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { buildTopology, encodeTopo, groupPolygons, signedArea } from '../lib/shp.mjs';

const [dir, ano] = process.argv.slice(2);
const { n3, n1 } = JSON.parse(readFileSync(`${dir}/${ano}.json`, 'utf8'));
// quadros do ultramar (centro em graus e tamanho máximo do lado), a oeste da metrópole
const QUADRO = {
  ZA: [-8.6, 49.6, 1.2], ZB: [-8.6, 48.3, 0.9], ZC: [-8.6, 46.6, 1.7], ZD: [-8.6, 44.9, 1.0], ZM: [-8.6, 43.7, 0.7],
  ZS: [-6.6, 50.6, 0.5], ZX: [-5.4, 50.6, 0.5], ZN: [-10.6, 49.0, 1.6], ZP: [-10.6, 47.0, 1.6], ZW: [-10.6, 45.4, 0.6],
};
const inverter = (r) => { const o = new Float64Array(r.length); for (let i = r.length - 2, j = 0; i >= 0; i -= 2, j += 2) { o[j] = r[i]; o[j + 1] = r[i + 1]; } return o; };
function aneis(g, tf) {
  const ps = g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates];
  const out = [];
  for (const p of ps) p.forEach((r, k) => {
    const a = [];
    for (const [x, y] of r) { const [u, v] = tf ? tf(x, y) : [x, y]; a.push(Math.round(u * 1e5) / 1e5, Math.round(v * 1e5) / 1e5); }
    if (a.length < 8) return;
    const f = Float64Array.from(a);
    // externo horário (área ≤ 0, como no SHP), buraco anti-horário
    out.push(k === 0 ? (signedArea(f) <= 0 ? f : inverter(f)) : (signedArea(f) > 0 ? f : inverter(f)));
  });
  return out;
}
// transformação de cada quadro: centro da caixa do departamento → centro do quadro, reduzido ao tamanho do quadro
const caixas = {};
for (const d of n1) {
  if (!QUADRO[d.id]) continue;
  const ps = d.g.type === 'MultiPolygon' ? d.g.coordinates : [d.g.coordinates];
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of ps) for (const [x, y] of p[0]) {
    const xx = x > 0 && d.id === 'ZP' ? x - 360 : x; // Polinésia não cruza o antimeridiano, mas por garantia
    x0 = Math.min(x0, xx); y0 = Math.min(y0, y); x1 = Math.max(x1, xx); y1 = Math.max(y1, y);
  }
  const caixa = caixas[d.id];
  caixas[d.id] = caixa ? [Math.min(caixa[0], x0), Math.min(caixa[1], y0), Math.max(caixa[2], x1), Math.max(caixa[3], y1)] : [x0, y0, x1, y1];
}
const tfDe = (id) => {
  const q = QUADRO[id], c = caixas[id];
  if (!q || !c) return null;
  const s = Math.min(1, q[2] / Math.max(c[2] - c[0], c[3] - c[1]));
  const cx = (c[0] + c[2]) / 2, cy = (c[1] + c[3]) / 2;
  return (x, y) => [q[0] + (x - cx) * s, q[1] + (y - cy) * s];
};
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
mkdirSync(`public/geo/fr/${ano}`, { recursive: true });
// país inteiro
{
  const f3 = n3.map((u) => ({ id: u.id, rings: aneis(u.g, tfDe(u.n1)) })).filter((f) => f.rings.length);
  const f1 = n1.map((u) => ({ id: u.id, rings: aneis(u.g, tfDe(u.id)) })).filter((f) => f.rings.length);
  const t = topologia([...f1, ...f3], { n1: f1, n3: f3 }, 0.004);
  const s = JSON.stringify(t);
  writeFileSync(`public/geo/fr/${ano}/pais.json`, s);
  console.log(ano, 'pais', (s.length / 1e6).toFixed(2), 'MB', f1.length, 'departamentos', f3.length, 'comunas');
}
// cada departamento
const porDep = new Map();
for (const u of n3) { if (!porDep.has(u.n1)) porDep.set(u.n1, []); porDep.get(u.n1).push(u); }
let total = 0;
for (const [d, us] of porDep) {
  const f3 = us.map((u) => ({ id: u.id, rings: aneis(u.g, null) })).filter((f) => f.rings.length);
  const t = topologia(f3, { n3: f3 }, 0.0004);
  const s = JSON.stringify(t);
  total += s.length;
  writeFileSync(`public/geo/fr/${ano}/${d}.json`, s);
}
console.log(ano, porDep.size, 'departamentos,', (total / 1e6).toFixed(1), 'MB');
