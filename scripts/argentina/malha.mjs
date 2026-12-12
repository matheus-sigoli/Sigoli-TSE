#!/usr/bin/env node
/**
 * Malha da Argentina por eleição (ADR 0032): os departamentos atuais do geoBoundaries (ADM2, IGN 2020, CC BY 3.0 IGO)
 * agrupados nas unidades de cada eleição. A correspondência é espacial: o ponto interno de cada departamento atual cai
 * num polígono do censo da época (bases de departamentos 1869–2022 de Rodríguez e De Grande, CEUR-CONICET, via 257arg),
 * e esse polígono pertence a uma unidade da eleição. Departamentos atuais que caem na mesma unidade são fundidos; uma
 * unidade antiga menor que um departamento atual é somada a ele. Eleições com a mesma partição dividem o mesmo arquivo.
 * Uso: node --max-old-space-size=8000 scripts/argentina/malha.mjs ADM2.shp BASES_DIR TMP_DIR SAIDA_GEO
 *   TMP_DIR: saída da fase1 de montar.py (adm2.json e {slug}.json); escreve TMP_DIR/{slug}.grupos.json
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { buildTopology, encodeTopo, groupPolygons, pointInRing, readDbf, readShp, signedArea } from '../lib/shp.mjs';
import { fundirGeometrias } from '../lib/fundir-topo.mjs';

const [shpPath, basesDir, tmp, saida] = process.argv.slice(2);
const TOL = 0.0015; // ~150 m

const meta = JSON.parse(readFileSync(`${tmp}/adm2.json`, 'utf8'));
const recs = readShp(readFileSync(shpPath));
const bboxDe = (rings) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rings) for (let k = 0; k < r.length; k += 2) { x0 = Math.min(x0, r[k]); x1 = Math.max(x1, r[k]); y0 = Math.min(y0, r[k + 1]); y1 = Math.max(y1, r[k + 1]); }
  return [x0, y0, x1, y1];
};
// ponto dentro do polígono: centro do maior anel ou meio de cordas, até cair dentro
const pontoInterno = (rings) => {
  const r = rings.reduce((a, b) => (Math.abs(signedArea(b)) > Math.abs(signedArea(a)) ? b : a));
  const n = r.length / 2;
  let sx = 0, sy = 0;
  for (let i = 0; i < r.length; i += 2) { sx += r[i]; sy += r[i + 1]; }
  const cands = [[sx / n, sy / n]];
  for (let k = 1; k < 48 && k < n; k++) {
    const i = Math.floor((k * n) / 48) * 2, j = Math.floor(((k * n) / 48 + n / 2) % n) * 2;
    cands.push([(r[i] + r[j]) / 2, (r[i + 1] + r[j + 1]) / 2]);
  }
  return cands.find(([x, y]) => dentroDe(rings, x, y)) ?? [r[0], r[1]];
};
// par/ímpar sobre todos os anéis (buracos inclusos)
const dentroDe = (rings, x, y) => rings.reduce((c, r) => (pointInRing(x, y, r) ? !c : c), false);

const adm2 = recs.map((rings, i) => ({ i, rings, p: meta[i].p, n: meta[i].n, bb: bboxDe(rings), pt: pontoInterno(rings) }));
process.stdout.write(`ADM2: ${adm2.length}\n`);

// pontos de amostra dentro de cada departamento atual (grade 14×14 sobre a caixa): a correspondência com o censo é
// por maioria desses pontos, e não por um ponto só (as duas malhas não coincidem nas bordas)
const N_GRADE = 14;
for (const a of adm2) {
  const [x0, y0, x1, y1] = a.bb, dx = (x1 - x0) / N_GRADE, dy = (y1 - y0) / N_GRADE;
  a.amostra = [];
  for (let i = 0; i < N_GRADE; i++) for (let j = 0; j < N_GRADE; j++) {
    const x = x0 + (i + 0.5) * dx, y = y0 + (j + 0.5) * dy;
    if (dentroDe(a.rings, x, y)) a.amostra.push([x, y]);
  }
  if (!a.amostra.length) a.amostra.push(a.pt);
}
const bases = new Map();
const base = (nome) => {
  if (!bases.has(nome)) {
    const rs = readShp(readFileSync(`${basesDir}/Departamentos_${nome}.shp`)).map((rings) => ({ rings, bb: rings.length ? bboxDe(rings) : [0, 0, -1, -1] }));
    // votos de cada departamento atual: registro do censo -> nº de pontos de amostra
    const votos = adm2.map((a) => {
      const c = new Map();
      for (const pt of a.amostra) {
        const k = rs.findIndex((b) => naCaixa(b.bb, pt) && dentroDe(b.rings, ...pt));
        if (k >= 0) c.set(k, (c.get(k) ?? 0) + 1);
      }
      return [...c].sort((x, y) => y[1] - x[1]);
    });
    bases.set(nome, { rs, votos });
  }
  return bases.get(nome);
};
const naCaixa = (bb, [x, y]) => bb[0] <= x && x <= bb[2] && bb[1] <= y && y <= bb[3];

// província de cada departamento atual pela base de 2010 (INDEC): o geoBoundaries erra algumas (Tafí del Valle e
// Juan B. Alberdi em Catamarca, Rivadavia de Santiago del Estero em Córdoba, partidos do Gran Buenos Aires na Capital).
// A correção vai para adm2_corrigido.json, que a fase1 de montar.py lê (rodar fase1 e esta de novo depois da 1ª vez).
{
  const b10 = base('2010');
  const dbf10 = readDbf(readFileSync(`${basesDir}/Departamentos_2010.dbf`));
  const corr = {};
  for (const a of adm2) {
    const k = b10.votos[a.i][0]?.[0];
    const p = k !== undefined ? dbf10[k].PROV_COD : null;
    if (p && p !== a.p) { corr[a.i] = p; process.stdout.write(`  província corrigida: ${a.n} ${a.p} -> ${p}\n`); a.p = p; }
  }
  writeFileSync(`${tmp}/adm2_corrigido.json`, JSON.stringify(corr));
}

// topologia única dos departamentos atuais (vizinhos dividem a borda)
const feats = adm2.map((a) => ({ id: String(a.i), props: {}, rings: a.rings }));
const { arcs } = buildTopology(feats, null);
const geoms = feats.map((f) => {
  const polys = groupPolygons(f);
  return polys.length === 1 ? { type: 'Polygon', arcs: polys[0] } : { type: 'MultiPolygon', arcs: polys };
});
const usadosTodos = new Set();
for (const g of geoms) for (const p of (g.type === 'Polygon' ? [g.arcs] : g.arcs)) for (const r of p) for (const a of r) usadosTodos.add(a < 0 ? ~a : a);
const topoBase = encodeTopo({ adm2: { geometries: geoms } }, arcs, TOL, [...usadosTodos].sort((a, b) => a - b));
const g2 = topoBase.objects.adm2.geometries;

// só os arcos usados, reindexados
const podar = (topo) => {
  const usa = new Set();
  const visit = (g) => { for (const p of (g.type === 'Polygon' ? [g.arcs] : g.arcs)) for (const r of p) for (const a of r) usa.add(a < 0 ? ~a : a); };
  for (const o of Object.values(topo.objects)) o.geometries.forEach(visit);
  const lista = [...usa].sort((a, b) => a - b), novo = new Map(lista.map((a, i) => [a, i]));
  const m = (a) => (a < 0 ? ~novo.get(~a) : novo.get(a));
  for (const o of Object.values(topo.objects)) for (const g of o.geometries) {
    g.arcs = g.type === 'Polygon' ? g.arcs.map((r) => r.map(m)) : g.arcs.map((p) => p.map((r) => r.map(m)));
  }
  topo.arcs = lista.map((a) => topo.arcs[a]);
  return topo;
};
// províncias atuais (iguais em todas as malhas)
const porProv = new Map();
adm2.forEach((a) => (porProv.get(a.p) ?? porProv.set(a.p, []).get(a.p)).push(g2[a.i]));
const provincias = [...porProv].map(([p, gs]) => ({ ...fundirGeometrias(topoBase, gs), id: p }));

mkdirSync(saida, { recursive: true });
const feitas = new Set();
for (const arq of readdirSync(tmp).filter((f) => /^[\d-]+[a-z0-9-]*\.json$/.test(f) && !f.includes('grupos') && f !== 'adm2.json').sort()) {
  const el = JSON.parse(readFileSync(`${tmp}/${arq}`, 'utf8'));
  const U = el.unidades, { rs: B, votos } = base(el.base);
  const pai = Array.from({ length: U.length + adm2.length }, (_, i) => i);
  const raiz = (i) => { while (pai[i] !== i) i = pai[i] = pai[pai[i]]; return i; };
  const unir = (a, b) => { pai[raiz(a)] = raiz(b); };
  const direto = new Set();
  const porRec = new Map();
  U.forEach((u, j) => {
    const ligar = (lista) => lista.forEach((a) => { unir(j, U.length + a); direto.add(a); });
    if (u.adm2) ligar(u.adm2);
    if (u.capital) ligar(adm2.filter((a) => a.p === '02').map((a) => a.i));
    if (u.provincia) ligar(adm2.filter((a) => a.p === u.p).map((a) => a.i));
    for (const r of u.recs ?? []) (porRec.get(r) ?? porRec.set(r, []).get(r)).push(j);
  });
  const comArea = new Set();
  for (const a of adm2) {
    if (direto.has(a.i)) continue;
    // só unidades da mesma província (as bordas provinciais quase não mudaram; o resto é desencontro das malhas)
    const r = votos[a.i].find(([k]) => porRec.get(k)?.some((j) => U[j].p === a.p))?.[0];
    if (r !== undefined) for (const j of porRec.get(r)) if (U[j].p === a.p) { unir(j, U.length + a.i); comArea.add(j); }
  }
  for (const a of direto) for (let j = 0; j < U.length; j++) if (raiz(j) === raiz(U.length + a)) comArea.add(j);
  // unidade antiga menor que um departamento atual: vai para o departamento que contém o ponto dela
  const semArea = [];
  U.forEach((u, j) => {
    if (comArea.has(j) || u.nada || !u.recs?.length) { if (!comArea.has(j) && !u.nada) semArea.push(u.n); return; }
    const pt = pontoInterno(B[u.recs[0]].rings);
    const a = adm2.find((x) => naCaixa(x.bb, pt) && dentroDe(x.rings, ...pt));
    if (a) unir(j, U.length + a.i); else semArea.push(u.n);
  });
  // grupos = componentes com ao menos um departamento atual
  const comp = new Map();
  for (const a of adm2) {
    const k = raiz(U.length + a.i);
    (comp.get(k) ?? comp.set(k, { adm2: [], unidades: [] }).get(k)).adm2.push(a.i);
  }
  U.forEach((u, j) => { const c = comp.get(raiz(j)); if (c) c.unidades.push(j); });
  const grupos = [...comp.values()].map((c) => ({
    ...c, p: c.unidades.length ? U[c.unidades[0]].p : adm2[c.adm2[0]].p,
    capital: c.unidades.some((j) => U[j].capital), nome: c.unidades.length ? '' : adm2[c.adm2[0]].n,
  }));
  grupos.sort((a, b) => a.p.localeCompare(b.p) || a.adm2[0] - b.adm2[0]);
  const seq = new Map();
  for (const g of grupos) { const n = (seq.get(g.p) ?? 0) + 1; seq.set(g.p, n); g.id = `${g.p}${String(n).padStart(3, '0')}`; }
  const assinatura = createHash('sha1').update(JSON.stringify(grupos.map((g) => g.adm2))).digest('hex').slice(0, 10);
  if (!feitas.has(assinatura)) {
    feitas.add(assinatura);
    const topo = structuredClone(topoBase);
    topo.objects = {
      departamentos: { type: 'GeometryCollection', geometries: grupos.map((g) => ({ ...fundirGeometrias(topoBase, g.adm2.map((i) => g2[i])), id: g.id, properties: { p: g.p } })) },
      provincias: { type: 'GeometryCollection', geometries: structuredClone(provincias) },
    };
    podar(topo);
    const txt = JSON.stringify(topo);
    writeFileSync(`${saida}/${assinatura}.json`, txt);
    process.stdout.write(`  malha ${assinatura}: ${grupos.length} áreas, ${(txt.length / 1e6).toFixed(2)} MB\n`);
  }
  writeFileSync(`${tmp}/${el.slug}.grupos.json`, JSON.stringify({ malha: assinatura, grupos: grupos.map(({ id, p, unidades, capital, nome }) => ({ id, p, unidades, capital, nome })) }));
  const vazios = grupos.filter((g) => !g.unidades.length).map((g) => g.nome);
  process.stdout.write(`${el.slug}: ${grupos.length} áreas (malha ${assinatura})${vazios.length ? `; sem unidade: ${vazios.join(', ')}` : ''}${semArea.length ? `; unidades sem área: ${semArea.join(', ')}` : ''}\n`);
}
