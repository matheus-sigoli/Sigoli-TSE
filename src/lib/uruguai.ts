/** Uruguai: eleição presidencial por departamento e, desde 2014, por série eleitoral (ADR 0043). */
import type { EleicaoSimples, PaisSimples } from './simples';

const e = (ano: number, data: string, turno: 1 | 2 = 1): EleicaoSimples =>
  ({ slug: turno === 2 ? `${ano}-2v` : String(ano), ano, data, turno, rotulo: turno === 2 ? 'Balotaje' : '1º turno' });

export const PAIS_URUGUAI: PaisSimples = {
  id: 'uruguai', pasta: 'uy', nome: 'Uruguai', bandeira: '🇺🇾',
  eleicoes: [
    e(2024, '27/10/2024'), e(2024, '24/11/2024', 2), e(2019, '27/10/2019'), e(2019, '24/11/2019', 2),
    e(2014, '26/10/2014'), e(2014, '30/11/2014', 2), e(2009, '25/10/2009'), e(2009, '29/11/2009', 2),
    e(2004, '31/10/2004'), e(1999, '31/10/1999'), e(1999, '28/11/1999', 2), e(1989, '26/11/1989'), e(1984, '25/11/1984'),
  ],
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
  fonte: 'Fonte: Corte Electoral (dados abertos, por Comissão Receptora de Votos) de 2014 em diante; antes, tabelas por departamento da Wikipedia.',
  links: [['Corte Electoral — datos abiertos', 'https://www.gub.uy/corte-electoral/datos-y-estadisticas/datos-abiertos'], ['Wikipedia', 'https://es.wikipedia.org/wiki/Elecciones_generales_de_Uruguay_de_2024']],
  creditoMapa: 'Malha: séries eleitorais da Corte Electoral (IDE Uruguay) · Resultados: Corte Electoral',
  notas: (x) => (x.ano <= 2009
    ? 'Até 2009 a fonte (Wikipedia) só traz o resultado por departamento.'
      + ([1999, 2004, 2009].includes(x.ano) && x.turno === 1 ? ' A tabela traz só os três mais votados: os % são sobre a soma deles.' : '')
    : 'Cada série eleitoral é uma área do registro cívico; os votos de cada Comissão Receptora foram somados na série dela. No 1º turno de 2019 e 2024, o voto só pelo "Sí" dos plebiscitos entra como branco.'),
};
