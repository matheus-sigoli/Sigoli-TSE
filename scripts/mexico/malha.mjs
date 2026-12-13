#!/usr/bin/env node
/**
 * Malha do México (ADR 0035): seções eleitorais da cartografia federal de 2006 (emagar/mxDistritos, a partir do IFE),
 * uma por estado em UTM (zona no .prj), convertidas para lon/lat. Municípios = seções fundidas pelo município do
 * SECCION.dbf; estados = municípios fundidos.
 * Uso: node --max-old-space-size=6000 scripts/mexico/malha.mjs MXDISTRITOS_DIR [--so-pais]
 * (o país é montado dos municípios de cada estado já gravados; --so-pais refaz só ele)
 * Saídas: public/geo/mx/{EE}.json (seções e municípios do estado) e public/geo/mx/mexico.json (municípios e estados).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { buildTopology, encodeTopo, groupPolygons, readDbf, readShp, signedArea } from '../lib/shp.mjs';
import { fundirGeometrias } from '../lib/fundir-topo.mjs';

const [mxd, opcao] = process.argv.slice(2);
const PASTA = ['', 'ags', 'bc', 'bcs', 'cam', 'coa', 'col', 'cps', 'cua', 'df', 'dgo', 'gua', 'gue', 'hgo', 'jal', 'mex', 'mic', 'mor', 'nay', 'nl', 'oax', 'pue', 'que', 'qui', 'san', 'sin', 'son', 'tab', 'tam', 'tla', 'ver', 'yuc', 'zac'];

// UTM (WGS84, hemisfério norte) -> lon/lat
const a = 6378137, f = 1 / 298.257223563, k0 = 0.9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2);
const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
function utmInv(x, y, zona) {
  const lon0 = ((zona - 1) * 6 - 180 + 3) * Math.PI / 180;
  const M = y / k0, mu = M / (a * (1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * e2 ** 3 / 256));
  const p1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 * e1 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu)
    + (151 * e1 ** 3 / 96) * Math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * Math.sin(8 * mu);
  const s = Math.sin(p1), c = Math.cos(p1), t = Math.tan(p1);
  const N1 = a / Math.sqrt(1 - e2 * s * s), T1 = t * t, C1 = ep2 * c * c, R1 = a * (1 - e2) / (1 - e2 * s * s) ** 1.5;
  const D = (x - 500000) / (N1 * k0);
  const lat = p1 - (N1 * t / R1) * (D * D / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * D ** 4 / 24
    + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * D ** 6 / 720);
  const lon = lon0 + (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * D ** 5 / 120) / c;
  return [lon * 180 / Math.PI, lat * 180 / Math.PI];
}
const inverter = (r) => { const o = new Array(r.length); for (let i = 0, n = r.length; i < n; i += 2) { o[n - 2 - i] = r[i]; o[n - 1 - i] = r[i + 1]; } return o; };
const fechar = (flat) => {
  const out = [];
  for (let i = 0; i < flat.length; i += 2) { const n = out.length; if (n && out[n - 2] === flat[i] && out[n - 1] === flat[i + 1]) continue; out.push(flat[i], flat[i + 1]); }
  if (out[0] !== out[out.length - 2] || out[1] !== out[out.length - 1]) out.push(out[0], out[1]);
  return out;
};
const geomDe = (f) => { const ps = groupPolygons(f); const pr = f.props?.m ? { properties: { m: f.props.m } } : {}; return ps.length === 1 ? { type: 'Polygon', id: f.id, arcs: ps[0], ...pr } : { type: 'MultiPolygon', id: f.id, arcs: ps, ...pr }; };
const usadosDe = (gs) => [...new Set(gs.flatMap((g) => (g.type === 'Polygon' ? [g.arcs] : g.arcs).flat(2).map((x) => (x < 0 ? ~x : x))))].sort((x, y) => x - y);
const agrupar = (gs, chave) => { const m = new Map(); for (const g of gs) { const k = chave(g); (m.get(k) ?? m.set(k, []).get(k)).push(g); } return m; };

mkdirSync('public/geo/mx', { recursive: true });
const nacionais = [];
for (let e = 1; e <= 32 && opcao !== '--so-pais'; e++) {
  const dir = `${mxd}/mapasComparados/fed/shp/disfed2006/${PASTA[e]}`;
  const zona = Number(readFileSync(`${dir}/SECCION.prj`, 'utf8').match(/UTM_Zone_(\d+)N/)[1]);
  const linhas = readDbf(readFileSync(`${dir}/SECCION.dbf`));
  const recs = readShp(readFileSync(`${dir}/SECCION.shp`));
  const EE = String(e).padStart(2, '0');
  const porId = new Map();
  const munDe = new Map();
  linhas.forEach((r, i) => {
    const s = String(Number(r.SECCION));
    if (!recs[i]?.length || s === 'NaN') return;
    const rings = recs[i].map((r0) => { const o = new Array(r0.length); for (let k = 0; k < r0.length; k += 2) { const [x, y] = utmInv(r0[k], r0[k + 1], zona); o[k] = x; o[k + 1] = y; } return o; });
    (porId.get(s) ?? porId.set(s, []).get(s)).push(...rings);
    munDe.set(s, `${EE}${String(Number(r.MUNICIPIO)).padStart(3, '0')}`);
  });
  const feats = [...porId].map(([id, rings]) => ({ id, props: { m: munDe.get(id) }, rings }));
  const { arcs } = buildTopology(feats, null);
  const geoms = feats.map(geomDe);
  let txt, tol;
  for (tol of [0.0001, 0.0002, 0.0004, 0.0008]) {
    const topo = encodeTopo({ secoes: { geometries: structuredClone(geoms) } }, arcs, tol, usadosDe(geoms));
    topo.objects.municipios = { type: 'GeometryCollection', geometries: [...agrupar(topo.objects.secoes.geometries, (g) => munDe.get(g.id))].map(([m, gs]) => ({ ...fundirGeometrias(topo, gs), id: m })) };
    txt = JSON.stringify(topo);
    if (txt.length < 6e6) break;
  }
  writeFileSync(`public/geo/mx/${EE}.json`, txt);
  process.stdout.write(`${EE} ${PASTA[e]} (UTM ${zona}): ${feats.length} seções, ${(txt.length / 1e6).toFixed(1)} MB (tol ${tol})\n`);
}
// país: os municípios já fundidos de cada estado (arquivos acima), decodificados e juntados numa topologia só
for (let e = 1; e <= 32; e++) {
  const t = JSON.parse(readFileSync(`public/geo/mx/${String(e).padStart(2, '0')}.json`, 'utf8'));
  const [sx, sy] = t.transform.scale, [tx, ty] = t.transform.translate;
  const arcs = t.arcs.map((a) => { let x = 0, y = 0; return a.map(([dx, dy]) => [(x += dx) * sx + tx, (y += dy) * sy + ty]); });
  const anel = (r) => fechar(r.flatMap((i, k) => { const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; return (k ? a.slice(1) : a).flat(); }));
  for (const g of t.objects.municipios.geometries) {
    const polys = g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : [];
    nacionais.push({ id: g.id, props: {}, rings: polys.flatMap((p) => p.map(anel)) });
  }
}
const { arcs: arcsN } = buildTopology(nacionais, null);
const gN = nacionais.map(geomDe);
const topoN = encodeTopo({ municipios: { geometries: gN } }, arcsN, 0.0025, usadosDe(gN));
topoN.objects.estados = { type: 'GeometryCollection', geometries: [...agrupar(topoN.objects.municipios.geometries, (g) => g.id.slice(0, 2))].map(([e, gs]) => ({ ...fundirGeometrias(topoN, gs), id: e })) };
const txtN = JSON.stringify(topoN);
writeFileSync('public/geo/mx/mexico.json', txtN);
process.stdout.write(`mexico.json: ${gN.length} municípios, ${(txtN.length / 1e6).toFixed(1)} MB\n`);
