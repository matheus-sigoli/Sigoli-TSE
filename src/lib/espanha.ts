/**
 * Espanha: eleições gerais ao Congreso de los Diputados (ADR 0031).
 * Dados: Ministerio del Interior (microdados do infoelectoral, 1977–2019; página oficial do 29-N para 2023 e 2026,
 * este provisório), montados por scripts/espanha/montar.py em /data/es/congreso/{eleicao}.json.
 * Malha: geoBoundaries (IGN), com as Canárias deslocadas para perto da península, em /geo/es/espanha.json e /geo/es/cc/{cc}.json.
 */
import { corAnotada } from './coresAnotadas';
import { atribuirCores, corDaFaixa, NEUTRO, registrarCoresPais, type Faixas } from './cores';
import { buscar } from './dados';
import { toGeoJSON, type Topology } from './topojson';

export interface EleicaoES {
  slug: string;
  ano: number;
  /** data por extenso (dd/mm/aaaa) */
  data: string;
  /** rótulo curto no seletor (2019 teve duas) */
  rotulo: string;
  periodo: string;
  provisorio?: boolean;
  /** sem arquivo ainda (ex.: microdados do Ministerio fora do ar): aparece desabilitada */
  disponivel: boolean;
  /** só por província (1989 e 1993, das tabelas da Wikipedia; ADR 0040) */
  soProv?: boolean;
  /** por seção censal (ADR 0042): ano do seccionado do INE usado no desenho */
  secoes?: string;
}

export const ELEICOES_ES: EleicaoES[] = [
  { slug: '2026-11', ano: 2026, data: '29/11/2026', rotulo: '2026', periodo: 'Atual', provisorio: true, disponivel: true },
  { slug: '2023-07', ano: 2023, data: '23/07/2023', rotulo: '2023', periodo: 'Atual', disponivel: true, secoes: '2023' },
  { slug: '2019-11', ano: 2019, data: '10/11/2019', rotulo: '2019 (nov.)', periodo: 'Atual', disponivel: true, secoes: '2019' },
  { slug: '2019-04', ano: 2019, data: '28/04/2019', rotulo: '2019 (abr.)', periodo: 'Atual', disponivel: true, secoes: '2019' },
  { slug: '2016-06', ano: 2016, data: '26/06/2016', rotulo: '2016', periodo: 'Fim do bipartidarismo', disponivel: true, secoes: '2016' },
  { slug: '2015-12', ano: 2015, data: '20/12/2015', rotulo: '2015', periodo: 'Fim do bipartidarismo', disponivel: true, secoes: '2015' },
  { slug: '2011-11', ano: 2011, data: '20/11/2011', rotulo: '2011', periodo: 'Bipartidarismo', disponivel: true, secoes: '2011' },
  { slug: '2008-03', ano: 2008, data: '09/03/2008', rotulo: '2008', periodo: 'Bipartidarismo', disponivel: true, secoes: '2011' },
  { slug: '2004-03', ano: 2004, data: '14/03/2004', rotulo: '2004', periodo: 'Bipartidarismo', disponivel: true, secoes: '2001' },
  { slug: '2000-03', ano: 2000, data: '12/03/2000', rotulo: '2000', periodo: 'Bipartidarismo', disponivel: true, secoes: '2001' },
  { slug: '1996-03', ano: 1996, data: '03/03/1996', rotulo: '1996', periodo: 'Bipartidarismo', disponivel: true, secoes: '2001' },
  { slug: '1993-06', ano: 1993, data: '06/06/1993', rotulo: '1993', periodo: 'Bipartidarismo', disponivel: true, secoes: '2001' },
  { slug: '1989-10', ano: 1989, data: '29/10/1989', rotulo: '1989', periodo: 'Bipartidarismo', disponivel: true, secoes: '2001' },
  { slug: '1986-06', ano: 1986, data: '22/06/1986', rotulo: '1986', periodo: 'Bipartidarismo', disponivel: true, secoes: '2001' },
  { slug: '1982-10', ano: 1982, data: '28/10/1982', rotulo: '1982', periodo: 'Transição', disponivel: true, secoes: '2001' },
  { slug: '1979-03', ano: 1979, data: '01/03/1979', rotulo: '1979', periodo: 'Transição', disponivel: true },
  { slug: '1977-06', ano: 1977, data: '15/06/1977', rotulo: '1977', periodo: 'Transição', disponivel: true },
];
export const ELEICAO_ES_PADRAO = ELEICOES_ES[0].slug;
export const eleicaoES = (slug: string) => ELEICOES_ES.find((e) => e.slug === slug) ?? null;

