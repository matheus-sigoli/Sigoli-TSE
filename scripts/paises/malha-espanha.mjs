#!/usr/bin/env node
/**
 * Malha da Espanha a partir do geoBoundaries ESP ADM3 (IGN, municípios, CC BY 4.0) → TopoJSON do site.
 * O geoBoundaries traz só o nome; o código INE de cada município vem do es-atlas (IGN), pelo ponto interno de cada
 * polígono. As Canárias são deslocadas para perto da península; Gibraltar fica de fora.
 * Saídas: public/geo/es/espanha.json (Espanha, detalhe médio: municípios, províncias, comunidades)
 *         public/geo/es/cc/{cc}.json (cada comunidade com detalhe fino, para a visão da província/comunidade)
 * Uso: node --max-old-space-size=8000 scripts/paises/malha-espanha.mjs ZIP_GEOBOUNDARIES ES_ATLAS_MUNICIPALITIES.json
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { buildTopology, encodeTopo, groupPolygons, pointInRing, readDbf, readShp, signedArea, unzip } from '../lib/shp.mjs';
import { fundirGeometrias } from '../lib/fundir-topo.mjs';

const [zipPath, atlasPath] = process.argv.slice(2);
const DESLOC = [6.0, 6.5];
const TOL_ES = 0.0025; // ~250 m: Espanha inteira
const TOL_CC = 0.0003; // ~30 m: comunidade/província
const CCAA = { '01': ['04', '11', '14', '18', '21', '23', '29', '41'], '02': ['22', '44', '50'], '03': ['33'], '04': ['07'], '05': ['35', '38'], '06': ['39'], '07': ['05', '09', '24', '34', '37', '40', '42', '47', '49'], '08': ['02', '13', '16', '19', '45'], '09': ['08', '17', '25', '43'], '10': ['03', '12', '46'], '11': ['06', '10'], '12': ['15', '27', '32', '36'], '13': ['28'], '14': ['30'], '15': ['31'], '16': ['01', '20', '48'], '17': ['26'], '18': ['51'], '19': ['52'] };
const ccDaProv = Object.fromEntries(Object.entries(CCAA).flatMap(([cc, ps]) => ps.map((p) => [p, cc])));

// ---- es-atlas (IGN): polígonos com o código INE, para o cruzamento
const atlas = JSON.parse(readFileSync(atlasPath, 'utf8'));
const [sx, sy] = atlas.transform.scale, [tx, ty] = atlas.transform.translate;
const arcsAt = atlas.arcs.map((a) => { let x = 0, y = 0; return a.map(([dx, dy]) => [(x += dx) * sx + tx, (y += dy) * sy + ty]); });
const anel = (r) => r.flatMap((i, k) => { const a = i < 0 ? arcsAt[~i].slice().reverse() : arcsAt[i]; return k ? a.slice(1) : a; });
const ref = atlas.objects.municipalities.geometries.filter((g) => g.arcs).map((g) => {
  const polys = (g.type === 'Polygon' ? [g.arcs] : g.arcs).map((p) => p.map(anel));
  const flat = polys.flat(2);
  const bb = [Math.min(...flat.map((p) => p[0])), Math.min(...flat.map((p) => p[1])), Math.max(...flat.map((p) => p[0])), Math.max(...flat.map((p) => p[1]))];
  return { id: String(g.id), n: g.properties?.name ?? '', polys, bb };
});
const norm = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const dist = (bb, x, y) => Math.hypot(Math.max(bb[0] - x, 0, x - bb[2]), Math.max(bb[1] - y, 0, y - bb[3]));
const contem = (r, x, y) => r.bb[0] <= x && x <= r.bb[2] && r.bb[1] <= y && y <= r.bb[3] && r.polys.some((p) => {
  const plano = (ring) => ring.flatMap((q) => q);
  return pointInRing(x, y, plano(p[0])) && !p.slice(1).some((h) => pointInRing(x, y, plano(h)));
});

// ---- geoBoundaries
const files = unzip(readFileSync(zipPath));
const nome = (ext) => [...files.keys()].find((n) => n.endsWith(`ADM3${ext}`));
const rows = readDbf(files.get(nome('.dbf')));
const recs = readShp(files.get(nome('.shp')));
process.stdout.write(`geoBoundaries: ${rows.length} polígonos\n`);
// ponto interno: centro do maior anel, ou pontos médios de cordas, até cair dentro
const pontoInterno = (r) => {
  let sxx = 0, syy = 0; const n = r.length / 2;
  for (let i = 0; i < r.length; i += 2) { sxx += r[i]; syy += r[i + 1]; }
  const cands = [[sxx / n, syy / n]];
  for (let k = 1; k < 24 && k < n; k++) {
    const i = Math.floor((k * n) / 24) * 2, j = Math.floor(((k * n) / 24 + n / 2) % n) * 2;
    cands.push([(r[i] + r[j]) / 2, (r[i + 1] + r[j + 1]) / 2]);
  }
  return cands.find(([x, y]) => pointInRing(x, y, r)) ?? [r[0], r[1]];
};
const features = [];
const semCodigo = [];
const usados = new Map();
rows.forEach((row, i) => {
  const rings = recs[i];
  if (!rings?.length) return;
  const maior = rings.reduce((a, b) => (Math.abs(signedArea(b)) > Math.abs(signedArea(a)) ? b : a));
  const [x, y] = pontoInterno(maior);
  // 1º: mesmo nome entre os municípios do IGN que encostam na caixa do polígono; 2º: o que contém o ponto
  // interno; 3º: o de caixa mais perto do ponto (litoral, onde as duas malhas não coincidem)
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  for (const r of rings) for (let k = 0; k < r.length; k += 2) { bx0 = Math.min(bx0, r[k]); bx1 = Math.max(bx1, r[k]); by0 = Math.min(by0, r[k + 1]); by1 = Math.max(by1, r[k + 1]); }
  const perto = ref.filter((r) => r.bb[0] <= bx1 && bx0 <= r.bb[2] && r.bb[1] <= by1 && by0 <= r.bb[3]);
  const nn = norm(row.shapeName);
  const hit = perto.find((r) => norm(r.n) === nn) ?? perto.find((r) => contem(r, x, y))
    ?? perto.slice().sort((a, b) => dist(a.bb, x, y) - dist(b.bb, x, y))[0];
  if (!hit) { semCodigo.push(row.shapeName); return; }
  const id = hit.id;
  if (id.startsWith('54')) return; // Gibraltar
  const canarias = id.startsWith('35') || id.startsWith('38');
  const rs = canarias ? rings.map((r) => r.map((v, k) => v + DESLOC[k % 2])) : rings;
  if (usados.has(id)) { usados.get(id).rings.push(...rs); return; } // pedaços do mesmo município
  const f = { id, props: { n: row.shapeName }, rings: rs };
  usados.set(id, f);
  features.push(f);
});
process.stdout.write(`com código INE: ${features.length}; sem correspondência: ${semCodigo.length} ${semCodigo.slice(0, 12).join(', ')}\n`);
const faltam = ref.filter((r) => !usados.has(r.id) && !r.id.startsWith('54')).map((r) => r.id);
process.stdout.write(`municípios do IGN sem polígono no geoBoundaries: ${faltam.length} ${faltam.slice(0, 20).join(' ')}\n`);

// ---- topologia única (vizinhos compartilham a borda) e saídas
const { arcs } = buildTopology(features, null);
const geoms = features.map((f) => {
  const polys = groupPolygons(f);
  return polys.length === 1 ? { type: 'Polygon', id: f.id, properties: f.props, arcs: polys[0] } : { type: 'MultiPolygon', id: f.id, properties: f.props, arcs: polys };
});
const juntar = (topo, objeto, chaveDe, props) => {
  const grupos = new Map();
  for (const g of topo.objects[objeto].geometries) {
    const k = chaveDe(g.id);
    (grupos.get(k) ?? grupos.set(k, []).get(k)).push(g);
  }
  return [...grupos].map(([k, gs]) => ({ ...fundirGeometrias(topo, gs), id: k, properties: props(k) }));
};
const escrever = (caminho, sel, tol) => {
  const usados = new Set();
  for (const g of sel) for (const p of (g.type === 'Polygon' ? [g.arcs] : g.arcs)) for (const r of p) for (const a of r) usados.add(a < 0 ? ~a : a);
  const topo = encodeTopo({ municipios: { geometries: sel } }, arcs, tol, [...usados].sort((a, b) => a - b));
  topo.objects.provincias = { type: 'GeometryCollection', geometries: juntar(topo, 'municipios', (id) => id.slice(0, 2), () => ({})) };
  topo.objects.comunidades = { type: 'GeometryCollection', geometries: juntar(topo, 'municipios', (id) => ccDaProv[id.slice(0, 2)], () => ({})) };
  writeFileSync(caminho, JSON.stringify(topo));
  process.stdout.write(`${caminho}: ${sel.length} municípios, ${(JSON.stringify(topo).length / 1e6).toFixed(2)} MB\n`);
};
mkdirSync('public/geo/es/cc', { recursive: true });
escrever('public/geo/es/espanha.json', geoms, TOL_ES);
for (const cc of Object.keys(CCAA)) escrever(`public/geo/es/cc/${cc}.json`, geoms.filter((g) => ccDaProv[g.id.slice(0, 2)] === cc), TOL_CC);
