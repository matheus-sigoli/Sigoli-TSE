/** Vocabulário do Sigoli.TSE — ver CONTEXT.md. */
import SEGUNDO_TURNO_2024 from './segundo-turno-prefeito-2024.json';
import SEGUNDO_TURNO_2012 from './segundo-turno-prefeito-2012.json';
import SEGUNDO_TURNO_2016 from './segundo-turno-prefeito-2016.json';
import SEGUNDO_TURNO_2020 from './segundo-turno-prefeito-2020.json';
import SEGUNDO_TURNO_2008 from './segundo-turno-prefeito-2008.json';
import SEGUNDO_TURNO_2004 from './segundo-turno-prefeito-2004.json';
import SEGUNDO_TURNO_2000 from './segundo-turno-prefeito-2000.json';
import SEGUNDO_TURNO_1996 from './segundo-turno-prefeito-1996.json';

export type CargoSlug = 'presidente' | 'vice-presidente' | 'governador' | 'vice-governador' | 'senador' | 'deputado-federal' | 'deputado-estadual' | 'prefeito' | 'vice-prefeito' | 'vereador' | 'forma' | 'sistema' | 'camara' | 'regente' | 'governador-suplementar' | 'senador-suplementar';
export type Turno = 1 | 2;
export type TipoCargo = 'maj' | 'prop';

export interface Cargo {
  slug: CargoSlug;
  nome: string;
  curto: string;
  tipo: TipoCargo;
  turnos: Turno[];
  federal: boolean;
  /** eleição municipal: cada cidade tem a sua disputa (no estado, o município pinta com o partido mais votado) */
  municipal?: boolean;
  /** plebiscito (1993): pergunta com opções no lugar de candidatos */
  plebiscito?: boolean;
}

export const CARGOS: Cargo[] = [
  { slug: 'presidente', nome: 'Presidente', curto: 'Presidente', tipo: 'maj', turnos: [1, 2], federal: true },
  // República de 1946: o Vice-Presidente tinha eleição própria (1945–1960)
  { slug: 'vice-presidente', nome: 'Vice-Presidente', curto: 'Vice-Presidente', tipo: 'maj', turnos: [1, 2], federal: true },
  { slug: 'governador', nome: 'Governador', curto: 'Governador', tipo: 'maj', turnos: [1, 2], federal: false },
  // República Velha e de 1946: o vice-governador era eleito à parte (em chapa própria) em vários estados
  { slug: 'vice-governador', nome: 'Vice-Governador', curto: 'Vice-Governador', tipo: 'maj', turnos: [1], federal: false },
  { slug: 'senador', nome: 'Senador', curto: 'Senador', tipo: 'maj', turnos: [1], federal: false },
  { slug: 'deputado-federal', nome: 'Deputado Federal', curto: 'Dep. Federal', tipo: 'prop', turnos: [1], federal: false },
  { slug: 'deputado-estadual', nome: 'Deputado Estadual', curto: 'Dep. Estadual', tipo: 'prop', turnos: [1], federal: false },
  { slug: 'prefeito', nome: 'Prefeito', curto: 'Prefeito', tipo: 'maj', turnos: [1, 2], federal: false, municipal: true },
  // República de 1946: o vice-prefeito de São Paulo tinha eleição própria (1953–1965, ADR 0099)
  { slug: 'vice-prefeito', nome: 'Vice-Prefeito', curto: 'Vice-Prefeito', tipo: 'maj', turnos: [1], federal: false, municipal: true },
  { slug: 'vereador', nome: 'Vereador', curto: 'Vereador', tipo: 'prop', turnos: [1], federal: false, municipal: true },
  // plebiscito de 21 de abril de 1993: as duas perguntas são os "cargos" e as opções, os "candidatos"
  { slug: 'forma', nome: 'Forma de governo', curto: 'Forma de governo', tipo: 'maj', turnos: [1], federal: true, plebiscito: true },
  { slug: 'sistema', nome: 'Sistema de governo', curto: 'Sistema de governo', tipo: 'maj', turnos: [1], federal: true, plebiscito: true },
  // Império (1884, 1886): eleições para a Câmara dos Deputados, só os votos por partido em cada província
  // Império, 1835: eleição do Regente (Regência Una), votos por colégio eleitoral
  { slug: 'regente', nome: 'Regente do Império', curto: 'Regente', tipo: 'maj', turnos: [1], federal: true },
  { slug: 'camara', nome: 'Câmara dos Deputados (votos por partido)', curto: 'Câmara dos Deputados', tipo: 'maj', turnos: [1], federal: true, plebiscito: true },
  // eleições suplementares (ADR 0123): mandato cassado, nova eleição fora da data ordinária, só na UF (SUPLEMENTARES)
  { slug: 'governador-suplementar', nome: 'Governador (eleição suplementar)', curto: 'Governador (suplementar)', tipo: 'maj', turnos: [1, 2], federal: false },
  { slug: 'senador-suplementar', nome: 'Senador (eleição suplementar)', curto: 'Senador (suplementar)', tipo: 'maj', turnos: [1], federal: false },
];

