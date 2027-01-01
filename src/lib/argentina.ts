/**
 * Argentina: eleições presidenciais por departamento, 1922–2023 (ADR 0032).
 * Dados: atlas do 257arg (Juan Cruz Rodríguez Paolini; dados CC BY 4.0), montados por scripts/argentina/montar.py em
 * /data/ar/presidente/{eleicao}.json. Cada eleição usa as unidades da época (departamentos do censo mais próximo,
 * circunscrições da Capital, comunas desde 2011).
 * Malha: departamentos do geoBoundaries (IGN, 2020) agrupados nas unidades de cada eleição, em /geo/ar/{malha}.json
 * (eleições com a mesma divisão dividem o arquivo).
 */
import { corAnotada } from './coresAnotadas';
import { atribuirCores, corDaFaixa, NEUTRO, registrarCoresPais, type Faixas } from './cores';
import { buscar } from './dados';
import { toGeoJSON, type Topology } from './topojson';

export type TipoAR = 'presidente' | 'segundo' | 'paso';
export interface EleicaoAR {
  slug: string;
  ano: number;
  tipo: TipoAR;
  /** data por extenso */
  data: string;
  /** rótulo da aba (1º turno, 2º turno, PASO; 1973 teve duas eleições) */
  aba: string;
  periodo: string;
  /** tem o AMBA por circuito eleitoral e por radio censal (atlas do 257arg; ADR 0038) */
  amba?: boolean;
  /** circuitos no país todo, por província (DINE por mesa + desenhos de 2021; ADR 0041) */
  circ?: boolean;
  /** circuitos só destas províncias (mapa do acervo, 2003–2015; ADR 0132); sem = todas */
  circProvs?: string[];
}