/** comunidades autônomas (códigos do INE) */
export const COMUNIDADES: Record<string, string> = {
  '01': 'Andalucía', '02': 'Aragón', '03': 'Asturias', '04': 'Illes Balears', '05': 'Canarias', '06': 'Cantabria',
  '07': 'Castilla y León', '08': 'Castilla-La Mancha', '09': 'Cataluña', '10': 'Comunitat Valenciana', '11': 'Extremadura',
  '12': 'Galicia', '13': 'Comunidad de Madrid', '14': 'Región de Murcia', '15': 'Navarra', '16': 'País Vasco', '17': 'La Rioja',
  '18': 'Ceuta', '19': 'Melilla',
};

/** províncias (circunscrições do Congreso): código INE → [nome, slug, comunidade] */
export const PROVINCIAS: Record<string, [string, string, string]> = {
  '01': ['Álava', 'alava', '16'], '02': ['Albacete', 'albacete', '08'], '03': ['Alicante', 'alicante', '10'],
  '04': ['Almería', 'almeria', '01'], '05': ['Ávila', 'avila', '07'], '06': ['Badajoz', 'badajoz', '11'],
  '07': ['Illes Balears', 'baleares', '04'], '08': ['Barcelona', 'barcelona', '09'], '09': ['Burgos', 'burgos', '07'],
  '10': ['Cáceres', 'caceres', '11'], '11': ['Cádiz', 'cadiz', '01'], '12': ['Castellón', 'castellon', '10'],
  '13': ['Ciudad Real', 'ciudad-real', '08'], '14': ['Córdoba', 'cordoba', '01'], '15': ['A Coruña', 'a-coruna', '12'],
  '16': ['Cuenca', 'cuenca', '08'], '17': ['Girona', 'girona', '09'], '18': ['Granada', 'granada', '01'],
  '19': ['Guadalajara', 'guadalajara', '08'], '20': ['Gipuzkoa', 'gipuzkoa', '16'], '21': ['Huelva', 'huelva', '01'],
  '22': ['Huesca', 'huesca', '02'], '23': ['Jaén', 'jaen', '01'], '24': ['León', 'leon', '07'], '25': ['Lleida', 'lleida', '09'],
  '26': ['La Rioja', 'la-rioja', '17'], '27': ['Lugo', 'lugo', '12'], '28': ['Madrid', 'madrid', '13'], '29': ['Málaga', 'malaga', '01'],
  '30': ['Murcia', 'murcia', '14'], '31': ['Navarra', 'navarra', '15'], '32': ['Ourense', 'ourense', '12'],
  '33': ['Asturias', 'asturias', '03'], '34': ['Palencia', 'palencia', '07'], '35': ['Las Palmas', 'las-palmas', '05'],
  '36': ['Pontevedra', 'pontevedra', '12'], '37': ['Salamanca', 'salamanca', '07'], '38': ['Santa Cruz de Tenerife', 'santa-cruz-de-tenerife', '05'],
  '39': ['Cantabria', 'cantabria', '06'], '40': ['Segovia', 'segovia', '07'], '41': ['Sevilla', 'sevilla', '01'], '42': ['Soria', 'soria', '07'],
  '43': ['Tarragona', 'tarragona', '09'], '44': ['Teruel', 'teruel', '02'], '45': ['Toledo', 'toledo', '08'], '46': ['Valencia', 'valencia', '10'],
  '47': ['Valladolid', 'valladolid', '07'], '48': ['Bizkaia', 'bizkaia', '16'], '49': ['Zamora', 'zamora', '07'], '50': ['Zaragoza', 'zaragoza', '02'],
  '51': ['Ceuta', 'ceuta', '18'], '52': ['Melilla', 'melilla', '19'],
};
/** comunidades com mais de uma província (as de uma só já são a própria província): slug → código */
export const COMUNIDADES_SLUG: Record<string, string> = {
  andalucia: '01', aragon: '02', canarias: '05', 'castilla-y-leon': '07', 'castilla-la-mancha': '08', cataluna: '09',
  'comunitat-valenciana': '10', extremadura: '11', galicia: '12', 'pais-vasco': '16',
};
export const slugComunidade = (cc: string) => Object.entries(COMUNIDADES_SLUG).find(([, c]) => c === cc)?.[0] ?? null;
export type OndeES = { tipo: 'es' } | { tipo: 'prov'; cod: string } | { tipo: 'cc'; cod: string };
/** recorte da URL (?onde=slug da comunidade ou da província; sem ele, a Espanha inteira) */
export function lerOndeES(slug: string | null): OndeES {
  if (!slug) return { tipo: 'es' };
  const cc = COMUNIDADES_SLUG[slug];
  if (cc) return { tipo: 'cc', cod: cc };
  const p = Object.entries(PROVINCIAS).find(([, x]) => x[1] === slug)?.[0];
  return p ? { tipo: 'prov', cod: p } : { tipo: 'es' };
}
export const slugOndeES = (o: OndeES) => (o.tipo === 'prov' ? PROVINCIAS[o.cod][1] : o.tipo === 'cc' ? slugComunidade(o.cod) : null);
export const provinciaPorSlug = (slug: string) => Object.entries(PROVINCIAS).find(([, p]) => p[1] === slug)?.[0] ?? null;