/**
 * Eleições suplementares de Governador e Senador nos arquivos do TSE (ADR 0123), pelo ano da eleição: a UF, os turnos,
 * as datas e de que ano são os locais de votação, os bairros e as áreas das zonas usados (o cadastro mais próximo no site).
 * semLocais: o TSE não publica a votação por seção (AM 2017, TO 2018): só municípios e zonas.
 */
export const SUPLEMENTARES: Record<number, Partial<Record<CargoSlug, { uf: string; turnos: Turno[]; datas: string; geo: number; semLocais?: boolean }>>> = {
  2017: { 'governador-suplementar': { uf: 'am', turnos: [1, 2], datas: '6 e 27 de agosto de 2017', geo: 2014, semLocais: true } },
  2018: { 'governador-suplementar': { uf: 'to', turnos: [1, 2], datas: '3 e 24 de junho de 2018', geo: 2018, semLocais: true } },
  2020: { 'senador-suplementar': { uf: 'mt', turnos: [1], datas: '15 de novembro de 2020', geo: 2022 } },
  2026: { 'governador-suplementar': { uf: 'rr', turnos: [1], datas: '21 de junho de 2026', geo: 2026 } },
};
export const ehSuplementar = (cargo: string) => cargo.endsWith('-suplementar');
export const suplementar = (ano: number, cargo: string) => SUPLEMENTARES[ano]?.[cargo as CargoSlug] ?? null;
/** ano do cadastro de locais, bairros e zonas usado na página (a suplementar usa o de outro ano) */
export const anoGeoDe = (ano: number, cargo: string) => suplementar(ano, cargo)?.geo ?? ano;

/** cidades com 2º turno de Prefeito, por ano e UF (public/data/{ano}/segundo-turno.json, scripts/municipal-tse.mjs) */
export const SEGUNDO_TURNO_PREFEITO: Record<number, Record<string, string[]>> = { 2024: SEGUNDO_TURNO_2024, 2012: SEGUNDO_TURNO_2012, 2016: SEGUNDO_TURNO_2016, 2020: SEGUNDO_TURNO_2020, 2008: SEGUNDO_TURNO_2008, 2004: SEGUNDO_TURNO_2004, 2000: SEGUNDO_TURNO_2000,
  // São Paulo, 1992 (ADR 0099): Maluf e Suplicy; Rio de Janeiro, 1992 (ADR 0100); 1996: as 31 cidades, do DataCross (ADR 0111): Cesar Maia e Benedita, Conde e Cabral
  1992: { sp: ['3550308'], rj: ['3304557'], sc: ['4205407'] }, 1996: SEGUNDO_TURNO_1996 };

export const cargoPorSlug = (s: string) => CARGOS.find((c) => c.slug === s);

/** UFs que tiveram 2º turno para governador, por ano (2026: config 6260 do TSE; 2022: resultado oficial). */
export const UFS_2T_GOVERNADOR: Record<number, string[]> = {
  2026: ['ac', 'am', 'df', 'es', 'rn', 'to'],
  // 1990: os estados com 2º turno (acervo; PR, RO, RR e TO só o total, da Wikipedia)
  1990: ['ac', 'al', 'ap', 'es', 'ma', 'mg', 'pa', 'pb', 'pi', 'pr', 'rn', 'ro', 'rr', 'rs', 'sp', 'to'],
  2022: ['al', 'am', 'ba', 'es', 'ms', 'pb', 'pe', 'ro', 'rs', 'sc', 'se', 'sp'],
  2018: ['am', 'ap', 'df', 'mg', 'ms', 'pa', 'rj', 'rn', 'ro', 'rr', 'rs', 'sc', 'se', 'sp'],
  2014: ['ac', 'am', 'ap', 'ce', 'df', 'go', 'ms', 'pa', 'pb', 'rj', 'rn', 'ro', 'rr', 'rs'],
  2010: ['al', 'ap', 'df', 'go', 'pa', 'pb', 'pi', 'ro', 'rr'],
  2006: ['go', 'ma', 'pa', 'pb', 'pe', 'pr', 'rj', 'rn', 'rs', 'sc'],
  1994: ['ac', 'ap', 'ba', 'df', 'es', 'go', 'ma', 'mg', 'pa', 'pb', 'pi', 'rj', 'ro', 'rr', 'rs', 'sc', 'se', 'sp'],
  1998: ['ap', 'df', 'go', 'mg', 'ms', 'pa', 'pi', 'rj', 'ro', 'rr', 'rs', 'se', 'sp'],
  2002: ['ap', 'ce', 'df', 'ms', 'pa', 'pb', 'pr', 'rn', 'ro', 'rr', 'rs', 'sc', 'se', 'sp'],
};