export const ELEICOES_AR: EleicaoAR[] = [
  { slug: '2023', ano: 2023, tipo: 'presidente', data: '22/10/2023', aba: '1º turno', periodo: 'Desde 2003', amba: true, circ: true },
  { slug: '2023-2t', ano: 2023, tipo: 'segundo', data: '19/11/2023', aba: '2º turno', periodo: 'Desde 2003', amba: true, circ: true },
  { slug: '2023-paso', ano: 2023, tipo: 'paso', data: '13/08/2023', aba: 'PASO', periodo: 'Desde 2003', amba: true },
  { slug: '2019', ano: 2019, tipo: 'presidente', data: '27/10/2019', aba: '1º turno', periodo: 'Desde 2003', amba: true, circ: true },
  { slug: '2019-paso', ano: 2019, tipo: 'paso', data: '11/08/2019', aba: 'PASO', periodo: 'Desde 2003', circ: true },
  { slug: '2015', ano: 2015, tipo: 'presidente', data: '25/10/2015', aba: '1º turno', periodo: 'Desde 2003', amba: true, circ: true, circProvs: ['02', '06', '10', '18', '22', '26', '30', '38', '42', '50', '66', '70', '78', '82', '86', '90'] },
  { slug: '2015-2t', ano: 2015, tipo: 'segundo', data: '22/11/2015', aba: '2º turno', periodo: 'Desde 2003', amba: true, circ: true, circProvs: ['02', '06', '10', '14', '18', '22', '26', '30', '34', '38', '42', '46', '50', '54', '58', '62', '66', '70', '74', '78', '82', '86', '90', '94'] }, // + 8 províncias da planilha por radio (ADR 0149)
  { slug: '2015-paso', ano: 2015, tipo: 'paso', data: '09/08/2015', aba: 'PASO', periodo: 'Desde 2003' },
  { slug: '2011', ano: 2011, tipo: 'presidente', data: '23/10/2011', aba: '1º turno', periodo: 'Desde 2003', amba: true, circ: true, circProvs: ['02', '06', '10', '18', '22', '26', '30', '38', '42', '50', '66', '70', '78', '82', '86', '90'] },
  { slug: '2011-paso', ano: 2011, tipo: 'paso', data: '14/08/2011', aba: 'PASO', periodo: 'Desde 2003' },
  { slug: '2007', ano: 2007, tipo: 'presidente', data: '28/10/2007', aba: '1º turno', periodo: 'Desde 2003', amba: true, circ: true, circProvs: ['06', '10', '18', '22', '26', '30', '38', '42', '50', '66', '70', '78', '82', '86'] },
  { slug: '2003', ano: 2003, tipo: 'presidente', data: '27/04/2003', aba: '1º turno', periodo: 'Desde 2003', amba: true, circ: true, circProvs: ['06', '10', '18', '22', '30', '38', '42', '50', '62', '66', '70', '74', '78', '82', '86', '94'] },
  { slug: '1999', ano: 1999, tipo: 'presidente', data: '24/10/1999', aba: '1º turno', periodo: '1983–1999' },
  { slug: '1995', ano: 1995, tipo: 'presidente', data: '14/05/1995', aba: '1º turno', periodo: '1983–1999' },
  { slug: '1989', ano: 1989, tipo: 'presidente', data: '14/05/1989', aba: 'Presidente', periodo: '1983–1999' },
  { slug: '1983', ano: 1983, tipo: 'presidente', data: '30/10/1983', aba: 'Presidente', periodo: '1983–1999' },
  { slug: '1973-09', ano: 1973, tipo: 'presidente', data: '23/09/1973', aba: 'Setembro', periodo: '1916–1973' },
  { slug: '1973-03', ano: 1973, tipo: 'presidente', data: '11/03/1973', aba: 'Março', periodo: '1916–1973' },
  { slug: '1963', ano: 1963, tipo: 'presidente', data: '07/07/1963', aba: 'Presidente', periodo: '1916–1973' },
  { slug: '1958', ano: 1958, tipo: 'presidente', data: '23/02/1958', aba: 'Presidente', periodo: '1916–1973' },
  { slug: '1951', ano: 1951, tipo: 'presidente', data: '11/11/1951', aba: 'Presidente', periodo: '1916–1973' },
  { slug: '1946', ano: 1946, tipo: 'presidente', data: '24/02/1946', aba: 'Presidente', periodo: '1916–1973' },
  { slug: '1937', ano: 1937, tipo: 'presidente', data: '05/09/1937', aba: 'Presidente', periodo: '1916–1973' },
  { slug: '1931', ano: 1931, tipo: 'presidente', data: '08/11/1931', aba: 'Presidente', periodo: '1916–1973' },
  { slug: '1928', ano: 1928, tipo: 'presidente', data: '01/04/1928', aba: 'Presidente', periodo: '1916–1973' },
  { slug: '1922', ano: 1922, tipo: 'presidente', data: '02/04/1922', aba: 'Presidente', periodo: '1916–1973' },
  { slug: '1916', ano: 1916, tipo: 'presidente', data: '02/04/1916', aba: 'Presidente', periodo: '1916–1973' },
];
export const ELEICAO_AR_PADRAO = ELEICOES_AR[0].slug;
export const eleicaoAR = (slug: string) => ELEICOES_AR.find((e) => e.slug === slug) ?? null;
/** outras eleições do mesmo ano (abas: 1º turno, 2º turno, PASO) */
export const irmasAR = (slug: string) => {
  const e = eleicaoAR(slug);
  return e ? ELEICOES_AR.filter((x) => x.ano === e.ano).sort((a, b) => a.data.split('/').reverse().join('').localeCompare(b.data.split('/').reverse().join(''))) : [];
};

/** províncias (códigos do INDEC): [nome, slug] */
export const PROVINCIAS_AR: Record<string, [string, string]> = {
  '02': ['Cidade de Buenos Aires', 'capital-federal'], '06': ['Buenos Aires', 'buenos-aires'], '10': ['Catamarca', 'catamarca'],
  '14': ['Córdoba', 'cordoba'], '18': ['Corrientes', 'corrientes'], '22': ['Chaco', 'chaco'], '26': ['Chubut', 'chubut'],
  '30': ['Entre Ríos', 'entre-rios'], '34': ['Formosa', 'formosa'], '38': ['Jujuy', 'jujuy'], '42': ['La Pampa', 'la-pampa'],
  '46': ['La Rioja', 'la-rioja'], '50': ['Mendoza', 'mendoza'], '54': ['Misiones', 'misiones'], '58': ['Neuquén', 'neuquen'],
  '62': ['Río Negro', 'rio-negro'], '66': ['Salta', 'salta'], '70': ['San Juan', 'san-juan'], '74': ['San Luis', 'san-luis'],
  '78': ['Santa Cruz', 'santa-cruz'], '82': ['Santa Fe', 'santa-fe'], '86': ['Santiago del Estero', 'santiago-del-estero'],
  '90': ['Tucumán', 'tucuman'], '94': ['Tierra del Fuego', 'tierra-del-fuego'],
};
export const provinciaARPorSlug = (slug: string) => Object.entries(PROVINCIAS_AR).find(([, p]) => p[1] === slug)?.[0] ?? null;
export const nomeProvinciaAR = (cod: string) => PROVINCIAS_AR[cod]?.[0] ?? cod;
export type OndeAR = { tipo: 'ar' } | { tipo: 'prov'; cod: string };

