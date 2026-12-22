/**
 * Portugal: eleições presidenciais (1976–2026) e legislativas (Assembleia da República, 1975–2025) por círculo,
 * concelho e freguesia (ADR 0034).
 * Dados: resultados da SGMAI (Secretaria-Geral do Ministério da Administração Interna), montados por
 * scripts/portugal/montar.py em /data/pt/{pr|ar}/{eleicao}.json, todos na divisão atual (CAOP).
 * Malha: CAOP da Direção-Geral do Território (2024; 2024_1 para 2026, com as freguesias desagregadas em 2025), em
 * /geo/pt/{caop}/portugal.json (o país, com Madeira e Açores aproximados do continente) e /geo/pt/{caop}/{círculo}.json.
 */
import { corAnotada } from './coresAnotadas';
import { atribuirCores, corDaFaixa, NEUTRO, registrarCoresPais, type Faixas } from './cores';
import { buscar } from './dados';
import { toGeoJSON, type Topology } from './topojson';

export type TipoPT = 'pr' | 'ar';
export interface EleicaoPT {
  /** na rota: presidenciais-2026, presidenciais-2026-2v, legislativas-2025 */
  slug: string;
  tipo: TipoPT;
  /** nome do arquivo de dados */
  arq: string;
  ano: number;
  data: string;
  caop: '2024' | '2024_1';
  /** aba entre as eleições do mesmo ano: 1ª volta / 2ª volta */
  aba?: string;
}

const pr = (arq: string, data: string, caop: '2024' | '2024_1' = '2024', aba?: string): EleicaoPT =>
  ({ slug: `presidenciais-${arq}`, tipo: 'pr', arq, ano: Number(arq.slice(0, 4)), data, caop, aba });
const ar = (arq: string, data: string): EleicaoPT =>
  ({ slug: `legislativas-${arq}`, tipo: 'ar', arq, ano: Number(arq), data, caop: '2024' });

export const ELEICOES_PT: EleicaoPT[] = [
  pr('2026', '18/01/2026', '2024_1', '1ª volta'), pr('2026-2v', '08/02/2026', '2024_1', '2ª volta'), pr('2021', '24/01/2021'),
  pr('2016', '24/01/2016'), pr('2011', '23/01/2011'), pr('2006', '22/01/2006'), pr('2001', '14/01/2001'), pr('1996', '14/01/1996'),
  pr('1991', '13/01/1991'), pr('1986', '26/01/1986', '2024', '1ª volta'), pr('1986-2v', '16/02/1986', '2024', '2ª volta'),
  pr('1980', '07/12/1980'), pr('1976', '27/06/1976'),
  ar('2025', '18/05/2025'), ar('2024', '10/03/2024'), ar('2022', '30/01/2022'), ar('2019', '06/10/2019'), ar('2015', '04/10/2015'),
  ar('2011', '05/06/2011'), ar('2009', '27/09/2009'), ar('2005', '20/02/2005'), ar('2002', '17/03/2002'), ar('1999', '10/10/1999'),
  ar('1995', '01/10/1995'), ar('1991', '06/10/1991'), ar('1987', '19/07/1987'), ar('1985', '06/10/1985'), ar('1983', '25/04/1983'),
  ar('1980', '05/10/1980'), ar('1979', '02/12/1979'), ar('1976', '25/04/1976'), ar('1975', '25/04/1975'),
];
export const ELEICAO_PT_PADRAO = 'legislativas-2025';
export const eleicaoPT = (slug: string) => ELEICOES_PT.find((e) => e.slug === slug) ?? null;
export const irmasPT = (e: EleicaoPT) => ELEICOES_PT.filter((x) => x.tipo === e.tipo && x.ano === e.ano);
export const nomeTipoPT = (e: EleicaoPT) => (e.tipo === 'pr' ? 'Presidente da República' : e.ano === 1975 ? 'Assembleia Constituinte' : 'Assembleia da República');

/** círculos eleitorais (distritos e regiões autónomas); 60: emigração (Europa e Fora da Europa) */
export const CIRCULOS_PT: Record<string, string> = {
  '01': 'Aveiro', '02': 'Beja', '03': 'Braga', '04': 'Bragança', '05': 'Castelo Branco', '06': 'Coimbra', '07': 'Évora', '08': 'Faro',
  '09': 'Guarda', 10: 'Leiria', 11: 'Lisboa', 12: 'Portalegre', 13: 'Porto', 14: 'Santarém', 15: 'Setúbal', 16: 'Viana do Castelo',
  17: 'Vila Real', 18: 'Viseu', 30: 'Madeira', 40: 'Açores',
};
export const NOME_EMIGRACAO = 'Emigração (Europa e Fora da Europa)';
export const circuloDe = (id: string) => {
  const d = Number(id.slice(0, 2));
  return d >= 41 && d <= 49 ? '40' : d >= 31 && d <= 39 ? '30' : id.slice(0, 2);
};

