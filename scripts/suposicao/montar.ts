/**
 * Suposição eleitoral (ADR 0044, 0062): a base de cada país, gravada em public/data/suposicao/{pais}.json.
 *
 * Para cada país: as unidades do mapa (a menor área do arquivo nacional de contornos), o eleitorado de cada uma, a
 * região (para os ajustes) e a inclinação esquerda–direita, tirada de uma eleição de referência: a fatia da direita
 * entre os votos de esquerda + direita na unidade, menos a do país (−0,5 a +0,5; positivo = mais à direita que o país).
 * Leva também as eleições mais recentes, unidade a unidade, para o ponto de partida "eleição real".
 * No Brasil, o resto vem dos arquivos de sempre: aqui só a inclinação (2º turno de 2022) por município.
 *
 * Uso: npx tsx scripts/suposicao/montar.ts
 */
import fs from 'fs';
import { PAIS_CHILE } from '@/lib/chile';
import { PAIS_PERU } from '@/lib/peru';
import { PAIS_URUGUAI } from '@/lib/uruguai';
import { PAIS_FRANCA } from '@/lib/franca';
import { PAIS_COLOMBIA } from '@/lib/colombia';
import { PAIS_BOLIVIA } from '@/lib/bolivia';
import { PAIS_PARAGUAI } from '@/lib/paraguai';
import { PAIS_COSTARICA } from '@/lib/costarica';
import { PAIS_ALEMANHA } from '@/lib/alemanha';
import { PAIS_JAPAO } from '@/lib/japao';
import { PAIS_REINOUNIDO } from '@/lib/reinounido';
import { PROVINCIAS } from '@/lib/espanha';
import { PROVINCIAS_AR } from '@/lib/argentina';
import { ESTADOS_MX } from '@/lib/mexico';
import { ESTADOS_US } from '@/lib/eua';
import { CIRCULOS_PT } from '@/lib/portugal';
import type { PaisSimples } from '@/lib/simples';

const D = 'public/data';
const OUT = `${D}/suposicao`;
const ler = (f: string) => JSON.parse(fs.readFileSync(`${D}/${f}`, 'utf8'));
const geoIds = (arq: string, obj: string) => new Set<string>(JSON.parse(fs.readFileSync(`public${arq}`, 'utf8')).objects[obj].geometries.map((g: { id: string | number }) => String(g.id)));

/** −1 esquerda … +1 direita */
type Lado = number;
interface Cand { n: string; s: string; cor?: string; lado: Lado }
interface Eleicao { slug: string; rotulo: string; cands: Cand[]; /** por unidade: [comparecimento, válidos, ...votos] */ v: number[][] }
interface Unidade { id: string; reg: string; el: number; nome: string; esq: number; dir: number }
interface Base {
  pais: string; nome: string; geo: { arq: string; obj: string; linhas: string };
  regioes: Record<string, string>; rotuloRegiao: [string, string];
  ref: string; eleitoradoDe: string; temEleitorado: boolean;
  /** nome da unidade do mapa (singular, plural) e a regra de quem vence: maioria absoluta (ou 2º turno), as regras da
   *  Argentina e da Bolívia (45% ou 40% com 10 pontos de vantagem; 50% ou 40% com 10), 40% na Costa Rica, turno único
   *  (vence o mais votado) ou eleição de listas (mostra o mais votado) */
  unidade: [string, string]; regra: 'maioria' | 'ar' | 'bo' | 'cr' | 'unico' | 'lista';
  unidades: [string, string, number, number][]; nomes: Record<string, string>;
  eleicoes: Eleicao[];
}

/** lados por chave de candidato/partido em cada país (o que não está aqui é centro) */
const ESQ = -1, CE = -0.5, C = 0, CD = 0.5, DIR = 1;