export const UFS: Record<string, string> = {
  ac: 'Acre', al: 'Alagoas', ap: 'Amapá', am: 'Amazonas', ba: 'Bahia', ce: 'Ceará',
  df: 'Distrito Federal', es: 'Espírito Santo', go: 'Goiás', ma: 'Maranhão', mt: 'Mato Grosso',
  ms: 'Mato Grosso do Sul', mg: 'Minas Gerais', pa: 'Pará', pb: 'Paraíba', pr: 'Paraná',
  pe: 'Pernambuco', pi: 'Piauí', rj: 'Rio de Janeiro', rn: 'Rio Grande do Norte',
  rs: 'Rio Grande do Sul', ro: 'Rondônia', rr: 'Roraima', sc: 'Santa Catarina',
  sp: 'São Paulo', se: 'Sergipe', to: 'Tocantins',
};

/** UFs que não existem mais e têm página só nas eleições antigas de uma cidade só (ADR 0100: a Guanabara, que era a
 *  cidade do Rio, com Governador e Vice por zona eleitoral) */
export const UFS_EXTINTAS: Record<string, string> = { gb: 'Guanabara' };

/** Abrangência da tela: Brasil, uma UF ou o exterior. */
export type Abrangencia = 'br' | 'exterior' | keyof typeof UFS;

export const nomeAbrangencia = (abr: string) =>
  abr === 'br' ? 'Brasil' : abr === 'exterior' ? 'Exterior'
    : abr.includes('+') ? abr.split('+').map((u) => u.toUpperCase()).join(' + ') // vários estados juntos
      : UFS[abr] ?? UFS_EXTINTAS[abr] ?? abr.toUpperCase();

export const abrangenciaValida = (abr: string, cargo: Cargo) =>
  abr === 'br' || (abr === 'exterior' ? cargo.slug === 'presidente' : (abr in UFS || abr in UFS_EXTINTAS) && !(cargo.municipal && abr === 'df'));
/** o DF não tem eleição municipal (nem Prefeito nem Vereador) */

export const turnoDisponivel = (cargo: Cargo, abr: string, turno: Turno, ano = 2026, cid?: string | null) => {
  if (!cargo.turnos.includes(turno)) return false;
  if (ehSuplementar(cargo.slug)) return !!suplementar(ano, cargo.slug)?.turnos.includes(turno);
  if (turno === 2 && cargo.slug === 'prefeito') {
    const porUf = SEGUNDO_TURNO_PREFEITO[ano] ?? {};
    if (abr === 'br') return Object.keys(porUf).length > 0;
    return cid ? (porUf[abr] ?? []).includes(cid) : (porUf[abr] ?? []).length > 0;
  }
  // 2º turno só existe desde a Constituição de 1988 (República de 1946 e ditadura: turno único)
  // exceção: o Vice de 1964, eleito pelo Congresso no 2º escrutínio (ADR 0150), só no Brasil por estado
  if (turno === 2 && ano === 1964 && cargo.slug === 'vice-presidente') return abr === 'br';
  if (turno === 2 && ano < 1989) return false;
  if (turno === 2 && cargo.slug === 'governador' && abr !== 'br') return (UFS_2T_GOVERNADOR[ano] ?? []).includes(abr);
  // 1994 e 1998: Fernando Henrique eleito no 1º turno, sem 2º turno de Presidente
  if (turno === 2 && cargo.slug === 'presidente' && (ano === 1998 || ano === 1994)) return false;
  return true;
};

export const rotaDe = (abr: string, cargo: CargoSlug, ano = 2026) => `/${ano}/${abr}/${cargo}`;

// ------------------------------------------------------------------ arquivos de dados (ADR 0007)
/** [eleitorado, comparecimento, abstenção, válidos, brancos, nulos] */
export type Totais = [number, number, number, number, number, number];

export interface Candidato {
  id: string;
  n: string;
  nome: string;
  partido: string;
  eleito: boolean;
  situacao: string;
  /** partido só para a cor, quando o candidato não tem filiação (ADR 0151: Castelo Branco, sem partido, na cor da ARENA) */
  cor?: string;
  /** vice (tipo 'v') ou suplentes de senador ('s1', 's2') */
  vices?: { tipo: string; nome: string; partido: string }[];
  /** destinação do voto quando NÃO é válido (ex.: "Anulado sub judice"): votos não contam */
  anulado?: string;
  /** impugnado com os votos contados a pedido do usuário (ADR 0088): a destinação original do voto */
  impugnado?: string;
  /** coligação (nome) e composição, quando houver */
  col?: string;
  comp?: string;
  /** eleição municipal: código IBGE (e TSE) da cidade do candidato */
  mun?: string;
  tse?: string;
}

