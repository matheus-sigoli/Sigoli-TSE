import PAGINAS_RV from './republica-velha-paginas.json';
import ZONAS_DC from './zonas-datacross.json';
import { ehSuplementar, suplementar } from './dominio';

type RegraZonas = { cargos: string[]; ufs: string[] };
/** zonas antigas do DataCross (ADR 0109; scripts/datacross-zonas.py): por ano, os cargos e UFs com zonas */
const zonasDataCross = (ano: number): RegraZonas[] => {
  const r = (ZONAS_DC as unknown as Record<string, unknown>)[String(ano)];
  return Array.isArray(r) ? (r as RegraZonas[]) : [];
};
/** Prefeitos antigos por município do DataCross (ADR 0112): o ano tem o arquivo do estado (ou o resumo do Brasil) */
export const prefeitosDataCross = (ano: number, abr: string) => {
  const r = (ZONAS_DC as unknown as { prefeitos?: Record<string, Record<string, string[]>> }).prefeitos?.[String(ano)];
  return !!r && (abr === 'br' || Object.values(r).some((ufs) => ufs.includes(abr)));
};
/** cidades com a visão da cidade do DataCross num ano municipal sem zonas no TSE (1996, ADR 0111): `null` = sem lista */
export const cidadesDataCross = (ano: number, cargo: string, turno: number): string[] | null => {
  const r = (ZONAS_DC as unknown as { cidades?: Record<string, Record<string, string[]>> }).cidades?.[String(ano)];
  if (!r) return null;
  return r[turno > 1 ? `${cargo}-${turno}` : cargo] ?? [];
};
/** locais de votação do DataCross (ADR 0110; scripts/datacross-locais.py): por ano, cargo e UF, as cidades com locais */
const locaisDataCross = (ano: number, cargo?: string, abr?: string, ibge?: string | null) => {
  const r = (ZONAS_DC as unknown as { locais?: Record<string, Record<string, Record<string, string[]>>> }).locais?.[String(ano)];
  if (!r) return false;
  return Object.entries(r).some(([c, ufs]) => (!cargo || c === cargo)
    && Object.entries(ufs).some(([u, ibs]) => (!abr || u === abr) && (!ibge || ibs.includes(ibge))));
};
const ZONAS_DC_TEXTO = 'zonas das capitais e grandes cidades: DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz), traçado presumido onde não há mapa da época; as outras cidades, inteiras';

/**
 * Eleições do Sigoli.TSE. Para publicar um ano novo: gerar os dados em public/data/{ano}/,
 * criar as rotas /{ano}/... e marcar `disponivel: true` aqui (ver CONTEXT.md, "Outros anos").
 */
export interface Eleicao {
  ano: number;
  titulo: string;
  /** datas dos turnos, por extenso */
  datas: string;
  cargos: string;
  disponivel: boolean;
  /** destino do card quando disponível */
  rota?: string;
  /** sem locais de votação no TSE: a cidade só tem a visão por zonas */
  semLocais?: boolean;
  /** cargos sem locais num ano que tem locais (1998: o arquivo nacional de Presidente por seção não é utilizável) */
  semLocaisCargos?: string[];
  /** sem Presidente por município nos dados abertos do TSE (1998) */
  semPresidente?: boolean;
  /** sem zona eleitoral nos dados do TSE (1994: NR_ZONA = -3): só a visão por municípios */
  semZonas?: boolean;
  /** as áreas das zonas não são do próprio ano (ADR 0097): de que ano são os limites, dito no rodapé do mapa */
  zonasDe?: string;
  /** zonas só para estes cargos e UFs (1994: a votação por seção só tem Presidente, de 17 UFs) */
  zonasSo?: { cargos: string[]; ufs: string[] } | { cargos: string[]; ufs: string[] }[];
  /** só estes cargos (1989: eleição só de Presidente) */
  soCargos?: string[];
  /** de onde vêm os resultados, quando não é o TSE por município */
  fonte?: string;
  /** só resultado por estado (planilha, sem nada por município): o Brasil abre direto no mapa por estado e não há
   *  página por estado */
  soEstados?: boolean;
  /** cargos só com o resultado por estado num ano que tem outros cargos por município (ADR 0150: Presidente e Vice
   *  indiretos da ditadura, votos de cada bancada no Congresso ou no Colégio Eleitoral) */
  soEstadosCargos?: string[];
  /** eleição antiga de uma cidade só (ADR 0099: Prefeito e Vice-Prefeito de São Paulo, 1953–1992; ADR 0100: Prefeito do
   *  Rio de Janeiro, 1985–1996, e Governador/Vice da Guanabara, 1962 e 1965): os cargos (municipais, salvo `cargos`) do
   *  ano só existem nestas cidades, que abrem direto na visão da cidade com os níveis que a fonte traz (zonas eleitorais
   *  e/ou distritos da época); sem níveis, só o total da cidade no mapa do estado */
  cidadeMunicipal?: CidadeHistorica[];
}

/** cidade de uma eleição antiga de uma cidade só; `uf` pode ser uma UF extinta (a Guanabara, `gb`, que era só a cidade
 *  do Rio); `cargos`: os cargos dela no ano (se não, os municipais) */
export type CidadeHistorica = { uf: string; ibge: string; niveis: ('zonas' | 'bairros')[]; cargos?: string[] };

const SAO_PAULO = { uf: 'sp', ibge: '3550308' };
const RIO = { uf: 'rj', ibge: '3304557' };
const GUANABARA = { uf: 'gb', ibge: '3304557' };
const FONTE_SP = 'Planilha "São Paulo - Municipal" do acervo Sigoli.TSE (créditos: Politicando o Brasil)';
const FONTE_RJ = 'Planilha "Rio de Janeiro - Municipal + Guanabara - Governo" do acervo Sigoli.TSE (créditos: Politicando o Brasil; malhas das zonas da época: Politicando o Brasil)';

