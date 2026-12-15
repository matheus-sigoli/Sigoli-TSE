#!/usr/bin/env node
/**
 * Uruguai (ADR 0043): malha das séries eleitorais da Corte Electoral (IDE Uruguay, dez/2024) para o site.
 * Lê a camada (GeoJSON) e a correspondência polígono → unidade de scripts/uruguai/series.py; dissolve os polígonos de
 * cada unidade e de cada departamento pela topologia (arco usado nos dois sentidos dentro do mesmo grupo = divisa interna).
 * Saídas: public/geo/uy/pais.json (n1 departamentos + n3 unidades, detalhe médio) e public/geo/uy/{departamento}.json (n3).
 * Uso: node --max-old-space-size=12000 scripts/uruguai/malha.mjs SERIES.geojson UNIDADES.json
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { buildTopology, encodeTopo, groupPolygons, signedArea, pointInRing, keyOf } from '../lib/shp.mjs';

const [arqGeo, arqUni] = process.argv.slice(2);
const DEP = { montevideo: 'MO', canelones: 'CA', maldonado: 'MA', rocha: 'RO', treintaytres: 'TT', cerrolargo: 'CL', rivera: 'RV',
  artigas: 'AR', salto: 'SA', paysandu: 'PA', rionegro: 'RN', soriano: 'SO', colonia: 'CO', sanjose: 'SJ', flores: 'FS',
  florida: 'FD', lavalleja: 'LA', durazno: 'DU', tacuarembo: 'TA' };
const norm = (s) => s.normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
const { poligono } = JSON.parse(readFileSync(arqUni, 'utf8'));
const g = JSON.parse(readFileSync(arqGeo, 'utf8'));

const inverter = (r) => { const o = new Float64Array(r.length); for (let i = r.length - 2, j = 0; i >= 0; i -= 2, j += 2) { o[j] = r[i]; o[j + 1] = r[i + 1]; } return o; };
// anel (lon, lat) arredondado a 1e-5° (~1 m), sem pontos repetidos, fechado
function anel(coords) {
  const o = [];
  for (const [x, y] of coords) {
    const a = Math.round(x * 1e5) / 1e5, b = Math.round(y * 1e5) / 1e5;
    if (o.length && o[o.length - 2] === a && o[o.length - 1] === b) continue;
    o.push(a, b);
  }
  if (o[0] !== o[o.length - 2] || o[1] !== o[o.length - 1]) o.push(o[0], o[1]);
  return Float64Array.from(o);
}
const fs = [];
for (const f of g.features) {
  const serie = f.properties.serie;
  const polys = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates];
  const rings = [];
  for (const p of polys) p.forEach((r, k) => {
    const a = anel(r);
    if (a.length < 8) return;
    // externo horário (área ≤ 0, como no SHP), buraco anti-horário
    rings.push(k === 0 ? (signedArea(a) <= 0 ? a : inverter(a)) : (signedArea(a) > 0 ? a : inverter(a)));
  });
  if (rings.length) fs.push({ id: serie, dep: DEP[norm(f.properties.depto)], uni: poligono[serie], rings });
}
const { arcs } = buildTopology(fs, null);
const ptsDe = (ref) => { const a = arcs[ref < 0 ? ~ref : ref].pts; if (ref >= 0) return a; const o = []; for (let i = a.length - 2; i >= 0; i -= 2) o.push(a[i], a[i + 1]); return o; };

// grupo de polígonos → anéis (arcos dirigidos) do contorno, sem as divisas internas
function dissolver(membros) {
  const conta = new Map();
  for (const f of membros) for (const r of f.ringArcs) for (const a of r) conta.set(a, (conta.get(a) ?? 0) + 1);
  const restam = [];
  for (const [a, n] of conta) {
    const oposto = conta.get(~a) ?? 0;
    for (let i = 0; i < n - oposto; i++) restam.push(a);
  }
  const porInicio = new Map();
  for (const a of restam) {
    const p = ptsDe(a); const k = keyOf(p[0], p[1]);
    if (!porInicio.has(k)) porInicio.set(k, []);
    porInicio.get(k).push(a);
  }
  const usados = new Set(); const ringArcs = [], rings = [];
  restam.forEach((a0, i0) => {
    if (usados.has(i0)) return;
    const refs = []; let a = a0; let idx = i0;
    for (let passo = 0; passo < 200000; passo++) {
      usados.add(idx); refs.push(a);
      const p = ptsDe(a); const fim = keyOf(p[p.length - 2], p[p.length - 1]);
      const cands = porInicio.get(fim) ?? [];
      let prox = -1;
      for (const c of cands) { const j = restam.indexOf(c); if (j >= 0 && !usados.has(j)) { prox = j; break; } }
      if (prox < 0) break;
      idx = prox; a = restam[prox];
      if (idx === i0) break;
    }
    const pts = [];
    refs.forEach((r, k) => { const p = ptsDe(r); for (let i = k === 0 ? 0 : 2; i < p.length; i++) pts.push(p[i]); });
    if (pts.length >= 8) { rings.push(Float64Array.from(pts)); ringArcs.push(refs); }
  });
  return { rings, ringArcs };
}
// índice de restam é O(n²) com indexOf; grupos são pequenos (um departamento tem no máximo alguns milhares de arcos)
function geometria(id, membros, props) {
  const d = dissolver(membros);
  const f = { rings: d.rings, ringArcs: d.ringArcs };
  const ps = groupPolygons(f);
  return ps.length === 1 ? { type: 'Polygon', id, ...(props ? { properties: props } : {}), arcs: ps[0] } : { type: 'MultiPolygon', id, ...(props ? { properties: props } : {}), arcs: ps };
}
const porUni = new Map(), porDep = new Map();
for (const f of fs) {
  if (!porUni.has(f.uni)) porUni.set(f.uni, []); porUni.get(f.uni).push(f);
  if (!porDep.has(f.dep)) porDep.set(f.dep, []); porDep.get(f.dep).push(f);
}
const n3 = [...porUni].map(([u, ms]) => ({ dep: u.slice(0, 2), g: geometria(u, ms) }));
const n1 = [...porDep].map(([d, ms]) => geometria(d, ms));
const usadosDe = (geoms) => { const s = new Set(); for (const g2 of geoms) for (const p of (g2.type === 'Polygon' ? [g2.arcs] : g2.arcs)) for (const r of p) for (const a of r) s.add(a < 0 ? ~a : a); return [...s].sort((a, b) => a - b); };
mkdirSync('public/geo/uy', { recursive: true });
const geoms3 = n3.map((x) => x.g);
let t = encodeTopo({ n1: { geometries: n1 }, n3: { geometries: geoms3 } }, arcs, 0.0006, usadosDe([...n1, ...geoms3]));
writeFileSync('public/geo/uy/pais.json', JSON.stringify(t));
console.log('pais', (JSON.stringify(t).length / 1e6).toFixed(2), 'MB', n1.length, 'departamentos', geoms3.length, 'unidades');
for (const d of porDep.keys()) {
  const gs = n3.filter((x) => x.dep === d).map((x) => x.g);
  t = encodeTopo({ n3: { geometries: gs } }, arcs, 0.00012, usadosDe(gs));
  writeFileSync(`public/geo/uy/${d}.json`, JSON.stringify(t));
  console.log(d, (JSON.stringify(t).length / 1e6).toFixed(2), 'MB', gs.length);
}
