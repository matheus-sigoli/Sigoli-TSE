#!/usr/bin/env node
/**
 * Estados Unidos: eleição presidencial 2008–2024 por estado, condado e distrito de votação (ADR 0033).
 *
 * Fonte: Dave's Redistricting (github.com/dra2020/vtd_data, 2020_VTD): votos de presidente (total, democrata e
 * republicano) agregados aos distritos de votação do censo de 2020 (VTDs; grupos de quarteirões na Califórnia, Havaí,
 * Oregon e Virgínia Ocidental), a partir dos dados do Voting and Election Science Team (VEST, Universidade da Flórida,
 * CC BY 4.0), e o GeoJSON desses distritos. Onde o DRA não tem o ano (2008 e 2012 em alguns estados), os condados vêm
 * de github.com/tonmcg/US_County_Level_Election_Results_08-24 e o Alasca 2012 do resultado oficial do estado.
 *
 * Uso: node --max-old-space-size=12000 scripts/eua/montar.mjs VTD_DATA_DIR FIPS_CSV TONMCG_DIR
 * Saídas: public/data/us/presidente/{ano}.json (estados e condados), public/data/us/vtd/{UF}.json (distritos, todos os
 *         anos), public/geo/us/eua.json (condados e estados, projeção Albers com Alasca e Havaí deslocados),
 *         public/geo/us/{UF}.json (distritos e condados do estado, em lon/lat).
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { buildTopology, encodeTopo, groupPolygons, signedArea } from '../lib/shp.mjs';
import { fundirGeometrias } from '../lib/fundir-topo.mjs';

const [vtdDir, fipsCsv, tonmcgDir] = process.argv.slice(2);
const ANOS = [2008, 2012, 2016, 2020, 2024];
const ESTADOS = {
  '01': ['AL', 'Alabama'], '02': ['AK', 'Alasca'], '04': ['AZ', 'Arizona'], '05': ['AR', 'Arkansas'], '06': ['CA', 'Califórnia'],
  '08': ['CO', 'Colorado'], '09': ['CT', 'Connecticut'], '10': ['DE', 'Delaware'], '11': ['DC', 'Distrito de Colúmbia'],
  '12': ['FL', 'Flórida'], '13': ['GA', 'Geórgia'], '15': ['HI', 'Havaí'], '16': ['ID', 'Idaho'], '17': ['IL', 'Illinois'],
  '18': ['IN', 'Indiana'], '19': ['IA', 'Iowa'], '20': ['KS', 'Kansas'], '21': ['KY', 'Kentucky'], '22': ['LA', 'Luisiana'],
  '23': ['ME', 'Maine'], '24': ['MD', 'Maryland'], '25': ['MA', 'Massachusetts'], '26': ['MI', 'Michigan'], '27': ['MN', 'Minnesota'],
  '28': ['MS', 'Mississippi'], '29': ['MO', 'Missouri'], '30': ['MT', 'Montana'], '31': ['NE', 'Nebraska'], '32': ['NV', 'Nevada'],
  '33': ['NH', 'Nova Hampshire'], '34': ['NJ', 'Nova Jersey'], '35': ['NM', 'Novo México'], '36': ['NY', 'Nova York'],
  '37': ['NC', 'Carolina do Norte'], '38': ['ND', 'Dakota do Norte'], '39': ['OH', 'Ohio'], '40': ['OK', 'Oklahoma'], '41': ['OR', 'Oregon'],
  '42': ['PA', 'Pensilvânia'], '44': ['RI', 'Rhode Island'], '45': ['SC', 'Carolina do Sul'], '46': ['SD', 'Dakota do Sul'],
  '47': ['TN', 'Tennessee'], '48': ['TX', 'Texas'], '49': ['UT', 'Utah'], '50': ['VT', 'Vermont'], '51': ['VA', 'Virgínia'],
  '53': ['WA', 'Washington'], '54': ['WV', 'Virgínia Ocidental'], '55': ['WI', 'Wisconsin'], '56': ['WY', 'Wyoming'],
};
const UF = Object.fromEntries(Object.entries(ESTADOS).map(([f, [uf]]) => [uf, f]));

// ---------------------------------------------------------------- nomes dos condados
const nomesCondado = {};
for (const l of readFileSync(fipsCsv, 'utf8').split('\n').slice(1)) {
  const c = l.split(',');
  if (c[0] && c[1]) nomesCondado[c[0].padStart(5, '0')] = c[1];
}
Object.assign(nomesCondado, { '02063': 'Chugach Census Area', '02066': 'Copper River Census Area', '02158': 'Kusilvak Census Area', '46102': 'Oglala Lakota County' });

// ---------------------------------------------------------------- deslocamento só para a topologia (chaves de shp.mjs)
const SX = 40, SY = -15;
const lerZip = (zip, sufixo) => {
  const nomes = execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).split('\n');
  const n = nomes.find((x) => x.endsWith(sufixo));
  return execFileSync('unzip', ['-p', zip, n], { maxBuffer: 2e9, encoding: 'utf8' });
};
const ultimo = (dir, prefixo, filtro = () => true) => readdirSync(dir).filter((f) => f.startsWith(prefixo) && f.endsWith('.zip')).sort((a, b) => Number(a.match(/v(\d+)/)[1]) - Number(b.match(/v(\d+)/)[1])).filter(filtro).pop();

const condados = Object.fromEntries(ANOS.map((a) => [a, {}]));
const fonteEstado = Object.fromEntries(ANOS.map((a) => [a, {}]));
const nacionais = []; // condados (anéis em lon/lat) para a malha do país
mkdirSync('public/data/us/vtd', { recursive: true });
mkdirSync('public/data/us/presidente', { recursive: true });
mkdirSync('public/geo/us', { recursive: true });

for (const uf of readdirSync(vtdDir).filter((d) => UF[d]).sort()) {
  const fips = UF[uf];
  const dir = `${vtdDir}/${uf}`;
  // votos por distrito
  const csv = lerZip(`${dir}/${ultimo(dir, `Election_Data_${uf}`)}`, '.csv').split('\n').filter(Boolean);
  const cab = csv[0].split(',');
  const col = (a, c) => cab.indexOf(`E_${String(a).slice(2)}_PRES_${c}`);
  let temAno = ANOS.filter((a) => col(a, 'Total') >= 0);
  const votos = {}; const nomes = {};
  for (const l of csv.slice(1)) {
    const c = l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((x) => x.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'));
    const id = c[0];
    nomes[id] = c[1];
    votos[id] = {};
    for (const a of temAno) votos[id][a] = ['Total', 'Dem', 'Rep'].map((k) => Math.round(Number(c[col(a, k)]) || 0));
  }
  // ano com uma coluna vazia no DRA (Kansas 2024 sem os votos republicanos): fica com os condados de tonmcg
  temAno = temAno.filter((a) => {
    const s = [1, 2].map((i) => Object.values(votos).reduce((x, v) => x + v[a][i], 0));
    if (s[0] && s[1]) return true;
    process.stdout.write(`  ${uf} ${a}: coluna vazia no DRA, usa tonmcg\n`);
    for (const v of Object.values(votos)) delete v[a];
    return false;
  });
  // condados (soma dos distritos)
  for (const a of temAno) {
    fonteEstado[a][uf] = 'dra';
    for (const [id, v] of Object.entries(votos)) {
      const cf = id.slice(0, 5);
      const t = (condados[a][cf] ??= [0, 0, 0]);
      v[a].forEach((x, i) => { t[i] += x; });
    }
  }
  // distritos: um arquivo por estado, todos os anos ([total, dem, rep] na ordem de "ids")
  const ids = Object.keys(votos).sort();
  writeFileSync(`public/data/us/vtd/${uf}.json`, JSON.stringify({
    anos: temAno, ids, nomes: ids.map((i) => nomes[i]),
    v: Object.fromEntries(temAno.map((a) => [a, ids.map((i) => votos[i][a])])),
  }));

  // malha dos distritos
  const gj = JSON.parse(lerZip(`${dir}/${ultimo(dir, `Geojson_${uf}`, (f) => !/v08/.test(f))}`, '.geojson'));
  const feats = [];
  for (const f of gj.features) {
    const g = f.geometry;
    if (!g) continue;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    const rings = [];
    for (const p of polys) p.forEach((r, k) => {
      let flat = new Array(r.length * 2);
      r.forEach(([x, y], i) => { flat[i * 2] = (x > 0 ? x - 360 : x) + SX; flat[i * 2 + 1] = y + SY; });
      // convenção do shapefile (shp.mjs): anel externo horário (área ≤ 0), buraco anti-horário; o GeoJSON vem ao contrário
      if ((k === 0) === (signedArea(flat) > 0)) flat = inverter(flat);
      rings.push(flat);
    });
    feats.push({ id: String(f.properties.id), props: {}, rings });
  }
  const { arcs } = buildTopology(feats, null);
  for (const a of arcs) for (let i = 0; i < a.pts.length; i += 2) { a.pts[i] -= SX; a.pts[i + 1] -= SY; }
  const geoms = feats.map((f) => {
    const ps = groupPolygons(f);
    return ps.length === 1 ? { type: 'Polygon', id: f.id, arcs: ps[0] } : { type: 'MultiPolygon', id: f.id, arcs: ps };
  });
  // condados do estado com os arcos crus (para a malha nacional)
  const bruto = { arcs: arcs.map((a) => { const p = []; for (let i = 0; i < a.pts.length; i += 2) p.push([a.pts[i], a.pts[i + 1]]); return p; }) };
  const porCondado = new Map();
  for (const g of geoms) (porCondado.get(g.id.slice(0, 5)) ?? porCondado.set(g.id.slice(0, 5), []).get(g.id.slice(0, 5))).push(g);
  for (const [cf, gs] of porCondado) {
    const m = fundirGeometrias(bruto, gs);
    const polys = m.type === 'Polygon' ? [m.arcs] : m.arcs;
    const rings = polys.flatMap((p) => p.map((r) => r.flatMap((ref) => {
      const pts = ref < 0 ? bruto.arcs[~ref].slice().reverse() : bruto.arcs[ref];
      return pts.flatMap(([x, y]) => [x, y]).slice(0); // pontos repetidos nas emendas saem no buildTopology
    })));
    nacionais.push({ id: cf, props: {}, rings: rings.map(fechar) });
  }
  // arquivo do estado: tolerância que mantém o arquivo abaixo de ~7 MB
  const usados = [...new Set(geoms.flatMap((g) => (g.type === 'Polygon' ? [g.arcs] : g.arcs).flat(2).map((a) => (a < 0 ? ~a : a))))].sort((a, b) => a - b);
  let txt, tol;
  for (tol of [0.00015, 0.0003, 0.0006, 0.0012, 0.0025]) {
    const topo = encodeTopo({ vtds: { geometries: structuredClone(geoms) } }, arcs, tol, usados);
    const vs = topo.objects.vtds.geometries;
    const grupos = new Map();
    for (const g of vs) (grupos.get(g.id.slice(0, 5)) ?? grupos.set(g.id.slice(0, 5), []).get(g.id.slice(0, 5))).push(g);
    topo.objects.condados = { type: 'GeometryCollection', geometries: [...grupos].map(([cf, gs]) => ({ ...fundirGeometrias(topo, gs), id: cf })) };
    txt = JSON.stringify(topo);
    if (txt.length < 7e6) break;
  }
  writeFileSync(`public/geo/us/${uf}.json`, txt);
  process.stdout.write(`${uf}: ${ids.length} distritos, anos ${temAno.join(' ')}, malha ${(txt.length / 1e6).toFixed(1)} MB (tol ${tol})\n`);
}

function inverter(flat) {
  const o = new Array(flat.length);
  for (let i = 0, n = flat.length; i < n; i += 2) { o[n - 2 - i] = flat[i]; o[n - 1 - i] = flat[i + 1]; }
  return o;
}

function fechar(flat) {
  // tira pontos repetidos seguidos (emendas de arcos) e garante o anel fechado
  const out = [];
  for (let i = 0; i < flat.length; i += 2) {
    const n = out.length;
    if (n && out[n - 2] === flat[i] && out[n - 1] === flat[i + 1]) continue;
    out.push(flat[i], flat[i + 1]);
  }
  if (out[0] !== out[out.length - 2] || out[1] !== out[out.length - 1]) out.push(out[0], out[1]);
  return out;
}

// ---------------------------------------------------------------- condados onde o DRA não tem o ano
const csvLinhas = (arq) => {
  const [cab, ...ls] = readFileSync(`${tonmcgDir}/${arq}`, 'utf8').split('\n').filter(Boolean);
  const c = cab.split(',');
  return ls.map((l) => { const v = l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((x) => x.replace(/,$/, '').replace(/^"|"$/g, '')); return Object.fromEntries(c.map((k, i) => [k, v[i]])); });
};
const TONMCG = {
  2008: () => csvLinhas('US_County_Level_Presidential_Results_08-16.csv').map((r) => [r.fips_code, r.total_2008, r.dem_2008, r.gop_2008]),
  2012: () => csvLinhas('US_County_Level_Presidential_Results_08-16.csv').map((r) => [r.fips_code, r.total_2012, r.dem_2012, r.gop_2012]),
  2016: () => csvLinhas('2016_US_County_Level_Presidential_Results.csv').map((r) => [r.combined_fips, r.total_votes, r.votes_dem, r.votes_gop]),
  2020: () => csvLinhas('2020_US_County_Level_Presidential_Results.csv').map((r) => [r.county_fips, r.total_votes, r.votes_dem, r.votes_gop]),
  2024: () => csvLinhas('2024_US_County_Level_Presidential_Results.csv').map((r) => [r.county_fips, r.total_votes, r.votes_dem, r.votes_gop]),
};
for (const a of ANOS) {
  for (const [f, ...v] of TONMCG[a]()) {
    const cf = String(f).padStart(5, '0');
    const uf = ESTADOS[cf.slice(0, 2)]?.[0];
    if (!uf || fonteEstado[a][uf] === 'dra') continue;
    condados[a][cf] = v.map((x) => Math.round(Number(x) || 0));
    fonteEstado[a][uf] = 'tonmcg';
  }
}

// ---------------------------------------------------------------- delegados (colégio eleitoral)
const D2000 = 'AL9 AK3 AZ10 AR6 CA55 CO9 CT7 DE3 DC3 FL27 GA15 HI4 ID4 IL21 IN11 IA7 KS6 KY8 LA9 ME4 MD10 MA12 MI17 MN10 MS6 MO11 MT3 NE5 NV5 NH4 NJ15 NM5 NY31 NC15 ND3 OH20 OK7 OR7 PA21 RI4 SC8 SD3 TN11 TX34 UT5 VT3 VA13 WA11 WV5 WI10 WY3';
const D2010 = 'AL9 AK3 AZ11 AR6 CA55 CO9 CT7 DE3 DC3 FL29 GA16 HI4 ID4 IL20 IN11 IA6 KS6 KY8 LA8 ME4 MD10 MA11 MI16 MN10 MS6 MO10 MT3 NE5 NV6 NH4 NJ14 NM5 NY29 NC15 ND3 OH18 OK7 OR7 PA20 RI4 SC9 SD3 TN11 TX38 UT6 VT3 VA13 WA12 WV5 WI10 WY3';
const D2020 = 'AL9 AK3 AZ11 AR6 CA54 CO10 CT7 DE3 DC3 FL30 GA16 HI4 ID4 IL19 IN11 IA6 KS6 KY8 LA8 ME4 MD10 MA11 MI15 MN10 MS6 MO10 MT4 NE5 NV6 NH4 NJ14 NM5 NY28 NC16 ND3 OH17 OK7 OR8 PA19 RI4 SC9 SD3 TN11 TX40 UT6 VT3 VA13 WA12 WV4 WI10 WY3';
const tabela = (s) => Object.fromEntries(s.split(' ').map((x) => [x.slice(0, 2), Number(x.slice(2))]));
const DELEG = { 2008: tabela(D2000), 2012: tabela(D2010), 2016: tabela(D2010), 2020: tabela(D2010), 2024: tabela(D2020) };
for (const [a, t] of Object.entries(DELEG)) { const s = Object.values(t).reduce((x, y) => x + y, 0); if (s !== 538) throw new Error(`delegados ${a}: ${s}`); }
// Maine e Nebraska dividem por distrito: delegados que foram para o perdedor do estado
const DIVIDIDOS = { 2008: { NE: ['D', 1] }, 2016: { ME: ['R', 1] }, 2020: { NE: ['D', 1], ME: ['R', 1] }, 2024: { NE: ['D', 1], ME: ['R', 1] } };
const CANDS = {
  2008: [['D', 'Barack Obama', 'Partido Democrata'], ['R', 'John McCain', 'Partido Republicano']],
  2012: [['D', 'Barack Obama', 'Partido Democrata'], ['R', 'Mitt Romney', 'Partido Republicano']],
  2016: [['D', 'Hillary Clinton', 'Partido Democrata'], ['R', 'Donald Trump', 'Partido Republicano']],
  2020: [['D', 'Joe Biden', 'Partido Democrata'], ['R', 'Donald Trump', 'Partido Republicano']],
  2024: [['D', 'Kamala Harris', 'Partido Democrata'], ['R', 'Donald Trump', 'Partido Republicano']],
};
// Alasca 2012: o DRA não tem o ano e não há condados; resultado oficial do estado (Alaska Division of Elections)
const AK2012 = [300495, 122640, 164676];

for (const a of ANOS) {
  const est = {};
  for (const [cf, v] of Object.entries(condados[a])) {
    const uf = ESTADOS[cf.slice(0, 2)]?.[0];
    if (!uf) continue;
    const t = (est[uf] ??= [0, 0, 0]);
    v.forEach((x, i) => { t[i] += x; });
  }
  if (a === 2012 && !est.AK) { est.AK = [...AK2012]; fonteEstado[a].AK = 'oficial'; }
  const nac = [0, 0, 0];
  const deleg = { D: 0, R: 0 };
  const estados = {};
  for (const [uf, v] of Object.entries(est)) {
    v.forEach((x, i) => { nac[i] += x; });
    const ev = DELEG[a][uf] ?? 0;
    const venc = v[1] >= v[2] ? 'D' : 'R';
    const div = DIVIDIDOS[a]?.[uf];
    const dv = { D: 0, R: 0 };
    dv[venc] = ev;
    if (div && div[0] !== venc) { dv[venc] -= div[1]; dv[div[0]] += div[1]; }
    deleg.D += dv.D; deleg.R += dv.R;
    estados[uf] = [...v, dv.D, dv.R];
  }
  const out = {
    ano: a, cands: CANDS[a].map(([k, n, s]) => ({ k, n, s })), nac, deleg, estados,
    condados: condados[a], nomes: Object.fromEntries(Object.keys(condados[a]).map((cf) => [cf, nomesCondado[cf] ?? cf])),
    fontes: fonteEstado[a],
  };
  writeFileSync(`public/data/us/presidente/${a}.json`, JSON.stringify(out));
  process.stdout.write(`${a}: D ${nac[1]} R ${nac[2]} total ${nac[0]} | delegados D ${deleg.D} R ${deleg.R} | ${Object.keys(estados).length} estados | ${Object.keys(condados[a]).length} condados\n`);
}

// ---------------------------------------------------------------- malha do país (Albers, com Alasca e Havaí deslocados)
const rad = Math.PI / 180;
const albers = (lat1, lat2, lon0, lat0) => {
  const n = (Math.sin(lat1 * rad) + Math.sin(lat2 * rad)) / 2, C = Math.cos(lat1 * rad) ** 2 + 2 * n * Math.sin(lat1 * rad);
  const r0 = Math.sqrt(C - 2 * n * Math.sin(lat0 * rad)) / n;
  return (lon, lat) => { const r = Math.sqrt(C - 2 * n * Math.sin(lat * rad)) / n, t = n * (lon - lon0) * rad; return [r * Math.sin(t), r0 - r * Math.cos(t)]; };
};
const conus = albers(29.5, 45.5, -96, 37.5), alasca = albers(55, 65, -154, 50), havai = albers(8, 18, -157, 3);
// [x, y] da Albers (raio 1) -> "lon/lat" que a Mercator do site devolve como x, y (o mapa sai em Albers)
const inv = ([x, y]) => [x / rad, Math.atan(Math.sinh(y)) / rad];
const projetar = (cf, lon, lat) => {
  if (cf.startsWith('02')) { const [x, y] = alasca(lon, lat); return inv([x * 0.35 - 0.33, y * 0.35 - 0.36]); }
  if (cf.startsWith('15')) { const [x, y] = havai(lon, lat); return inv([x - 0.12, y - 0.38]); }
  return inv(conus(lon, lat));
};
for (const f of nacionais) {
  f.rings = f.rings.map((r) => { const o = new Array(r.length); for (let i = 0; i < r.length; i += 2) { const [x, y] = projetar(f.id, r[i], r[i + 1]); o[i] = x; o[i + 1] = y; } return o; });
}
// a topologia (chaves de shp.mjs) quer números moderados: os valores projetados já estão em ±40
const { arcs: arcsN } = buildTopology(nacionais, null);
const gN = nacionais.map((f) => { const ps = groupPolygons(f); return ps.length === 1 ? { type: 'Polygon', id: f.id, arcs: ps[0] } : { type: 'MultiPolygon', id: f.id, arcs: ps }; });
const usadosN = [...new Set(gN.flatMap((g) => (g.type === 'Polygon' ? [g.arcs] : g.arcs).flat(2).map((a) => (a < 0 ? ~a : a))))].sort((a, b) => a - b);
const topoN = encodeTopo({ condados: { geometries: gN } }, arcsN, 0.012, usadosN);
const porEstado = new Map();
for (const g of topoN.objects.condados.geometries) (porEstado.get(g.id.slice(0, 2)) ?? porEstado.set(g.id.slice(0, 2), []).get(g.id.slice(0, 2))).push(g);
topoN.objects.estados = { type: 'GeometryCollection', geometries: [...porEstado].map(([f, gs]) => ({ ...fundirGeometrias(topoN, gs), id: ESTADOS[f][0] })) };
const txtN = JSON.stringify(topoN);
writeFileSync('public/geo/us/eua.json', txtN);
process.stdout.write(`eua.json: ${gN.length} condados, ${(txtN.length / 1e6).toFixed(1)} MB\n`);