function finalizar(b: Omit<Base, 'unidades' | 'nomes'>, us: Unidade[]) {
  const ids = geoIds(b.geo.arq, b.geo.obj);
  const fora = us.filter((u) => !ids.has(u.id));
  const ok = us.filter((u) => ids.has(u.id));
  const E = ok.reduce((s, u) => s + u.esq, 0), Dd = ok.reduce((s, u) => s + u.dir, 0);
  const nac = Dd / (E + Dd);
  const unidades = ok.map((u) => {
    const t = u.esq + u.dir;
    const incl = t > 0 ? Math.max(-0.5, Math.min(0.5, u.dir / t - nac)) : 0;
    return [u.id, u.reg, u.el, Math.round(incl * 1000) / 1000] as [string, string, number, number];
  });
  const nomes = Object.fromEntries(ok.map((u) => [u.id, u.nome]));
  const keep = new Set(ok.map((u) => u.id));
  const ordem = new Map(us.map((u, k) => [u.id, k]));
  const eleicoes = b.eleicoes.map((e) => ({ ...e, v: us.filter((u) => keep.has(u.id)).map((u) => e.v[ordem.get(u.id)!]) }));
  const r: Base = { ...b, eleicoes, unidades, nomes };
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/${b.pais}.json`, JSON.stringify(r));
  const semMapa = ids.size - ok.length;
  console.log(`${b.pais}: ${ok.length} unidades (fora do mapa: ${fora.length}${fora.length ? ` ${fora.slice(0, 4).map((u) => u.id).join(',')}` : ''}; áreas sem dado: ${semMapa}), direita na referência ${(nac * 100).toFixed(1)}%, ${eleicoes.map((e) => e.slug).join(', ')}`);
}

// ---------------------------------------------------------------- países "simples" (n3)
function simples(p: PaisSimples, regra: Base['regra'], ref: { slug: string; cargo?: string; lados: Record<string, Lado> }, reais: { slug: string; cargo?: string; rotulo: string; lados?: Record<string, Lado> }[], geo?: string) {
  const r = ler(`${p.pasta}/${ref.cargo ?? 'presidente'}/${ref.slug}.json`);
  const ladoDe = (k: string, lados: Record<string, Lado>) => lados[k] ?? 0;
  // eleitorado: da eleição real mais recente (se o arquivo traz), senão da referência; as áreas: as dela também
  const rec = ler(`${p.pasta}/${reais[0].cargo ?? 'presidente'}/${reais[0].slug}.json`);
  const ids = [...new Set([...Object.keys(rec.n3), ...Object.keys(r.n3)])];
  const temEl = Object.values(rec.n3 as Record<string, number[]>).some((l) => l[0] > 0);
  const us: Unidade[] = ids.map((id) => {
    const l: number[] = r.n3[id] ?? [0, 0, 0, 0];
    let esq = 0, dir = 0;
    r.cands.forEach((c: { k: string }, i: number) => { const x = ladoDe(c.k, ref.lados); if (x < 0) esq += (l[4 + i] || 0) * -x; if (x > 0) dir += (l[4 + i] || 0) * x; });
    const lr: number[] | undefined = rec.n3[id];
    const el = temEl ? (lr?.[0] || l[0]) : (lr?.[1] || l[1]);
    return { id, reg: id.slice(0, 2), el, nome: rec.nomes?.[id] ?? r.nomes?.[id] ?? id, esq, dir };
  });
  const eleicoes: Eleicao[] = reais.map((e) => {
    const a = ler(`${p.pasta}/${e.cargo ?? 'presidente'}/${e.slug}.json`);
    const lados = e.lados ?? ref.lados;
    return {
      slug: e.slug, rotulo: e.rotulo,
      cands: a.cands.map((c: { k: string; n: string; s: string; cor?: string }) => ({ n: c.n, s: c.s, ...(c.cor ? { cor: c.cor } : {}), lado: ladoDe(c.k, lados) })),
      v: ids.map((id) => { const l: number[] = a.n3[id] ?? []; const val = l.slice(4).reduce((s, x) => s + (x || 0), 0); return [l[1] || val, val, ...a.cands.map((_: unknown, i: number) => l[4 + i] || 0)]; }),
    };
  });
  finalizar({
    pais: p.id, nome: p.nome, geo: { arq: geo ?? `/geo/${p.pasta}/pais.json`, obj: 'n3', linhas: 'n1' },
    regioes: Object.fromEntries(Object.entries(p.n1).map(([k, v]) => [k, v[0]])), rotuloRegiao: [p.niveis[0].un[0], p.niveis[0].un[1]],
    unidade: (p.niveis.find((x) => x.obj === 'n3')?.un ?? ['município', 'municípios']) as [string, string], regra,
    ref: refTexto(p.nome, ref.slug), eleitoradoDe: reais[0].rotulo, temEleitorado: temEl, eleicoes,
  }, us);
}
const refTexto = (pais: string, slug: string) => `${pais}, ${slug.replace('-2t', ' (2º turno)').replace('-2v', ' (2º turno)')}`;

simples(PAIS_CHILE, 'maioria', { slug: '2021-2v', lados: { gabrielboricfont: ESQ, joseantoniokastrist: DIR } },
  [{ slug: '2025', rotulo: '2025, 1º turno', lados: {} }, { slug: '2025-2v', rotulo: '2025, 2º turno', lados: {} }]);
simples(PAIS_PERU, 'maioria', { slug: '2021-2v', lados: { partidopoliticonacionalp: ESQ, fuerzapopular: DIR } },
  [{ slug: '2026', rotulo: '2026, 1º turno', lados: {} }, { slug: '2026-2v', rotulo: '2026, 2º turno', lados: {} }]);
simples(PAIS_URUGUAI, 'maioria', { slug: '2024-2v', lados: { frenteamplio: ESQ, nacional: DIR } },
  [{ slug: '2024', rotulo: '2024, 1º turno', lados: {} }, { slug: '2024-2v', rotulo: '2024, 2º turno' }]);
simples(PAIS_COLOMBIA, 'maioria', { slug: '2018-2t', lados: { 'Colombia Humana': ESQ, 'Centro Democrático': DIR } },
  [{ slug: '2026', rotulo: '2026, 1º turno', lados: {} }, { slug: '2026-2t', rotulo: '2026, 2º turno', lados: { 'Pacto Histórico': ESQ, 'Defensores de la Patria': DIR } }]);
simples(PAIS_BOLIVIA, 'bo', { slug: '2020', lados: { 'MAS-IPSP': ESQ, 'Comunidad Ciudadana': CD, Creemos: DIR } },
  [{ slug: '2025', rotulo: '2025, 1º turno', lados: {} }, { slug: '2025-2t', rotulo: '2025, 2º turno', lados: {} }]);
simples(PAIS_PARAGUAI, 'unico', { slug: '2023', lados: { 'ANR (Colorado)': DIR, Concertación: CE, 'Cruzada Nacional': CD } },
  [{ slug: '2023', rotulo: '2023' }]);
simples(PAIS_ALEMANHA, 'lista', { slug: '2025', cargo: 'zweitstimme', lados: { SPD: CE, Grüne: CE, Linke: ESQ, BSW: ESQ, CDU: CD, CSU: CD, FDP: CD, AfD: DIR } },
  [{ slug: '2025', cargo: 'zweitstimme', rotulo: '2025, 2º voto (Zweitstimme)' }]);
simples(PAIS_JAPAO, 'lista', { slug: '2024', cargo: 'proporcional', lados: { JCP: ESQ, Reiwa: ESQ, SDP: ESQ, CDP: CE, CRA: CE, DPFP: C, Mirai: C, Komeito: CD, LDP: CD, Ishin: CD, Sanseito: DIR, CPJ: DIR } },
  [{ slug: '2026', cargo: 'proporcional', rotulo: '2026, Representantes (proporcional)' }, { slug: '2024', cargo: 'proporcional', rotulo: '2024, Representantes (proporcional)' }]);
simples(PAIS_REINOUNIDO, 'unico', { slug: '2024', cargo: 'comuns', lados: { Lab: CE, Green: ESQ, SNP: CE, PC: CE, SF: ESQ, SDLP: CE, WPB: ESQ, LD: C, APNI: C, Con: CD, UUP: CD, DUP: DIR, TUV: DIR, Reform: DIR } },
  [{ slug: '2024', cargo: 'comuns', rotulo: '2024' }, { slug: '2019-nocional', cargo: 'comuns', rotulo: '2019 (nas circunscrições de 2024)' }]);
simples(PAIS_FRANCA, 'maioria', {
  slug: '2022', lados: { LFI: ESQ, PCF: ESQ, NPA: ESQ, LO: ESQ, EELV: CE, PS: CE, LR: CD, RN: DIR, REC: DIR, DLF: DIR },
}, [{ slug: '2022', rotulo: '2022, 1º turno' }, { slug: '2022-2t', rotulo: '2022, 2º turno', lados: { RN: DIR } }], '/geo/fr/2022/pais.json');
if (fs.existsSync(`${D}/cr/presidente/2018-2t.json`) && ler('cr/presidente/2018-2t.json').n3 && Object.keys(ler('cr/presidente/2018-2t.json').n3).length) {
  const crRef = ler('cr/presidente/2018-2t.json').cands as { k: string }[];
  const crLados: Record<string, Lado> = {};
  for (const c of crRef) crLados[c.k] = /PAC|Acci[oó]n Ciudadana/i.test(c.k) ? CE : /PRN|Restauraci/i.test(c.k) ? DIR : 0;
  simples(PAIS_COSTARICA, 'cr', { slug: '2018-2t', lados: crLados }, [{ slug: '2026', rotulo: '2026', lados: {} }, { slug: '2022', rotulo: '2022, 1º turno', lados: {} }, { slug: '2022-2t', rotulo: '2022, 2º turno', lados: {} }]);
}

// ---------------------------------------------------------------- Espanha (municípios, Congreso 2023)
{
  const a = ler('es/congreso/2023-07.json');
  const lados: Record<string, Lado> = { PSOE: CE, SUMAR: ESQ, ERC: ESQ, BILDU: ESQ, BNG: ESQ, CUP: ESQ, PODEMOS: ESQ, PP: CD, VOX: DIR, UPN: CD, JUNTS: CD, PNV: C, CC: C };
  const n = a.partidos.length;
  const ids = Object.keys(a.mun);
  const tot = (l: number[]) => { const v = new Array<number>(n).fill(0); for (let i = 4; i < l.length; i += 2) v[l[i]] = l[i + 1]; return v; };
  const ks = a.partidos.map((p: { k: string | null; s: string }) => p.k ?? p.s);
  const us: Unidade[] = ids.map((id) => {
    const l: number[] = a.mun[id]; const v = tot(l);
    let esq = 0, dir = 0; v.forEach((x, i) => { const s = lados[ks[i]] ?? 0; if (s < 0) esq += x * -s; if (s > 0) dir += x * s; });
    return { id, reg: id.slice(0, 2), el: l[0], nome: '', esq, dir };
  });
  const geo = JSON.parse(fs.readFileSync('public/geo/es/espanha.json', 'utf8'));
  const nomeGeo = new Map<string, string>(geo.objects.municipios.geometries.map((g: { id: number; properties: { n: string } }) => [String(g.id), (g.properties?.n ?? '').replace(/\0/g, '').trim()]));
  for (const u of us) u.nome = nomeGeo.get(u.id) ?? u.id;
  // partidos com pelo menos 0,5% no país; os outros juntos
  const nacV = ids.reduce((acc, id) => { tot(a.mun[id]).forEach((x, i) => { acc[i] += x; }); return acc; }, new Array<number>(n).fill(0));
  const totV = nacV.reduce((s, x) => s + x, 0);
  const fica = nacV.map((x, i) => [x, i]).filter(([x]) => x >= 0.005 * totV).sort((x, y) => y[0] - x[0]).map(([, i]) => i);
  const cands: Cand[] = [...fica.map((i) => ({ n: a.partidos[i].s, s: a.partidos[i].n, lado: lados[ks[i]] ?? 0 })), { n: 'Outros', s: 'Outros partidos', cor: '#9e9e9e', lado: 0 }];
  const v = ids.map((id) => { const l = a.mun[id]; const t = tot(l); const val = t.reduce((s, x) => s + x, 0); const out = fica.map((i) => t[i]); return [l[1], val + l[2], ...out, val - out.reduce((s, x) => s + x, 0)]; });
  finalizar({
    pais: 'espanha', nome: 'Espanha', geo: { arq: '/geo/es/espanha.json', obj: 'municipios', linhas: 'provincias' },
    regioes: Object.fromEntries(Object.entries(PROVINCIAS).map(([k, x]) => [k, x[0]])), rotuloRegiao: ['província', 'províncias'],
    ref: 'Espanha, Congreso de 2023', unidade: ['município', 'municípios'], regra: 'lista', eleitoradoDe: 'Congreso de 2023', temEleitorado: true,
    eleicoes: [{ slug: '2023-07', rotulo: 'Congreso, julho de 2023', cands, v }],
  }, us);
}

// ---------------------------------------------------------------- Argentina (departamentos)
{
  const arq = (slug: string) => ler(`ar/presidente/${slug}.json`);
  const ref = arq('2023-2t');
  const ids = Object.keys(ref.uni);
  const tot = (a: { uni: Record<string, number[]> }, id: string, n: number) => { const l = a.uni[id] ?? [0, 0, 0, 0]; const v = new Array<number>(n + 1).fill(0); for (let i = 4; i < l.length; i += 2) v[l[i]] = l[i + 1]; return { l, v }; };
  const ladoAR: Record<string, Lado> = { UP: CE, LLA: DIR, JXC: CD, HXNP: C, FIT: ESQ };
  const us: Unidade[] = ids.map((id) => {
    const { l, v } = tot(ref, id, ref.cands.length);
    let esq = 0, dir = 0; ref.cands.forEach((c: { k: string }, i: number) => { const s = ladoAR[c.k] ?? 0; if (s < 0) esq += v[i] * -s; if (s > 0) dir += v[i] * s; });
    return { id, reg: id.slice(0, 2), el: l[0], nome: ref.nomes[id] ?? id, esq, dir };
  });
  const el = (slug: string, rotulo: string): Eleicao => {
    const a = arq(slug); const n = a.cands.length;
    return {
      slug, rotulo, cands: a.cands.map((c: { k: string; n: string; s: string; cor?: string }) => ({ n: c.n, s: c.s, ...(c.cor ? { cor: c.cor } : {}), lado: ladoAR[c.k] ?? 0 })),
      v: ids.map((id) => { const { l, v } = tot(a, id, n); const cs = v.slice(0, n); return [l[1], cs.reduce((s, x) => s + x, 0), ...cs]; }),
    };
  };
  finalizar({
    pais: 'argentina', nome: 'Argentina', geo: { arq: `/geo/ar/${ref.malha}.json`, obj: 'departamentos', linhas: 'provincias' },
    regioes: Object.fromEntries(Object.entries(PROVINCIAS_AR).map(([k, x]) => [k, x[0]])), rotuloRegiao: ['província', 'províncias'],
    ref: 'Argentina, 2023 (2º turno)', unidade: ['departamento', 'departamentos'], regra: 'ar', eleitoradoDe: '2023, 2º turno', temEleitorado: true, eleicoes: [el('2023', '2023, 1º turno'), el('2023-2t', '2023, 2º turno')],
  }, us);
}

// ---------------------------------------------------------------- México (municípios)
{
  const a = ler('mx/presidente/2024.json');
  const ladoMX: Record<string, Lado> = { MORENA: CE, PAN: CD, MC: C };
  const ids = Object.keys(a.mun);
  const n = a.cands.length;
  const us: Unidade[] = ids.map((id) => {
    const l: number[] = a.mun[id];
    let esq = 0, dir = 0; a.cands.forEach((c: { k: string }, i: number) => { const s = ladoMX[c.k] ?? 0; if (s < 0) esq += l[4 + i] * -s; if (s > 0) dir += l[4 + i] * s; });
    return { id, reg: id.slice(0, 2), el: l[0], nome: a.nomes[id] ?? id, esq, dir };
  });
  finalizar({
    pais: 'mexico', nome: 'México', geo: { arq: '/geo/mx/mexico.json', obj: 'municipios', linhas: 'estados' },
    regioes: Object.fromEntries(Object.entries(ESTADOS_MX).map(([k, x]) => [k, x[0]])), rotuloRegiao: ['estado', 'estados'],
    ref: 'México, 2024', unidade: ['município', 'municípios'], regra: 'unico', eleitoradoDe: '2024', temEleitorado: true,
    eleicoes: [{ slug: '2024', rotulo: '2024', cands: a.cands.map((c: { k: string; n: string; s: string; cor?: string }) => ({ n: c.n, s: c.s, ...(c.cor ? { cor: c.cor } : {}), lado: ladoMX[c.k] ?? 0 })),
      v: ids.map((id) => { const l: number[] = a.mun[id]; const cs = l.slice(4, 4 + n); return [l[1], cs.reduce((s, x) => s + x, 0), ...cs]; }) }],
  }, us);
}

// ---------------------------------------------------------------- EUA (condados)
{
  const a = ler('us/presidente/2024.json');
  const FIPS: Record<string, string> = { '01': 'AL', '02': 'AK', '04': 'AZ', '05': 'AR', '06': 'CA', '08': 'CO', '09': 'CT', 10: 'DE', 11: 'DC', 12: 'FL', 13: 'GA', 15: 'HI', 16: 'ID', 17: 'IL', 18: 'IN', 19: 'IA', 20: 'KS', 21: 'KY', 22: 'LA', 23: 'ME', 24: 'MD', 25: 'MA', 26: 'MI', 27: 'MN', 28: 'MS', 29: 'MO', 30: 'MT', 31: 'NE', 32: 'NV', 33: 'NH', 34: 'NJ', 35: 'NM', 36: 'NY', 37: 'NC', 38: 'ND', 39: 'OH', 40: 'OK', 41: 'OR', 42: 'PA', 44: 'RI', 45: 'SC', 46: 'SD', 47: 'TN', 48: 'TX', 49: 'UT', 50: 'VT', 51: 'VA', 53: 'WA', 54: 'WV', 55: 'WI', 56: 'WY' };
  const ids = Object.keys(a.condados);
  const us: Unidade[] = ids.map((id) => { const l: number[] = a.condados[id]; return { id, reg: FIPS[id.slice(0, 2)] ?? id.slice(0, 2), el: l[0], nome: a.nomes[id] ?? id, esq: l[1], dir: l[2] }; });
  const n = a.cands.length;
  finalizar({
    pais: 'eua', nome: 'EUA', geo: { arq: '/geo/us/eua.json', obj: 'condados', linhas: 'estados' },
    regioes: ESTADOS_US, rotuloRegiao: ['estado', 'estados'],
    ref: 'EUA, 2024', unidade: ['condado', 'condados'], regra: 'unico', eleitoradoDe: '2024', temEleitorado: false,
    eleicoes: [{ slug: '2024', rotulo: '2024', cands: a.cands.map((c: { k: string; n: string; s: string; cor?: string }) => ({ n: c.n, s: c.s, cor: c.k === 'D' ? '#2a63c9' : c.k === 'R' ? '#d22d2d' : c.cor, lado: c.k === 'D' ? CE : c.k === 'R' ? DIR : 0 })),
      v: ids.map((id) => { const l: number[] = a.condados[id]; const cs = l.slice(1, 1 + n); return [l[0], l[0], ...cs, ...(cs.length < n ? new Array(n - cs.length).fill(0) : [])]; }) }],
  }, us);
}

// ---------------------------------------------------------------- Portugal (freguesias, legislativas 2025)
{
  const a = ler('pt/ar/2025.json');
  const n = a.partidos.length;
  const lados: Record<string, Lado> = { PS: CE, BE: ESQ, CDU: ESQ, L: CE, PAN: C, AD: CD, CH: DIR, IL: CD, ADN: DIR };
  const ids = Object.keys(a.freg);
  const tot = (l: number[]) => { const v = new Array<number>(n).fill(0); for (let i = 4; i < l.length; i += 2) v[l[i]] = l[i + 1]; return v; };
  const geo = JSON.parse(fs.readFileSync(`public/geo/pt/${a.caop}/portugal.json`, 'utf8'));
  const nomeGeo = new Map<string, string>(geo.objects.freguesias.geometries.map((g: { id: string; properties: { n: string } }) => [String(g.id), g.properties?.n ?? '']));
  const us: Unidade[] = ids.map((id) => {
    const l: number[] = a.freg[id]; const v = tot(l);
    let esq = 0, dir = 0; v.forEach((x, i) => { const s = lados[a.partidos[i].k] ?? 0; if (s < 0) esq += x * -s; if (s > 0) dir += x * s; });
    return { id, reg: id.slice(0, 2), el: l[0], nome: nomeGeo.get(id) ?? id, esq, dir };
  });
  const nacV = ids.reduce((acc, id) => { tot(a.freg[id]).forEach((x, i) => { acc[i] += x; }); return acc; }, new Array<number>(n).fill(0));
  const totV = nacV.reduce((s, x) => s + x, 0);
  const fica = nacV.map((x, i) => [x, i]).filter(([x]) => x >= 0.005 * totV).sort((x, y) => y[0] - x[0]).map(([, i]) => i);
  const cands: Cand[] = [...fica.map((i) => ({ n: a.partidos[i].s ?? a.partidos[i].k, s: a.partidos[i].n ?? a.partidos[i].k, ...(a.partidos[i].cor ? { cor: a.partidos[i].cor } : {}), lado: lados[a.partidos[i].k] ?? 0 })), { n: 'Outros', s: 'Outros partidos', cor: '#9e9e9e', lado: 0 }];
  const v = ids.map((id) => { const l = a.freg[id]; const t = tot(l); const val = t.reduce((s, x) => s + x, 0); const out = fica.map((i) => t[i]); return [l[1], val, ...out, val - out.reduce((s, x) => s + x, 0)]; });
  finalizar({
    pais: 'portugal', nome: 'Portugal', geo: { arq: `/geo/pt/${a.caop}/portugal.json`, obj: 'freguesias', linhas: 'circulos' },
    regioes: CIRCULOS_PT, rotuloRegiao: ['círculo', 'círculos'],
    ref: 'Portugal, legislativas de 2025', unidade: ['freguesia', 'freguesias'], regra: 'lista', eleitoradoDe: 'legislativas de 2025', temEleitorado: true,
    eleicoes: [{ slug: '2025', rotulo: 'Legislativas de 2025', cands, v }],
  }, us);
}

// ---------------------------------------------------------------- Brasil: só a inclinação por município (2º turno de 2022)
{
  const a = ler('2022/presidente/2/br.json');
  const iL = a.cands.findIndex((c: { partido: string }) => c.partido === 'PT'), iB = a.cands.findIndex((c: { partido: string }) => c.partido === 'PL');
  let L = 0, B = 0;
  for (const [id, r] of Object.entries(a.mun as Record<string, { c: number[] }>)) if (/^\d{7}$/.test(id)) { L += r.c[iL]; B += r.c[iB]; }
  const nac = B / (L + B);
  const incl: Record<string, number> = {};
  for (const [id, r] of Object.entries(a.mun as Record<string, { c: number[] }>)) {
    if (!/^\d{7}$/.test(id)) continue;
    const t = r.c[iL] + r.c[iB];
    incl[id] = t ? Math.round(Math.max(-0.5, Math.min(0.5, r.c[iB] / t - nac)) * 1000) / 1000 : 0;
  }
  fs.writeFileSync(`${OUT}/brasil.json`, JSON.stringify({ ref: 'Brasil, Presidente 2022 (2º turno)', incl }));
  console.log(`brasil: ${Object.keys(incl).length} municípios, direita na referência ${(nac * 100).toFixed(1)}%`);
}
