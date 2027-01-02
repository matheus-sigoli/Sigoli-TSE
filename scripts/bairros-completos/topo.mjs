#!/usr/bin/env node
/** GeoJSON de completar.py → public/geo/bairros/{uf}/{ibge}.json (TopoJSON, objeto `bairros`, ADR 0153).
 *  Uso: node scripts/bairros-completos/topo.mjs PASTA */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { topology } from 'topojson-server';
import { quantize } from 'topojson-client';

const pasta = process.argv[2];
let n = 0;
for (const uf of readdirSync(pasta)) {
  for (const f of readdirSync(`${pasta}/${uf}`)) {
    const gj = JSON.parse(readFileSync(`${pasta}/${uf}/${f}`, 'utf8'));
    // 5 casas (~1 m), como as malhas do site
    gj.features.forEach((ft) => {
      const r = (c) => (typeof c[0] === 'number' ? [Math.round(c[0] * 1e5) / 1e5, Math.round(c[1] * 1e5) / 1e5] : c.map(r));
      ft.geometry.coordinates = r(ft.geometry.coordinates);
    });
    const t = quantize(topology({ bairros: gj }), 1e5);
    writeFileSync(`public/geo/bairros/${uf}/${f.replace('.geojson', '.json')}`, JSON.stringify(t));
    n++;
  }
}
console.log(n, 'malhas gravadas');
