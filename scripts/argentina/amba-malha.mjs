#!/usr/bin/env node
/**
 * AMBA por circuito e radio censal (ADR 0038): topologia das unidades extraídas por scripts/argentina/amba.py.
 * Saídas: public/geo/ar/amba-{slug}.json (objetos radios, circuitos e partidos) e public/data/ar/amba/{slug}.json
 * ({censo, fonte, uni, nomes, p}: as linhas no formato de /data/ar/presidente, mesmos índices de candidato).
 * Uso: node --max-old-space-size=8000 scripts/argentina/amba-malha.mjs [/home/claude/amba]
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { buildTopology, encodeTopo, groupPolygons, signedArea, pointInRing } from '../lib/shp.mjs';

const dir = process.argv[2] ?? '/home/claude/amba';
mkdirSync('public/data/ar/amba', { recursive: true });
const inverter = (r) => { const o = []; for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i], r[i + 1]); return o; };
// anel dentro de outro anel da mesma unidade = buraco (anti-horário); os demais, externos (horários), como em shp.mjs
const orientar = (rings) => rings.map((r, k) => {
  const buraco = rings.some((o, j) => j !== k && Math.abs(signedArea(o)) > Math.abs(signedArea(r)) && pointInRing(r[0], r[1], o));
  return (signedArea(r) <= 0) !== !buraco ? inverter(r) : r;
});
for (const arq of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  const slug = arq.slice(0, -5);
  const d = JSON.parse(readFileSync(`${dir}/${arq}`, 'utf8'));
  const objetos = { radios: d.radios, circuitos: d.circuitos, partidos: d.partidos };
  const todos = [];
  for (const [obj, us] of Object.entries(objetos)) for (const u of us) todos.push({ id: u.id, obj, rings: orientar(u.rings) });
  // cada objeto tem a sua topologia (radios, circuitos e partidos não se encaixam exatamente entre si)
  const topoObjs = {}; let arcsTodos = []; const usados = [];
  for (const obj of Object.keys(objetos)) {
    const fs = todos.filter((f) => f.obj === obj);
    if (!fs.length) continue;
    const { arcs } = buildTopology(fs, null);
    const base = arcsTodos.length;
    arcsTodos = arcsTodos.concat(arcs);
    const desloca = (a) => (a < 0 ? ~(~a + base) : a + base);
    topoObjs[obj] = { geometries: fs.map((f) => {
      const ps = groupPolygons(f).map((p) => p.map((r) => r.map(desloca)));
      const props = obj === 'partidos' ? { n: f.id } : { p: d.p[f.id] ?? '' };
      return ps.length === 1 ? { type: 'Polygon', id: f.id, properties: props, arcs: ps[0] } : { type: 'MultiPolygon', id: f.id, properties: props, arcs: ps };
    }) };
    for (const g of topoObjs[obj].geometries) for (const p of (g.type === 'Polygon' ? [g.arcs] : g.arcs)) for (const r of p) for (const a of r) usados.push(a < 0 ? ~a : a);
  }
  const topo = encodeTopo(topoObjs, arcsTodos, 0.00004, [...new Set(usados)].sort((a, b) => a - b));
  const txt = JSON.stringify(topo);
  writeFileSync(`public/geo/ar/amba-${slug}.json`, txt);
  const dados = { censo: d.censo, fonte: d.fonte, uni: d.uni, nomes: d.nomes, p: d.p };
  const t2 = JSON.stringify(dados);
  writeFileSync(`public/data/ar/amba/${slug}.json`, t2);
  console.log(slug, `geo ${(txt.length / 1e6).toFixed(2)} MB`, `dados ${(t2.length / 1e6).toFixed(2)} MB`, Object.fromEntries(Object.entries(topoObjs).map(([k, v]) => [k, v.geometries.length])));
}
