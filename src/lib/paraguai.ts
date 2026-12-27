/** Paraguai: presidente (1993–2023; 1993 só por departamento) por departamento e distrito (ADR 0050, 0061). */
import type { EleicaoSimples, PaisSimples } from './simples';

const pr = (ano: number, data: string): EleicaoSimples => ({ slug: String(ano), ano, data, turno: 1, rotulo: 'Turno único', cargo: 'presidente' });

export const PAIS_PARAGUAI: PaisSimples = {
  id: 'paraguai', pasta: 'py', nome: 'Paraguai', bandeira: '🇵🇾',
  eleicoes: [
    pr(2023, '30/04/2023'), pr(2018, '22/04/2018'), pr(2013, '21/04/2013'), pr(2008, '20/04/2008'), pr(2003, '27/04/2003'), pr(1998, '10/05/1998'), pr(1993, '09/05/1993'),
  ],
  cargos: {
    presidente: { rotulo: 'Presidenciais', titulo: 'Presidente', marca: 'Presidente' },
  },
  padrao: '2023',
  niveis: [
    { obj: 'n1', id: 'departamentos', rotulo: 'Departamentos', un: ['departamento', 'departamentos'] },
    { obj: 'n3', id: 'distritos', rotulo: 'Distritos', un: ['distrito', 'distritos'] },
  ],
  n1: {
    '00': ['Asunción (Capital)', 'asuncion'], '01': ['Concepción', 'concepcion'], '02': ['San Pedro', 'san-pedro'], '03': ['Cordillera', 'cordillera'],
    '04': ['Guairá', 'guaira'], '05': ['Caaguazú', 'caaguazu'], '06': ['Caazapá', 'caazapa'], '07': ['Itapúa', 'itapua'], '08': ['Misiones', 'misiones'],
    '09': ['Paraguarí', 'paraguari'], '10': ['Alto Paraná', 'alto-parana'], '11': ['Central', 'central'], '12': ['Ñeembucú', 'neembucu'],
    '13': ['Amambay', 'amambay'], '14': ['Canindeyú', 'canindeyu'], '15': ['Presidente Hayes', 'presidente-hayes'], '16': ['Boquerón', 'boqueron'],
    '17': ['Alto Paraguay', 'alto-paraguay'],
  },
  baseTexto: 'Percentuais sobre os votos válidos (sem brancos e nulos). Turno único: vence quem tem mais votos.',
  fonte: 'Fonte: dados abertos do Tribunal Superior de Justicia Electoral (TSJE): resultados mesa a mesa (2003–2023), por distrito (1996–2001) e o arquivo por mesa das municipais de 2026 publicado em elecciones.gov.py; eleitores do padrão por mesa.',
  links: [
    ['TSJE — Resultados 2026 (elecciones.gov.py)', 'https://elecciones.gov.py/resultados-2026'],
    ['Observatorio Educativo Electoral — resultados', 'https://oeeparaguay.org/resultados/'],
    ['TSJE — resultados', 'https://resultados.tsje.gov.py/'],
  ],
  creditoMapa: 'Malha: distritos do INE (censo 2022), via COD-AB da OCHA · Resultados: TSJE',
  notas: (x) => [
    x.ano === 1993 ? 'Em 1993, só o resultado por departamento (os três primeiros), do relatório da delegação da LASA (Latin American Studies Association), «Negotiating Democratic Corridors in Paraguay» (1994), tabela II, com os resultados oficiais da Junta Electoral Central; brancos, nulos e os outros partidos só no total do país (tabela III). Acervo Sigoli.TSE. A soma dos departamentos dá 5 votos a mais para a AEN que o total do país impresso.' : '',
    x.ano <= 2001 ? 'Nesta eleição a fonte por distrito traz só os votos válidos (sem eleitores, brancos e nulos).' : '',
    'Os distritos do TSJE foram ligados aos do INE pelo nome; alguns distritos do Chaco e uns poucos antigos sem área própria na malha do censo entram só no total do departamento.',
    'Não há mapa por local de votação: o TSJE publica os locais com nome e endereço, mas sem coordenadas.',
  ].filter(Boolean).join(' '),
};
