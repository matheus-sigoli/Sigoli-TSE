/** Uruguai: eleição presidencial (e o Conselho Nacional de Governo de 1954–1962) por departamento e, desde 2014, por série eleitoral (ADR 0043). */
import type { EleicaoSimples, PaisSimples } from './simples';

const e = (ano: number, data: string, turno: 1 | 2 = 1, rotulo = turno === 2 ? 'Balotaje' : '1º turno'): EleicaoSimples =>
  ({ slug: turno === 2 ? `${ano}-2v` : String(ano), ano, data, turno, rotulo });
/** antes de 1999 não havia segundo turno */
const u = (ano: number, data: string) => e(ano, data, 1, 'Turno único');
/** 1954–1962: o Executivo era o Conselho Nacional de Governo, eleito por lema (sem presidente) */
const cng = (ano: number, data: string): EleicaoSimples => ({ ...e(ano, data, 1, 'Turno único'), cargo: 'consejo' });
/** anos tirados da Enciclopedia Electoral Uruguaya (Instituto Factum), acervo Sigoli.TSE */
const ENC = [1922, 1926, 1930, 1938, 1942, 1946, 1950, 1954, 1958, 1962, 1966, 1971, 1994, 1999, 2004];

export const PAIS_URUGUAI: PaisSimples = {
  id: 'uruguai', pasta: 'uy', nome: 'Uruguai', bandeira: '🇺🇾',
  eleicoes: [
    e(2024, '27/10/2024'), e(2024, '24/11/2024', 2), e(2019, '27/10/2019'), e(2019, '24/11/2019', 2),
    e(2014, '26/10/2014'), e(2014, '30/11/2014', 2), e(2009, '25/10/2009'), e(2009, '29/11/2009', 2),
    e(2004, '31/10/2004'), e(1999, '31/10/1999'), e(1999, '28/11/1999', 2), u(1994, '27/11/1994'), u(1989, '26/11/1989'), u(1984, '25/11/1984'),
    u(1971, '28/11/1971'), u(1966, '27/11/1966'), cng(1962, '25/11/1962'), cng(1958, '30/11/1958'), cng(1954, '28/11/1954'),
    u(1950, '26/11/1950'), u(1946, '24/11/1946'), u(1942, '29/11/1942'), u(1938, '27/03/1938'), u(1930, '30/11/1930'),
    u(1926, '28/11/1926'), u(1922, '26/11/1922'),
  ],
  cargos: {
    presidente: { rotulo: 'Presidente', titulo: 'Presidente', marca: 'Presidente' },
    consejo: { rotulo: 'Conselho Nacional de Governo', titulo: 'Conselho Nacional de Governo (Executivo colegiado, 1952–1967)', marca: 'Conselho de Governo' },
  },
  padrao: '2024-2v',
  niveis: [
    { obj: 'n1', id: 'departamentos', rotulo: 'Departamentos', un: ['departamento', 'departamentos'] },
    { obj: 'n3', id: 'series', rotulo: 'Séries', un: ['série', 'séries'], fem: true },
  ],
  n1: {
    AR: ['Artigas', 'artigas'], CA: ['Canelones', 'canelones'], CL: ['Cerro Largo', 'cerro-largo'], CO: ['Colonia', 'colonia'],
    DU: ['Durazno', 'durazno'], FS: ['Flores', 'flores'], FD: ['Florida', 'florida'], LA: ['Lavalleja', 'lavalleja'],
    MA: ['Maldonado', 'maldonado'], MO: ['Montevideo', 'montevideo'], PA: ['Paysandú', 'paysandu'], RN: ['Río Negro', 'rio-negro'],
    RV: ['Rivera', 'rivera'], RO: ['Rocha', 'rocha'], SA: ['Salto', 'salto'], SJ: ['San José', 'san-jose'], SO: ['Soriano', 'soriano'],
    TA: ['Tacuarembó', 'tacuarembo'], TT: ['Treinta y Tres', 'treinta-y-tres'],
  },
  baseTexto: 'Percentuais sobre os votos válidos (aos lemas), sem brancos e anulados.',
  fonte: 'Fonte: Corte Electoral (dados abertos, por Comissão Receptora de Votos) de 2014 em diante; 1922–2004: Enciclopedia Electoral Uruguaya 1900-2010 (Instituto Factum, acervo Sigoli.TSE); 1984, 1989, os balotajes de 1999 e 2009 e o 1º turno de 2009: tabelas por departamento da Wikipedia.',
  links: [['Corte Electoral — datos abiertos', 'https://www.gub.uy/corte-electoral/datos-y-estadisticas/datos-abiertos'], ['Wikipedia', 'https://es.wikipedia.org/wiki/Elecciones_generales_de_Uruguay_de_2024']],
  creditoMapa: 'Malha: séries eleitorais da Corte Electoral (IDE Uruguay) · Resultados: Corte Electoral, Enciclopedia Electoral Uruguaya (Instituto Factum) e Wikipedia',
  notas: (x) => (x.ano <= 2009
    ? (ENC.includes(x.ano) && x.turno === 1
      ? 'Votos por lema e por departamento da Enciclopedia Electoral Uruguaya (Instituto Factum); a tabela não traz brancos e anulados. Onde a soma dos departamentos não fecha com o total impresso, o total do país é o da enciclopédia.'
        + (x.ano === 1926 ? ' Por departamento, a tabela é a do Consejo Nacional de Administración, com os mesmos totais por lema da eleição presidencial (escrutínio da Corte Electoral).' : '')
        + (x.cargo === 'consejo' ? ' Não havia presidente: o voto por lema elegia o Conselho Nacional de Governo (6 cadeiras para o lema mais votado e 3 para o segundo).' : '')
        + (x.ano === 1999 ? ' Rivera, Partido Nacional: 24.418 (Wikipedia), no lugar dos 20.425 da enciclopédia, que não fecham com o total do partido.' : '')
      : 'Até 2009 a fonte (Wikipedia) só traz o resultado por departamento.'
        + (x.ano === 2009 && x.turno === 1 ? ' A tabela traz só os três mais votados: os % são sobre a soma deles.' : ''))
    : 'Cada série eleitoral é uma área do registro cívico; os votos de cada Comissão Receptora foram somados na série dela. No 1º turno de 2019 e 2024, o voto só pelo "Sí" dos plebiscitos entra como branco.'),
};
