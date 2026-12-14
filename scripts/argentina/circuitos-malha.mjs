#!/usr/bin/env node
/**
 * Argentina por circuito no país todo (ADR 0041): topologia dos circuitos de cada província, a partir dos desenhos que
 * scripts/argentina/circuitos.py grava. Saída: public/geo/ar/circ/{província INDEC}.json com os objetos
 * `circuitos` (polígonos, id = unidade de /data/ar/circ/{eleição}/{província}.json). As divisas maiores vêm da malha de
 * departamentos do site: os desenhos de circuito, feitos à mão a partir de KML, não se encaixam o bastante para tirar
 * delas as divisas entre seções.
 * Uso: node --max-old-space-size=8000 scripts/argentina/circuitos-malha.mjs /home/claude/circ
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { buildTopology, encodeTopo, groupPolygons, signedArea, pointInRing } from '../lib/shp.mjs';

const dir = process.argv[2] ?? '/home/claude/circ';
mkdirSync('public/geo/ar/circ', { recursive: true });
const inverter = (r) => { const o = []; for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i], r[i + 1]); return o; };
// anel dentro de outro anel da mesma unidade = buraco (anti-horário); os demais, externos (horários), como em shp.mjs
const orientar = (rings) => rings.map((r, k) => {
  const buraco = rings.some((o, j) => j !== k && Math.abs(signedArea(o)) > Math.abs(signedArea(r)) && pointInRing(r[0], r[1], o));
  return (signedArea(r) <= 0) !== !buraco ? inverter(r) : r;
});
for (const arq of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  const prov = arq.slice(0, 2);
  const { unidades } = JSON.parse(readFileSync(`${dir}/${arq}`, 'utf8'));
  const fs = unidades.map((u) => ({ id: u.id, secao: u.secao, rings: orientar(u.rings.map((r) => Float64Array.from(r))) }));
  const { arcs } = buildTopology(fs, null);
  const usados = new Set();
  for (const f of fs) for (const r of f.ringArcs) for (const a of r) usados.add(a < 0 ? ~a : a);
  const geometries = fs.map((f) => {
    const ps = groupPolygons(f);
    return ps.length === 1 ? { type: 'Polygon', id: f.id, arcs: ps[0] } : { type: 'MultiPolygon', id: f.id, arcs: ps };
  });
  const topo = encodeTopo({ circuitos: { geometries } }, arcs, 0.00003, [...usados].sort((a, b) => a - b));
  const txt = JSON.stringify(topo);
  writeFileSync(`public/geo/ar/circ/${prov}.json`, txt);
  console.log(prov, `${(txt.length / 1e6).toFixed(2)} MB`, geometries.length, 'circuitos');
}
