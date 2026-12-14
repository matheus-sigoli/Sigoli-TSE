/**
 * Estados Unidos: eleição presidencial 2008–2024 por estado, condado e distrito de votação (ADR 0033).
 * Dados: Dave's Redistricting (dra2020/vtd_data), a partir do VEST (Universidade da Flórida, CC BY 4.0), montados por
 * scripts/eua/montar.mjs em /data/us/presidente/{ano}.json (estados e condados) e /data/us/vtd/{UF}.json (distritos).
 * Malha: /geo/us/eua.json (condados e estados em Albers, Alasca e Havaí deslocados) e /geo/us/{UF}.json (distritos).
 */
import { atribuirCores, corDaFaixa, NEUTRO, registrarCoresPais, type Faixas } from './cores';
import { buscar } from './dados';
import { toGeoJSON, type Topology } from './topojson';

/** 2008–2024: estados, condados e distritos (DRA/VEST); 1824–2004: estados e condados da Wikipedia (ADR 0039) */
export const ANOS_US: number[] = Array.from({ length: (2024 - 1824) / 4 + 1 }, (_, i) => 2024 - 4 * i);
export const ANO_US_PADRAO = 2024;
const pad = (n: number) => String(n).padStart(2, '0');
/** dia da eleição: desde 1848, a terça-feira depois da primeira segunda de novembro; antes, cada estado votava num dia */
export function dataUS(ano: number): string {
  if (ano < 1848) return `outono de ${ano}`;
  const d1 = new Date(Date.UTC(ano, 10, 1)).getUTCDay(); // dia da semana de 1º de novembro
  const segunda = 1 + ((8 - d1) % 7);
  return `${pad(segunda + 1)}/11/${ano}`;
}
export const DATAS_US: Record<number, string> = Object.fromEntries(ANOS_US.map((a) => [a, dataUS(a)]));
/** votação do colégio eleitoral quando difere dos delegados conquistados (delegados "infiéis") */
export const NOTA_COLEGIO: Record<number, string> = {
  2016: 'No colégio eleitoral, 7 delegados votaram em outros nomes: o resultado oficial foi Trump 304 × Clinton 227.',
};

export const ESTADOS_US: Record<string, string> = {
  AL: 'Alabama', AK: 'Alasca', AZ: 'Arizona', AR: 'Arkansas', CA: 'Califórnia', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware',
  DC: 'Distrito de Colúmbia', FL: 'Flórida', GA: 'Geórgia', HI: 'Havaí', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Luisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota',
  MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'Nova Hampshire', NJ: 'Nova Jersey',
  NM: 'Novo México', NY: 'Nova York', NC: 'Carolina do Norte', ND: 'Dakota do Norte', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon',
  PA: 'Pensilvânia', RI: 'Rhode Island', SC: 'Carolina do Sul', SD: 'Dakota do Sul', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
  VT: 'Vermont', VA: 'Virgínia', WA: 'Washington', WV: 'Virgínia Ocidental', WI: 'Wisconsin', WY: 'Wyoming',
};
const FIPS_UF: Record<string, string> = {
  '01': 'AL', '02': 'AK', '04': 'AZ', '05': 'AR', '06': 'CA', '08': 'CO', '09': 'CT', '10': 'DE', '11': 'DC', '12': 'FL', '13': 'GA',
  '15': 'HI', '16': 'ID', '17': 'IL', '18': 'IN', '19': 'IA', '20': 'KS', '21': 'KY', '22': 'LA', '23': 'ME', '24': 'MD', '25': 'MA',
  '26': 'MI', '27': 'MN', '28': 'MS', '29': 'MO', '30': 'MT', '31': 'NE', '32': 'NV', '33': 'NH', '34': 'NJ', '35': 'NM', '36': 'NY',
  '37': 'NC', '38': 'ND', '39': 'OH', '40': 'OK', '41': 'OR', '42': 'PA', '44': 'RI', '45': 'SC', '46': 'SD', '47': 'TN', '48': 'TX',
  '49': 'UT', '50': 'VT', '51': 'VA', '53': 'WA', '54': 'WV', '55': 'WI', '56': 'WY',
};
export const ufDoFips = (id: string) => FIPS_UF[id.slice(0, 2)] ?? '';

