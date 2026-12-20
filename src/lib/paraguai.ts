/** Paraguai: presidente (1998–2023), Senado (2003–2023) e intendentes (1996–2026) por departamento e distrito (ADR 0050, 0061). */
import type { EleicaoSimples, PaisSimples } from './simples';

const pr = (ano: number, data: string): EleicaoSimples => ({ slug: String(ano), ano, data, turno: 1, rotulo: 'Turno único', cargo: 'presidente' });
const se = (ano: number, data: string): EleicaoSimples => ({ slug: `sen-${ano}`, ano, data, turno: 1, rotulo: 'Lista nacional', cargo: 'senado' });
const it = (ano: number, data: string): EleicaoSimples => ({ slug: `int-${ano}`, ano, data, turno: 1, rotulo: 'Municipais', cargo: 'intendente' });

export const PAIS_PARAGUAI: PaisSimples = {
  id: 'paraguai', pasta: 'py', nome: 'Paraguai', bandeira: '🇵🇾',
  eleicoes: [
    pr(2023, '30/04/2023'), pr(2018, '22/04/2018'), pr(2013, '21/04/2013'), pr(2008, '20/04/2008'), pr(2003, '27/04/2003'), pr(1998, '10/05/1998'),
    se(2023, '30/04/2023'), se(2018, '22/04/2018'), se(2013, '21/04/2013'), se(2008, '20/04/2008'), se(2003, '27/04/2003'),
    it(2026, '04/10/2026'), it(2021, '10/10/2021'), it(2015, '15/11/2015'), it(2010, '07/11/2010'), it(2006, '05/11/2006'), it(2001, '18/11/2001'), it(1996, '17/11/1996'),
  ],
  cargos: {
    presidente: { rotulo: 'Presidenciais', titulo: 'Presidente', marca: 'Presidente' },
    senado: { rotulo: 'Senado', titulo: 'Senado (lista nacional, por partido)', marca: 'Senado' },
    intendente: { rotulo: 'Intendentes', titulo: 'Intendentes municipais (por partido ou aliança)', marca: 'Intendentes' },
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
    x.cargo === 'intendente' ? 'Cada distrito elege o seu intendente; o mapa pinta o partido ou a aliança mais votada, e as organizações que não venceram em nenhum distrito nem chegaram a 1% do país estão em «Outros».' : '',
    x.cargo === 'senado' ? 'Votos na lista de cada partido para o Senado, eleito em circunscrição nacional.' : '',
    x.ano <= 2001 ? 'Nesta eleição a fonte por distrito traz só os votos válidos (sem eleitores, brancos e nulos).' : '',
    'Os distritos do TSJE foram ligados aos do INE pelo nome; alguns distritos do Chaco e uns poucos antigos sem área própria na malha do censo entram só no total do departamento.',
    'Não há mapa por local de votação: o TSJE publica os locais com nome e endereço, mas sem coordenadas.',
  ].filter(Boolean).join(' '),
};
