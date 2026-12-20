/**
 * México: eleição presidencial 1994–2024 por estado, município e seção eleitoral (ADR 0035).
 * Dados: cómputos distritales do INE (antes IFE) por casilla, reunidos em emagar/elecRetrns (Eric Magar, ITAM) e somados
 * por scripts/mexico/montar.py em /data/mx/presidente/{ano}.json (estados e municípios) e /data/mx/secoes/{EE}.json.
 * Malha: cartografia eleitoral do IFE de 2006 (seções e municípios), reunida em emagar/mxDistritos, em /geo/mx/mexico.json
 * (municípios e estados) e /geo/mx/{EE}.json (seções e municípios de um estado).
 */
import { corAnotada } from './coresAnotadas';
import { atribuirCores, corDaFaixa, NEUTRO, registrarCoresPais, type Faixas } from './cores';
import { buscar } from './dados';
import { toGeoJSON, type Topology } from './topojson';

/** 1994–2024 até a seção (INE/IFE); 1920–1988 só por estado, da Wikipedia (ADR 0040) */
export const ANOS_MX = [2024, 2018, 2012, 2006, 2000, 1994, 1988, 1982, 1976, 1970, 1964, 1920] as const;
export const ANO_MX_PADRAO = 2024;
export const DATAS_MX: Record<number, string> = {
  1920: '05/09/1920', 1964: '05/07/1964', 1970: '05/07/1970', 1976: '04/07/1976', 1982: '04/07/1982', 1988: '06/07/1988',
  1994: '21/08/1994', 2000: '02/07/2000', 2006: '02/07/2006', 2012: '01/07/2012', 2018: '01/07/2018', 2024: '02/06/2024',
};

export const ESTADOS_MX: Record<string, [string, string]> = {
  '01': ['Aguascalientes', 'aguascalientes'], '02': ['Baja California', 'baja-california'], '03': ['Baja California Sur', 'baja-california-sur'],
  '04': ['Campeche', 'campeche'], '05': ['Coahuila', 'coahuila'], '06': ['Colima', 'colima'], '07': ['Chiapas', 'chiapas'],
  '08': ['Chihuahua', 'chihuahua'], '09': ['Cidade do México', 'cdmx'], 10: ['Durango', 'durango'], 11: ['Guanajuato', 'guanajuato'],
  12: ['Guerrero', 'guerrero'], 13: ['Hidalgo', 'hidalgo'], 14: ['Jalisco', 'jalisco'], 15: ['Estado de México', 'edomex'],
  16: ['Michoacán', 'michoacan'], 17: ['Morelos', 'morelos'], 18: ['Nayarit', 'nayarit'], 19: ['Nuevo León', 'nuevo-leon'],
  20: ['Oaxaca', 'oaxaca'], 21: ['Puebla', 'puebla'], 22: ['Querétaro', 'queretaro'], 23: ['Quintana Roo', 'quintana-roo'],
  24: ['San Luis Potosí', 'san-luis-potosi'], 25: ['Sinaloa', 'sinaloa'], 26: ['Sonora', 'sonora'], 27: ['Tabasco', 'tabasco'],
  28: ['Tamaulipas', 'tamaulipas'], 29: ['Tlaxcala', 'tlaxcala'], 30: ['Veracruz', 'veracruz'], 31: ['Yucatán', 'yucatan'],
  32: ['Zacatecas', 'zacatecas'],
};
export const estadoMXPorSlug = (slug: string) => Object.entries(ESTADOS_MX).find(([, e]) => e[1] === slug)?.[0] ?? null;
export const nomeEstadoMX = (c: string) => ESTADOS_MX[c]?.[0] ?? c;

export interface CandidatoMX { k: string; n: string; s: string; cor?: string }
/** [lista nominal, votos totais, nulos, candidatos não registrados, votos de cada candidato...] (lista 0: sem dado) */
export type LinhaMX = number[];
export interface ArquivoMX {
  ano: number;
  data: string;
  cands: CandidatoMX[];
  nac: LinhaMX;
  estados: Record<string, LinhaMX>;
  mun: Record<string, LinhaMX>;
  nomes: Record<string, string>;
}
export interface SecoesMX { anos: number[]; ids: number[]; v: Record<string, LinhaMX[]> }

export const buscarArquivoMX = (ano: number) => buscar<ArquivoMX>(`/data/mx/presidente/${ano}.json`);
export const buscarSecoesMX = (ee: string) => buscar<SecoesMX>(`/data/mx/secoes/${ee}.json`);

const malhas = new Map<string, Promise<Topology>>();
const topoDe = (arq: string) => {
  let p = malhas.get(arq);
  if (!p) {
    p = buscar<Topology>(`/geo/mx/${arq}.json`);
    p.catch(() => malhas.delete(arq));
    malhas.set(arq, p);
  }
  return p;
};
export const buscarMalhaPaisMX = () => topoDe('mexico').then((t) => ({
  municipios: toGeoJSON(t, 'municipios'), estados: toGeoJSON(t, 'estados'), bbox: t.bbox as [number, number, number, number],
}));
export const buscarMalhaEstadoMX = (ee: string) => topoDe(ee).then((t) => ({
  secoes: toGeoJSON(t, 'secoes'), municipios: toGeoJSON(t, 'municipios'), bbox: t.bbox as [number, number, number, number],
}));

export const somarMX = (ls: LinhaMX[], n: number): LinhaMX => {
  const r = new Array<number>(4 + n).fill(0);
  for (const l of ls) l.forEach((x, i) => { r[i] += x || 0; });
  return r;
};

export function coresMX(a: ArquivoMX, daltonico: boolean): Faixas[] {
  const bases: Record<string, string> = {};
  const chaves = a.cands.map((c) => {
    const k = `MX${a.ano}-${c.k}`;
    const anot = corAnotada('México', c.s || c.k, String(a.ano));
    if (anot) bases[k] = anot;
    else if (c.cor) bases[k] = c.cor;
    return k;
  });
  registrarCoresPais('', bases);
  return atribuirCores(chaves, daltonico);
}

/** % sobre a votação total (com nulos), como nos cómputos do INE */
export function corDaAreaMX(l: LinhaMX | null, cores: Faixas[], foco: number | null, soVitorias: boolean): string | null {
  if (!l) return null;
  const t = l[1];
  if (!t) return NEUTRO['10'];
  let max = 0, iv = -1;
  for (let i = 4; i < l.length; i++) if (l[i] > max) { max = l[i]; iv = i - 4; }
  if (foco !== null) {
    const x = l[4 + foco] ?? 0;
    if (soVitorias && !(x > 0 && x >= max)) return NEUTRO['30'];
    return x > 0 ? corDaFaixa(cores[foco], x / t) : NEUTRO['10'];
  }
  return iv >= 0 ? corDaFaixa(cores[iv], max / t) : NEUTRO['10'];
}
export const vencedorMX = (l: LinhaMX) => {
  let max = 0, iv = -1;
  for (let i = 4; i < l.length; i++) if (l[i] > max) { max = l[i]; iv = i - 4; }
  return iv;
};