/** Cor-base de cada família de partido (as faixas de 10% a 100% saem dela, como no Brasil). */
/** Cor de cada família de partido: [principal, extra, ...reservas]; as faixas de 10% a 100% saem dela, como no Brasil.
 * A extra só entra quando dois que pintam o mesmo mapa ficam parecidos (ADR 0014). */
export const ES_CORES: Record<string, string | string[]> = {
  PSOE: '#E30613', PP: '#00A3E0', CIU: ['#18307B', '#3949AB'], UCD: ['#2E9E46', '#00897B'], CDS: ['#3FA34D', '#827717'], IU: ['#A3171C', '#8E244D', '#5D4037'],
  PODEMOS: ['#6B2C91', '#9C27B0'], SUMAR: ['#E5156D', '#AD1457'], CS: ['#EB6109', '#FF8A65'], UPYD: ['#E4007C', '#880E4F'],
  VOX: '#5AC035', JUNTS: ['#00B7A8', '#00838F'], ERC: ['#F4B400', '#FF8F00'], PNV: ['#2F8A3A', '#006064', '#1B5E20'],
  BILDU: ['#9BC31C', '#00897B', '#AD1457'], EE: ['#C62828', '#6A1B9A'], EA: ['#7CB342', '#33691E'], BNG: ['#7FB3D5', '#0277BD'],
  CC: ['#F2D600', '#C0CA33'], PA: ['#3E9C35', '#8BC34A'], COMPROMIS: ['#F08A1C', '#E65100'], MASPAIS: ['#14B8A6', '#00695C'],
  PRC: ['#BFD200', '#827717'], EXISTE: ['#0B6B4E', '#004D40'], UPN: ['#2B4C9B', '#5C6BC0'], GEROABAI: ['#C9283E', '#880E4F'],
  CUP: ['#FFE500', '#FBC02D'], PACMA: ['#7DB72F', '#558B2F'], SALF: ['#5E4B8B', '#4527A0'], ADELANTE: ['#1BA24C', '#00796B'],
  UV: ['#0072BC', '#01579B'], PAR: ['#F7A800', '#EF6C00'], CHA: ['#155E3B', '#2E7D32'], PSP: ['#D84315', '#BF360C'], PSOEH: ['#B71C1C', '#6D4C41'],
};
registrarCoresPais('ES', ES_CORES);
/** a chave de cor no sistema de cores (cores.ts) é "ES" + família, para não cruzar com siglas brasileiras;
 * CiU e as siglas que a sucederam antes do Junts (PDPC, DL, CDC, PDeCAT) têm cor própria */
