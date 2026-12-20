/**
 * Alemanha: Bundestag (2º e 1º voto, 1949–2025) e Parlamento Europeu (2009–2024) por Land, Kreis e município (ADR 0059).
 * Fonte: GERDA (German Election Database), com os arquivos oficiais da Bundeswahlleiterin.
 */
import type { EleicaoSimples, PaisSimples } from './simples';

const DATAS: Record<number, string> = {
  2025: '23/02/2025', 2021: '26/09/2021', 2017: '24/09/2017', 2013: '22/09/2013', 2009: '27/09/2009', 2005: '18/09/2005',
  2002: '22/09/2002', 1998: '27/09/1998', 1994: '16/10/1994', 1990: '02/12/1990', 1987: '25/01/1987', 1983: '06/03/1983',
  1980: '05/10/1980', 1976: '03/10/1976', 1972: '19/11/1972', 1969: '28/09/1969', 1965: '19/09/1965', 1961: '17/09/1961',
  1957: '15/09/1957', 1953: '06/09/1953', 1949: '14/08/1949',
};
const ANOS = Object.keys(DATAS).map(Number).sort((a, b) => b - a);
const zw = (ano: number): EleicaoSimples => ({ slug: String(ano), ano, data: DATAS[ano], turno: 1, rotulo: ano === 1949 ? 'Voto único' : '2º voto (lista)', cargo: 'zweitstimme' });
const er = (ano: number): EleicaoSimples => ({ slug: `erst-${ano}`, ano, data: DATAS[ano], turno: 1, rotulo: '1º voto (distrito)', cargo: 'erststimme' });
const eu = (ano: number, data: string): EleicaoSimples => ({ slug: `eur-${ano}`, ano, data, turno: 1, rotulo: 'Turno único', cargo: 'europeias' });

export const PAIS_ALEMANHA: PaisSimples = {
  id: 'alemanha', pasta: 'de', nome: 'Alemanha', bandeira: '🇩🇪',
  eleicoes: [
    ...ANOS.map(zw),
    ...ANOS.filter((a) => a > 1949).map(er),
    eu(2024, '09/06/2024'), eu(2019, '26/05/2019'), eu(2014, '25/05/2014'), eu(2009, '07/06/2009'),
  ],
  cargos: {
    zweitstimme: { rotulo: 'Bundestag — 2º voto', titulo: 'Bundestag (2º voto, lista partidária)', marca: 'Bundestag' },
    erststimme: { rotulo: 'Bundestag — 1º voto', titulo: 'Bundestag (1º voto, candidatos de distrito somados por partido)', marca: 'Bundestag (1º voto)' },
    europeias: { rotulo: 'Europeias', titulo: 'Parlamento Europeu', marca: 'Europeias' },
  },
  padrao: '2025',
  semBrancos: true,
  niveis: [
    { obj: 'n1', id: 'laender', rotulo: 'Estados (Länder)', un: ['estado', 'estados'] },
    { obj: 'n2', id: 'kreise', rotulo: 'Distritos (Kreise)', un: ['distrito', 'distritos'] },
    { obj: 'n3', id: 'gemeinden', rotulo: 'Municípios', un: ['município', 'municípios'] },
  ],
  n1: {
    '01': ['Schleswig-Holstein', 'schleswig-holstein'], '02': ['Hamburgo', 'hamburgo'], '03': ['Baixa Saxônia', 'baixa-saxonia'],
    '04': ['Bremen', 'bremen'], '05': ['Renânia do Norte-Vestfália', 'renania-do-norte-vestfalia'], '06': ['Hesse', 'hesse'],
    '07': ['Renânia-Palatinado', 'renania-palatinado'], '08': ['Baden-Württemberg', 'baden-wurttemberg'], '09': ['Baviera', 'baviera'],
    '10': ['Sarre', 'sarre'], '11': ['Berlim', 'berlim'], '12': ['Brandemburgo', 'brandemburgo'],
    '13': ['Meclemburgo-Pomerânia Ocidental', 'meclemburgo-pomerania-ocidental'], '14': ['Saxônia', 'saxonia'],
    '15': ['Saxônia-Anhalt', 'saxonia-anhalt'], '16': ['Turíngia', 'turingia'],
  },
  baseTexto: 'Percentuais sobre os votos válidos, como na Bundeswahlleiterin (na Alemanha o voto em branco é nulo).',
  fonte: 'Fonte: GERDA — German Election Database (Heddesheimer, Hilbig, Sichart e Wiedemann, Scientific Data 2025; licença CC BY 4.0), a partir dos resultados oficiais da Bundeswahlleiterin.',
  links: [
    ['german-elections.com (GERDA)', 'https://www.german-elections.com/dashboard/'],
    ['GERDA — artigo em Scientific Data', 'https://www.nature.com/articles/s41597-025-04811-5'],
    ['Bundeswahlleiterin', 'https://www.bundeswahlleiterin.de/bundeswahlleiter.html'],
  ],
  creditoMapa: 'Malha: municípios, Kreise e Länder do VG250 de 2021 (© BKG, dl-de/by-2-0) · Resultados: GERDA / Bundeswahlleiterin',
  notas: (x) => [
    x.cargo === 'erststimme' ? 'O 1º voto elege o deputado de cada distrito (Wahlkreis): aqui os votos dos candidatos estão somados pelo partido de cada um.' : '',
    x.ano <= 1976 || (x.cargo === 'erststimme' && x.ano === 1987)
      ? 'Por estado: resultados por Wahlkreis da Bundeswahlleiterin somados por Land (não há malha dos distritos da época).'
        + (x.ano === 1949 ? ' Em 1949 havia um voto só, e Baden, Württemberg-Baden e Württemberg-Hohenzollern (o atual Baden-Württemberg) aparecem somados.' : '')
        + (x.ano < 1957 ? ' O Sarre só votou a partir de 1957.' : '')
      : 'Por município, com os limites de 2021: municípios que depois se juntaram aparecem somados; os poucos que se dividiram foram repartidos pela população (GERDA). Partidos com menos de 0,3% no país e menos de 5% em todos os estados estão em «Outros».',
    x.ano < 1990 && x.cargo !== 'europeias' ? 'Até 1987 só votava a Alemanha Ocidental; Berlim Ocidental mandava deputados escolhidos pelo seu parlamento, sem eleição direta.' : '',
  ].filter(Boolean).join(' '),
};
