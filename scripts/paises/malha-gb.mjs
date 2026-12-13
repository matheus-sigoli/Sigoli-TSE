#!/usr/bin/env node
/**
 * Malha de um país a partir do geoBoundaries (shapefile no zip) com o código oficial de cada unidade tirado de outra
 * malha de referência (GeoJSON com o código numa propriedade), pelo nome ou pelo ponto interno (ADR 0036).
 * Saídas em public/geo/{pasta}/: pais.json (objetos n1, n2 se houver, n3; detalhe médio) e {n1}.json (detalhe fino).
 * Uso: node --max-old-space-size=8000 scripts/paises/malha-gb.mjs CONFIG.json
 * CONFIG: { zip, nivel ("ADM3"), ref, refCodigo, refNome?, pasta, tolPais, tolN1, n2? (true: n2 = 4 primeiros dígitos),
 *           mover?: { prefixo: [dx, dy, escala?] } (ilhas aproximadas do continente, só no desenho), fora?: [códigos] }
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { buildTopology, encodeTopo, groupPolygons, pointInRing, readDbf, readShp, signedArea, unzip } from '../lib/shp.mjs';
import { fundirGeometrias } from '../lib/fundir-topo.mjs';

const cfg = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const norm = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// ---- referência (códigos)
const refGeo = JSON.parse(readFileSync(cfg.ref, 'utf8'));
const ref = refGeo.features.map((f) => {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const flat = polys.flat(2);
  const bb = [Math.min(...flat.map((p) => p[0])), Math.min(...flat.map((p) => p[1])), Math.max(...flat.map((p) => p[0])), Math.max(...flat.map((p) => p[1]))];
  return { id: String(f.properties[cfg.refCodigo]), n: cfg.refNome ? f.properties[cfg.refNome] : '', polys, bb };
});
const nomesRef = cfg.nomes ? JSON.parse(readFileSync(cfg.nomes, 'utf8')) : {};
const contem = (r, x, y) => r.bb[0] <= x && x <= r.bb[2] && r.bb[1] <= y && y <= r.bb[3]
  && r.polys.some((p) => pointInRing(x, y, p[0].flat()) && !p.slice(1).some((h) => pointInRing(x, y, h.flat())));
const dist = (bb, x, y) => Math.hypot(Math.max(bb[0] - x, 0, x - bb[2]), Math.max(bb[1] - y, 0, y - bb[3]));

// ---- geoBoundaries
const files = unzip(readFileSync(cfg.zip));
const nome = (ext) => [...files.keys()].find((n) => n.endsWith(`${cfg.nivel}${ext}`));
const rows = readDbf(files.get(nome('.dbf')));
const recs = readShp(files.get(nome('.shp')));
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
const features = [], semCodigo = [], usados = new Map(), porNome = [];
rows.forEach((row, i) => {
  const rings = recs[i];
  if (!rings?.length) return;
  const maior = rings.reduce((a, b) => (Math.abs(signedArea(b)) > Math.abs(signedArea(a)) ? b : a));
  const [x, y] = pontoInterno(maior);
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  for (const r of rings) for (let k = 0; k < r.length; k += 2) { bx0 = Math.min(bx0, r[k]); bx1 = Math.max(bx1, r[k]); by0 = Math.min(by0, r[k + 1]); by1 = Math.max(by1, r[k + 1]); }
  const perto = ref.filter((r) => r.bb[0] <= bx1 && bx0 <= r.bb[2] && r.bb[1] <= by1 && by0 <= r.bb[3]);
  const nn = norm(row.shapeName);
  // nome igual, a não ser que o ponto interno caia noutra unidade da referência (o geoBoundaries repete nomes:
  // no Chile, Pozo Almonte vem como "Tocopilla")
  let porNomeHit = perto.find((r) => norm(r.n || nomesRef[r.id]) === nn);
  const pip = perto.find((r) => contem(r, x, y));
  if (porNomeHit && pip && pip !== porNomeHit && dist(porNomeHit.bb, x, y) > 0) porNomeHit = undefined;
  const hit = porNomeHit ?? pip ?? perto.slice().sort((a, b) => dist(a.bb, x, y) - dist(b.bb, x, y))[0];
  if (!hit) { semCodigo.push(row.shapeName); return; }
  if (!porNomeHit) porNome.push(`${row.shapeName}→${hit.id}`);
  const id = hit.id;
  if ((cfg.fora ?? []).includes(id)) return;
  const mv = Object.entries(cfg.mover ?? {}).find(([p]) => id.startsWith(p))?.[1];
  const rs = mv ? rings.map((r) => r.map((v, k) => {
    const [dx, dy, esc = 1] = mv;
    if (k % 2 === 0) return (v - r[0]) * esc + r[0] + dx; return (v - r[1]) * esc + r[1] + dy;
  })) : rings;
  if (usados.has(id)) { if (norm(usados.get(id).gb) !== nn) process.stdout.write(`junta ${row.shapeName} em ${id} (${usados.get(id).gb})\n`); usados.get(id).rings.push(...rs); return; }
  const f = { id, gb: row.shapeName, props: { n: nomesRef[id] ?? row.shapeName }, rings: rs };
  usados.set(id, f);
  features.push(f);
});
process.stdout.write(`com código: ${features.length}; sem: ${semCodigo.length} ${semCodigo.slice(0, 12).join(', ')}\n`);
process.stdout.write(`casados pelo ponto (nome diferente): ${porNome.length} ${porNome.slice(0, 30).join('; ')}\n`);
const faltam = ref.filter((r) => !usados.has(r.id)).map((r) => r.id);
process.stdout.write(`da referência sem polígono: ${faltam.length} ${faltam.slice(0, 20).join(' ')}\n`);

const { arcs } = buildTopology(features, null);
const geoms = features.map((f) => {
  const polys = groupPolygons(f);
  return polys.length === 1 ? { type: 'Polygon', id: f.id, properties: f.props, arcs: polys[0] } : { type: 'MultiPolygon', id: f.id, properties: f.props, arcs: polys };
});
const juntar = (topo, chaveDe) => {
  const grupos = new Map();
  for (const g of topo.objects.n3.geometries) { const k = chaveDe(g.id); (grupos.get(k) ?? grupos.set(k, []).get(k)).push(g); }
  return [...grupos].map(([k, gs]) => ({ ...fundirGeometrias(topo, gs), id: k }));
};
const escrever = (caminho, sel, tol, comN1) => {
  const u = new Set();
  for (const g of sel) for (const p of (g.type === 'Polygon' ? [g.arcs] : g.arcs)) for (const r of p) for (const a of r) u.add(a < 0 ? ~a : a);
  const topo = encodeTopo({ n3: { geometries: structuredClone(sel) } }, arcs, tol, [...u].sort((a, b) => a - b));
  if (cfg.n2) topo.objects.n2 = { type: 'GeometryCollection', geometries: juntar(topo, (id) => id.slice(0, 4)) };
  if (comN1) topo.objects.n1 = { type: 'GeometryCollection', geometries: juntar(topo, (id) => id.slice(0, 2)) };
  const txt = JSON.stringify(topo);
  writeFileSync(caminho, txt);
  process.stdout.write(`${caminho}: ${sel.length}, ${(txt.length / 1e6).toFixed(2)} MB\n`);
};
mkdirSync(`public/geo/${cfg.pasta}`, { recursive: true });
escrever(`public/geo/${cfg.pasta}/pais.json`, geoms, cfg.tolPais, true);
for (const r of [...new Set(geoms.map((g) => g.id.slice(0, 2)))]) escrever(`public/geo/${cfg.pasta}/${r}.json`, geoms.filter((g) => g.id.slice(0, 2) === r), cfg.tolN1, false);