export const ELEICOES: Eleicao[] = [
  {
    ano: 2026, titulo: 'Eleições Gerais 2026', datas: '4 e 25 de outubro',
    cargos: 'Presidente, Governador, Senador, Deputados; Governador de Roraima (eleição suplementar de 21 de junho)', disponivel: true, rota: '/2026/br/presidente?t=2',
  },
  {
    ano: 2024, titulo: 'Eleições Municipais 2024', datas: '6 e 27 de outubro',
    cargos: 'Prefeito e Vereador', disponivel: true, rota: '/2024/sp/prefeito', soCargos: ['prefeito', 'vereador'],
  },
  {
    ano: 2022, titulo: 'Eleições Gerais 2022', datas: '2 e 30 de outubro',
    cargos: 'Presidente, Governador, Senador, Deputados', disponivel: true, rota: '/2022/br/presidente?t=2',
  },
  {
    ano: 2020, titulo: 'Eleições Municipais 2020', datas: '15 e 29 de novembro',
    cargos: 'Prefeito e Vereador; Senador de Mato Grosso (eleição suplementar de 15 de novembro)', disponivel: true, rota: '/2020/sp/prefeito', soCargos: ['prefeito', 'vereador'],
  },
  {
    ano: 2018, titulo: 'Eleições Gerais 2018', datas: '7 e 28 de outubro',
    cargos: 'Presidente, Governador, Senador, Deputados; Governador do Tocantins (eleição suplementar de 3 e 24 de junho)', disponivel: true, rota: '/2018/br/presidente?t=2',
  },
  {
    // eleição suplementar (ADR 0123): o Governador do Amazonas, depois da cassação da chapa eleita em 2014
    ano: 2017, titulo: 'Eleição Suplementar 2017', datas: '6 e 27 de agosto',
    cargos: 'Governador do Amazonas (suplementar)', disponivel: true, rota: '/2017/am/governador-suplementar?t=2', soCargos: ['governador-suplementar'],
  },
  {
    ano: 2016, titulo: 'Eleições Municipais 2016', datas: '2 e 30 de outubro',
    cargos: 'Prefeito e Vereador', disponivel: true, rota: '/2016/sp/prefeito', soCargos: ['prefeito', 'vereador'],
  },
  {
    ano: 2014, titulo: 'Eleições Gerais 2014', datas: '5 e 26 de outubro',
    cargos: 'Presidente, Governador, Senador, Deputados', disponivel: true, rota: '/2014/br/presidente?t=2',
  },
  {
    ano: 2012, titulo: 'Eleições Municipais 2012', datas: '7 e 28 de outubro',
    cargos: 'Prefeito e Vereador', disponivel: true, rota: '/2012/sp/prefeito', soCargos: ['prefeito', 'vereador'],
  },
  {
    ano: 2010, titulo: 'Eleições Gerais 2010', datas: '3 e 31 de outubro',
    cargos: 'Presidente, Governador, Senador, Deputados', disponivel: true, rota: '/2010/br/presidente?t=2',
  },
  {
    ano: 2008, titulo: 'Eleições Municipais 2008', datas: '5 e 26 de outubro',
    cargos: 'Prefeito e Vereador', disponivel: true, rota: '/2008/sp/prefeito', soCargos: ['prefeito', 'vereador'],
  },
  {
    ano: 2006, titulo: 'Eleições Gerais 2006', datas: '1º e 29 de outubro',
    cargos: 'Presidente, Governador, Senador, Deputados', disponivel: true, rota: '/2006/br/presidente?t=2',
  },
  {
    ano: 2004, titulo: 'Eleições Municipais 2004', datas: '3 e 31 de outubro',
    cargos: 'Prefeito e Vereador', disponivel: true, rota: '/2004/sp/prefeito', soCargos: ['prefeito', 'vereador'],
  },
  {
    ano: 2002, titulo: 'Eleições Gerais 2002', datas: '6 e 27 de outubro',
    cargos: 'Presidente, Governador, Senador, Deputados', disponivel: true, rota: '/2002/br/presidente?t=2',
  },
  {
    ano: 2000, titulo: 'Eleições Municipais 2000', datas: '1º e 29 de outubro',
    cargos: 'Prefeito e Vereador', disponivel: true, rota: '/2000/sp/prefeito', soCargos: ['prefeito', 'vereador'],
  },
  {
    ano: 1998, titulo: 'Eleições Gerais 1998', datas: '4 e 25 de outubro',
    cargos: 'Presidente, Governador, Senador, Deputados (Governador, Senador e Deputados também por bairro e local de votação: seção de 1998 no local em que votou em 2002; Presidente só até a zona eleitoral)', disponivel: true, rota: '/1998/br/presidente', semLocaisCargos: ['presidente'],
    zonasDe: 'locais de 1998 nos endereços de 2002',
  },
  {
    ano: 1996, titulo: 'Eleições Municipais 1996', datas: '3 de outubro e 15 de novembro',
    cargos: 'Prefeito e Vereador, por município (o TSE não publica o voto por seção de 1996); Prefeito por zona, bairro e local de votação, do DataCross, em 201 cidades: a Grande São Paulo (CEM/USP), 161 de Santa Catarina (TRE-SC) e Natal (local de 1998, estimado); Prefeito: o 2º turno e os votos dos candidatos das cidades que o TSE traz sem eles (entre elas São Paulo e o Rio no 1º turno) vêm do DataCross',
    disponivel: true, rota: '/1996/sp/prefeito', soCargos: ['prefeito', 'vereador'], semLocais: true, semZonas: true,
    fonte: 'TSE, dados abertos (votação por município e zona de 1996); DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz): 2º turno de Prefeito e as cidades sem os votos dos candidatos no TSE',
  },
  {
    ano: 1994, titulo: 'Eleições Gerais 1994', datas: '3 de outubro e 15 de novembro',
    cargos: 'Presidente, Governador, Senador, Deputados (Presidente também por zona eleitoral, em 17 UFs e no DF, com os limites das zonas de 1998; Distrito Federal: Governador, nos dois turnos, e Senador também por zona, das tabelas do anuário do DF); DataCross: Governador e Senador por zona na Grande São Paulo e em Santa Catarina, e locais de votação e bairros (Presidente em AC, AL, AM, AP, BA, GO, MA, MS, PB, PE, PI, RO, RS, SC, SE, SP e TO; Governador e Senador na Grande São Paulo e em Santa Catarina)', disponivel: true, rota: '/1994/br/presidente', semLocais: true,
    zonasDe: 'limites das zonas de 1998 (no DF, as 14 de 1998 juntadas nas 12 de 1994); cidade sem zona desenhada, pelo contorno do município',
    zonasSo: [
      { cargos: ['presidente'], ufs: ['ac', 'al', 'am', 'ap', 'ba', 'df', 'go', 'ma', 'ms', 'pb', 'pe', 'pi', 'ro', 'rs', 'sc', 'se', 'sp', 'to'] },
      { cargos: ['governador', 'senador'], ufs: ['df'] },
    ],
  },
  {
    ano: 1992, titulo: 'Eleição Municipal de 1992 em São Paulo e no Rio de Janeiro', datas: '3 de outubro e 15 de novembro',
    cargos: 'Prefeito de São Paulo e do Rio de Janeiro, 1º e 2º turno, por zona eleitoral (zonas da época); DataCross: Prefeito por município (PB e SC)', disponivel: true,
    rota: '/1992/sp/prefeito', soCargos: ['prefeito'], semLocais: true, cidadeMunicipal: [{ ...SAO_PAULO, niveis: ['zonas'] }, { ...RIO, niveis: ['zonas'] }],
    fonte: `${FONTE_SP}; dados por zona: Informações Eleitorais, SEADE/SP; Rio de Janeiro: ${FONTE_RJ}`,
  },
  {
    ano: 1993, titulo: 'Plebiscito de 1993', datas: '21 de abril',
    cargos: 'Forma de governo (República ou Monarquia) e sistema de governo (Presidencialismo ou Parlamentarismo); por município: SP, GO, DF, BA, SC e PI (os outros estados só no total do Brasil)',
    disponivel: true, rota: '/1993/br/forma', semLocais: true, semZonas: true,
    soCargos: ['forma', 'sistema'],
    fonte: 'TSE, relatórios "Resultado do Município" do plebiscito, do acervo (por município)',
  },
  {
    ano: 1990, titulo: 'Eleições 1990', datas: '3 de outubro e 25 de novembro',
    cargos: 'Governador (1º turno por município: AC, BA, CE, ES, GO, MA, MG, MS, MT, PA, PB, PE, PR, RJ, RN, RO, RS, SC e SP; mapa parcial, parte dos municípios só com o vencedor: AM e SE; só o total do estado: AL, AP, PI, RR e TO; 2º turno por município: AC, AL, AP, ES, MA, MG, PA, PB, PR, RN, RS e SP; mapa parcial: PI e RR; só o total: RO e TO), Senador (por município: BA, CE, ES, MA, MG, MS, PA, PB, PE, PI, PR, RJ, RN, RO, RS, SC e SP) e Deputados (CE, MS, PB, PE, PR, RN, RO, RS e SC); Distrito Federal: Governador, Senador e Deputados por zona eleitoral (11 zonas); DataCross: Governador (PE, PR, SC), Senador (PI, SP) e Deputados (DF, PB, PE, PR, SC) por município, Deputados com votos por partido', disponivel: true, rota: '/1990/sp/governador', semLocais: true,
    // só o DF tem zonas em 1990 (as 11 da época, ADR 0102)
    zonasSo: { cargos: ['governador', 'senador'], ufs: ['df'] },
    zonasDe: 'zonas da época reconstituídas sobre a malha do IBGE (desenho de EleData-BR, traçado estimado)',
    soCargos: ['governador', 'senador', 'deputado-federal', 'deputado-estadual'],
    fonte: 'Acervo Sigoli.TSE e TREs (por município)',
  },
  {
    ano: 1989, titulo: 'Eleição Presidencial 1989', datas: '15 de novembro e 17 de dezembro',
    cargos: 'Presidente (Distrito Federal também por zona eleitoral, nos dois turnos); DataCross: Prefeito por município (SC (os municípios criados em 1988 e 1989))', disponivel: true, rota: '/1989/br/presidente?t=2', semLocais: true, soCargos: ['presidente', 'prefeito'],
    zonasSo: { cargos: ['presidente'], ufs: ['df'] }, zonasDe: 'as 11 zonas do desenho de 1990 (EleData-BR, traçado estimado)',
    fonte: 'Geografia do Voto (IpeaData com correções), conferido com o TSE por UF',
  },
  {
    ano: 1988, titulo: 'Eleições de 1988', datas: '15 de novembro',
    cargos: 'Governador do Tocantins (primeira eleição do estado, criado pela Constituição de 1988) e Prefeito de São Paulo e do Rio de Janeiro (por zona eleitoral, zonas da época; no Rio, por zona só o resultado parcial dos cinco primeiros); DataCross: Prefeito por município (CE, PB, SC)', disponivel: true, rota: '/1988/to/governador',
    semLocais: true, semZonas: true, soCargos: ['governador', 'prefeito'], cidadeMunicipal: [{ ...SAO_PAULO, niveis: ['zonas'] }, { ...RIO, niveis: ['zonas'] }],
    fonte: `Acervo Sigoli.TSE (votos válidos por município); Prefeito: ${FONTE_SP} e ${FONTE_RJ}`,
  },
  {
    ano: 1986, titulo: 'Eleições 1986', datas: '15 de novembro',
    cargos: 'Governador (por município: BA, CE, ES, MA, MG, MS, MT, PB, PE, PI, PR, RJ, RS, SC, SE e SP; mapa parcial, parte dos municípios só com o vencedor: AC, AM, PA, RN e RO; só o total do estado: AL e GO), Senador (por município: BA, CE, ES, MA, MG, MS, PB, PE, PI, PR, RJ, RS, SC, SE e SP; no RJ, votos por partido) e Deputados (Federal: CE, ES, MS, PB, PE, RS e SC; Estadual: CE, ES, MS, PB, PE e SC); São Paulo: Governador e Senador também por zona eleitoral (35 zonas na capital; Governador: Fundação Seade); Distrito Federal: Senador e Deputado Federal por zona eleitoral (11 zonas, votos por partido); DataCross: Governador (PR, SC), Senador (BA) e Deputados (DF, ES, MS, PB, PE, SC) por município, Deputados com votos por partido', disponivel: true, rota: '/1986/sp/governador', semLocais: true,
    // zonas só no Senador de São Paulo (35 zonas na capital, malha de 1985–1992; ADR 0105)
    zonasSo: [{ cargos: ['senador'], ufs: ['sp', 'df'] }, { cargos: ['governador'], ufs: ['sp'] }], zonasDe: 'SP: zonas da capital da malha de 1985 a 1992 do acervo (Politicando o Brasil), fora dela cada município; DF: as 11 zonas do desenho de 1990 (EleData-BR, traçado estimado)', soCargos: ['governador', 'senador', 'deputado-federal', 'deputado-estadual'],
    fonte: 'Acervo Sigoli.TSE e TREs (por município)',
  },
  {
    ano: 1985, titulo: 'Eleições de 1985: Colégio Eleitoral e Prefeitos de São Paulo e do Rio de Janeiro', datas: '15 de novembro',
    cargos: 'Presidente (Colégio Eleitoral, 15 de janeiro: Tancredo Neves × Paulo Maluf, por estado); Prefeito de São Paulo, por zona eleitoral (zonas da época) e por distrito/subdistrito de 1985 (casados com os distritos atuais do IBGE); Prefeito do Rio de Janeiro, por zona eleitoral (zonas da época); DataCross: Prefeito por município (SC (os municípios novos))', disponivel: true,
    rota: '/1985/sp/prefeito', soCargos: ['presidente', 'prefeito'], soEstadosCargos: ['presidente'], semLocais: true, cidadeMunicipal: [{ ...SAO_PAULO, niveis: ['zonas', 'bairros'] }, { ...RIO, niveis: ['zonas'] }],
    fonte: `${FONTE_SP}; dados por zona e distrito: Informações Eleitorais, SEADE/SP; Rio de Janeiro: ${FONTE_RJ}`,
  },
  {
    ano: 1982, titulo: 'Eleições 1982', datas: '15 de novembro',
    cargos: 'Governador e Senador (PB); DataCross: Senador (CE, ES, MA, MS, PE, PR, RS, SP) por município; DataCross: Deputado Federal (CE, MS, PB, PE, PR, RS) e Deputado Estadual (CE, MS, PB, PE, PR) por município, votos por partido; DataCross: Prefeito por município (MS, PB, SC, SP); cidade de São Paulo: Governador e Senador por zona e distrito (Fundação Seade)', disponivel: true, rota: '/1982/br/governador', semLocais: true, semZonas: true, soCargos: ['governador', 'senador', 'deputado-federal', 'deputado-estadual', 'prefeito'],
    // cidade de São Paulo por zona e distrito, Fundação Seade (ADR 0115): abre ao clicar na capital
    cidadeMunicipal: [{ ...SAO_PAULO, niveis: ['zonas', 'bairros'], cargos: ['governador', 'senador'] }],
    fonte: 'Acervo Sigoli.TSE e TRE-PB (por município) e TSE, Dados Estatísticos de 1982 (total de cada estado)',
  },
  {
    ano: 1978, titulo: 'Eleições 1978', datas: '15 de novembro',
    cargos: 'Presidente (Colégio Eleitoral, 15 de outubro: João Figueiredo × Euler Bentes Monteiro, por estado); Senador (CE, MT, PB, PE, RS e SP; PE por partido) e Deputados (CE e RS); DataCross: Senador (ES, MA, PR) por município; DataCross: Deputado Federal (ES, MA, PB, PR) e Deputado Estadual (ES, MA, PB, PR) por município, votos por partido; cidade de São Paulo: Senador por zona e distrito (Fundação Seade)', disponivel: true, rota: '/1978/sp/senador', semLocais: true, semZonas: true,
    soCargos: ['presidente', 'senador', 'deputado-federal', 'deputado-estadual'], soEstadosCargos: ['presidente'],
    // cidade de São Paulo por zona e distrito, Fundação Seade (ADR 0115): abre ao clicar na capital
    cidadeMunicipal: [{ ...SAO_PAULO, niveis: ['zonas', 'bairros'], cargos: ['senador'] }],
    fonte: 'Acervo Sigoli.TSE, TRE-CE, TRE-PB, TRE-PE e TRE-RS (por município)',
  },
  {
    ano: 1976, titulo: 'Eleições Municipais de 1976', datas: '15 de novembro',
    cargos: 'Prefeito por município: Ceará (TRE-CE), Paraíba (TRE-PB) e São Paulo (Fundação Seade), do DataCross',
    disponivel: true, rota: '/1976/sp/prefeito', semLocais: true, semZonas: true,
    soCargos: ['prefeito'],
    fonte: 'DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz): Fundação Seade, TRE-PB e TRE-CE',
  },
  {
    ano: 1974, titulo: 'Eleições 1974', datas: '15 de novembro',
    cargos: 'Presidente (Colégio Eleitoral, 15 de janeiro: Ernesto Geisel × Ulysses Guimarães, por estado); Senador (CE, MT, RS e SP; MT por partido) e Deputados (RS); Paraíba: Senador (TRE-PB, por município); DataCross: Senador (ES, MA, PE, SC) por município; DataCross: Deputado Federal (CE, ES, MA, PB, PE, PR, SC) e Deputado Estadual (CE, ES, MA, PB, PE, PR) por município, votos por partido; cidade de São Paulo: Senador por zona e distrito (Fundação Seade)', disponivel: true, rota: '/1974/sp/senador', semLocais: true, semZonas: true,
    soCargos: ['presidente', 'senador', 'deputado-federal', 'deputado-estadual'], soEstadosCargos: ['presidente'],
    // cidade de São Paulo por zona e distrito, Fundação Seade (ADR 0115): abre ao clicar na capital
    cidadeMunicipal: [{ ...SAO_PAULO, niveis: ['zonas', 'bairros'], cargos: ['senador'] }],
    fonte: 'TRE-RS, TRE-CE, TRE-MT e acervo Sigoli.TSE (por município)',
  },
  {
    ano: 1970, titulo: 'Eleições 1970', datas: '15 de novembro',
    cargos: 'Senador (PR e RS) e Deputado Federal (RS); Paraíba: Senador (só o total) (TRE-PB, por município); DataCross: Senador (CE, ES, PE, SC) por município; DataCross: Deputado Federal (ES, PE, PR, SC) e Deputado Estadual (PE, PR) por município, votos por partido', disponivel: true, rota: '/1970/pr/senador', semLocais: true, semZonas: true,
    soCargos: ['senador', 'deputado-federal', 'deputado-estadual'],
    fonte: 'TRE-RS e TRE-PR (por município)',
  },
  {
    ano: 1969, titulo: 'Eleições Municipais de 1969 na Paraíba', datas: '',
    cargos: 'Prefeito por município, só na Paraíba (TRE-PB, do DataCross; em 1968 e 1969 cada município votou num dos dois anos)',
    disponivel: true, rota: '/1969/pb/prefeito', semLocais: true, semZonas: true,
    soCargos: ['prefeito'],
    fonte: 'DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz): TRE-PB',
  },
  {
    ano: 1968, titulo: 'Eleições Municipais de 1968 na Paraíba', datas: '',
    cargos: 'Prefeito por município, só na Paraíba (TRE-PB, do DataCross; em 1968 e 1969 cada município votou num dos dois anos)',
    disponivel: true, rota: '/1968/pb/prefeito', semLocais: true, semZonas: true,
    soCargos: ['prefeito'],
    fonte: 'DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz): TRE-PB',
  },
  {
    ano: 1966, titulo: 'Eleições 1966', datas: '15 de novembro',
    cargos: 'Presidente (Congresso, 3 de outubro: Costa e Silva, sem oposição, por estado); Senador (CE, PR e RS), Deputado Federal (CE e RS) e Deputado Estadual (CE); Paraíba: Senador (TRE-PB, por município); DataCross: Senador (ES, PE) por município; DataCross: Deputado Federal (ES, PB, PE, PR) e Deputado Estadual (ES, PB, PE, PR) por município, votos por partido; DataCross: Prefeito por município (CE)', disponivel: true, rota: '/1966/ce/senador', semLocais: true, semZonas: true,
    soCargos: ['presidente', 'senador', 'deputado-federal', 'deputado-estadual', 'prefeito'], soEstadosCargos: ['presidente'],
    fonte: 'TRE-RS, TRE-CE e TRE-PR (por município)',
  },
  {
    ano: 1965, titulo: 'Eleições 1965', datas: '3 de outubro',
    cargos: 'Prefeito e Vice-Prefeito de São Paulo (só o total da cidade, TRE-SP); Governador (por município: AL, MA, MG, MT, RN e SC; Guanabara por zona eleitoral; só o total do estado, da Wikipedia: GO, PA e PR); Paraíba: Governador (TRE-PB, por município); DataCross: Governador (PR) por município', disponivel: true, rota: '/1965/mg/governador', semLocais: true, semZonas: true,
    soCargos: ['governador', 'prefeito', 'vice-prefeito'], cidadeMunicipal: [{ ...SAO_PAULO, niveis: [] }, { ...GUANABARA, niveis: ['zonas'], cargos: ['governador'] }],
    fonte: `TRE-MG, TRE-SC e planilhas do acervo (por município); Guanabara: ${FONTE_RJ}`,
  },
  {
    ano: 1964, titulo: 'Eleições de 1964: Congresso (Presidente e Vice) e Prefeitos na Paraíba', datas: '11 de abril',
    cargos: 'Presidente (Castelo Branco) e Vice-Presidente (José Maria Alkmin, no 2º escrutínio) eleitos pelo Congresso, por estado; Prefeito por município, só na Paraíba (TRE-PB, do DataCross)',
    disponivel: true, rota: '/1964/br/presidente', semLocais: true, semZonas: true,
    soCargos: ['presidente', 'vice-presidente', 'prefeito'], soEstadosCargos: ['presidente', 'vice-presidente'],
    fonte: 'DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz): TRE-PB',
  },
  {
    ano: 1963, titulo: 'Referendo de 1963', datas: '6 de janeiro',
    cargos: 'Referendo do parlamentarismo («Aprova o ato adicional que instituiu o parlamentarismo?»): o Não venceu e o presidencialismo voltou; por município em 22 estados e territórios (Pernambuco sem cerca de 10% dos votos, Piauí sem 2%), São Paulo e Maranhão só com o total do estado; DataCross: Prefeito por município (PB)',
    disponivel: true, rota: '/1963/br/sistema', semLocais: true, semZonas: true,
    soCargos: ['sistema', 'prefeito'],
    fonte: 'DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz): TSE, Seção de Arquivo: Referendo de 1963; por município, boletins do TSE e dos TREs, em planilha de pesquisador',
  },
  {
    ano: 1962, titulo: 'Eleições 1962', datas: '7 de outubro',
    cargos: 'Governador e Senador (ES, PE e RS; PE por zona eleitoral) Vice-Governador (CE, só o total do estado; Guanabara por zona eleitoral) e Deputados (RS); Paraíba: Senador (TRE-PB, por município); Sergipe: Governador (por município); Governador só com o total do estado, da Wikipedia: AC, AM, BA, CE, PI, RJ e SP; Senador e Vice-Governador dos demais estados: só o total do estado (FGV CPDOC); DataCross: Vice-governador (PE) por município; DataCross: Deputado Federal (ES, PB, PR) e Deputado Estadual (ES, PB, PR) por município, votos por partido; DataCross: Senador (PR, SC) por município; DataCross: Prefeito por município (CE)', disponivel: true, rota: '/1962/pe/governador', semLocais: true, semZonas: true,
    soCargos: ['governador', 'vice-governador', 'senador', 'deputado-federal', 'deputado-estadual', 'prefeito'],
    cidadeMunicipal: [{ ...GUANABARA, niveis: ['zonas'], cargos: ['vice-governador'] }],
    fonte: 'TRE-RS e TRE-ES (por município) e TRE-PE, Relatório Final das Eleições de 1962 (por zona eleitoral); Guanabara (Vice-Governador por zona): planilha "Rio de Janeiro - Municipal + Guanabara - Governo" do acervo (créditos: Politicando o Brasil); FGV CPDOC, Banco de dados eleitorais do Brasil (org. Jairo Nicolau, digitado dos Dados Estatísticos do TSE; totais dos estados)',
  },
  {
    ano: 1961, titulo: 'Eleição Municipal de 1961 em São Paulo', datas: '26 de março',
    cargos: 'Prefeito e Vice-Prefeito de São Paulo, por distrito/subdistrito da época (casados com os distritos atuais do IBGE)', disponivel: true,
    rota: '/1961/sp/prefeito', soCargos: ['prefeito', 'vice-prefeito'], semLocais: true, cidadeMunicipal: [{ ...SAO_PAULO, niveis: ['bairros'] }],
    fonte: `${FONTE_SP}; votos por distrito: livro "Voto é Memória"`,
  },
  {
    ano: 1960, titulo: 'Eleições 1960', datas: '3 de outubro',
    cargos: 'Presidente e Vice-Presidente (todo o Brasil, menos Amapá e Rio Branco) Governador (por município: AL, MG, PR e SC; só o total do estado, da Wikipedia: GB, GO, MA, MT, PA, PB e RN) e Vice-Governador (MG; SC só o total); Vice-Governador dos demais estados: só o total do estado (FGV CPDOC); DataCross: Governador (MT), Vice-governador (MT) por município', disponivel: true, rota: '/1960/br/presidente', semLocais: true, semZonas: true,
    soCargos: ['presidente', 'vice-presidente', 'governador', 'vice-governador'],
    fonte: 'Acervo Sigoli.TSE (mapas de apuração de Presidente e Vice por município), TRE-MG, TRE-PR e TRE-SC (por município); total do Brasil pelo IBGE; FGV CPDOC, Banco de dados eleitorais do Brasil (org. Jairo Nicolau, digitado dos Dados Estatísticos do TSE; totais dos estados)',
  },
  {
    ano: 1959, titulo: 'Eleições Municipais de 1959 na Paraíba', datas: '',
    cargos: 'Prefeito por município, só na Paraíba (TRE-PB, do DataCross)',
    disponivel: true, rota: '/1959/pb/prefeito', semLocais: true, semZonas: true,
    soCargos: ['prefeito'],
    fonte: 'DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz): TRE-PB',
  },
  {
    ano: 1958, titulo: 'Eleições 1958', datas: '3 de outubro',
    cargos: 'Governador (BA, CE, RS e SP; AM, ES, GO, PE, PI, RJ e SE só o total do estado, da Wikipedia), Senador (BA, CE, PE e RS; PE por zona eleitoral) Vice-Governador (BA, CE e PE; PE por zona eleitoral; SP só o total) e Deputados (RS); Paraíba: Senador (TRE-PB, por município); Senador e Vice-Governador dos demais estados: só o total do estado (FGV CPDOC); DataCross: Senador (PR, SC) por município; DataCross: Deputado Federal (PB, PE, SC) e Deputado Estadual (PB, PE) por município, votos por partido; DataCross: Prefeito por município (CE)', disponivel: true, rota: '/1958/ba/governador', semLocais: true, semZonas: true,
    soCargos: ['governador', 'vice-governador', 'senador', 'deputado-federal', 'deputado-estadual', 'prefeito'],
    fonte: 'TRE-RS, TRE-BA, TRE-CE, TRE-PE e acervo Sigoli.TSE (por município); FGV CPDOC, Banco de dados eleitorais do Brasil (org. Jairo Nicolau, digitado dos Dados Estatísticos do TSE; totais dos estados)',
  },
  {
    ano: 1957, titulo: 'Eleição Municipal de 1957 em São Paulo', datas: '21 de março',
    cargos: 'Prefeito e Vice-Prefeito de São Paulo, por zona eleitoral e distrito/subdistrito da época (casados com os distritos atuais do IBGE)', disponivel: true,
    rota: '/1957/sp/prefeito', soCargos: ['prefeito', 'vice-prefeito'], semLocais: true, cidadeMunicipal: [{ ...SAO_PAULO, niveis: ['zonas', 'bairros'] }],
    fonte: `${FONTE_SP}; votos por distrito: livro "Voto é Memória"`,
  },
  {
    ano: 1955, titulo: 'Eleições 1955', datas: '3 de outubro',
    cargos: 'Prefeito e Vice-Prefeito de São Paulo (eleição suplementar de 22 de maio, por zona eleitoral e subdistrito da época); Presidente e Vice-Presidente (todo o Brasil) e Governador (AL, MG, MT, PR e SC; MG por zona eleitoral; MA, PA e RN só o total do estado, da Wikipedia) e Vice-Governador (MG e MT; MG por zona eleitoral, MT por junta apuradora; SC só o total do estado, da Wikipedia); Paraíba: Governador, Vice-Governador (TRE-PB, por município); Vice-Governador dos demais estados: só o total do estado (FGV CPDOC); DataCross: Prefeito por município (PB)', disponivel: true, rota: '/1955/br/presidente', semLocais: true, semZonas: true,
    soCargos: ['presidente', 'vice-presidente', 'governador', 'vice-governador', 'prefeito', 'vice-prefeito'],
    cidadeMunicipal: [{ ...SAO_PAULO, niveis: ['zonas', 'bairros'] }],
    fonte: 'Acervo Sigoli.TSE (banco de dados de Presidente e Vice por município), TRE-MG (por zona eleitoral), TRE-PR e TRE-SC (por município); FGV CPDOC, Banco de dados eleitorais do Brasil (org. Jairo Nicolau, digitado dos Dados Estatísticos do TSE; totais dos estados)',
  },
  {
    ano: 1954, titulo: 'Eleições 1954', datas: '3 de outubro',
    cargos: 'Governador (BA, CE, ES, PE, RJ e RS; AM, GO, PI, SE e SP só o total do estado, da Wikipedia), Senador (BA, CE, ES, MT, PE, RJ e RS; PE por zona eleitoral, MT por junta apuradora) Vice-Governador (CE e RJ) e Deputados (RS); Paraíba: Senador (TRE-PB, por município); Senador e Vice-Governador dos demais estados: só o total do estado (FGV CPDOC); DataCross: Deputado Federal (ES, PB, PE) e Deputado Estadual (ES, PB, PE) por município, votos por partido', disponivel: true, rota: '/1954/ba/governador', semLocais: true, semZonas: true,
    soCargos: ['governador', 'vice-governador', 'senador', 'deputado-federal', 'deputado-estadual'],
    fonte: 'TRE-RS, TRE-BA, TRE-CE, TRE-ES, TRE-RJ, TRE-PE (por zona) e acervo Sigoli.TSE (por município); FGV CPDOC, Banco de dados eleitorais do Brasil (org. Jairo Nicolau, digitado dos Dados Estatísticos do TSE; totais dos estados)',
  },
  {
    ano: 1953, titulo: 'Eleição Municipal de 1953 em São Paulo', datas: '',
    cargos: 'Prefeito e Vice-Prefeito de São Paulo, por zona eleitoral e distrito/subdistrito da época (casados com os distritos atuais do IBGE)', disponivel: true,
    rota: '/1953/sp/prefeito', soCargos: ['prefeito', 'vice-prefeito'], semLocais: true, cidadeMunicipal: [{ ...SAO_PAULO, niveis: ['zonas', 'bairros'] }],
    fonte: `${FONTE_SP}; votos por distrito: livro "Voto é Memória"`,
  },
  {
    ano: 1951, titulo: 'Eleições Municipais de 1951 na Paraíba', datas: '',
    cargos: 'Prefeito por município, só na Paraíba (TRE-PB, do DataCross)',
    disponivel: true, rota: '/1951/pb/prefeito', semLocais: true, semZonas: true,
    soCargos: ['prefeito'],
    fonte: 'DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz): TRE-PB',
  },
  {
    ano: 1950, titulo: 'Eleições 1950', datas: '3 de outubro',
    cargos: 'Presidente e Vice-Presidente (por enquanto AL, AM, AP, CE, ES, MA, MG, MT, PB, PE, PR, RJ, RN, RS, SC, SE e o Distrito Federal; MG por zona eleitoral), Governador (por município: AL, BA, CE, MA, MG, RS e SC, MG por zona eleitoral, RS por junta apuradora; só o total do estado, da Wikipedia: AM, ES, GO, MT, PA, PE, PI, PR, RJ, RN, SE e SP) e Senador (CE, RS e SC) e Vice-Governador (CE e MG; MG por zona eleitoral); Paraíba: Governador, Vice-Governador, Senador (TRE-PB, por município); Senador e Vice-Governador dos demais estados: só o total do estado (FGV CPDOC); DataCross: Governador (ES, PE), Senador (ES, PE), Vice-governador (ES) por município; DataCross: Deputado Federal (PB, PE, RS) e Deputado Estadual (PB, PE, RS) por município, votos por partido', disponivel: true, rota: '/1950/br/presidente', semLocais: true, semZonas: true,
    soCargos: ['presidente', 'vice-presidente', 'governador', 'vice-governador', 'senador', 'deputado-federal', 'deputado-estadual'],
    fonte: 'TRE-BA, TRE-CE, TRE-SC, TRE-MG (por zona eleitoral) e acervo Sigoli.TSE (banco de dados de Presidente e Vice e planilhas por município), NUPERGS/UFRGS (RS, por junta apuradora); FGV CPDOC, Banco de dados eleitorais do Brasil (org. Jairo Nicolau, digitado dos Dados Estatísticos do TSE; totais dos estados)',
  },
  {
    ano: 1947, titulo: 'Eleições 1947', datas: '19 de janeiro',
    cargos: 'Governador (por município: AL, BA, CE, MG, PE, PR, RS, SC e SP, MG, PE e SC por zona eleitoral, RS por junta apuradora, AL por grupo de municípios; só o total do estado, da Wikipedia: AM, ES, GO, MA, MT, PA, PI, RJ, RN e SE) e Senador (PE, por zona eleitoral); Paraíba: Governador, Vice-Governador, Senador (TRE-PB, por município); Senador dos demais estados: só o total do estado (FGV CPDOC); DataCross: Senador (SC) por município; DataCross: Deputado Federal (SC) e Deputado Estadual (PB, PE, RS, SC) por município, votos por partido; DataCross: Prefeito por município (CE, PB)', disponivel: true, rota: '/1947/mg/governador', semLocais: true, semZonas: true,
    soCargos: ['governador', 'vice-governador', 'senador', 'deputado-federal', 'deputado-estadual', 'prefeito'],
    fonte: 'TRE-MG, TRE-PE e TRE-SC (por zona eleitoral), TRE-BA, Diário Oficial de Alagoas e acervo Sigoli.TSE (por município; SP: jornais O Estado de S. Paulo e Jornal de Notícias), NUPERGS/UFRGS (RS, por junta apuradora); FGV CPDOC, Banco de dados eleitorais do Brasil (org. Jairo Nicolau, digitado dos Dados Estatísticos do TSE; totais dos estados)',
  },
  {
    ano: 1945, titulo: 'Eleição Presidencial de 1945', datas: '2 de dezembro',
    cargos: 'Presidente (por estado, inclui os territórios de 1943–1946; por município só a Paraíba, TRE-PB; cidade de São Paulo por subdistrito) e Senador (Paraíba, por município); Senador dos demais estados: só o total do estado (FGV CPDOC); DataCross: Presidente (ES, PE, PI, PR, SC), Senador (PE, PR, SC) por município; DataCross: Deputado Federal (ES, PB, PE, PR, RS, SC) por município, votos por partido', disponivel: true, rota: '/1945/br/presidente?det=uf',
    soCargos: ['presidente', 'senador', 'deputado-federal'], semLocais: true, semZonas: true,
    // Presidente na cidade de São Paulo por subdistrito (ADR 0104): só abre a cidade ao clicar nela no mapa do estado
    cidadeMunicipal: [{ ...SAO_PAULO, niveis: ['bairros'], cargos: ['presidente'] }],
    fonte: 'Planilha "Eleições Presidenciais por Estado (1881-1930)" do acervo Sigoli.TSE (votos por estado) e TRE-PB, Sistema de Histórico de Eleições (Paraíba por município); FGV CPDOC, Banco de dados eleitorais do Brasil (org. Jairo Nicolau, digitado dos Dados Estatísticos do TSE; totais dos estados)',
  },
  {
    ano: 1930, titulo: 'Eleição Presidencial de 1930', datas: '1º de março',
    cargos: 'Presidente e Vice-Presidente (por estado); Governador (Presidente do estado) (BA, MG, PE, SC e SE), Vice (MG); só o total do estado onde não diz «por município»; DataCross: Vice-Presidente e Senador (MG) por município', disponivel: true, rota: '/1930/br/presidente?det=uf',
    soCargos: ['presidente', 'vice-presidente', 'governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilha "Eleições Presidenciais por Estado (1881-1930)" do acervo Sigoli.TSE, compilada por Ryden_BR (votos por estado); Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1929, titulo: 'Eleições estaduais de 1929', datas: '',
    cargos: 'Governador (Presidente do estado) (AM e GO), Vice (GO); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1929/br/governador?det=uf',
    soCargos: ['governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1928, titulo: 'Eleições estaduais de 1928', datas: '',
    cargos: 'Governador (Presidente do estado) (AL, CE, ES, PA, PB e PI; por município: ES e PI), Vice (AL, ES e PB; por município: ES); só o total do estado onde não diz «por município»; DataCross: Governador e Vice (AL) por município', disponivel: true, rota: '/1928/es/governador',
    soCargos: ['governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1927, titulo: 'Eleições estaduais de 1927', datas: '',
    cargos: 'Governador (Presidente do estado) (BA, PR, RJ, RN, RS, SE e SP), Vice (PR, RJ, RN, RS e SP); só o total do estado onde não diz «por município»; DataCross: Governador (RN) por município', disponivel: true, rota: '/1927/br/governador?det=uf',
    soCargos: ['governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1926, titulo: 'Eleição Presidencial de 1926', datas: '1º de março',
    cargos: 'Presidente e Vice-Presidente (por estado); Governador (Presidente do estado) (MG, PE, SC e SE), Vice (MG e SC); só o total do estado onde não diz «por município»; DataCross: Presidente e Vice (PE, PR) por município', disponivel: true, rota: '/1926/br/presidente?det=uf',
    soCargos: ['presidente', 'vice-presidente', 'governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilha "Eleições Presidenciais por Estado (1881-1930)" do acervo Sigoli.TSE, compilada por Ryden_BR (votos por estado); Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1925, titulo: 'Eleições estaduais de 1925', datas: '',
    cargos: 'Governador (Presidente do estado) (AM); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1925/br/governador?det=uf',
    soCargos: ['governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1924, titulo: 'Eleições estaduais de 1924', datas: '',
    cargos: 'Governador (Presidente do estado) (AL, CE, ES, MG, PA e SP), Vice (AL, ES e SP), Senador (AL, AM, BA, ES, GO, MA, MG, MT, PA, PB, PE, PR, RJ, RN, RS, SC, SE e SP); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1924/br/governador?det=uf',
    soCargos: ['governador', 'vice-governador', 'senador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1923, titulo: 'Eleições estaduais de 1923', datas: '',
    cargos: 'Governador (Presidente do estado) (BA, PR, RJ e RN), Vice (PR e RJ); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1923/br/governador?det=uf',
    soCargos: ['governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1922, titulo: 'Eleição Presidencial de 1922', datas: '1º de março',
    cargos: 'Presidente e Vice-Presidente (por estado); Governador (Presidente do estado) (MG, PE, RS e SE; por município: MG e RS), Vice (MG; por município: MG); só o total do estado onde não diz «por município»; DataCross: Presidente (AM, BA, CE, MG, PR, RJ, SP) e Vice (AM, BA, CE, MG, RJ, SP) por município', disponivel: true, rota: '/1922/br/presidente?det=uf',
    soCargos: ['presidente', 'vice-presidente', 'governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilha "Eleições Presidenciais por Estado (1881-1930)" do acervo Sigoli.TSE, compilada por Ryden_BR (votos por estado); Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1921, titulo: 'Eleições estaduais de 1921', datas: '',
    cargos: 'Governador (Presidente do estado) (AL; por município: AL), Vice (AL; por município: AL); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1921/al/governador',
    soCargos: ['governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1920, titulo: 'Eleição Suplementar de 1920', datas: '',
    cargos: 'Vice-Presidente (suplementar; só por estado); Governador (Presidente do estado) (AM, BA, CE, ES, PA, PB, PI e SP; por município: SP), Vice (ES, PB, PI e SP; por município: SP); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1920/br/presidente?det=uf',
    soCargos: ['vice-presidente', 'governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilha "Eleições Presidenciais por Estado (1881-1930)" do acervo Sigoli.TSE, compilada por Ryden_BR (votos por estado); Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1919, titulo: 'Eleição Suplementar de 1919', datas: '13 de abril',
    cargos: 'Presidente (suplementar; só por estado); Governador (Presidente do estado) (PE, PR e RN), Vice (PR e RN); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1919/br/presidente?det=uf',
    soCargos: ['presidente', 'governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilha "Eleições Presidenciais por Estado (1881-1930)" do acervo Sigoli.TSE, compilada por Ryden_BR (votos por estado); Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1918, titulo: 'Eleição Presidencial de 1918', datas: '1º de março',
    cargos: 'Presidente e Vice-Presidente (por estado); Governador (Presidente do estado) (AL, MG, RJ, SC e SE; por município: AL), Vice (AL, MG, RJ e SC; por município: AL); só o total do estado onde não diz «por município»; DataCross: Presidente, Vice e Senador (PR) por município', disponivel: true, rota: '/1918/br/presidente?det=uf',
    soCargos: ['presidente', 'vice-presidente', 'governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilha "Eleições Presidenciais por Estado (1881-1930)" do acervo Sigoli.TSE, compilada por Ryden_BR (votos por estado); Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1917, titulo: 'Eleições estaduais de 1917', datas: '',
    cargos: 'Governador (Presidente do estado) (GO, MA e RS), Vice (GO e MA); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1917/br/governador?det=uf',
    soCargos: ['governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1916, titulo: 'Eleições estaduais de 1916', datas: '',
    cargos: 'Governador (Presidente do estado) (AM, CE, ES, PA, PB, PI e SP; por município: PI e SP), Vice (CE, ES, PB, PI e SP; por município: SP); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1916/pi/governador',
    soCargos: ['governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1915, titulo: 'Eleições estaduais de 1915', datas: '',
    cargos: 'Governador (Presidente do estado) (AL, MT, PE e PR), Vice (AL e MT), Senador (AL, AM, BA, CE, Distrito Federal, ES, GO, MA, MG, MT, PA, PB, PE, PI, PR, RJ, RN, RS, SC, SE e SP; por município: CE e PE); só o total do estado onde não diz «por município»; DataCross: Governador e Vice (AL) por município', disponivel: true, rota: '/1915/br/governador?det=uf',
    soCargos: ['governador', 'vice-governador', 'senador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1914, titulo: 'Eleição Presidencial de 1914', datas: '1º de março',
    cargos: 'Presidente e Vice-Presidente (por estado); Governador (Presidente do estado) (CE, MA, MG, RJ, SC e SE), Vice (MG, RJ e SC); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1914/br/presidente?det=uf',
    soCargos: ['presidente', 'vice-presidente', 'governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilha "Eleições Presidenciais por Estado (1881-1930)" do acervo Sigoli.TSE, compilada por Ryden_BR (votos por estado); Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1913, titulo: 'Eleições estaduais de 1913', datas: '',
    cargos: 'Governador (Presidente do estado) (GO, MA e RN); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1913/br/governador?det=uf',
    soCargos: ['governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1912, titulo: 'Eleições estaduais de 1912', datas: '',
    cargos: 'Governador (Presidente do estado) (AL, AM, BA, CE, ES, PA, PB, PI, RS e SP; por município: PI e SP), Vice (AL, AM, ES, PB, PI e SP; por município: PI e SP), Senador (AL, AM, BA, CE, Distrito Federal, ES, GO, MA, MG, MT, PA, PB, PE, PI, PR, RJ, RN, RS, SC, SE e SP); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1912/pi/governador',
    soCargos: ['governador', 'vice-governador', 'senador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1911, titulo: 'Eleições estaduais de 1911', datas: '',
    cargos: 'Governador (Presidente do estado) (MT, PE, PR e SE), Vice (MT, PR e SE); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1911/br/governador?det=uf',
    soCargos: ['governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1910, titulo: 'Eleição Presidencial de 1910', datas: '1º de março',
    cargos: 'Presidente e Vice-Presidente (por estado); Governador (Presidente do estado) (MG, RJ e SC; por município: MG e RJ), Vice (MG, RJ e SC; por município: MG e RJ); só o total do estado onde não diz «por município»; DataCross: Presidente (MT, PR, RS, SC) por município', disponivel: true, rota: '/1910/br/presidente?det=uf',
    soCargos: ['presidente', 'vice-presidente', 'governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilha "Eleições Presidenciais por Estado (1881-1930)" do acervo Sigoli.TSE, compilada por Ryden_BR (votos por estado); Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1909, titulo: 'Eleições estaduais de 1909', datas: '',
    cargos: 'Governador (Presidente do estado) (AL, GO, MA, MG e PI), Vice (MA); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1909/br/governador?det=uf',
    soCargos: ['governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1908, titulo: 'Eleições estaduais de 1908', datas: '',
    cargos: 'Governador (Presidente do estado) (AM, BA, CE, ES, PA, PI, PR, SE e SP; por município: SP), Vice (AM, CE, ES, PI, PR e SP; por município: SP); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1908/sp/governador',
    soCargos: ['governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1907, titulo: 'Eleições estaduais de 1907', datas: '',
    cargos: 'Governador (Presidente do estado) (PE, RN e RS); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1907/br/governador?det=uf',
    soCargos: ['governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1906, titulo: 'Eleição Presidencial de 1906', datas: '1º de março',
    cargos: 'Presidente e Vice-Presidente (por estado); Governador (Presidente do estado) (AL, MG, RJ, RN e SC), Vice (AL, MG, RJ e SC), Senador (AL; por município: AL); só o total do estado onde não diz «por município»; DataCross: Presidente e Vice (PR) por município', disponivel: true, rota: '/1906/br/presidente?det=uf',
    soCargos: ['presidente', 'vice-presidente', 'governador', 'vice-governador', 'senador'], semLocais: true, semZonas: true,
    fonte: 'Planilha "Eleições Presidenciais por Estado (1881-1930)" do acervo Sigoli.TSE, compilada por Ryden_BR (votos por estado); Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1905, titulo: 'Eleições estaduais de 1905', datas: '',
    cargos: 'Governador (Presidente do estado) (GO e SE), Vice (GO e SE); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1905/br/governador?det=uf',
    soCargos: ['governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1904, titulo: 'Eleições estaduais de 1904', datas: '',
    cargos: 'Governador (Presidente do estado) (AM, BA, ES, PA, PI e SP; por município: SP), Vice (AM, ES, PI e SP; por município: SP); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1904/sp/governador',
    soCargos: ['governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1903, titulo: 'Eleição Suplementar de 1903', datas: '',
    cargos: 'Vice-Presidente (suplementar; só por estado); Governador (Presidente do estado) (PE, PR, RJ e RN), Vice (PE, PR, RJ e RN); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1903/br/presidente?det=uf',
    soCargos: ['vice-presidente', 'governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilha "Eleições Presidenciais por Estado (1881-1930)" do acervo Sigoli.TSE, compilada por Ryden_BR (votos por estado); Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1902, titulo: 'Eleição Presidencial de 1902', datas: '1º de março',
    cargos: 'Presidente e Vice-Presidente (por estado; por município: PE); Governador (Presidente do estado) (MG, RS, SC, SE e SP; por município: MG e SP), Vice (MG, SC e SE; por município: MG), Senador (RJ); só o total do estado onde não diz «por município»; DataCross: Presidente e Vice (SE) por município', disponivel: true, rota: '/1902/br/presidente?det=uf',
    soCargos: ['presidente', 'vice-presidente', 'governador', 'vice-governador', 'senador'], semLocais: true, semZonas: true,
    fonte: 'Planilha "Eleições Presidenciais por Estado (1881-1930)" do acervo Sigoli.TSE, compilada por Ryden_BR (votos por estado); Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1901, titulo: 'Eleições estaduais de 1901', datas: '',
    cargos: 'Governador (Presidente do estado) (GO e MA), Vice (GO e MA); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1901/br/governador?det=uf',
    soCargos: ['governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1900, titulo: 'Eleições estaduais de 1900', datas: '',
    cargos: 'Governador (Presidente do estado) (AM, BA, CE, ES, PA, PI, RJ e SP), Vice (AM, CE, ES, PA, PI, RJ e SP); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1900/br/governador?det=uf',
    soCargos: ['governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1899, titulo: 'Eleições estaduais de 1899', datas: '',
    cargos: 'Governador (Presidente do estado) (MT, PE, PR e SE), Vice (MT, PE, PR e SE), Senador (AL, AM, BA, CE, Distrito Federal, ES, GO, MA, MG, MT, PA, PB, PE, PI, PR, RJ, RN, RS, SC, SE e SP); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1899/br/governador?det=uf',
    soCargos: ['governador', 'vice-governador', 'senador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1898, titulo: 'Eleição Presidencial de 1898', datas: '1º de março',
    cargos: 'Presidente e Vice-Presidente (por estado); Governador (Presidente do estado) (MA, MG, SC e SP; por município: MG e SP), Vice (MG e SC; por município: MG); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1898/br/presidente?det=uf',
    soCargos: ['presidente', 'vice-presidente', 'governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilha "Eleições Presidenciais por Estado (1881-1930)" do acervo Sigoli.TSE, compilada por Ryden_BR (votos por estado); Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1897, titulo: 'Eleições estaduais de 1897', datas: '',
    cargos: 'Governador (Presidente do estado) (MA, RJ e RS; por município: RJ), Vice (RJ; por município: RJ); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1897/rj/governador',
    soCargos: ['governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1896, titulo: 'Eleições estaduais de 1896', datas: '',
    cargos: 'Governador (Presidente do estado) (AM, BA, CE, ES, PA, PB, SE e SP), Vice (AM, CE, ES, PA, PB, SE e SP); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1896/br/governador?det=uf',
    soCargos: ['governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1895, titulo: 'Eleições estaduais de 1895', datas: '',
    cargos: 'Governador (Presidente do estado) (GO, PE, PR e RN), Vice (PE e PR); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1895/br/governador?det=uf',
    soCargos: ['governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1894, titulo: 'Eleição Presidencial de 1894', datas: '1º de março',
    cargos: 'Presidente e Vice-Presidente (por estado; PR, SC e RS em guerra, sem eleição); Governador (Presidente do estado) (MG, RJ, SC e SE), Vice (MG, RJ e SC); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1894/br/presidente?det=uf',
    soCargos: ['presidente', 'vice-presidente', 'governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilha "Eleições Presidenciais por Estado (1881-1930)" do acervo Sigoli.TSE, compilada por Ryden_BR (votos por estado); Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1892, titulo: 'Eleições estaduais de 1892', datas: '',
    cargos: 'Governador (Presidente do estado) (AL, AM, BA, PR, RJ, RS e SP; por município: SP), Vice (AL, AM, PR e RJ); só o total do estado onde não diz «por município»', disponivel: true, rota: '/1892/sp/governador',
    soCargos: ['governador', 'vice-governador'], semLocais: true, semZonas: true,
    fonte: 'Planilhas de Ryden_BR: "Eleições estaduais conhecidas Republica Velha" (Governador, Vice e Senador: o resultado oficial dos legislativos ou o último conhecido, por estado) e as apurações por município ligadas a ela',
  },
  {
    ano: 1886, titulo: 'Eleições Gerais de 1886 (Império)', datas: '15 de janeiro',
    cargos: 'Câmara dos Deputados, votos por partido em cada província (Conservadores 97 deputados, Liberais 17)', disponivel: true, rota: '/1886/br/camara',
    soCargos: ['camara'], soEstados: true, semLocais: true, semZonas: true,
    fonte: 'Planilha "Eleições Presidenciais por Estado (1881-1930)" do acervo Sigoli.TSE (votos por estado)',
  },
  {
    ano: 1884, titulo: 'Eleições Gerais de 1884 (Império)', datas: '1º de dezembro',
    cargos: 'Câmara dos Deputados, votos por partido (só 5 províncias na planilha)', disponivel: true, rota: '/1884/br/camara',
    soCargos: ['camara'], soEstados: true, semLocais: true, semZonas: true,
    fonte: 'Planilha "Eleições Presidenciais por Estado (1881-1930)" do acervo Sigoli.TSE (votos por estado)',
  },
  {
    ano: 1835, titulo: 'Eleição do Regente de 1835 (Império)', datas: '7 de abril',
    cargos: 'Regente do Império (Regência Una), votos por colégio eleitoral (cada eleitor votava em dois nomes); por município (a vila de cada colégio) e por província', disponivel: true, rota: '/1835/br/regente',
    soCargos: ['regente'], semLocais: true, semZonas: true,
    fonte: 'Planilha "Eleição Regencial de 1835" do acervo Sigoli.TSE (votos por colégio eleitoral)',
  },
];

const MUNICIPAIS = ['prefeito', 'vice-prefeito', 'vereador'];
/** ano só de eleição municipal (Prefeito e Vereador; Prefeito e Vice-Prefeito de São Paulo nos anos antigos) */
export const anoMunicipal = (ano: number) => { const c = ELEICOES.find((e) => e.ano === ano)?.soCargos; return !!c?.length && c.every((x) => MUNICIPAIS.includes(x)); };
/** ano com eleição municipal (só ela, ou junto da geral: 1955, 1965 e 1988 têm o Prefeito de São Paulo) */
export const anoComMunicipal = (ano: number) => !!ELEICOES.find((e) => e.ano === ano)?.soCargos?.includes('prefeito');

/** eleição antiga de uma cidade só (ADR 0099, 0100): as cidades do ano (do cargo, se dado: os municipais, salvo `cargos`) */
export const cidadesHistoricas = (ano: number, cargo?: string): CidadeHistorica[] =>
  (ELEICOES.find((e) => e.ano === ano)?.cidadeMunicipal ?? []).filter((h) => !cargo || (h.cargos ?? MUNICIPAIS).includes(cargo));
/** a cidade do ano no estado `abr` (sem `abr`: a primeira), para o cargo */
export const cidadeHistorica = (ano: number, cargo?: string, abr?: string) =>
  cidadesHistoricas(ano, cargo).find((h) => !abr || h.uf === abr) ?? null;

/** o ano tem locais de votação (visão Locais na cidade) */
export const temLocais = (ano: number, cargo?: string, abr?: string, ibge?: string | null) => { if (cargo && suplementar(ano, cargo)?.semLocais) return false; if (locaisDataCross(ano, cargo, abr, ibge)) return true; const e = ELEICOES.find((x) => x.ano === ano); return !e?.semLocais && !(cargo && e?.semLocaisCargos?.includes(cargo)); };

/** o ano tem as zonas eleitorais (visão Zonas e a visão da cidade) */
export const temZonas = (ano: number, cargo?: string, abr?: string) => {
  const e = ELEICOES.find((x) => x.ano === ano);
  // eleição municipal antiga de uma cidade (ADR 0099): a visão da cidade, se a fonte tiver zonas ou distritos
  const hs = cargo ? cidadesHistoricas(ano, cargo) : [];
  if (hs.length && (MUNICIPAIS.includes(cargo!) || !abr || hs.some((h) => h.uf === abr))) {
    const h = abr ? hs.find((x) => x.uf === abr) : hs[0];
    // cargo não municipal num estado que existe (1945, Presidente em São Paulo, ADR 0104): sem zonas no estado; a cidade
    // abre pelo clique (Explorador)
    // (ADR 0115: se o ano tiver zonas do estado para o cargo, elas valem; a cidade abre pelo clique)
    if (h && !MUNICIPAIS.includes(cargo!) && h.uf !== 'gb') return temZonasEstado(e, ano, cargo, abr);
    return !!h && h.niveis.length > 0;
  }
  return temZonasEstado(e, ano, cargo, abr);
};
const temZonasEstado = (e: Eleicao | undefined, ano: number, cargo?: string, abr?: string) => {
  const casa = (regras: RegraZonas[]) => regras.some((r) => (!cargo || r.cargos.includes(cargo)) && (!abr || r.ufs.includes(abr)));
  if (casa(zonasDataCross(ano))) return true;
  if (e?.zonasSo) {
    const regras = Array.isArray(e.zonasSo) ? e.zonasSo : [e.zonasSo];
    return regras.some((r) => (!cargo || r.cargos.includes(cargo)) && (!abr || r.ufs.includes(abr)));
  }
  return !e?.semZonas;
};

/** o ano tem o Presidente por município */
/** o ano tem o cargo (1998 sem Presidente; 1989 só Presidente) */
export const temCargo = (ano: number, cargo: string) => {
  // eleição suplementar (ADR 0123): só nos anos que têm uma (e só na UF dela, temPaginaUf)
  if (ehSuplementar(cargo)) return !!suplementar(ano, cargo);
  // o vice-presidente só tinha eleição própria até 1960; depois é eleito com o presidente
  if (cargo === 'vice-presidente' && ano > 1960 && !ELEICOES.find((x) => x.ano === ano)?.soCargos?.includes('vice-presidente')) return false;
  const e = ELEICOES.find((x) => x.ano === ano);
  if (e?.soCargos) return e.soCargos.includes(cargo);
  if (MUNICIPAIS.includes(cargo)) return false; // só nos anos de eleição municipal (soCargos)
  if (cargo === 'forma' || cargo === 'sistema') return false; // só no plebiscito de 1993 (soCargos)
  if (cargo === 'camara' || cargo === 'regente') return false; // só no Império (soCargos)
  if (cargo === 'vice-governador') return false; // só nos anos com eleição própria no site (soCargos)
  return cargo !== 'presidente' || !e?.semPresidente;
};

/** República Velha (1889–1930, ADR 0098): página de UF só onde o cargo tem arquivo no ano (o resultado por município ou o
 *  total do estado); a lista sai de scripts/republica-velha-paginas.py. Os outros anos: todas as UFs. */
export const temPaginaUf = (ano: number, cargo: string, abr: string) =>
  ehSuplementar(cargo) ? suplementar(ano, cargo)?.uf === abr : abr === 'br' || ano < 1889 || ano > 1930 || !!(PAGINAS_RV as Record<string, string[]>)[`${ano}/${cargo}`]?.includes(abr);

/** a UF da página do cargo: a da eleição suplementar (ADR 0123), se for uma; senão, a pedida */
export const abrDaPagina = (ano: number, cargo: string, abr: string) => (ehSuplementar(cargo) ? suplementar(ano, cargo)?.uf ?? abr : abr);

/** o ano só tem resultado por estado */
export const soEstados = (ano: number, cargo?: string) => { const e = ELEICOES.find((x) => x.ano === ano); return !!e?.soEstados || (!!cargo && !!e?.soEstadosCargos?.includes(cargo)); };

/** fonte dos resultados do ano, quando não é o TSE por município */
/** de que ano são os limites das zonas, quando não são do próprio ano (1994: de 1998) */
export const zonasDeOutroAno = (ano: number) => {
  const proprio = ELEICOES.find((e) => e.ano === ano)?.zonasDe;
  if (!zonasDataCross(ano).length) return proprio ?? null;
  return proprio ? `${proprio}; ${ZONAS_DC_TEXTO}` : ZONAS_DC_TEXTO;
};

export const fonteDoAno = (ano: number) => ELEICOES.find((e) => e.ano === ano)?.fonte ?? null;
