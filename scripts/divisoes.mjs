#!/usr/bin/env node
/**
 * Sigoli.TSE — distritos/subdistritos do IBGE nas cidades sem bairros (ADR 0028) → TopoJSON por cidade, no mesmo lugar e
 * formato dos bairros (scripts/bairros.mjs): public/geo/bairros/{uf}/{ibge}.json (objeto `bairros`, id = CD_SUBDIST,
 * properties.n = nome, properties.t = 'd' distrito | 's' subdistrito) e a cidade entra em cidades.json.
 * Entrada: a saída do scripts/divisoes-gpkg.py. Não mexe nas cidades que já têm bairros do IBGE.
 * Uso: node scripts/divisoes.mjs --de PASTA [--out public/geo/bairros] [--tol 0.00008]
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildTopology, encodeTopo, groupPolygons } from './lib/shp.mjs';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith('--') ? [...acc, [a.slice(2), arr[i + 1]]] : acc), []),
);
const DE = args.de, OUT = args.out ?? 'public/geo/bairros', TOL = Number(args.tol ?? 0.00008);
let tc = 0, td = 0;
for (const arq of readdirSync(DE).filter((f) => /^[a-z]{2}\.json$/.test(f)).sort()) {
  const uf = arq.slice(0, 2);
  const cidades = JSON.parse(readFileSync(join(DE, arq), 'utf8'));
  const dir = join(OUT, uf);
  mkdirSync(dir, { recursive: true });
  const pIdx = join(dir, 'cidades.json');
  const indice = existsSync(pIdx) ? JSON.parse(readFileSync(pIdx, 'utf8')) : {};
  let kb = 0, n = 0;
  for (const [ibge, features] of Object.entries(cidades).sort()) {
    if (indice[ibge]) {
      // já tem malha: só substitui a que este script fez (com properties.t); bairros do IBGE ficam
      const atual = JSON.parse(readFileSync(join(dir, `${ibge}.json`), 'utf8'));
      if (!atual.objects.bairros.geometries.some((g) => g.properties?.t)) continue;
    }
    const { arcs } = buildTopology(features, null);
    const geometries = features.map((f) => {
      const polys = groupPolygons(f);
      return polys.length === 1
        ? { type: 'Polygon', id: f.id, properties: f.props, arcs: polys[0] }
        : { type: 'MultiPolygon', id: f.id, properties: f.props, arcs: polys };
    });
    const txt = JSON.stringify(encodeTopo({ bairros: { geometries } }, arcs, TOL, arcs.map((_, i) => i)));
    kb += txt.length / 1024;
    writeFileSync(join(dir, `${ibge}.json`), txt);
    indice[ibge] = features.length; n++; td += features.length;
  }
  writeFileSync(pIdx, JSON.stringify(Object.fromEntries(Object.entries(indice).sort())));
  tc += n;
  console.log(`${uf}: ${n} cidades com distritos/subdistritos, ${kb.toFixed(0)} KB`);
}
console.log(`\n${tc} cidades, ${td} distritos/subdistritos`);