export const siglaCorES = (k: string | null, s: string) =>
  (k === 'JUNTS' && s !== 'Junts' ? 'ESCIU' : k ? `ES${k}` : /CiU/.test(s) ? 'ESCIU' : `ESX${s}`);

export interface PartidoES { k: string | null; s: string; n: string; inclui?: string[] }
export interface TotalES { censo: number; votantes: number; blancos: number; nulos: number; v: number[]; e?: number[] }
export interface ArquivoES {
  eleicao: string;
  provisorio: boolean;
  fonte: string;
  partidos: PartidoES[];
  es: TotalES;
  prov: Record<string, TotalES>;
  /** [censo, votantes, brancos, nulos, i, votos, i, votos, ...] */
  mun: Record<string, number[]>;
}

export const buscarArquivoES = (slug: string) => buscar<ArquivoES>(`/data/es/congreso/${slug}.json`);
export const buscarNomesES = (slug: string) => buscar<Record<string, string>>(`/data/es/congreso/${slug}.nomes.json`);

export interface MalhaES {
  municipios: GeoJSON.FeatureCollection;
  provincias: GeoJSON.FeatureCollection;
  comunidades: GeoJSON.FeatureCollection;
  bbox: [number, number, number, number];
}
const malhasES = new Map<string, Promise<MalhaES>>();
/** Malha do geoBoundaries (IGN): 'espanha' (detalhe médio) ou a comunidade com detalhe fino ('cc/01'…) */
export function buscarMalhaES(arquivo = 'espanha'): Promise<MalhaES> {
  let p = malhasES.get(arquivo);
  if (!p) {
    p = buscar<Topology>(`/geo/es/${arquivo}.json`).then((t) => ({
      municipios: toGeoJSON(t, 'municipios'), provincias: toGeoJSON(t, 'provincias'), comunidades: toGeoJSON(t, 'comunidades'), bbox: t.bbox,
    }));
    p.catch(() => malhasES.delete(arquivo));
    malhasES.set(arquivo, p);
  }
  return p;
}

/** seções censais de uma província (ADR 0042): {uni: CUSEC → linha como em ArquivoES.mun} */
export const buscarSecoesES = (slug: string, prov: string) => buscar<{ uni: Record<string, number[]> }>(`/data/es/secoes/${slug}/${prov}.json`);
const malhasSecoes = new Map<string, Promise<{ secoes: GeoJSON.FeatureCollection; municipios: GeoJSON.FeatureCollection; bbox: [number, number, number, number] }>>();
/** seccionado do INE de um ano, por província: seções (propriedade m = município) e as divisas entre municípios */
export function buscarMalhaSecoesES(ano: string, prov: string) {
  const k = `${ano}/${prov}`;
  let p = malhasSecoes.get(k);
  if (!p) {
    p = buscar<Topology>(`/geo/es/secoes/${k}.json`).then((t) => ({ secoes: toGeoJSON(t, 'secoes'), municipios: toGeoJSON(t, 'municipios'), bbox: t.bbox }));
    p.catch(() => malhasSecoes.delete(k));
    malhasSecoes.set(k, p);
  }
  return p;
}
/** nome de uma seção censal (CUSEC = província 2 + município 3 + distrito 2 + seção 3) */
export const nomeSecaoES = (id: string, mun?: string) => `${mun ?? id.slice(0, 5)} — distrito ${Number(id.slice(5, 7))}, seção ${Number(id.slice(7))}`;

/** votos de cada partido num município (array denso) */
export function votosMun(lin: number[], n: number): number[] {
  const v = new Array<number>(n).fill(0);
  for (let i = 4; i < lin.length; i += 2) v[lin[i]] = lin[i + 1];
  return v;
}