export interface Partido {
  sg: string;
  n: string;
  fed?: string;
  col?: string;
}

export interface RegistroMunicipio {
  t: Totais;
  /** Majoritário: votos por candidato (denso). Proporcional: [idx, votos, idx, votos...] */
  c: number[];
  /** Proporcional: votos por partido (nominais + legenda). */
  p?: number[];
  /** mapa parcial (ADR 0121): a fonte só traz as porcentagens ('pct': c em centésimos de ponto, sem votos) ou só o
   *  vencedor ('v': c = 1 no vencedor); f = faixa do vencedor (50 = 50% a 59%), quando a fonte a traz */
  q?: 'pct' | 'v';
  f?: number;
}

export interface ArquivoResultado {
  v: 1;
  cargo: CargoSlug;
  turno: Turno;
  abr: string;
  tipo: TipoCargo;
  vagas: number;
  atualizado: string;
  cands: Candidato[];
  partidos: Partido[];
  total: { t: Totais; c: number[]; p: number[] };
  /** quem vence ao menos uma área em algum nível (scripts/pintam.mjs, ADR 0014) */
  pintam?: { c: number[]; p: number[] };
  mun: Record<string, RegistroMunicipio>;
  /** eleições antigas do acervo (scripts/historico.py): só os votos válidos, sem eleitorado, brancos e nulos */
  semTotais?: boolean;
  /** de onde vieram os resultados, quando não é o TSE (ex.: PDF do TRE; scripts/tre.py) */
  fonte?: string;
  /** proporcional sem voto de legenda na fonte: o total do partido é só a soma dos nominais */
  semLegenda?: boolean;
  /** Senado com duas vagas: cada votante deu dois votos (brancos e nulos contam por voto) */
  votosPorEleitor?: number;
  /** total do estado tirado do resultado final oficial (os municípios do mapa podem estar incompletos; scripts/oficial.py) */
  oficial?: { fonte: string; municipios: number };
  /** eleição municipal: no arquivo da UF, candidatos de todas as cidades (cada um com `mun`); no da cidade, só os dela */
  municipal?: boolean;
  /** arquivo da cidade (eleição municipal ou eleição antiga de uma cidade só, ADR 0100: também a Guanabara): UF da página */
  uf?: string;
  /** eleições antigas: município sem resultado neste cargo que votou junto com outro (mesma zona) → de quem é o resultado
   *  (scripts/juntos.py; o "z" da malha vale para todos os cargos do ano, este só para o cargo do arquivo) */
  juntos?: Record<string, string>;
  /** aviso de um município (ex.: "Resultado parcial (Jornal de Notícias, 23/01/1947).", data/tre/{ano}/{uf}.notas.csv) */
  notas?: Record<string, string>;
  /** eleição municipal antiga de uma cidade (ADR 0099): nomes das zonas e distritos da época, aviso sobre o total final,
   *  de onde vêm as áreas e o detalhamento da fonte */
  nomes?: Record<string, string>;
  aviso?: string;
  malha?: string;
  detalhe?: string;
  resumo?: undefined;
}

export interface EleitoResumo {
  nome: string;
  partido: string;
  n: string;
  votos: number;
  eleito: boolean;
  situacao: string;
}

/** Visão Brasil de cargos estaduais: vencedor por município + eleitos por UF. */
export interface ArquivoResumo {
  v: 1;
  cargo: CargoSlug;
  turno: Turno;
  abr: 'br';
  tipo: TipoCargo;
  resumo: true;
  partidos: string[];
  total: { t: Totais };
  eleitos: Record<string, EleitoResumo[]>;
  /** ibge → [índice do partido, pct × 1000, nome do vencedor] */
  mun: Record<string, [number, number, string]>;
  /** eleição municipal: prefeitos ou vereadores eleitos por partido (no lugar da lista de eleitos por UF) */
  municipal?: boolean;
  bancadas?: [string, number][];
  /** (como no ArquivoResultado) */
  juntos?: Record<string, string>;
  /** estados só com o total (sem municípios): no mapa por município ficam em cinza (scripts/resumo-br.mjs) */
  soTotal?: string[];
  /** fonte própria do resumo (prefeitos antigos do DataCross, ADR 0112) */
  fonte?: string;
}

export type Arquivo = ArquivoResultado | ArquivoResumo;

export interface Municipio {
  tse: string;
  ibge: string;
  nome: string;
  uf: string;
  capital?: boolean;
  pais?: string;
  paisNum?: string;
  nomePais?: string;
}
