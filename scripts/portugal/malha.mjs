#!/usr/bin/env node
/**
 * Malha de Portugal (ADR 0034): freguesias da CAOP (saída de caop.py), com Madeira e Açores aproximados do continente.
 * Uso: node --max-old-space-size=6000 scripts/portugal/malha.mjs CAOP.json VERSAO   (VERSAO: 2024 ou 2024_1)
 * Saídas: public/geo/pt/{VERSAO}/portugal.json (freguesias, concelhos e círculos, detalhe médio) e
 *         public/geo/pt/{VERSAO}/{círculo}.json (freguesias e concelhos do círculo, detalhe fino).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { buildTopology, encodeTopo, groupPolygons } from '../lib/shp.mjs';
import { fundirGeometrias } from '../lib/fundir-topo.mjs';

const [arq, versao] = process.argv.slice(2);
const feats0 = JSON.parse(readFileSync(arq, 'utf8'));
const circ = (id) => { const d = Number(id.slice(0, 2)); return d >= 41 ? '40' : d >= 31 ? '30' : id.slice(0, 2); };
// Açores e Madeira mais perto do continente (só no desenho): escala e deslocamento
const mover = (id, x, y) => {
  const c = circ(id);
  if (c === '40') return [-12.6 + (x + 28) * 0.42, 38.1 + (y - 38.5) * 0.42];
  if (c === '30') return [-12.4 + (x + 16.95) * 0.75, 36.1 + (y - 32.75) * 0.75];
  return [x, y];
};
const feats = feats0.map((f) => ({
  id: f.id, props: { n: f.n },
  rings: f.rings.map((r) => { const o = new Array(r.length); for (let i = 0; i < r.length; i += 2) { const [x, y] = mover(f.id, r[i], r[i + 1]); o[i] = x; o[i + 1] = y; } return o; }),
}));
const { arcs } = buildTopology(feats, null);
const geomDe = (f) => { const ps = groupPolygons(f); return { ...(ps.length === 1 ? { type: 'Polygon', arcs: ps[0] } : { type: 'MultiPolygon', arcs: ps }), id: f.id, properties: f.props }; };
const geoms = feats.map(geomDe);
const usadosDe = (gs) => [...new Set(gs.flatMap((g) => (g.type === 'Polygon' ? [g.arcs] : g.arcs).flat(2).map((x) => (x < 0 ? ~x : x))))].sort((x, y) => x - y);
const agrupar = (gs, chave) => { const m = new Map(); for (const g of gs) { const k = chave(g); (m.get(k) ?? m.set(k, []).get(k)).push(g); } return m; };
const nomeConc = new Map(feats0.map((f) => [f.id.slice(0, 4), f.m]));
const escrever = (caminho, sel, tol, comCirc) => {
  const topo = encodeTopo({ freguesias: { geometries: structuredClone(sel) } }, arcs, tol, usadosDe(sel));
  const fs = topo.objects.freguesias.geometries;
  topo.objects.concelhos = { type: 'GeometryCollection', geometries: [...agrupar(fs, (g) => g.id.slice(0, 4))].map(([c, gs]) => ({ ...fundirGeometrias(topo, gs), id: c, properties: { n: nomeConc.get(c) } })) };
  if (comCirc) topo.objects.circulos = { type: 'GeometryCollection', geometries: [...agrupar(fs, (g) => circ(g.id))].map(([c, gs]) => ({ ...fundirGeometrias(topo, gs), id: c })) };
  const txt = JSON.stringify(topo);
  writeFileSync(caminho, txt);
  process.stdout.write(`${caminho}: ${sel.length} freguesias, ${(txt.length / 1e6).toFixed(2)} MB\n`);
};
mkdirSync(`public/geo/pt/${versao}`, { recursive: true });
escrever(`public/geo/pt/${versao}/portugal.json`, geoms, 0.0005, true);
for (const [c, gs] of agrupar(geoms, (g) => circ(g.id))) escrever(`public/geo/pt/${versao}/${c}.json`, gs, 0.00005, false);