export interface CandidatoAR { k: string; n: string; s: string; cor?: string; ag?: string }
export interface TotalAR { censo: number; votantes: number; blancos: number; nulos: number; /** candidatos e, no fim, outros */ v: number[] }
export interface ArquivoAR {
  eleicao: string;
  tipo: TipoAR;
  data: string;
  malha: string;
  fonte: string;
  nota: string;
  cands: CandidatoAR[];
  /** PASO: as agrupações (frentes) das listas */
  agrup?: { k: string; n: string; cor: string }[];
  nac: TotalAR;
  prov: Record<string, TotalAR>;
  /** [eleitores, votantes, brancos, nulos, i, votos, i, votos, ...] (i = nº de candidatos: outros) */
  uni: Record<string, number[]>;
  nomes: Record<string, string>;
}

export const buscarArquivoAR = (slug: string) => buscar<ArquivoAR>(`/data/ar/presidente/${slug}.json`);

/** AMBA (Capital + 40 partidos) por circuito eleitoral (resultado oficial somado) e por radio censal (estimativa do
 * 257arg), em /data/ar/amba/{eleicao}.json e /geo/ar/amba-{eleicao}.json (scripts/argentina/amba.py; ADR 0038) */
export interface ArquivoAMBA {
  censo: number;
  fonte: string;
  /** ids: r{n} radios, c{n} circuitos; linhas como em ArquivoAR.uni */
  uni: Record<string, number[]>;
  nomes: Record<string, string>;
  /** partido (ou Capital) de cada unidade */
  p: Record<string, string>;
}
export const buscarAMBA = (slug: string) => buscar<ArquivoAMBA>(`/data/ar/amba/${slug}.json`);
export interface MalhaAMBA { radios: GeoJSON.FeatureCollection; circuitos: GeoJSON.FeatureCollection; partidos: GeoJSON.FeatureCollection; bbox: [number, number, number, number] }
const malhasAMBA = new Map<string, Promise<MalhaAMBA>>();
export function buscarMalhaAMBA(slug: string): Promise<MalhaAMBA> {
  let p = malhasAMBA.get(slug);
  if (!p) {
    p = buscar<Topology>(`/geo/ar/amba-${slug}.json`).then((t) => ({
      radios: toGeoJSON(t, 'radios'),
      circuitos: t.objects.circuitos ? toGeoJSON(t, 'circuitos') : { type: 'FeatureCollection', features: [] },
      partidos: toGeoJSON(t, 'partidos'), bbox: t.bbox,
    }));
    p.catch(() => malhasAMBA.delete(slug));
    malhasAMBA.set(slug, p);
  }
  return p;
}

/** circuitos de uma província (ADR 0041): mesmas linhas de ArquivoAMBA, ids {província}{circuito} */
export const buscarCirc = (slug: string, prov: string) => buscar<ArquivoAMBA>(`/data/ar/circ/${slug}/${prov}.json`);
const malhasCirc = new Map<string, Promise<{ circuitos: GeoJSON.FeatureCollection; bbox: [number, number, number, number] }>>();
export function buscarMalhaCirc(prov: string) {
  let p = malhasCirc.get(prov);
  if (!p) {
    // ?d: o desenho ganhou o departamento de cada circuito (ADR 0148); sem isso o navegador usava a cópia antiga
    p = buscar<Topology>(`/geo/ar/circ/${prov}.json?d`).then((t) => ({ circuitos: toGeoJSON(t, 'circuitos'), bbox: t.bbox }));
    p.catch(() => malhasCirc.delete(prov));
    malhasCirc.set(prov, p);
  }
  return p;
}