export interface CandidatoUS { k: string; n: string; s: string; cor?: string }
/** [total, votos de cada candidato na ordem de cands] (outros = total − soma); 2008–2024: [total, D, R] */
export type VotosUS = number[];
export interface ArquivoUS {
  ano: number;
  cands: CandidatoUS[];
  nac: VotosUS;
  deleg: Record<string, number>;
  /** [total, votos de cada candidato..., delegados de cada candidato...] */
  estados: Record<string, number[]>;
  condados: Record<string, VotosUS>;
  nomes: Record<string, string>;
  /** de onde vêm os números do estado: dra (distritos), tonmcg (condados, só 2008/2012), oficial, wiki (condados da
   * Wikipedia) ou wiki-estado (só o total do estado) */
  fontes: Record<string, string>;
  /** 1824–2004: condados da tabela que não acharam par entre os de hoje (extintos ou renomeados) */
  faltam?: Record<string, string[]>;
}
export interface DistritosUS { anos: number[]; ids: string[]; nomes: string[]; v: Record<string, VotosUS[]> }

export const buscarArquivoUS = (ano: number) => buscar<ArquivoUS>(`/data/us/presidente/${ano}.json`);
export const buscarDistritosUS = (uf: string) => buscar<DistritosUS>(`/data/us/vtd/${uf}.json`);

export interface MalhaUS { areas: GeoJSON.FeatureCollection; linhas: GeoJSON.FeatureCollection; bbox: [number, number, number, number] }
const malhas = new Map<string, Promise<{ topo: Topology }>>();
const topoDe = (arq: string) => {
  let p = malhas.get(arq);
  if (!p) {
    p = buscar<Topology>(`/geo/us/${arq}.json`).then((topo) => ({ topo }));
    p.catch(() => malhas.delete(arq));
    malhas.set(arq, p);
  }
  return p;
};
/** malha do país: condados e estados (Albers) */
export const buscarMalhaPaisUS = () => topoDe('eua').then(({ topo }) => ({
  condados: toGeoJSON(topo, 'condados'), estados: toGeoJSON(topo, 'estados'), bbox: topo.bbox as [number, number, number, number],
}));
/** malha de um estado: distritos de votação e condados (lon/lat) */
export const buscarMalhaEstadoUS = (uf: string) => topoDe(uf).then(({ topo }) => ({
  vtds: toGeoJSON(topo, 'vtds'), condados: toGeoJSON(topo, 'condados'), bbox: topo.bbox as [number, number, number, number],
}));

export const COR_D = '#2a63c9';
export const COR_R = '#d22d2d';
export function coresUS(cands: CandidatoUS[], daltonico: boolean): Faixas[] {
  const bases: Record<string, string | string[]> = { D: [COR_D, '#1b3f8f', '#6f9be6'], R: [COR_R, '#8f1b1b', '#e67a7a'] };
  for (const c of cands) if (c.cor && c.k !== 'D' && c.k !== 'R') bases[c.k] = c.cor;
  registrarCoresPais('US', bases);
  return atribuirCores(cands.map((c) => `US${c.k}`), daltonico);
}
/** índice do mais votado (−1 sem votos) */
export function vencedorUS(v: VotosUS): number {
  let iv = -1, max = 0;
  for (let i = 1; i < v.length; i++) if (v[i] > max) { max = v[i]; iv = i - 1; }
  return iv;
}

/** % sobre o total de votos, como nos Estados Unidos */
export function corDaAreaUS(v: VotosUS | null, cores: Faixas[], foco: number | null, soVitorias: boolean): string | null {
  if (!v) return null;
  const t = v[0];
  if (!t) return NEUTRO['10'];
  const iv = vencedorUS(v);
  const max = iv >= 0 ? v[iv + 1] : 0;
  if (foco !== null) {
    const x = v[foco + 1] ?? 0;
    if (soVitorias && !(x > 0 && x >= max)) return NEUTRO['30'];
    return x > 0 ? corDaFaixa(cores[foco], x / t) : NEUTRO['10'];
  }
  return max > 0 ? corDaFaixa(cores[iv], max / t) : NEUTRO['10'];
}

export const somarUS = (vs: VotosUS[]): VotosUS => vs.reduce<VotosUS>((a, v) => { v.forEach((x, i) => { a[i] = (a[i] ?? 0) + x; }); return a; }, []);
