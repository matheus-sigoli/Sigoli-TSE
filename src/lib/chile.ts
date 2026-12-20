/** Chile: eleição presidencial 1989–2025 por região e comuna (ADR 0036), em 2025 por local de votação (ADR 0049)
 * e 1938–1970 pelas províncias da época (ADR 0057). */
import type { EleicaoSimples, PaisSimples } from './simples';

const e = (ano: number, data: string, turno: 1 | 2 = 1): EleicaoSimples =>
  ({ slug: turno === 2 ? `${ano}-2v` : String(ano), ano, data, turno, rotulo: turno === 2 ? '2º turno' : '1º turno', ...(ano === 2025 ? { locais: true } : {}) });

const PROV_1937: Record<string, [string, string]> = {
  TA: ['Tarapacá', 'tarapaca'], AN: ['Antofagasta', 'antofagasta'], AT: ['Atacama', 'atacama'], CO: ['Coquimbo', 'coquimbo'],
  AC: ['Aconcagua', 'aconcagua'], VA: ['Valparaíso', 'valparaiso'], SA: ['Santiago', 'santiago'], OH: ["O'Higgins", 'ohiggins'],
  CG: ['Colchagua', 'colchagua'], CU: ['Curicó', 'curico'], TL: ['Talca', 'talca'], MA: ['Maule', 'maule'], LI: ['Linares', 'linares'],
  NU: ['Ñuble', 'nuble'], CC: ['Concepción', 'concepcion'], AR: ['Arauco', 'arauco'], BB: ['Biobío', 'biobio'], ML: ['Malleco', 'malleco'],
  CA: ['Cautín', 'cautin'], VL: ['Valdivia', 'valdivia'], OS: ['Osorno', 'osorno'], LL: ['Llanquihue', 'llanquihue'], CH: ['Chiloé', 'chiloe'],
  AY: ['Aisén', 'aisen'], MG: ['Magallanes', 'magallanes'],
};
/** 1938–1970: turno único por voto popular, só por província (a malha junta as comunas atuais nas províncias de 1937–1974) */
const h = (ano: number, data: string): EleicaoSimples => ({
  slug: String(ano), ano, data, turno: 1, rotulo: 'Turno único', malha: 'prov1937', n1: PROV_1937,
  nivelN1: { rotulo: 'Províncias', un: ['província', 'províncias'], fem: true },
});

export const PAIS_CHILE: PaisSimples = {
  id: 'chile', pasta: 'cl', nome: 'Chile', bandeira: '🇨🇱',
  eleicoes: [
    e(2025, '16/11/2025'), e(2025, '14/12/2025', 2), e(2021, '21/11/2021'), e(2021, '19/12/2021', 2),
    e(2017, '19/11/2017'), e(2017, '17/12/2017', 2), e(2013, '17/11/2013'), e(2013, '15/12/2013', 2),
    e(2009, '13/12/2009'), e(2009, '17/01/2010', 2), e(2005, '11/12/2005'), e(2005, '15/01/2006', 2),
    e(1999, '12/12/1999'), e(1999, '16/01/2000', 2), e(1993, '11/12/1993'), e(1989, '14/12/1989'),
    h(1970, '04/09/1970'), h(1964, '04/09/1964'), h(1958, '04/09/1958'), h(1952, '04/09/1952'), h(1946, '04/09/1946'),
    h(1942, '01/02/1942'), h(1938, '25/10/1938'),
  ],
  padrao: '2025-2v',
  niveis: [
    { obj: 'n1', id: 'regioes', rotulo: 'Regiões', un: ['região', 'regiões'], fem: true },
    { obj: 'n3', id: 'comunas', rotulo: 'Comunas', un: ['comuna', 'comunas'], fem: true },
    { obj: 'bai', id: 'distritos', rotulo: 'Distritos', un: ['distrito censal', 'distritos censais'] },
    { obj: 'lv', id: 'locais', rotulo: 'Locais', un: ['local de votação', 'locais de votação'] },
  ],
  n1: {
    15: ['Arica y Parinacota', 'arica-y-parinacota'], '01': ['Tarapacá', 'tarapaca'], '02': ['Antofagasta', 'antofagasta'],
    '03': ['Atacama', 'atacama'], '04': ['Coquimbo', 'coquimbo'], '05': ['Valparaíso', 'valparaiso'],
    13: ['Metropolitana de Santiago', 'metropolitana'], '06': ["O'Higgins", 'ohiggins'], '07': ['Maule', 'maule'],
    16: ['Ñuble', 'nuble'], '08': ['Biobío', 'biobio'], '09': ['La Araucanía', 'araucania'], 14: ['Los Ríos', 'los-rios'],
    10: ['Los Lagos', 'los-lagos'], 11: ['Aysén', 'aysen'], 12: ['Magallanes', 'magallanes'],
  },
  baseTexto: 'Percentuais sobre os votos válidos, como na SERVEL.',
  fonte: 'Fonte: SERVEL (Servicio Electoral de Chile): sitio histórico (1989–2009) e resultados por mesa (2013–2025); 1938–1970: Wikipedia em espanhol (resultados por província).',
  links: [['SERVEL — Power BI, segunda votación presidencial 2025', 'https://app.powerbi.com/view?r=eyJrIjoiNDBlMzM3MjUtMjY1Mi00MDMxLTk3MjktYjQ5ZTgyNWFiMjM5IiwidCI6IjI0ODMxZWJlLWQyNmQtNGQzMC05ZmE4LWVmM2MwMjQzYjMyZSIsImMiOjR9'], ['historial.servel.cl', 'https://historial.servel.cl/SitioHistorico/index1989_pres.htm'], ['servel.cl', 'https://www.servel.cl/biblioteca-de-documentos/resultados-electorales-historicos/']],
  creditoMapa: 'Malha: geoBoundaries (comunas) · Isla de Pascua e Juan Fernández fora de posição · Resultados: SERVEL',
  notas: (x) => (x.ano <= 1970
    ? 'De 1938 a 1970: resultado por província (as 25 províncias de 1937–1974), das tabelas «Resultados por provincia» da Wikipedia em espanhol. O mapa junta as comunas atuais na província a que pertenciam — o contorno é aproximado. Em 1938 e 1942 Osorno votava com Llanquihue (aparece com o resultado de Llanquihue). O número de inscritos não está nas tabelas. Em 1946 brancos e nulos só constam de parte das províncias. Antes de 1938 as províncias eram outras e não há malha.'
    : x.ano <= 2009
    ? 'Até 2009 as comunas seguem a divisão da época (as regiões de Arica y Parinacota, Los Ríos e Ñuble aparecem na divisão atual).'
    : x.ano === 2025
      ? 'Locais de votação (escolha uma região): votação mesa a mesa da SERVEL («Descargar datos de elección»), somada por local. A SERVEL não publica as coordenadas dos locais; cada um foi posto no ponto da escola de mesmo nome na mesma comuna (diretório georreferenciado do Mineduc). Cerca de 10% dos votos estão em locais sem par (estádios, ginásios, cárceres e outros prédios) e ficam fora do mapa de locais, mas continuam na comuna. Distritos: os distritos censais urbanos do Censo 2017 (INE, manzanas juntadas por distrito), cada um com a soma dos locais de dentro dele, como os bairros do Brasil.'
      : ''),
};