export interface MalhaAR {
  departamentos: GeoJSON.FeatureCollection;
  provincias: GeoJSON.FeatureCollection;
  bbox: [number, number, number, number];
}
const malhas = new Map<string, Promise<MalhaAR>>();
export function buscarMalhaAR(arquivo: string): Promise<MalhaAR> {
  let p = malhas.get(arquivo);
  if (!p) {
    p = buscar<Topology>(`/geo/ar/${arquivo}.json`).then((t) => ({
      departamentos: toGeoJSON(t, 'departamentos'), provincias: toGeoJSON(t, 'provincias'), bbox: t.bbox,
    }));
    p.catch(() => malhas.delete(arquivo));
    malhas.set(arquivo, p);
  }
  return p;
}

export function totalUni(lin: number[], n: number): TotalAR {
  const v = new Array<number>(n + 1).fill(0);
  for (let i = 4; i < lin.length; i += 2) v[lin[i]] = lin[i + 1];
  return { censo: lin[0], votantes: lin[1], blancos: lin[2], nulos: lin[3], v };
}

export function somarAR(ts: TotalAR[], n: number): TotalAR {
  const r: TotalAR = { censo: 0, votantes: 0, blancos: 0, nulos: 0, v: new Array<number>(n + 1).fill(0) };
  for (const t of ts) {
    r.censo += t.censo || 0; r.votantes += t.votantes || 0; r.blancos += t.blancos || 0; r.nulos += t.nulos || 0;
    t.v.forEach((x, i) => { r.v[i] += x; });
  }
  return r;
}

/** PASO por agrupação: as listas internas de cada frente somadas */
export function porAgrupacao(a: ArquivoAR): ArquivoAR {
  if (!a.agrup) return a;
  const n = a.cands.length;
  const idx = new Map(a.agrup.map((g, i) => [g.k, i]));
  const de = a.cands.map((c) => idx.get(c.ag!)!);
  const m = a.agrup.length;
  const conv = (v: number[]) => { const r = new Array<number>(m + 1).fill(0); v.forEach((x, i) => { r[i === n ? m : de[i]] += x; }); return r; };
  const ct = (t: TotalAR): TotalAR => ({ ...t, v: conv(t.v) });
  const uni: Record<string, number[]> = {};
  for (const [k, lin] of Object.entries(a.uni)) {
    const t = ct(totalUni(lin, n));
    uni[k] = [t.censo, t.votantes, t.blancos, t.nulos, ...t.v.flatMap((x, i) => (x ? [i, x] : []))];
  }
  const ordem = a.agrup.map((_, i) => i).sort((x, y) => conv(a.nac.v)[y] - conv(a.nac.v)[x]);
  const novo = new Map(ordem.map((o, i) => [o, i]));
  novo.set(m, m);
  const reord = (v: number[]) => [...ordem.map((o) => v[o]), v[m]];
  const nac = ct(a.nac);
  return {
    ...a,
    cands: ordem.map((o) => {
      const g = a.agrup![o];
      const listas = a.cands.filter((c) => c.ag === g.k).map((c) => c.n);
      return { k: g.k, n: g.n, s: listas.length > 1 ? `${listas.length} listas: ${listas.join(', ')}` : listas[0] ?? '', cor: g.cor };
    }),
    nac: { ...nac, v: reord(nac.v) },
    prov: Object.fromEntries(Object.entries(a.prov).map(([k, t]) => { const x = ct(t); return [k, { ...x, v: reord(x.v) }]; })),
    uni: Object.fromEntries(Object.entries(uni).map(([k, lin]) => [k, [...lin.slice(0, 4), ...lin.slice(4).flatMap((x, i, arr) => (i % 2 ? [] : [novo.get(x)!, arr[i + 1]]))]])),
  };
}