export interface LinhaES {
  i: number;
  partido: PartidoES;
  votos: number;
  /** sobre os votos válidos (candidaturas + brancos), como na Espanha */
  pct: number;
  cadeiras: number | null;
  faixas: Faixas;
}

/** cores das famílias, na ordem dos votos na Espanha (as regras de conflito do Brasil valem aqui também) */
export function coresES(arq: ArquivoES, daltonico: boolean): Faixas[] {
  const anot: Record<string, string> = {};
  for (const p of arq.partidos) { const c = corAnotada('Espanha', p.s); if (c) anot[siglaCorES(p.k, p.s)] = c; }
  registrarCoresPais('', anot);
  return atribuirCores(arq.partidos.map((p) => siglaCorES(p.k, p.s)), daltonico);
}

/**
 * Linhas do painel para um conjunto de votos (Espanha, comunidade, província ou municípios somados).
 * Na Espanha o percentual oficial é sobre os votos válidos, que incluem os votos em branco.
 */
export function linhasES(arq: ArquivoES, cores: Faixas[], t: TotalES): LinhaES[] {
  const cand = t.v.reduce((a, b) => a + b, 0);
  const validos = cand + t.blancos;
  return arq.partidos
    .map((p, i) => ({ i, partido: p, votos: t.v[i] ?? 0, pct: validos ? (t.v[i] ?? 0) / validos : 0, cadeiras: t.e ? t.e[i] ?? 0 : null, faixas: cores[i] }))
    .filter((l) => l.votos > 0 || (l.cadeiras ?? 0) > 0)
    .sort((a, b) => (b.cadeiras ?? 0) - (a.cadeiras ?? 0) || b.votos - a.votos);
}

export function somar(ts: TotalES[], n: number, comCadeiras: boolean): TotalES {
  const r: TotalES = { censo: 0, votantes: 0, blancos: 0, nulos: 0, v: new Array<number>(n).fill(0), ...(comCadeiras ? { e: new Array<number>(n).fill(0) } : {}) };
  for (const t of ts) {
    r.censo += t.censo || 0; r.votantes += t.votantes || 0; r.blancos += t.blancos || 0; r.nulos += t.nulos || 0;
    t.v.forEach((x, i) => { r.v[i] += x; });
    if (r.e && t.e) t.e.forEach((x, i) => { r.e![i] += x; });
  }
  return r;
}

export const totalMun = (lin: number[], n: number): TotalES => ({ censo: lin[0], votantes: lin[1], blancos: lin[2], nulos: lin[3], v: votosMun(lin, n) });

/**
 * Cor de cada área: o vencedor com o tom do percentual dele (faixa de 10%), ou, com um partido em foco, o degradê
 * do percentual dele (só onde venceu, se pedido). Áreas sem voto: neutro.
 */
export function corDaArea(t: TotalES | null, cores: Faixas[], foco: number | null, soVitorias: boolean): string | null {
  if (!t) return null;
  const validos = t.v.reduce((a, b) => a + b, 0) + t.blancos;
  if (!validos) return NEUTRO['10'];
  let max = -1, iv = -1;
  t.v.forEach((x, i) => { if (x > max) { max = x; iv = i; } });
  if (foco !== null) {
    const x = t.v[foco] ?? 0;
    if (soVitorias && !(x > 0 && x >= max)) return NEUTRO['30'];
    return x > 0 ? corDaFaixa(cores[foco], x / validos) : NEUTRO['10'];
  }
  return iv >= 0 && max > 0 ? corDaFaixa(cores[iv], max / validos) : NEUTRO['10'];
}

export const nomeProvincia = (cod: string) => PROVINCIAS[cod]?.[0] ?? cod;
export const nomeComunidade = (cod: string) => COMUNIDADES[cod] ?? cod;
export const provinciasDaComunidade = (cc: string) => Object.keys(PROVINCIAS).filter((p) => PROVINCIAS[p][2] === cc);