export interface PartidoPT { k: string; s: string; n: string; cor?: string; inclui?: string[] }
export interface TotalPT { ins: number; vot: number; bra: number; nul: number; v: number[]; m?: number[] }
export interface ArquivoPT {
  eleicao: string;
  tipo: TipoPT;
  data: string;
  caop: string;
  partidos: PartidoPT[];
  nac: TotalPT & { com_estrangeiro?: boolean };
  /** só o território nacional (sem a emigração) */
  terr: { ins: number; vot: number };
  circ: Record<string, TotalPT>;
  /** [inscritos, votantes, brancos, nulos, i, votos, i, votos, ...] */
  conc: Record<string, number[]>;
  freg: Record<string, number[]>;
  /** freguesias criadas depois desta eleição → a vizinha de onde saiu a área (ADR 0070) */
  herda?: Record<string, string>;
}

export const buscarArquivoPT = (e: EleicaoPT) => buscar<ArquivoPT>(`/data/pt/${e.tipo}/${e.arq}.json`);

export interface MalhaPaisPT {
  freguesias: GeoJSON.FeatureCollection; concelhos: GeoJSON.FeatureCollection; circulos: GeoJSON.FeatureCollection;
  bbox: [number, number, number, number];
}
export interface MalhaCirculoPT { freguesias: GeoJSON.FeatureCollection; concelhos: GeoJSON.FeatureCollection; bbox: [number, number, number, number] }
const malhas = new Map<string, Promise<Topology>>();
const topoDe = (arq: string) => {
  let p = malhas.get(arq);
  if (!p) {
    p = buscar<Topology>(`/geo/pt/${arq}.json`);
    p.catch(() => malhas.delete(arq));
    malhas.set(arq, p);
  }
  return p;
};
export const buscarMalhaPaisPT = (caop: string): Promise<MalhaPaisPT> => topoDe(`${caop}/portugal`).then((t) => ({
  freguesias: toGeoJSON(t, 'freguesias'), concelhos: toGeoJSON(t, 'concelhos'), circulos: toGeoJSON(t, 'circulos'), bbox: t.bbox,
}));
export const buscarMalhaCirculoPT = (caop: string, c: string): Promise<MalhaCirculoPT> => topoDe(`${caop}/${c}`).then((t) => ({
  freguesias: toGeoJSON(t, 'freguesias'), concelhos: toGeoJSON(t, 'concelhos'), bbox: t.bbox,
}));

export function totalCompacto(lin: number[], n: number): TotalPT {
  const v = new Array<number>(n).fill(0);
  for (let i = 4; i < lin.length; i += 2) v[lin[i]] = lin[i + 1];
  return { ins: lin[0], vot: lin[1], bra: lin[2], nul: lin[3], v };
}
export function somarPT(ts: TotalPT[], n: number): TotalPT {
  const r: TotalPT = { ins: 0, vot: 0, bra: 0, nul: 0, v: new Array<number>(n).fill(0) };
  let comM = false;
  const m = new Array<number>(n).fill(0);
  for (const t of ts) {
    r.ins += t.ins; r.vot += t.vot; r.bra += t.bra; r.nul += t.nul;
    t.v.forEach((x, i) => { r.v[i] += x; });
    if (t.m) { comM = true; t.m.forEach((x, i) => { m[i] += x; }); }
  }
  if (comM) r.m = m;
  return r;
}

/** cores: partidos com a mesma chave em todas as legislativas; candidatos pela cor da área política */
export function coresPT(a: ArquivoPT, daltonico: boolean): Faixas[] {
  const bases: Record<string, string> = {};
  const chaves = a.partidos.map((p) => {
    const k = a.tipo === 'ar' ? `PT-${p.k}` : `PTPR-${p.k}`;
    const anot = corAnotada('Portugal', p.s || p.k, a.eleicao);
    if (anot) bases[k] = anot;
    else if (p.cor) bases[k] = p.cor;
    return k;
  });
  registrarCoresPais('', bases);
  return atribuirCores(chaves, daltonico);
}

/** % sobre os votantes (com brancos e nulos), como nos resultados oficiais portugueses */
export function corDaAreaPT(t: TotalPT | null, cores: Faixas[], foco: number | null, soVitorias: boolean): string | null {
  if (!t) return null;
  if (!t.vot) return NEUTRO['10'];
  let max = 0, iv = -1;
  t.v.forEach((x, i) => { if (x > max) { max = x; iv = i; } });
  if (foco !== null) {
    const x = t.v[foco] ?? 0;
    if (soVitorias && !(x > 0 && x >= max)) return NEUTRO['30'];
    return x > 0 ? corDaFaixa(cores[foco], x / t.vot) : NEUTRO['10'];
  }
  return iv >= 0 ? corDaFaixa(cores[iv], max / t.vot) : NEUTRO['10'];
}
