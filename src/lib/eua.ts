/**
 * Estados Unidos: eleição presidencial 2008–2024 por estado, condado e distrito de votação (ADR 0033).
 * Dados: Dave's Redistricting (dra2020/vtd_data), a partir do VEST (Universidade da Flórida, CC BY 4.0), montados por
 * scripts/eua/montar.mjs em /data/us/presidente/{ano}.json (estados e condados) e /data/us/vtd/{UF}.json (distritos).
 * Malha: /geo/us/eua.json (condados e estados em Albers, Alasca e Havaí deslocados) e /geo/us/{UF}.json (distritos).
 */
import { atribuirCores, corDaFaixa, NEUTRO, registrarCoresPais, type Faixas } from './cores';
import { buscar } from './dados';
import { toGeoJSON, type Topology } from './topojson';

export const ANOS_US = [2024, 2020, 2016, 2012, 2008] as const;
export const ANO_US_PADRAO = 2024;
export const DATAS_US: Record<number, string> = { 2008: '04/11/2008', 2012: '06/11/2012', 2016: '08/11/2016', 2020: '03/11/2020', 2024: '05/11/2024' };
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

export interface CandidatoUS { k: 'D' | 'R'; n: string; s: string }
/** [total, democrata, republicano] (outros = total − D − R) */
export type VotosUS = [number, number, number];
export interface ArquivoUS {
  ano: number;
  cands: CandidatoUS[];
  nac: VotosUS;
  deleg: { D: number; R: number };
  /** [total, D, R, delegados D, delegados R] */
  estados: Record<string, [number, number, number, number, number]>;
  condados: Record<string, VotosUS>;
  nomes: Record<string, string>;
  /** de onde vêm os números do estado: dra (distritos), tonmcg (condados, só 2008/2012) ou oficial */
  fontes: Record<string, string>;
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
export function coresUS(daltonico: boolean): Faixas[] {
  registrarCoresPais('US', { D: [COR_D, '#1b3f8f', '#6f9be6'], R: [COR_R, '#8f1b1b', '#e67a7a'] });
  return atribuirCores(['USD', 'USR'], daltonico);
}

/** % sobre o total de votos, como nos Estados Unidos */
export function corDaAreaUS(v: VotosUS | null, cores: Faixas[], foco: number | null, soVitorias: boolean): string | null {
  if (!v) return null;
  const [t, d, r] = v;
  if (!t) return NEUTRO['10'];
  const iv = d >= r ? 0 : 1;
  const max = Math.max(d, r);
  if (foco !== null) {
    const x = foco === 0 ? d : r;
    if (soVitorias && !(x > 0 && x >= max)) return NEUTRO['30'];
    return x > 0 ? corDaFaixa(cores[foco], x / t) : NEUTRO['10'];
  }
  return max > 0 ? corDaFaixa(cores[iv], max / t) : NEUTRO['10'];
}

export const somarUS = (vs: VotosUS[]): VotosUS => vs.reduce<VotosUS>((a, v) => [a[0] + v[0], a[1] + v[1], a[2] + v[2]], [0, 0, 0]);