const CINZA_ATLAS = '#717274';
const misturar = (hex: string, alvo: number, t: number) => {
  const c = hex.replace('#', '');
  const ch = [0, 2, 4].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - t) + alvo * t));
  return `#${ch.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
};
/** cores fixas das grandes frentes (pedido do Matheus), por cima das do atlas */
export function corFrenteAR(eleicao: string, texto: string): string | null {
  if (eleicao === '1946' && /Laborismo/i.test(texto)) return '#002270';
  if (/La Libertad Avanza/i.test(texto)) return '#6c4c99';
  if (/Cambiemos|Juntos por el Cambio|\bJxC\b|\bPRO\b|Propuesta Republicana/i.test(texto)) return '#FFD700';
  if (/Uni[oó]n por la Patria|Frente de Todos|Frente para la Victoria|Concertaci[oó]n Justicialista|Partido Justicialista|\bPJ\b|FREJUPO/i.test(texto)
    || (eleicao.startsWith('1973') && /FREJULI/.test(texto))) return '#5baee0';
  return null;
}

/** cores do atlas (as das frentes); listas da mesma frente na PASO: a 1ª com a cor da frente, as outras mais escuras/claras */
// peronismo (ADR 0148): a chapa do PJ (ou apoiada por ele) de cada eleição com a cor do Scioli em 2015; 2003 fica como
// está (Menem e Kirchner disputaram o peronismo entre si)
const COR_PJ = '#50ade6';
const PJ: Record<string, string> = { 1946: 'PER', 1951: 'PP', '1973-03': 'FJL', '1973-09': 'FJL', 1983: 'PJ', 1989: 'MEN', 1995: 'MEN', 1999: 'DUH', 2007: 'FPV', 2011: 'FPV', 2015: 'FPV', '2015-2t': 'FPV', 2019: 'FDT', 2023: 'UP', '2023-2t': 'UP' };
const PJ_PASO = /^(Frente para la Victoria|Frente de Todos|Unión por la Patria)$/;
export function coresAR(a: ArquivoAR, daltonico: boolean): Faixas[] {
  const vistos = new Map<string, number>();
  const bases: Record<string, string | string[]> = {};
  const chaves = a.cands.map((c) => {
    const k = `AR${a.eleicao}-${c.k}`;
    const g = a.agrup?.find((x) => x.k === c.ag);
    const pj = PJ[a.eleicao] === c.k || (!!c.ag && PJ_PASO.test(g?.n ?? ''));
    const cor = (pj ? COR_PJ : null) ?? corAnotada('Argentina', c.ag ? g?.n : c.s, a.eleicao) ?? corFrenteAR(a.eleicao, `${c.s} | ${g?.n ?? ''} | ${c.ag ? '' : c.n}`) ?? c.cor ?? g?.cor;
    if (cor && cor.toLowerCase() !== CINZA_ATLAS) {
      const grupo = c.ag ?? c.k;
      const j = vistos.get(grupo) ?? 0;
      vistos.set(grupo, j + 1);
      const principal = j === 0 ? cor : misturar(cor, j % 2 ? 0 : 255, 0.35);
      bases[k] = [principal, misturar(cor, 0, 0.5), misturar(cor, 255, 0.45)];
    }
    return k;
  });
  registrarCoresPais('', bases);
  return atribuirCores(chaves, daltonico);
}

export interface LinhaAR { i: number; cand: CandidatoAR | null; votos: number; pct: number; faixas: Faixas }
/** linhas do painel; percentual sobre os votos positivos (candidatos, sem brancos), como na Argentina */
export function linhasAR(a: ArquivoAR, cores: Faixas[], t: TotalAR): LinhaAR[] {
  const n = a.cands.length;
  const pos = t.v.reduce((x, y) => x + y, 0);
  const ls: LinhaAR[] = a.cands.map((c, i) => ({ i, cand: c, votos: t.v[i] ?? 0, pct: pos ? (t.v[i] ?? 0) / pos : 0, faixas: cores[i] }))
    .filter((l) => l.votos > 0)
    .sort((x, y) => y.votos - x.votos);
  if (t.v[n]) ls.push({ i: n, cand: null, votos: t.v[n], pct: pos ? t.v[n] / pos : 0, faixas: { ...NEUTRO } });
  return ls;
}

/** cor da área: o vencedor no tom do % dele, ou o degradê do candidato em foco (só onde venceu, se pedido) */
export function corDaAreaAR(t: TotalAR | null, cores: Faixas[], foco: number | null, soVitorias: boolean): string | null {
  if (!t) return null;
  const n = cores.length;
  const pos = t.v.reduce((a, b) => a + b, 0);
  if (!pos) return NEUTRO['10'];
  let max = -1, iv = -1;
  for (let i = 0; i < n; i++) if ((t.v[i] ?? 0) > max) { max = t.v[i] ?? 0; iv = i; }
  if (foco !== null) {
    const x = t.v[foco] ?? 0;
    if (soVitorias && !(x > 0 && x >= max)) return NEUTRO['30'];
    return x > 0 ? corDaFaixa(cores[foco], x / pos) : NEUTRO['10'];
  }
  return iv >= 0 && max > 0 ? corDaFaixa(cores[iv], max / pos) : NEUTRO['10'];
}
