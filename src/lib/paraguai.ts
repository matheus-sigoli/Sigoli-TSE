/** Paraguai: eleição presidencial por departamento, 2023 (ADR 0050). */
import type { EleicaoSimples, PaisSimples } from './simples';

const e = (ano: number, data: string): EleicaoSimples => ({ slug: String(ano), ano, data, turno: 1, rotulo: 'Turno único' });

export const PAIS_PARAGUAI: PaisSimples = {
  id: 'paraguai', pasta: 'py', nome: 'Paraguai', bandeira: '🇵🇾',
  eleicoes: [e(2023, '30/04/2023')],
  padrao: '2023',
  niveis: [{ obj: 'n1', id: 'departamentos', rotulo: 'Departamentos', un: ['departamento', 'departamentos'] }],
  n1: {
    '00': ['Asunción (Capital)', 'asuncion'], '01': ['Concepción', 'concepcion'], '02': ['San Pedro', 'san-pedro'], '03': ['Cordillera', 'cordillera'],
    '04': ['Guairá', 'guaira'], '05': ['Caaguazú', 'caaguazu'], '06': ['Caazapá', 'caazapa'], '07': ['Itapúa', 'itapua'], '08': ['Misiones', 'misiones'],
    '09': ['Paraguarí', 'paraguari'], '10': ['Alto Paraná', 'alto-parana'], '11': ['Central', 'central'], '12': ['Ñeembucú', 'neembucu'],
    '13': ['Amambay', 'amambay'], '14': ['Canindeyú', 'canindeyu'], '15': ['Presidente Hayes', 'presidente-hayes'], '16': ['Boquerón', 'boqueron'],
    '17': ['Alto Paraguay', 'alto-paraguay'],
  },
  baseTexto: 'Percentuais sobre os votos dados a candidatos (sem brancos e nulos). Turno único: vence quem tem mais votos.',
  fonte: 'Fonte: tabela por departamento do artigo da Wikipedia em espanhol (ABC Color/TSJE).',
  links: [
    ['Wikipedia — Elecciones generales de Paraguay de 2023', 'https://es.wikipedia.org/wiki/Elecciones_generales_de_Paraguay_de_2023'],
    ['TSJE — resultados', 'https://resultados.tsje.gov.py/'],
  ],
  creditoMapa: 'Malha: geoBoundaries (departamentos) · Resultados: TSJE, via Wikipedia',
  notas: () => 'Por enquanto só por departamento; o resultado por distrito vem do TSJE.',
};
