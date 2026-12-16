#!/usr/bin/env node
/**
 * Espanha por seção censal (ADR 0042): seccionado do INE (contornos das seções censais em 1º de janeiro do ano,
 * ETRS89 UTM 30N) → public/geo/es/secoes/{ano}/{província}.json, um TopoJSON por província com o objeto `secoes`
 * (id = CUSEC de 10 dígitos; propriedade m = código INE do município) e `municipios` (a dissolução das seções, para as
 * divisas maiores) — as seções de um município se encaixam exatamente, então a divisa entre municípios sai da própria
 * topologia: arcos usados por seções de municípios diferentes ou por uma seção só.
 * Uso: node --max-old-space-size=8000 scripts/espanha/secoes-malha.mjs seccionado_2023.zip 2023
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unzip, readDbf, readShp, buildTopology, encodeTopo, groupPolygons } from '../lib/shp.mjs';

const [arq, ano] = process.argv.slice(2);
// UTM (ETRS89 = GRS80) → longitude/latitude, série de Krüger (Karney 2011), exata ao milímetro longe do meridiano
const a = 6378137, f = 1 / 298.257222101, k0 = 0.9996, lon0 = -3;
const n = f / (2 - f), n2 = n * n, n3 = n2 * n, n4 = n3 * n;
const A = a / (1 + n) * (1 + n2 / 4 + n4 / 64);
const beta = [n / 2 - 2 * n2 / 3 + 37 * n3 / 96 - n4 / 360, n2 / 48 + n3 / 15 - 437 * n4 / 1440, 17 * n3 / 480 - 37 * n4 / 840, 4397 * n4 / 161280];
const delta = [2 * n - 2 * n2 / 3 - 2 * n3 + 116 * n4 / 45, 7 * n2 / 3 - 8 * n3 / 5 - 227 * n4 / 45, 56 * n3 / 15 - 136 * n4 / 35, 4279 * n4 / 630];
function inv(x, y) {
  const xi = y / (k0 * A), eta = (x - 500000) / (k0 * A);
  let xi1 = xi, eta1 = eta;
  for (let j = 1; j <= 4; j++) {
    xi1 -= beta[j - 1] * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta);
    eta1 -= beta[j - 1] * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta);
  }
  const chi = Math.asin(Math.sin(xi1) / Math.cosh(eta1));
  let phi = chi;
  for (let j = 1; j <= 4; j++) phi += delta[j - 1] * Math.sin(2 * j * chi);
  const lam = Math.atan2(Math.sinh(eta1), Math.cos(xi1));
  return [lon0 + lam * 180 / Math.PI, phi * 180 / Math.PI];
}

// shapefile do INE em zip, ou GeoJSON (.geojson.gz) do WFS do INE (seccionado do censo de 2001: só as feições "SECCIONADO")
let rows, shapes;
if (arq.endsWith('.geojson.gz')) {
  const g = JSON.parse(gunzipSync(readFileSync(arq)).toString('utf8'));
  const fs0 = g.features.filter((f) => f.properties.TIPO !== 'DISTRITO');
  rows = fs0.map((f) => f.properties);
  // anéis no sentido do SHP (externo horário) a partir do GeoJSON: o externo de cada polígono e os buracos
  const area = (r) => { let a2 = 0; for (let i = 0; i < r.length - 1; i++) a2 += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return a2 / 2; };
  shapes = fs0.map((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).flatMap((pol) => pol.map((r, i) => {
    const horario = area(r) < 0;
    const rr = (i === 0) === horario ? r : [...r].reverse();
    return rr.flat();
  })));
} else {
  const z = unzip(readFileSync(arq));
  const k = (ext) => [...z.keys()].find((x) => x.toLowerCase().endsWith(ext));
  rows = readDbf(z.get(k('.dbf')));
  shapes = readShp(z.get(k('.shp')));
}
const porProv = new Map();
rows.forEach((r, i) => {
  const rings = shapes[i].map((ring) => {
    const o = new Float64Array(ring.length);
    for (let j = 0; j < ring.length; j += 2) {
      const [lo, la] = inv(ring[j], ring[j + 1]);
      o[j] = Math.round(lo * 1e6) / 1e6; o[j + 1] = Math.round(la * 1e6) / 1e6;
    }
    return o;
  }).filter((r2) => r2.length >= 8);
  if (!rings.length) return;
  if (!porProv.has(r.CPRO)) porProv.set(r.CPRO, []);
  porProv.get(r.CPRO).push({ id: r.CUSEC, m: r.CUMUN, nm: r.NMUN, rings });
});
mkdirSync(`public/geo/es/secoes/${ano}`, { recursive: true });
const nomesMun = {};
for (const [prov, fs] of [...porProv].sort()) {
  const { arcs } = buildTopology(fs, null);
  const munDoArco = new Map(), uso = new Map();
  for (const f of fs) for (const r of f.ringArcs) for (const x of r) {
    const i = x < 0 ? ~x : x;
    uso.set(i, (uso.get(i) ?? 0) + 1);
    if (!munDoArco.has(i)) munDoArco.set(i, new Set());
    munDoArco.get(i).add(f.m);
  }
  const divisas = [...uso.keys()].filter((i) => uso.get(i) === 1 || munDoArco.get(i).size > 1);
  const geometries = fs.map((f) => {
    nomesMun[f.m] = f.nm;
    const ps = groupPolygons(f);
    return ps.length === 1 ? { type: 'Polygon', id: f.id, properties: { m: f.m }, arcs: ps[0] } : { type: 'MultiPolygon', id: f.id, properties: { m: f.m }, arcs: ps };
  });
  const objs = { secoes: { geometries }, municipios: { geometries: [{ type: 'MultiLineString', id: 'municipios', arcs: divisas.map((i) => [i]) }] } };
  const topo = encodeTopo(objs, arcs, 0.00004, [...uso.keys()].sort((x, y) => x - y));
  const txt = JSON.stringify(topo);
  writeFileSync(`public/geo/es/secoes/${ano}/${prov}.json`, txt);
  console.log(ano, prov, `${(txt.length / 1e6).toFixed(2)} MB`, geometries.length, 'seções');
}
writeFileSync(`public/geo/es/secoes/${ano}/municipios.json`, JSON.stringify(nomesMun));

// o país inteiro num arquivo só (detalhe menor), com as Canárias deslocadas como em /geo/es/espanha.json e as divisas
// entre províncias para o traço maior
{
  const todos = [];
  for (const [prov, fs] of porProv) for (const f of fs) {
    const can = prov === '35' || prov === '38';
    todos.push({ id: f.id, prov, rings: can ? f.rings.map((r) => r.map((v, i) => v + (i % 2 ? 6.5 : 6.0))) : f.rings });
  }
  const { arcs } = buildTopology(todos, null);
  const provDoArco = new Map(), uso = new Map();
  for (const f of todos) for (const r of f.ringArcs) for (const x of r) {
    const i = x < 0 ? ~x : x;
    uso.set(i, (uso.get(i) ?? 0) + 1);
    if (!provDoArco.has(i)) provDoArco.set(i, new Set());
    provDoArco.get(i).add(f.prov);
  }
  const divisas = [...uso.keys()].filter((i) => uso.get(i) === 1 || provDoArco.get(i).size > 1);
  const geometries = todos.map((f) => {
    const ps = groupPolygons(f);
    return ps.length === 1 ? { type: 'Polygon', id: f.id, arcs: ps[0] } : { type: 'MultiPolygon', id: f.id, arcs: ps };
  });
  const topo = encodeTopo({ secoes: { geometries }, municipios: { geometries: [{ type: 'MultiLineString', id: 'provincias', arcs: divisas.map((i) => [i]) }] } },
    arcs, 0.0012, [...uso.keys()].sort((x, y) => x - y));
  const txt = JSON.stringify(topo);
  writeFileSync(`public/geo/es/secoes/${ano}/es.json`, txt);
  console.log(ano, 'país', `${(txt.length / 1e6).toFixed(2)} MB`, geometries.length, 'seções');
}
