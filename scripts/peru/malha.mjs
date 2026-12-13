#!/usr/bin/env node
/**
 * Malha do Peru (ADR 0036): os 1.891 distritos do INEI (2025), com o ubigeo de cada um, publicados pelo PNUD
 * (ArcGIS Distritos_INEI_2025_IDE_2024, baixado pelo fluxo peru-fontes).
 * Saídas em public/geo/pe/: pais.json (n1 departamentos, n2 províncias, n3 distritos; detalhe médio) e {dep}.json.
 * Uso: node --max-old-space-size=8000 scripts/peru/malha.mjs DISTRITOS.geojson
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { buildTopology, encodeTopo, groupPolygons, signedArea } from '../lib/shp.mjs';
import { fundirGeometrias } from '../lib/fundir-topo.mjs';

const geo = JSON.parse(readFileSync(process.argv[2], 'utf8'));
for (const f of geo.features) {
  const p = f.properties;
  Object.assign(p, { IDDIST: p.ubigeo ?? p.IDDIST, NOMBDIST: p.distrito ?? p.NOMBDIST, NOMBPROV: p.provincia ?? p.NOMBPROV, NOMBDEP: p.departamen ?? p.NOMBDEP });
  p.IDPROV = p.IDDIST.slice(0, 4);
}
const titulo = (s) => String(s).toLowerCase().replace(/(^|[\s(-])([a-záéíóúñü])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(De|Del|La|Las|Los|Y|El)\b/g, (w) => w.toLowerCase());
const features = geo.features.filter((f) => f.geometry).map((f) => {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  // convenção do shapefile (scripts/lib/shp.mjs): anel externo horário, buracos anti-horários
  const rings = polys.flatMap((p) => p.map((r, k) => {
    let flat = r.flat();
    const ext = k === 0;
    if ((signedArea(flat) <= 0) !== ext) { const o = []; for (let i = flat.length - 2; i >= 0; i -= 2) o.push(flat[i], flat[i + 1]); flat = o; }
    return flat;
  }));
  return { id: f.properties.IDDIST, props: { n: titulo(f.properties.NOMBDIST) }, rings };
});
const { arcs } = buildTopology(features, null);
const geoms = features.map((f) => {
  const ps = groupPolygons(f);
  return ps.length === 1 ? { type: 'Polygon', id: f.id, properties: f.props, arcs: ps[0] } : { type: 'MultiPolygon', id: f.id, properties: f.props, arcs: ps };
});
const nomesProv = Object.fromEntries(geo.features.map((f) => [f.properties.IDPROV, titulo(f.properties.NOMBPROV)]));
const juntar = (topo, chaveDe, props) => {
  const grupos = new Map();
  for (const g of topo.objects.n3.geometries) { const k = chaveDe(g.id); (grupos.get(k) ?? grupos.set(k, []).get(k)).push(g); }
  return [...grupos].map(([k, gs]) => ({ ...fundirGeometrias(topo, gs), id: k, properties: props(k) }));
};
const escrever = (caminho, sel, tol, comN1) => {
  const u = new Set();
  for (const g of sel) for (const p of (g.type === 'Polygon' ? [g.arcs] : g.arcs)) for (const r of p) for (const a of r) u.add(a < 0 ? ~a : a);
  const topo = encodeTopo({ n3: { geometries: structuredClone(sel) } }, arcs, tol, [...u].sort((a, b) => a - b));
  topo.objects.n2 = { type: 'GeometryCollection', geometries: juntar(topo, (id) => id.slice(0, 4), (k) => ({ n: nomesProv[k] })) };
  if (comN1) topo.objects.n1 = { type: 'GeometryCollection', geometries: juntar(topo, (id) => id.slice(0, 2), () => ({})) };
  const txt = JSON.stringify(topo);
  writeFileSync(caminho, txt);
  process.stdout.write(`${caminho}: ${sel.length}, ${(txt.length / 1e6).toFixed(2)} MB\n`);
};
mkdirSync('public/geo/pe', { recursive: true });
escrever('public/geo/pe/pais.json', geoms, 0.002, true);
for (const r of [...new Set(geoms.map((g) => g.id.slice(0, 2)))]) escrever(`public/geo/pe/${r}.json`, geoms.filter((g) => g.id.slice(0, 2) === r), 0.0003, false);
writeFileSync('/home/claude/pe/ubigeo.json', JSON.stringify(geo.features.map((f) => [f.properties.IDDIST, f.properties.NOMBDEP, f.properties.NOMBPROV, f.properties.NOMBDIST])));
