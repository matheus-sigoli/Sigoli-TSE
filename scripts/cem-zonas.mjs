#!/usr/bin/env node
/**
 * Sigoli.TSE — zonas eleitorais de SP desenhadas pelo CEM-USP (Centro de Estudos da Metrópole, CC BY 4.0) no lugar das
 * aproximadas pelos locais de votação (Voronoi): RMSP de 1994 a 2024 e o estado todo em 2018 e 2020 (2022 já vem do
 * ZMBRA_2022). Cada feição do CEM é zona × município (id `{ibge}-{zona}`, igual ao de zonas-cidade).
 * - zonas-cidade/sp.json: troca o desenho das peças que o CEM tem (as outras ficam);
 * - zonas/sp.json: a zona inteira vira a junção das suas peças, quando o CEM tem todas.
 * Entrada: GeoJSON do CEM com `id` (scripts/cem-zonas.py). Uso: node scripts/cem-zonas.mjs --ano 2010 --cem arquivo.geojson
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { feature, merge } from 'topojson-client';
import { topology } from 'topojson-server';

const arg = (k) => process.argv[process.argv.indexOf(k) + 1];
const ANO = arg('--ano'), CEM = arg('--cem');
const cem = new Map(JSON.parse(readFileSync(CEM, 'utf8')).features.map((f) => [String(f.properties.id), f.geometry]));
const arqC = `public/geo/${ANO}/zonas-cidade/sp.json`, arqZ = `public/geo/${ANO}/zonas/sp.json`;
const tc = JSON.parse(readFileSync(arqC, 'utf8'));
const pecas = feature(tc, tc.objects.zonas).features;
let trocadas = 0;
for (const f of pecas) {
  const g = cem.get(String(f.id));
  if (g) { f.geometry = g; trocadas++; }
}
const ntc = topology({ zonas: { type: 'FeatureCollection', features: pecas } }, 1e5);
writeFileSync(arqC, JSON.stringify(ntc));
// zonas inteiras: junção das peças, só onde o CEM tem todas as peças da zona (anos municipais não têm zonas/sp.json)
if (!existsSync(arqZ)) { console.log(ANO, 'peças trocadas', trocadas, 'de', pecas.length); process.exit(0); }
const tz = JSON.parse(readFileSync(arqZ, 'utf8'));
const zonas = feature(tz, tz.objects.zonas).features;
const porZona = new Map();
ntc.objects.zonas.geometries.forEach((g) => { const z = String(g.id).split('-')[1]; if (!porZona.has(z)) porZona.set(z, []); porZona.get(z).push(g); });
let zt = 0;
for (const f of zonas) {
  const gs = porZona.get(String(f.id));
  if (!gs || !gs.every((g) => cem.has(String(g.id)))) continue;
  f.geometry = merge(ntc, gs); zt++;
}
writeFileSync(arqZ, JSON.stringify(topology({ zonas: { type: 'FeatureCollection', features: zonas } }, 1e5)));
console.log(ANO, 'peças trocadas', trocadas, 'de', pecas.length, '· zonas inteiras', zt, 'de', zonas.length);
